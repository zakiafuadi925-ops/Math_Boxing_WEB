import { io, Socket } from "socket.io-client";
import { calculateBadge, getRankTierByScore } from "../utils/ranks";

export interface PlayerProfile {
  id: string;
  uid?: string;
  name?: string;
  displayName?: string;
  email?: string;
  avatar_url?: string;
  photoURL?: string;
  high_score?: number;
  total_score?: number;
  wins?: number;
  matches_played?: number;
  highest_combo?: number;
  selected_skin?: string;
  unlocked_skins?: string[];
  is_guest?: boolean;
}

export interface LeaderboardEntry {
  id: string;
  user_id?: string;
  rank?: number;
  name: string;
  avatar: string;
  score: number;
  winRate: number;
  badge: string;
  isCurrentUser?: boolean;
  status: "online" | "in_match" | "offline";
  categoryLabel?: string;
  totalGames?: number;
  totalWins?: number;
  highestCombo?: number;
  updatedAt?: string;
}

const socket: Socket = io({ autoConnect: false, withCredentials: true });
const authListeners = new Set<(event: string, session: any) => void>();

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Request gagal (${response.status})`);
  return result as T;
}

export const realtime = {
  auth: {
    getSession: async () => {
      const { user } = await api<{ user: any | null }>("/api/auth/me");
      return { data: { session: user ? { user } : null }, error: null };
    },
    getUser: async () => {
      const { user } = await api<{ user: any | null }>("/api/auth/me");
      return { data: { user }, error: null };
    },
    onAuthStateChange: (callback: (event: string, session: any) => void) => {
      authListeners.add(callback);
      return { data: { subscription: { unsubscribe: () => authListeners.delete(callback) } } };
    },
    signOut: async () => {
      await api("/api/auth/logout", { method: "POST" });
      authListeners.forEach((listener) => listener("SIGNED_OUT", null));
      return { error: null };
    },
  },
  channel: (name: string, options?: any) => new RealtimeChannel(name, options),
  removeChannel: (channel: RealtimeChannel) => channel.unsubscribe(),
};

type ChannelHandler = (event: any) => void;
class RealtimeChannel {
  private handlers = new Map<string, Set<ChannelHandler>>();
  private presence: Record<string, any[]> = {};
  private key = "";

  constructor(private topic: string, private options: any = {}) {}

  on(type: string, filter: any, callback: ChannelHandler) {
    const eventName = type === "presence" ? `presence:${filter?.event || "sync"}` : `broadcast:${filter?.event || ""}`;
    if (!this.handlers.has(eventName)) this.handlers.set(eventName, new Set());
    this.handlers.get(eventName)!.add(callback);
    return this;
  }

  subscribe(callback?: (status: string, error?: any) => void) {
    const join = () => {
      socket.emit("channel:join", { topic: this.topic, key: this.options.config?.presence?.key || this.key }, (reply: any) => {
        if (reply?.error) callback?.("CHANNEL_ERROR", reply.error);
        else callback?.("SUBSCRIBED");
      });
    };
    socket.connect();
    socket.on("connect", join);
    if (socket.connected) join();
    socket.on(`channel:${this.topic}:event`, (message: any) => {
      this.handlers.get(`broadcast:${message.event}`)?.forEach((handler) => handler({ payload: message.payload }));
    });
    socket.on(`channel:${this.topic}:presence`, (message: any) => {
      this.presence = message.state || {};
      this.handlers.get("presence:sync")?.forEach((handler) => handler({}));
      if (message.joined) this.handlers.get("presence:join")?.forEach((handler) => handler({ key: message.joined }));
    });
    return this;
  }

  async track(state: any) {
    this.key = this.options.config?.presence?.key || this.key;
    socket.emit("presence:track", { topic: this.topic, key: this.key, state });
    return "ok" as const;
  }

  presenceState() { return this.presence; }

  async send(message: { type: string; event: string; payload: any }) {
    socket.emit("channel:broadcast", { topic: this.topic, event: message.event, payload: message.payload });
    return "ok" as const;
  }

  unsubscribe() {
    socket.emit("channel:leave", { topic: this.topic });
    socket.off(`channel:${this.topic}:event`);
    socket.off(`channel:${this.topic}:presence`);
    this.handlers.clear();
  }
}

export const signInWithGoogle = async () => { window.location.assign("/auth/google"); };
export const signOutPlayer = async () => { await realtime.auth.signOut(); };

export const updatePlayerProfile = async (userId: string, updates: Partial<PlayerProfile>) => {
  await api("/api/profiles", { method: "PATCH", body: JSON.stringify({ id: userId, ...updates }) });
  return true;
};

export const getCurrentUserProfile = async (): Promise<PlayerProfile | null> => {
  try {
    const { user } = await api<{ user: PlayerProfile | null }>("/api/auth/me");
    if (!user) return null;
    return { ...user, uid: user.id, displayName: user.name, photoURL: user.avatar_url, high_score: user.total_score, is_guest: false };
  } catch { return null; }
};

const formatLeaderboard = (rows: any[], currentUserName?: string): LeaderboardEntry[] => rows.map((row, index) => {
  const score = Number(row.total_score || 0);
  const wins = Number(row.wins || 0);
  const matches = Number(row.matches_played || 0);
  return {
    id: row.id || row._id || `lb_${index}`, user_id: row.user_id || row.id || row._id,
    rank: index + 1, name: row.player_name || row.username || row.name || "Petinju",
    avatar: row.avatar_url || row.avatar || "🥊", score, winRate: matches ? Math.round(wins / matches * 100) : 100,
    badge: calculateBadge(score), isCurrentUser: currentUserName?.toLowerCase() === (row.player_name || row.username || row.name || "").toLowerCase(),
    status: "online", totalGames: matches, totalWins: wins, highestCombo: Number(row.highest_combo || 0), updatedAt: row.updated_at,
  };
});

export const fetchGlobalLeaderboard = async (currentUserName?: string, currentUserLifetimeScore = 0) => {
  try {
    const result = await api<{ data: any[] }>("/api/leaderboard");
    return { entries: formatLeaderboard(result.data || [], currentUserName), isLiveDb: true };
  } catch {
    const rows = (() => { try { return JSON.parse(localStorage.getItem("mb_synced_leaderboard_v3") || "[]"); } catch { return []; } })();
    if (currentUserName && currentUserLifetimeScore > 0 && !rows.some((row: any) => row.name === currentUserName)) rows.push({ name: currentUserName, total_score: currentUserLifetimeScore });
    return { entries: formatLeaderboard(rows, currentUserName), isLiveDb: false };
  }
};

export const saveMatchScoreToLeaderboard = async (match: {
  userId?: string; playerName: string; opponentName?: string; scoreEarned: number; opponentScore?: number;
  newLifetimeScore: number; matchResult: "win" | "loss" | "draw"; category: string; mode?: string; avatar?: string;
  highestCombo?: number; accuracy?: number; totalAnswered?: number; correctCount?: number; wrongCount?: number; roomId?: string;
}) => {
  const body = {
    user_id: match.userId, player_name: match.playerName, opponent_name: match.opponentName || "Hadiah Progres",
    score_earned: match.scoreEarned, opponent_score: match.opponentScore || 0, total_score: match.newLifetimeScore,
    result: match.matchResult, category: match.category, mode: match.mode || "practice", avatar_url: match.avatar,
    highest_combo: match.highestCombo || 0, accuracy: match.accuracy, total_answered: match.totalAnswered,
    correct_count: match.correctCount, wrong_count: match.wrongCount, room_id: match.roomId,
  };
  await api("/api/matches", { method: "POST", body: JSON.stringify(body) });
};

export const fetchPlayerMatchHistory = async (playerName: string, userId?: string) => {
  const query = new URLSearchParams({ playerName, ...(userId ? { userId } : {}) });
  const result = await api<{ data: any[] }>(`/api/match-history?${query}`);
  return result.data || [];
};

export const syncRoomState = async (room: { roomCode: string; status: string; hostId?: string; guestId?: string; winnerId?: string }) => {
  await api("/api/rooms", { method: "POST", body: JSON.stringify({ room_code: room.roomCode, status: room.status, host_id: room.hostId, guest_id: room.guestId, winner_id: room.winnerId }) });
};

export const fetchActiveRooms = async () => {
  const result = await api<{ rooms: any[] }>("/api/rooms");
  return result.rooms || [];
};

export { calculateBadge, getRankTierByScore };
