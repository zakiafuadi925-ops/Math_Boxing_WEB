import { useEffect, useState, useCallback } from "react";
import { getCurrentUserProfile, PlayerProfile, signOutPlayer } from "../lib/platform";

export interface UserProfile {
  id: string;
  username: string;
  avatar_url: string;
  total_score: number;
  wins: number;
  matches_played: number;
}

export const useAuth = () => {
  const [user, setUser] = useState<PlayerProfile | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchProfile = useCallback(async () => {
    const current = await getCurrentUserProfile();
    setProfile(current ? {
      id: current.id, username: current.name || "Petinju", avatar_url: current.avatar_url || "",
      total_score: current.total_score || 0, wins: current.wins || 0, matches_played: current.matches_played || 0,
    } : null);
    return current;
  }, []);

  useEffect(() => {
    // 1. Ambil session awal secara eksplisit
    const getInitialSession = async () => {
      try {
        setUser(await fetchProfile());
      } catch (error) {
        console.error("Auth initialization error:", error);
      } finally {
        setLoading(false);
      }
    };

    getInitialSession();

  }, [fetchProfile]);

  const signOut = useCallback(async () => {
    await signOutPlayer();
    setUser(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile();
    }
  }, [user, fetchProfile]);

  return { user, profile, loading, signOut, refreshProfile };
};
