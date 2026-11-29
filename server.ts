import express from "express";
import cors from "cors";
import path from "node:path";
import dotenv from "dotenv";
import { createServer } from "node:http";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { MongoClient, Db } from "mongodb";
import { Server as SocketIOServer } from "socket.io";
import { createServer as createViteServer } from "vite";

dotenv.config();

const PORT = Number(process.env.PORT || 3002);
const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "";
const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL || `${APP_URL}/auth/google/callback`;
const SESSION_SECRET = process.env.SESSION_SECRET || "";
const SESSION_COOKIE = "math_boxing_session";
const OAUTH_COOKIE = "math_boxing_oauth_state";
const SESSION_AGE_SECONDS = 60 * 60 * 24 * 14;

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI wajib diatur.");
if (!SESSION_SECRET || SESSION_SECRET.length < 32) throw new Error("SESSION_SECRET wajib diatur dan minimal 32 karakter.");

const mongoClient = new MongoClient(process.env.MONGODB_URI);
let database: Db;
const app = express();
const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, { cors: { origin: APP_URL, credentials: true } });

app.use(cors({ origin: APP_URL, credentials: true }));
app.use(express.json({ limit: "1mb" }));

function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: APP_URL.startsWith("https://"), sameSite: "lax" as const, path: "/", maxAge };
}

function signSession(user: Record<string, any>) {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + SESSION_AGE_SECONDS })).toString("base64url");
  const signature = createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function readSession(req: express.Request): Record<string, any> | null {
  const rawCookie = req.headers.cookie || "";
  const token = rawCookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  if (!token) return null;
  const [payload, signature] = decodeURIComponent(token).split(".");
  if (!payload || !signature) return null;
  const expected = createHmac("sha256", SESSION_SECRET).update(payload).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(signature, "base64url"); } catch { return null; }
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return user.exp > Math.floor(Date.now() / 1000) ? user : null;
  } catch { return null; }
}

function requireUser(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = readSession(req);
  if (!user) return res.status(401).json({ success: false, error: "Silakan masuk dengan Google terlebih dahulu." });
  (req as any).player = user;
  next();
}

function publicProfile(profile: any) {
  if (!profile) return null;
  return {
    id: String(profile._id), uid: String(profile._id), name: profile.username, displayName: profile.username,
    email: profile.email, avatar_url: profile.avatar_url || "", photoURL: profile.avatar_url || "",
    total_score: profile.total_score || 0, high_score: profile.total_score || 0, wins: profile.wins || 0,
    matches_played: profile.matches_played || 0, highest_combo: profile.highest_combo || 0,
    selected_skin: profile.selected_skin || "rookie_red", unlocked_skins: profile.unlocked_skins || [], is_guest: false,
  };
}

app.get("/auth/google", (req, res) => {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return res.status(503).send("Google OAuth belum dikonfigurasi di server.");
  const state = randomBytes(24).toString("hex");
  res.cookie(OAUTH_COOKIE, state, cookieOptions(10 * 60 * 1000));
  const query = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: GOOGLE_CALLBACK_URL, response_type: "code", scope: "openid email profile", state, prompt: "select_account" });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${query}`);
});

app.get("/auth/google/callback", async (req, res) => {
  const stateCookie = req.headers.cookie?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${OAUTH_COOKIE}=`))?.slice(OAUTH_COOKIE.length + 1);
  const state = String(req.query.state || "");
  const code = String(req.query.code || "");
  res.clearCookie(OAUTH_COOKIE, cookieOptions(0));
  if (!stateCookie || decodeURIComponent(stateCookie) !== state || !code) return res.status(400).send("Permintaan login Google tidak valid.");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, redirect_uri: GOOGLE_CALLBACK_URL, grant_type: "authorization_code" }),
    });
    const tokens = await tokenResponse.json() as any;
    if (!tokenResponse.ok || !tokens.access_token) throw new Error("Google menolak pertukaran token OAuth.");
    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    const googleUser = await profileResponse.json() as any;
    if (!profileResponse.ok || !googleUser.sub || !googleUser.email_verified) throw new Error("Profil Google tidak valid atau email belum terverifikasi.");

    const now = new Date();
    const profiles = database.collection("profiles");
    const existingProfile = await profiles.findOne({ email: String(googleUser.email).toLowerCase() });
    const playerId = String(existingProfile?._id || googleUser.sub);
    await profiles.updateOne(
      { _id: playerId },
      { $set: { email: String(googleUser.email).toLowerCase(), avatar_url: googleUser.picture || "", updated_at: now }, $setOnInsert: { username: String(googleUser.name || googleUser.email.split("@")[0]).slice(0, 50), total_score: 0, wins: 0, matches_played: 0, highest_combo: 0, selected_skin: "rookie_red", unlocked_skins: ["rookie_red"], created_at: now } },
      { upsert: true },
    );
    res.cookie(SESSION_COOKIE, signSession({ id: playerId, email: googleUser.email }), cookieOptions(SESSION_AGE_SECONDS * 1000));
    res.redirect("/");
  } catch (error: any) {
    console.error("Google OAuth callback failed:", error.message);
    res.status(502).send("Login Google gagal. Silakan kembali ke game dan coba lagi.");
  }
});

app.get("/api/auth/me", async (req, res) => {
  const user = readSession(req);
  if (!user) return res.json({ user: null });
  const profile = await database.collection("profiles").findOne({ _id: user.id });
  return res.json({ user: publicProfile(profile) });
});

app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie(SESSION_COOKIE, cookieOptions(0));
  res.json({ success: true });
});

app.get("/api/config", (_req, res) => res.json({ configured: true, database: "mongodb", auth: Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET), realtime: "socket.io" }));

app.get("/api/db-diagnostics", async (_req, res) => {
  const names = ["profiles", "leaderboard", "match_history", "rooms"];
  const counts = await Promise.all(names.map(async (name) => [name, await database.collection(name).countDocuments()]));
  res.json({ status: "ok", database: "mongodb", collections: Object.fromEntries(counts), timestamp: new Date().toISOString() });
});

app.get("/api/leaderboard", async (_req, res) => {
  const rows = await database.collection("leaderboard").find({}).sort({ total_score: -1, updated_at: 1 }).limit(100).toArray();
  res.json({ success: true, isLiveDb: true, data: rows.map((row) => ({ ...row, id: String(row._id), user_id: row.user_id })) });
});

app.patch("/api/profiles", requireUser, async (req, res) => {
  const user = (req as any).player;
  const updates: Record<string, any> = { updated_at: new Date() };
  if (typeof req.body.name === "string" && req.body.name.trim()) updates.username = req.body.name.trim().slice(0, 50);
  if (typeof req.body.selected_skin === "string") updates.selected_skin = req.body.selected_skin.slice(0, 50);
  const profile = await database.collection("profiles").findOneAndUpdate({ _id: user.id }, { $set: updates }, { returnDocument: "after" });
  if (updates.username) await database.collection("leaderboard").updateOne({ _id: user.id }, { $set: { player_name: updates.username, updated_at: updates.updated_at } });
  res.json({ success: true, user: publicProfile(profile) });
});

app.post("/api/matches", async (req, res) => {
  const body = req.body || {};
  const playerName = String(body.player_name || "Petinju").trim().slice(0, 50);
  const opponentName = String(body.opponent_name || "Lawan").trim().slice(0, 50);
  const result = ["win", "loss", "draw"].includes(body.result) ? body.result : "draw";
  const user = readSession(req);
  const now = new Date();
  const lifetimeScore = Math.max(0, Number(body.total_score) || 0);
  const wins = result === "win" ? 1 : 0;
  const identity = user?.id || `name:${playerName.toLocaleLowerCase()}`;
  const leaderboardUpdate = {
    $set: { player_name: playerName, avatar_url: String(body.avatar_url || "").slice(0, 500), updated_at: now },
    $max: { total_score: lifetimeScore, highest_combo: Math.max(0, Number(body.highest_combo) || 0) },
    $inc: { wins, matches_played: 1 },
    $setOnInsert: { user_id: user?.id || null },
  };
  await database.collection("leaderboard").updateOne({ _id: identity }, leaderboardUpdate, { upsert: true });

  if (user) {
    await database.collection("profiles").updateOne({ _id: user.id }, {
      $max: { total_score: lifetimeScore, highest_combo: Math.max(0, Number(body.highest_combo) || 0) },
      $inc: { wins, matches_played: 1 }, $set: { updated_at: now },
    });
  }

  await database.collection("match_history").insertOne({
    user_id: user?.id || null, room_id: body.room_id ? String(body.room_id).slice(0, 64) : null,
    player_name: playerName, opponent_name: opponentName, player_score: Number(body.score_earned) || 0,
    opponent_score: Number(body.opponent_score) || 0, result, category: String(body.category || "all").slice(0, 30),
    mode: String(body.mode || "quick_match").slice(0, 30), accuracy: Number(body.accuracy) || 0,
    total_answered: Number(body.total_answered) || 0, correct_count: Number(body.correct_count) || 0,
    wrong_count: Number(body.wrong_count) || 0, highest_combo: Number(body.highest_combo) || 0,
    created_at: now,
  });
  res.json({ success: true });
});

app.get("/api/match-history", async (req, res) => {
  const playerName = String(req.query.playerName || "").trim().slice(0, 50);
  const requestedUserId = String(req.query.userId || "");
  const authenticatedUser = readSession(req);
  const userId = authenticatedUser?.id === requestedUserId ? requestedUserId : "";
  const filter: any = {};
  if (playerName && userId) filter.$or = [{ user_id: userId }, { player_name: { $regex: `^${escapeRegex(playerName)}$`, $options: "i" } }, { opponent_name: { $regex: `^${escapeRegex(playerName)}$`, $options: "i" } }];
  else if (userId) filter.user_id = userId;
  else if (playerName) filter.$or = [{ player_name: { $regex: `^${escapeRegex(playerName)}$`, $options: "i" } }, { opponent_name: { $regex: `^${escapeRegex(playerName)}$`, $options: "i" } }];
  const rows = await database.collection("match_history").find(filter).sort({ created_at: -1 }).limit(30).toArray();
  res.json({ success: true, data: rows.map((row) => ({
    id: String(row._id), timestamp: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    opponentName: row.opponent_name || "Lawan", p1Score: Number(row.player_score) || 0,
    p2Score: Number(row.opponent_score) || 0, result: row.result || "draw", category: row.category || "all",
    mode: row.mode || "quick_match", duration: row.duration || 300, accuracy: row.accuracy || 0,
    totalAnswered: row.total_answered || 0, correctCount: row.correct_count || 0,
    wrongCount: row.wrong_count || 0, finishReason: row.finish_reason || "time_up",
  })) });
});

function escapeRegex(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

app.get("/api/rooms", async (_req, res) => {
  const rooms = await database.collection("rooms").find({}).sort({ created_at: -1 }).limit(20).toArray();
  res.json({ success: true, rooms: rooms.map((room) => ({ ...room, id: String(room._id) })) });
});

app.post("/api/rooms", async (req, res) => {
  const roomCode = String(req.body.room_code || "").trim().toUpperCase().slice(0, 16);
  if (!roomCode) return res.status(400).json({ success: false, error: "room_code wajib diisi." });
  const user = readSession(req);
  const update: Record<string, any> = { status: String(req.body.status || "waiting"), updated_at: new Date() };
  if (user && req.body.host_id === user.id) update.host_id = user.id;
  if (user && req.body.guest_id === user.id) update.guest_id = user.id;
  if (["waiting", "in_game", "completed", "abandoned"].includes(update.status)) {
    await database.collection("rooms").updateOne({ room_code: roomCode }, { $set: update, $setOnInsert: { created_at: new Date() } }, { upsert: true });
  }
  res.json({ success: true });
});

type PresenceEntry = { key: string; state: any; socketId: string };
const presences = new Map<string, Map<string, PresenceEntry>>();
const socketTopics = new Map<string, Set<string>>();

io.on("connection", (socket) => {
  socket.on("channel:join", ({ topic, key }: { topic: string; key: string }, ack?: (reply: any) => void) => {
    if (typeof topic !== "string" || topic.length > 150) return ack?.({ error: "Invalid channel" });
    socket.join(topic);
    const topicPresence = presences.get(topic) || new Map<string, PresenceEntry>();
    presences.set(topic, topicPresence);
    const topics = socketTopics.get(socket.id) || new Set<string>();
    topics.add(topic); socketTopics.set(socket.id, topics);
    const state = Object.fromEntries(Array.from(topicPresence.values()).map((entry) => [entry.key, [entry.state]]));
    socket.emit(`channel:${topic}:presence`, { state });
    ack?.({ ok: true });
    void key;
  });

  socket.on("presence:track", ({ topic, key, state }: { topic: string; key: string; state: any }) => {
    if (!presences.has(topic) || typeof key !== "string") return;
    const topicPresence = presences.get(topic)!;
    topicPresence.set(key, { key, state, socketId: socket.id });
    io.to(topic).emit(`channel:${topic}:presence`, { state: Object.fromEntries(Array.from(topicPresence.values()).map((entry) => [entry.key, [entry.state]])), joined: key });
  });

  socket.on("channel:broadcast", ({ topic, event, payload }: { topic: string; event: string; payload: any }) => {
    if (!socket.rooms.has(topic) || typeof event !== "string" || event.length > 100) return;
    socket.to(topic).emit(`channel:${topic}:event`, { event, payload });
  });

  socket.on("channel:leave", ({ topic }: { topic: string }) => leaveTopic(socket, topic));
  socket.on("disconnect", () => {
    for (const topic of socketTopics.get(socket.id) || []) leaveTopic(socket, topic);
    socketTopics.delete(socket.id);
  });
});

function leaveTopic(socket: any, topic: string) {
  socket.leave(topic);
  socketTopics.get(socket.id)?.delete(topic);
  const topicPresence = presences.get(topic);
  if (!topicPresence) return;
  for (const [key, entry] of topicPresence) if (entry.socketId === socket.id) topicPresence.delete(key);
  const state = Object.fromEntries(Array.from(topicPresence.values()).map((entry) => [entry.key, [entry.state]]));
  io.to(topic).emit(`channel:${topic}:presence`, { state });
  if (topicPresence.size === 0) presences.delete(topic);
}

async function startServer() {
  await mongoClient.connect();
  database = mongoClient.db(process.env.MONGODB_DATABASE || "math_boxing");
  await Promise.all([
    database.collection("leaderboard").createIndex({ total_score: -1 }),
    database.collection("match_history").createIndex({ user_id: 1, created_at: -1 }),
    database.collection("match_history").createIndex({ player_name: 1, created_at: -1 }),
    database.collection("rooms").createIndex({ room_code: 1 }, { unique: true }),
    database.collection("rooms").createIndex({ status: 1, created_at: -1 }),
  ]);

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
  }

  httpServer.listen(PORT, "0.0.0.0", () => console.log(`Math Boxing server ready on port ${PORT} (MongoDB + Google OAuth + Socket.IO)`));
}

startServer().catch((error) => {
  console.error("Server startup failed:", error);
  process.exit(1);
});
