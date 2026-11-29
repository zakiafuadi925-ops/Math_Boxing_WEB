import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  GameStage,
  GameMode,
  QuestionCategory,
  PlayerState,
  MathQuestion,
  MatchRecord,
  AnswerHistoryPoint,
  GameDuration,
  QuestionDifficulty,
  EducationLevel,
} from "./types";
import { MathGenerator } from "./utils/mathGenerator";
import { audio } from "./utils/audio";
import { BOXER_SKINS } from "./utils/skins";
import { recordMatchToChallenges } from "./utils/dailyChallenges";
import {
  realtime,
  PlayerProfile,
  getCurrentUserProfile,
  saveMatchScoreToLeaderboard,
} from "./lib/platform";

import { MainMenu } from "./components/MainMenu";
import { MatchmakingModal } from "./components/MatchmakingModal";
import { BoxerCanvas } from "./components/BoxerCanvas";
import { QuestionCard } from "./components/QuestionCard";
import { Numpad } from "./components/Numpad";
import { GameOverModal } from "./components/GameOverModal";
import { ComboTracker, getComboMultiplier } from "./components/ComboTracker";
import { EmoteBar } from "./components/EmoteBar";
import { calculateMatchScore, MatchScoreBreakdown } from "./utils/scoreCalculator";

import { Timer, LogOut, Maximize2, Minimize2, Sparkles } from "lucide-react";

export default function App() {
  // Navigation & Game State
  const [stage, setStage] = useState<GameStage>("main_menu");
  const [mainMenuDefaultTab, setMainMenuDefaultTab] = useState<"arena" | "stats" | "leaderboard" | "skins">("arena");
  const [latestScoreBreakdown, setLatestScoreBreakdown] = useState<MatchScoreBreakdown | null>(null);
  const [mode, setMode] = useState<GameMode>("practice");
  const [category, setCategory] = useState<QuestionCategory>("all");
  const [aiDifficulty, setAiDifficulty] = useState<"easy" | "normal" | "hard">(
    "normal",
  );
  const [roomCode, setRoomCode] = useState<string>("");
  const [activeRoomId, setActiveRoomId] = useState<string>("");
  const [playerName, setPlayerName] = useState<string>("Player 1");
  const [currentUser, setCurrentUser] = useState<PlayerProfile | null>(null);

  // Match Duration Preference (Default to 300s = 5 minutes for children friendliness)
  const [selectedDuration, setSelectedDuration] = useState<GameDuration>(() => {
    try {
      const saved = localStorage.getItem("mb_preferred_duration");
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (parsed === 60 || parsed === 300 || parsed === 600) {
          return parsed as GameDuration;
        }
      }
    } catch (e) {}
    return 300;
  });

  const [activeDuration, setActiveDuration] = useState<GameDuration>(300);
  const [finishReason, setFinishReason] = useState<"ko_win" | "ko_loss" | "time_up">("time_up");

  // Fullscreen Detection & Toggle (Optimized for iOS, iPhone 15 & Desktop)
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isSimulatedFullscreen, setIsSimulatedFullscreen] = useState<boolean>(false);
  const [showIosFullscreenHint, setShowIosFullscreenHint] = useState<boolean>(false);

  useEffect(() => {
    const updateFs = () => {
      const isNativeFs = Boolean(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      if (isNativeFs) {
        setIsFullscreen(true);
      } else if (!isSimulatedFullscreen) {
        setIsFullscreen(false);
      }
    };

    document.addEventListener("fullscreenchange", updateFs);
    document.addEventListener("webkitfullscreenchange", updateFs);
    document.addEventListener("mozfullscreenchange", updateFs);
    document.addEventListener("MSFullscreenChange", updateFs);

    return () => {
      document.removeEventListener("fullscreenchange", updateFs);
      document.removeEventListener("webkitfullscreenchange", updateFs);
      document.removeEventListener("mozfullscreenchange", updateFs);
      document.removeEventListener("MSFullscreenChange", updateFs);
    };
  }, [isSimulatedFullscreen]);

  // Lock body scroll and window position when fullscreen
  useEffect(() => {
    if (isFullscreen || isSimulatedFullscreen) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
  }, [isFullscreen, isSimulatedFullscreen]);

  const toggleFullscreen = useCallback(() => {
    audio.playClick();
    try {
      const doc = document as any;
      const docEl = document.documentElement as any;
      const isCurrentlyFs = isFullscreen || isSimulatedFullscreen;

      if (!isCurrentlyFs) {
        const isIOS = typeof navigator !== "undefined" && (
          /iPad|iPhone|iPod/.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        );

        if (isIOS) {
          // iPhone/iPad Safari does not support Element.requestFullscreen for HTML elements.
          // Activate simulated fullscreen directly with smooth viewport immersion.
          setIsSimulatedFullscreen(true);
          setIsFullscreen(true);
          setShowIosFullscreenHint(true);
          setTimeout(() => {
            setShowIosFullscreenHint(false);
          }, 6000);
        } else if (docEl.requestFullscreen) {
          docEl.requestFullscreen().then(() => {
            setIsFullscreen(true);
            setIsSimulatedFullscreen(false);
          }).catch(() => {
            // Rejects or lacks support: Fallback to simulated fullscreen
            setIsSimulatedFullscreen(true);
            setIsFullscreen(true);
          });
        } else if (docEl.webkitRequestFullscreen) {
          try {
            docEl.webkitRequestFullscreen();
            setIsFullscreen(true);
          } catch (e) {
            setIsSimulatedFullscreen(true);
            setIsFullscreen(true);
          }
        } else {
          // iOS Safari / general fallback
          setIsSimulatedFullscreen(true);
          setIsFullscreen(true);
        }
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      } else {
        // Exit fullscreen
        setIsSimulatedFullscreen(false);
        setIsFullscreen(false);
        setShowIosFullscreenHint(false);
        if (doc.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement || doc.msFullscreenElement) {
          if (doc.exitFullscreen) {
            doc.exitFullscreen().catch(() => {});
          } else if (doc.webkitExitFullscreen) {
            doc.webkitExitFullscreen();
          } else if (doc.mozCancelFullScreen) {
            doc.mozCancelFullScreen();
          } else if (doc.msExitFullscreen) {
            doc.msExitFullscreen();
          }
        }
      }
    } catch (err) {
      console.warn("Fullscreen toggle exception, using fallback:", err);
      setIsSimulatedFullscreen((prev) => !prev);
      setIsFullscreen((prev) => !prev);
    }
  }, [isFullscreen, isSimulatedFullscreen]);

  const handleSelectDuration = (dur: GameDuration) => {
    setSelectedDuration(dur);
    try {
      localStorage.setItem("mb_preferred_duration", dur.toString());
    } catch (e) {}
  };

  // Education Level Preference (Default to SD)
  const [selectedEducationLevel, setSelectedEducationLevel] = useState<EducationLevel>(() => {
    try {
      const saved = localStorage.getItem("mb_preferred_education_level");
      if (saved && ["paud", "tk", "sd", "smp", "sma", "kuliah"].includes(saved)) {
        return saved as EducationLevel;
      }
    } catch (e) {}
    return "sd";
  });

  const [activeEducationLevel, setActiveEducationLevel] = useState<EducationLevel>(selectedEducationLevel);
  const activeEducationLevelRef = useRef<EducationLevel>(selectedEducationLevel);

  const handleSelectEducationLevel = (lvl: EducationLevel) => {
    setSelectedEducationLevel(lvl);
    activeEducationLevelRef.current = lvl;
    try {
      localStorage.setItem("mb_preferred_education_level", lvl);
    } catch (e) {}
  };

  // Realtime Channel Ref
  const gameChannelRef = useRef<any>(null);
  const currentGameRoomIdRef = useRef<string | null>(null);

  // Boxer Skins & Lifetime Progression
  const [lifetimeScore, setLifetimeScore] = useState<number>(() => {
    const saved = localStorage.getItem("mb_lifetime_score");
    return saved ? parseInt(saved, 10) || 0 : 0;
  });

  const [selectedSkinId, setSelectedSkinId] = useState<string>(() => {
    return localStorage.getItem("mb_selected_skin") || "rookie_red";
  });

  const handleSelectSkin = (skinId: string) => {
    setSelectedSkinId(skinId);
    localStorage.setItem("mb_selected_skin", skinId);
    const activeSkin =
      BOXER_SKINS.find((s) => s.id === skinId) || BOXER_SKINS[0];
    setP1((prev) => ({
      ...prev,
      avatarColor: activeSkin.trunksColor,
      glovesColor: activeSkin.glovesColor,
      skinId: activeSkin.id,
    }));
  };

  // Load the Google-authenticated MongoDB profile and respond to local sign-out events
  useEffect(() => {
    getCurrentUserProfile().then((profile) => {
      if (profile) {
        setCurrentUser(profile);
        setPlayerName(profile.name || "Petinju");
        if (profile.high_score && profile.high_score > lifetimeScore) {
          setLifetimeScore(profile.high_score);
          localStorage.setItem(
            "mb_lifetime_score",
            profile.high_score.toString(),
          );
        }
      }
    });

    const { data: authListener } = realtime.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          const profile = await getCurrentUserProfile();
          if (profile) {
            setCurrentUser(profile);
            setPlayerName(profile.name || "Petinju");
            if (profile.high_score && profile.high_score > lifetimeScore) {
              setLifetimeScore(profile.high_score);
              localStorage.setItem(
                "mb_lifetime_score",
                profile.high_score.toString(),
              );
            }
          }
        } else {
          setCurrentUser(null);
          setPlayerName("Player 1");
        }
      },
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Gameplay State
  const [timeRemaining, setTimeRemaining] = useState<number>(60);
  const [currentQuestion, setCurrentQuestion] = useState<MathQuestion | null>(
    null,
  );
  const [isNumpadLocked, setIsNumpadLocked] = useState<boolean>(false);
  const [lastHitBy, setLastHitBy] = useState<"p1" | "p2" | null>(null);

  // Player States
  const [p1, setP1] = useState<PlayerState>({
    id: "p1",
    name: "Player 1",
    score: 0,
    health: 100,
    isAi: false,
    avatarColor: "#ef4444",
    glovesColor: "#dc2626",
    combo: 0,
    currentAction: "idle",
  });

  const [p2, setP2] = useState<PlayerState>({
    id: "p2",
    name: "Opponent Bot",
    score: 0,
    health: 100,
    isAi: true,
    avatarColor: "#3b82f6",
    glovesColor: "#2563eb",
    combo: 0,
    currentAction: "idle",
  });

  const p1Ref = useRef(p1);
  const p2Ref = useRef(p2);
  p1Ref.current = p1;
  p2Ref.current = p2;

  const timeRemainingRef = useRef(timeRemaining);
  timeRemainingRef.current = timeRemaining;

  const activeDurationRef = useRef(activeDuration);
  activeDurationRef.current = activeDuration;

  // Analytics
  const [totalAnswered, setTotalAnswered] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [highestCombo, setHighestCombo] = useState<number>(0);
  const [lastBonusPoints, setLastBonusPoints] = useState<number | null>(null);
  const [levelingStreak, setLevelingStreak] = useState<number>(0); // Progress: 0 -> 1 -> 2 (Soal Sulit)

  const totalAnsweredRef = useRef(totalAnswered);
  totalAnsweredRef.current = totalAnswered;

  const levelingStreakRef = useRef(levelingStreak);
  levelingStreakRef.current = levelingStreak;
  const [answerHistory, setAnswerHistory] = useState<AnswerHistoryPoint[]>([]);
  const [rematchStatus, setRematchStatus] = useState<
    "idle" | "requested_by_me" | "requested_by_opponent"
  >("idle");
  const [opponentLeft, setOpponentLeft] = useState<boolean>(false);

  // Screen Shake
  const [shakeClass, setShakeClass] = useState<string>("");
  const shakeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const savedMatchRef = useRef<string | null>(null);

  const triggerScreenShake = useCallback(
    (type: "light" | "heavy" | "combo") => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      setShakeClass("");

      requestAnimationFrame(() => {
        const cls =
          type === "combo"
            ? "animate-combo-shake"
            : type === "heavy"
              ? "animate-shake-heavy"
              : "animate-shake-light";
        setShakeClass(cls);

        shakeTimerRef.current = setTimeout(
          () => {
            setShakeClass("");
          },
          type === "combo" ? 550 : type === "heavy" ? 480 : 320,
        );
      });
    },
    [],
  );

  const aiIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const matchTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Helper to format countdown timer (e.g. 5:00, 0:45)
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // Helper untuk menentukan tingkat kesulitan soal berdasarkan durasi permainan dan progres waktu
  const getDifficultyForProgress = useCallback(
    (timeRem: number, dur: GameDuration, answered: number): QuestionDifficulty => {
      // Pemanasan di awal (3 soal pertama selalu easy)
      if (answered < 3) return "easy";

      const elapsed = dur - timeRem;
      const progress = elapsed / Math.max(1, dur);

      // Menit-menit awal (0% - 35% durasi): Mudah
      if (progress < 0.35) {
        return "easy";
      }
      // Pertengahan game (35% - 70% durasi): Menengah
      else if (progress < 0.7) {
        return "medium";
      }
      // Akhir game / Klimaks (70% - 100% durasi): Sulit
      else {
        return "hard";
      }
    },
    [],
  );

  const nextQuestion = useCallback(
    (customStreak?: number, customEdu?: EducationLevel) => {
      const currentStreak =
        customStreak !== undefined ? customStreak : levelingStreakRef.current;
      const isHardChallenge = currentStreak >= 2;
      const diff = isHardChallenge
        ? "hard"
        : getDifficultyForProgress(
            timeRemainingRef.current,
            activeDurationRef.current,
            totalAnsweredRef.current,
          );
      const eduToUse =
        customEdu ||
        activeEducationLevelRef.current ||
        activeEducationLevel ||
        "sd";
      const q = MathGenerator.generateQuestion(
        category,
        diff,
        undefined,
        isHardChallenge,
        eduToUse,
      );
      setCurrentQuestion(q);
      return q;
    },
    [category, getDifficultyForProgress, activeEducationLevel],
  );

  const nextQuestionRef = useRef(nextQuestion);
  nextQuestionRef.current = nextQuestion;

  // Start Match logic
  const startMatch = useCallback(
    (roomData?: {
      roomId?: string;
      initialQuestion?: MathQuestion;
      opponentName?: string;
      duration?: GameDuration;
      category?: QuestionCategory;
      educationLevel?: EducationLevel;
      isBot?: boolean;
    }) => {
      console.log("--> startMatch dipanggil dengan roomData:", roomData);

      if (matchTimerRef.current) clearInterval(matchTimerRef.current);
      if (aiIntervalRef.current) clearInterval(aiIntervalRef.current);

      const matchDur = roomData?.duration || selectedDuration || 300;
      setActiveDuration(matchDur);
      setTimeRemaining(matchDur);
      const eduLevel = roomData?.educationLevel || activeEducationLevelRef.current || selectedEducationLevel || "sd";
      activeEducationLevelRef.current = eduLevel;
      setActiveEducationLevel(eduLevel);
      setFinishReason("time_up");
      savedMatchRef.current = null;

      audio.playBell();
      setTotalAnswered(0);
      setCorrectCount(0);
      setWrongCount(0);
      setHighestCombo(0);
      setLastBonusPoints(null);
      setLevelingStreak(0);
      setLastHitBy(null);
      setAnswerHistory([]);
      setRematchStatus("idle");
      setOpponentLeft(false);

      if (roomData?.category) {
        setCategory(roomData.category);
      }

      const activeSkin =
        BOXER_SKINS.find((s) => s.id === selectedSkinId) || BOXER_SKINS[0];

      setP1((prev) => ({
        ...prev,
        name: playerName || "Player 1",
        score: 0,
        health: 100,
        avatarColor: activeSkin.trunksColor,
        glovesColor: activeSkin.glovesColor,
        skinId: activeSkin.id,
        combo: 0,
        currentAction: "idle",
      }));

      const isBotMatch =
        roomData?.isBot !== undefined
          ? roomData.isBot
          : Boolean(roomData?.roomId?.startsWith("bot_")) ||
            mode === "practice" ||
            !roomData?.roomId;
      const isMultiplayer = !isBotMatch && (mode === "quick_match" || mode === "private_room");

      setP2((prev) => ({
        ...prev,
        name: isMultiplayer
          ? roomData?.opponentName ||
            (prev.name &&
            prev.name !== "Menunggu Lawan..." &&
            !prev.name.startsWith("Bot")
              ? prev.name
              : "Lawan")
          : roomData?.opponentName || `Bot (${aiDifficulty.toUpperCase()})`,
        score: 0,
        health: 100,
        isAi: isBotMatch,
        avatarColor: BOXER_SKINS[1].trunksColor,
        glovesColor: BOXER_SKINS[1].glovesColor,
        combo: 0,
        currentAction: "idle",
      }));

      // Ubah stage ke "in_game" agar modal matchmaking/game over langsung tertutup
      setStage("in_game");

      const targetRoomId = roomData?.roomId || activeRoomId;

      // Inisialisasi / Reuse Multiplayer Realtime Broadcast
      if (isMultiplayer && targetRoomId) {
        setActiveRoomId(targetRoomId);

        // Jika belum ada channel atau room berbeda, buat channel baru
        let gameChannel = gameChannelRef.current;
        if (!gameChannel || currentGameRoomIdRef.current !== targetRoomId) {
          if (gameChannel) {
            realtime.removeChannel(gameChannel);
          }

          currentGameRoomIdRef.current = targetRoomId;
          gameChannel = realtime.channel(`game_${targetRoomId}`, {
            config: {
              broadcast: { self: false },
            },
          });
          gameChannelRef.current = gameChannel;

          // 1. Dengarkan jika ada lawan bergabung
          gameChannel
            .on("broadcast", { event: "PLAYER_JOINED" }, ({ payload }: any) => {
              if (payload?.playerName) {
                setP2((prev) => ({ ...prev, name: payload.playerName }));
                if (!payload.isReply && gameChannelRef.current) {
                  gameChannelRef.current.send({
                    type: "broadcast",
                    event: "PLAYER_JOINED",
                    payload: { playerName: playerName || "Player 1", isReply: true },
                  });
                }
              }
            })
            // 2. Dengarkan pukulan lawan
            .on("broadcast", { event: "PLAYER_ATTACK" }, ({ payload }: any) => {
              audio.playPunchHit();
              setLastHitBy("p2");
              triggerScreenShake("light");

              if (payload.nextQuestion) {
                setCurrentQuestion(payload.nextQuestion);
              }
              if (payload.levelingStreak !== undefined) {
                setLevelingStreak(payload.levelingStreak);
              }

              const updatedP1Health = payload.p2Health !== undefined ? payload.p2Health : 100;
              const updatedP2Health = payload.p1Health !== undefined ? payload.p1Health : undefined;

              setP2((prev) => ({
                ...prev,
                ...(updatedP2Health !== undefined ? { health: updatedP2Health } : {}),
                score:
                  payload.totalScore ??
                  prev.score + (payload.earnedScore || 2),
                currentAction: payload.punchType || "jab",
              }));

              // Cek apakah serangan lawan menyebabkan Knockout (K.O.) pada kita
              if (updatedP1Health <= 0) {
                audio.playKnockout();
                if (matchTimerRef.current) clearInterval(matchTimerRef.current);
                setP1((prev) => ({
                  ...prev,
                  health: 0,
                  currentAction: "knockdown",
                }));
                setP2((prev) => ({
                  ...prev,
                  currentAction: "taunt_crown",
                }));
                setFinishReason("ko_loss");
                setTimeout(() => {
                  setStage("game_over");
                }, 600);
              } else {
                setP1((prev) => ({
                  ...prev,
                  health: updatedP1Health,
                  currentAction: "hit",
                }));

                setTimeout(() => {
                  setP1((p) => ({ ...p, currentAction: "idle" }));
                  setP2((p) => ({ ...p, currentAction: "idle" }));
                }, 400);
              }
            })
            // 3. Dengarkan event Knockout instan dari lawan
            .on("broadcast", { event: "PLAYER_KNOCKOUT" }, ({ payload }: any) => {
              audio.playKnockout();
              if (matchTimerRef.current) clearInterval(matchTimerRef.current);
              if (aiIntervalRef.current) clearInterval(aiIntervalRef.current);
              
              if (payload?.winner === "p1") {
                // Pengirim payload menang, artinya kita kalah KO
                setP1((prev) => ({ ...prev, health: 0, currentAction: "knockdown" }));
                setP2((prev) => ({ ...prev, currentAction: "taunt_crown" }));
                setFinishReason("ko_loss");
              } else {
                // Kita yang menang KO
                setP1((prev) => ({ ...prev, currentAction: "taunt_crown" }));
                setP2((prev) => ({ ...prev, health: 0, currentAction: "knockdown" }));
                setFinishReason("ko_win");
              }

              setTimeout(() => {
                setStage("game_over");
              }, 600);
            })
            // 4. Dengarkan emote lawan
            .on("broadcast", { event: "PLAYER_EMOTE" }, ({ payload }: any) => {
              audio.playEmoteSound(payload.action);
              setP2((prev) => ({ ...prev, currentAction: payload.action }));
              setTimeout(() => {
                setP2((p) =>
                  p.currentAction === payload.action
                    ? { ...p, currentAction: "idle" }
                    : p,
                );
              }, 2000);
            })
            // 5. Dengarkan permintaan rematch lawan
            .on("broadcast", { event: "PLAYER_REMATCH_REQUEST" }, ({ payload }: any) => {
              audio.playBell();
              setRematchStatus("requested_by_opponent");
              if (payload?.playerName) {
                setP2((prev) => ({ ...prev, name: payload.playerName }));
              }
            })
            // 6. Dengarkan mulainya pertandingan rematch yang telah disetujui
            .on("broadcast", { event: "GAME_REMATCH_START" }, ({ payload }: any) => {
              console.log("🎮 Rematch disetujui lawan! Memulai game baru:", payload);
              startMatch({
                roomId: targetRoomId,
                initialQuestion: payload?.initialQuestion,
                educationLevel: payload?.educationLevel || activeEducationLevelRef.current,
                opponentName: payload?.senderName,
              });
            })
            // 7. Dengarkan jika lawan keluar
            .on("broadcast", { event: "PLAYER_LEFT_MATCH" }, () => {
              setOpponentLeft(true);
            });

          gameChannel.subscribe((status: string) => {
            if (status === "SUBSCRIBED") {
              gameChannel?.send({
                type: "broadcast",
                event: "PLAYER_JOINED",
                payload: { playerName: playerName || "Player 1" },
              });
            }
          });
        }
      }

      if (roomData?.initialQuestion) {
        setCurrentQuestion(roomData.initialQuestion);
      } else {
        const initQ = MathGenerator.generateQuestion(
          roomData?.category || category,
          "easy",
          undefined,
          false,
          eduLevel,
        );
        setCurrentQuestion(initQ);
      }
    },
    [
      activeRoomId,
      category,
      mode,
      aiDifficulty,
      playerName,
      selectedDuration,
      selectedEducationLevel,
      selectedSkinId,
      triggerScreenShake,
    ],
  );

  const handleStartGame = (
    selectedMode: GameMode,
    selectedCat: QuestionCategory,
    diff?: "easy" | "normal" | "hard",
    code?: string,
    duration?: GameDuration,
    educationLevel?: EducationLevel,
  ) => {
    console.log("🎮 Start Game dipanggil:", {
      selectedMode,
      selectedCat,
      diff,
      code,
      duration,
      educationLevel,
    });
    setMode(selectedMode);
    setCategory(selectedCat);
    if (diff) setAiDifficulty(diff);
    if (code) setRoomCode(code);
    const dur = duration || selectedDuration;
    setSelectedDuration(dur);
    const edu = educationLevel || selectedEducationLevel || "sd";
    setSelectedEducationLevel(edu);
    setActiveEducationLevel(edu);
    activeEducationLevelRef.current = edu;

    if (selectedMode === "quick_match" || selectedMode === "private_room") {
      setStage("matchmaking");
    } else {
      startMatch({
        duration: dur,
        educationLevel: edu,
        category: selectedCat,
        isBot: true,
        opponentName: `Bot AI (${(diff || aiDifficulty).toUpperCase()})`,
      });
    }
  };

  // Timer Countdown Effect
  useEffect(() => {
    if (stage !== "in_game") return;

    matchTimerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 10 && prev > 1) {
          audio.playTick();
        }
        if (prev <= 1) {
          clearInterval(matchTimerRef.current!);
          setStage("game_over");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (matchTimerRef.current) clearInterval(matchTimerRef.current);
    };
  }, [stage]);

  // Update Lifetime Score, Leaderboard & Match History
  useEffect(() => {
    if (stage === "game_over") {
      // NOTE: We do NOT remove gameChannelRef.current here so players can still communicate
      // and trigger synchronized rematches from the GameOver screen.

      const currentMatchId = `match_${Date.now()}_${p1.score}_${p2.score}`;
      if (savedMatchRef.current === currentMatchId) return;
      savedMatchRef.current = currentMatchId;

      // 🥊 Kalkulasi Skor Lengkap & Transparan (Base Points + Bonus K.O. + Combo + Akurasi)
      const calculatedBreakdown = calculateMatchScore({
        p1Score: p1.score,
        p2Score: p2.score,
        finishReason,
        highestCombo,
        correctCount,
        totalAnswered,
        prevLifetimeScore: lifetimeScore,
      });

      setLatestScoreBreakdown(calculatedBreakdown);

      const finalLifetime = calculatedBreakdown.newLifetimeScore;
      setLifetimeScore(finalLifetime);
      localStorage.setItem("mb_lifetime_score", finalLifetime.toString());

      const matchResult: "win" | "loss" | "draw" = calculatedBreakdown.matchResult;
      const matchAccuracy = calculatedBreakdown.accuracy;

      const newRecord: MatchRecord = {
        id: `match_${Date.now()}`,
        timestamp: Date.now(),
        opponentName: p2.name,
        p1Score: p1.score,
        p2Score: p2.score,
        result: matchResult,
        category,
        mode,
        accuracy: matchAccuracy,
        totalAnswered,
        correctCount,
        wrongCount,
      };

      try {
        const raw = localStorage.getItem("mb_match_history");
        const history: MatchRecord[] = raw ? JSON.parse(raw) : [];
        const updated = [newRecord, ...history].slice(0, 30);
        localStorage.setItem("mb_match_history", JSON.stringify(updated));
      } catch (e) {
        console.error("Failed to save match history:", e);
      }

      // Save match results and update MongoDB profile and leaderboard aggregates
      saveMatchScoreToLeaderboard({
        userId: currentUser?.uid || (currentUser as any)?.id,
        playerName: currentUser?.displayName || (currentUser as any)?.name || playerName || "Player 1",
        opponentName: p2.name,
        scoreEarned: calculatedBreakdown.totalPointsEarned,
        opponentScore: p2.score,
        newLifetimeScore: finalLifetime,
        matchResult,
        category,
        mode,
        avatar: currentUser?.photoURL || (currentUser as any)?.avatar_url || "🥊",
        highestCombo,
        accuracy: matchAccuracy,
        totalAnswered,
        correctCount,
        wrongCount,
        roomId: roomCode || undefined,
      });

      recordMatchToChallenges({
        result: matchResult,
        correctCount,
        highestCombo,
        aiDifficulty,
        mode,
      });
    }
  }, [stage, finishReason]);

  // 🥊 AI BOT LOGIC: Humanized, challenging, balanced & anti-frustration
  useEffect(() => {
    if (stage !== "in_game" || !p2.isAi || !currentQuestion) return;

    let isSubscribed = true;

    const scheduleNextAiAction = () => {
      // 1. BASE REACTION / THINKING TIME (Milidetik)
      // Memberi tempo manusiawi yang adil dan santai agar pemain memiliki waktu membaca soal dan berhitung
      let baseDelay = 7400; // 7.4 detik normal (tempo nyaman membaca dan berhitung)
      if (aiDifficulty === "easy") {
        baseDelay = 9600; // 9.6 detik (sangat santai, ramah pemula & anak-anak)
      } else if (aiDifficulty === "normal") {
        baseDelay = 7400; // 7.4 detik (tempo manusia yang tenang & seimbang)
      } else {
        baseDelay = 5600; // 5.6 detik (kompetitif, tapi tidak terburu-buru)
      }

      // 2. PENYESUAIAN BERDASARKAN KOMPLEKSITAS SOAL
      // Soal rumit membutuhkan waktu membaca & berhitung lebih lama
      if (currentQuestion.isHardChallenge) {
        baseDelay += 2400;
      } else if (currentQuestion.difficulty === "hard") {
        baseDelay += 1800;
      } else if (currentQuestion.difficulty === "medium") {
        baseDelay += 900;
      }

      if (category === "algebra" || category === "roots" || category === "physics") {
        baseDelay += 1400;
      } else if (category === "geometry") {
        baseDelay += 800;
      } else if (category === "counting") {
        baseDelay += 200;
      }

      // 3. MEKANIK KESEIMBANGAN & ANTI-FRUSTRASI (Dynamic Momentum)
      const currentP1 = p1Ref.current;
      const currentP2 = p2Ref.current;

      if (currentP1.health <= 35) {
        // Pemain sekarat: beri waktu ekstra bagi pemain untuk bernapas & bertahan (+2.0 detik)
        baseDelay += 2000;
      } else if (currentP1.combo >= 3 || (currentP1.score - currentP2.score) >= 12) {
        // Jika pemain memimpin jauh, bot sedikit lebih fokus
        baseDelay -= 400;
      }

      // 4. HUMAN JITTER (Variasi acak agar ritme tidak seperti mesin)
      const jitter = (Math.random() - 0.5) * 1000;
      const minDelay =
        aiDifficulty === "hard" ? 4800 : aiDifficulty === "normal" ? 6200 : 8000;
      const finalDelay = Math.max(minDelay, Math.round(baseDelay + jitter));

      // 5. KALKULASI AKURASI BOT (Fair & Tidak Curang)
      let accuracy = 0.68; // Normal default 68%
      if (aiDifficulty === "easy") {
        accuracy = 0.48; // ~48% (sering ragu atau salah hitung)
      } else if (aiDifficulty === "normal") {
        accuracy = 0.68; // ~68% (seimbang, ada peluang ~32% kesalahan untuk dimanfaatkan)
      } else {
        accuracy = 0.78; // ~78% (tangguh tapi tetap ada celah manusiawi)
      }

      // Jika soal sulit, akurasi bot berkurang sedikit
      if (currentQuestion.isHardChallenge || currentQuestion.difficulty === "hard") {
        accuracy = Math.max(0.40, accuracy - 0.10);
      }

      // Jika HP pemain sekarat, bot memberi sedikit keringanan akurasi
      if (currentP1.health <= 35) {
        accuracy = Math.max(0.42, accuracy - 0.12);
      }

      aiIntervalRef.current = setTimeout(() => {
        if (!isSubscribed) return;

        const isSuccess = Math.random() < accuracy;

        if (isSuccess) {
          // --- BOT BERHASIL MENJAWAB SOAL ---
          audio.playPunchHit();
          setLastHitBy("p2");
          triggerScreenShake("light");

          const punchTypes: ("jab" | "cross" | "hook" | "uppercut")[] = [
            "jab",
            "cross",
            "hook",
            "uppercut",
          ];
          const randomPunch =
            punchTypes[Math.floor(Math.random() * punchTypes.length)];

          const nextBotCombo = p2Ref.current.combo + 1;
          const scoreGained = currentQuestion.scoreValue || 2;

          setP2((prev) => ({
            ...prev,
            score: prev.score + scoreGained,
            combo: nextBotCombo,
            currentAction: randomPunch,
          }));

          const curDuration = activeDurationRef.current;
          const baseAiDmg = curDuration <= 60 ? 8 : curDuration <= 300 ? 6 : 5;
          const comboBonusDmg = nextBotCombo >= 4 ? 2 : 0;
          const totalAiDmg = baseAiDmg + comboBonusDmg;

          setP1((prev) => {
            const newP1Health = Math.max(0, prev.health - totalAiDmg);

            // Cek apakah serangan Bot menyebabkan Knockout (K.O.) pada pemain
            if (newP1Health <= 0) {
              audio.playKnockout();
              if (matchTimerRef.current) clearInterval(matchTimerRef.current);
              if (aiIntervalRef.current) clearTimeout(aiIntervalRef.current);
              triggerScreenShake("heavy");
              setFinishReason("ko_loss");

              setTimeout(() => {
                setP2((bot) => ({ ...bot, currentAction: "taunt_crown" }));
                setStage("game_over");
              }, 600);

              return {
                ...prev,
                health: 0,
                currentAction: "knockdown",
              };
            }

            return {
              ...prev,
              health: newP1Health,
              currentAction: "hit",
            };
          });

          setTimeout(() => {
            if (!isSubscribed) return;
            setP1((p) => (p.currentAction === "hit" ? { ...p, currentAction: "idle" } : p));
            setP2((p) => ({ ...p, currentAction: "idle" }));
          }, 550);

          // Pindah ke soal berikutnya secara halus setelah animasi pukulan mendarat (500ms)
          setTimeout(() => {
            if (!isSubscribed) return;
            nextQuestionRef.current();
          }, 500);
        } else {
          // --- BOT SALAH HITUNG / RAGU (MISS / BLOCK) ---
          audio.playWhoosh();

          // Bot masuk ke posisi bertahan (block), combo bot ter-reset ke 0
          setP2((prev) => ({
            ...prev,
            combo: 0,
            currentAction: "block",
          }));

          // Kembalikan bot ke posisi idle setelah 600ms
          setTimeout(() => {
            if (!isSubscribed) return;
            setP2((prev) =>
              prev.currentAction === "block"
                ? { ...prev, currentAction: "idle" }
                : prev,
            );
          }, 600);

          // Jeda santai sebelum bot mencoba berpikir ulang untuk soal yang sama
          // Memberi kesempatan luas bagi pemain untuk mendahului bot
          const retryDelay =
            aiDifficulty === "hard" ? 2800 : aiDifficulty === "normal" ? 3800 : 4800;
          aiIntervalRef.current = setTimeout(() => {
            if (isSubscribed) {
              scheduleNextAiAction();
            }
          }, retryDelay);
        }
      }, finalDelay);
    };

    scheduleNextAiAction();

    return () => {
      isSubscribed = false;
      if (aiIntervalRef.current) clearTimeout(aiIntervalRef.current);
    };
  }, [
    stage,
    p2.isAi,
    aiDifficulty,
    currentQuestion?.id,
    category,
    triggerScreenShake,
  ]);

  // Submit Answer
  const handleAnswerSubmitted = (playerAnswer: number) => {
    if (stage !== "in_game" || isNumpadLocked || !currentQuestion) return;

    const isCorrect = playerAnswer === currentQuestion.correctAnswer;
    const newTotal = totalAnswered + 1;
    const newCorrect = isCorrect ? correctCount + 1 : correctCount;
    const newWrong = !isCorrect ? wrongCount + 1 : wrongCount;
    const accuracy = Math.round((newCorrect / newTotal) * 100);
    const timeSeconds = activeDuration - timeRemaining;

    setTotalAnswered(newTotal);

    if (isCorrect) {
      audio.playPunchHit();
      setCorrectCount(newCorrect);
      setLastHitBy("p1");

      const nextCombo = p1.combo + 1;
      audio.playComboMilestone(nextCombo);

      // ✨ FITUR HEAL: Pulihkan +15 HP setiap 3 jawaban benar berturut-turut!
      const isHealStreak = nextCombo >= 3 && nextCombo % 3 === 0;
      let healedP1Health = p1.health;
      if (isHealStreak) {
        healedP1Health = Math.min(100, p1.health + 15);
        audio.playHeal();
      }

      const { multiplier } = getComboMultiplier(nextCombo);
      const earnedScore = Math.round(currentQuestion.scoreValue * multiplier);
      const bonusPoints = earnedScore - currentQuestion.scoreValue;

      if (nextCombo >= 4 || nextCombo % 5 === 0 || earnedScore >= 15) {
        triggerScreenShake("combo");
      } else if (earnedScore >= 8 || nextCombo >= 2) {
        triggerScreenShake("heavy");
      } else {
        triggerScreenShake("light");
      }

      setHighestCombo((prevMax) => Math.max(prevMax, nextCombo));

      if (bonusPoints > 0) {
        setLastBonusPoints(bonusPoints);
        setTimeout(() => setLastBonusPoints(null), 1200);
      }

      const punchTypes: ("jab" | "cross" | "hook" | "uppercut")[] = [
        "jab",
        "cross",
        "hook",
        "uppercut",
      ];
      const randomPunch =
        punchTypes[Math.floor(Math.random() * punchTypes.length)];

      const newScore = p1.score + earnedScore;

      // Kalkulasi Damage berdasarkan durasi match dan combo streak
      const baseDamage = activeDuration <= 60 ? 9 : activeDuration <= 300 ? 7 : 6;
      const comboBonusDmg = nextCombo >= 5 ? 3 : nextCombo >= 3 ? 1 : 0;
      const totalDamage = baseDamage + comboBonusDmg;
      const newP2Health = Math.max(0, p2.health - totalDamage);
      const isKnockoutWin = newP2Health <= 0;

      // 🥊 SISTEM LEVELING SOAL: 2 Soal benar memicu 1 Soal Sulit dengan Poin Besar
      let nextLevelingStreak = levelingStreak;
      let isNextHardChallenge = false;

      if (currentQuestion.isHardChallenge) {
        // Pemain baru saja berhasil menyelesaikan soal sulit! Reset siklus ke 0
        nextLevelingStreak = 0;
        isNextHardChallenge = false;
      } else {
        nextLevelingStreak = levelingStreak + 1;
        if (nextLevelingStreak >= 2) {
          // Tepat 2 soal benar tercapai! Soal selanjutnya adalah Soal Sulit Super Poin!
          isNextHardChallenge = true;
          nextLevelingStreak = 2;
        }
      }

      setLevelingStreak(nextLevelingStreak);

      // ✅ Generate soal baru yang SAMA untuk dikirim ke lawan dengan leveling kesulitan
      const nextDiff = isNextHardChallenge
        ? "hard"
        : getDifficultyForProgress(timeRemaining, activeDuration, newTotal);
      const currentEdu = activeEducationLevelRef.current || activeEducationLevel || "sd";
      const nextQ = MathGenerator.generateQuestion(
        category,
        nextDiff,
        undefined,
        isNextHardChallenge,
        currentEdu,
      );

      // ✅ Handle Instant Knockout Victory vs Normal Hit
      if (isKnockoutWin) {
        audio.playKnockout();
        if (matchTimerRef.current) clearInterval(matchTimerRef.current);
        if (aiIntervalRef.current) clearInterval(aiIntervalRef.current);
        setFinishReason("ko_win");
        triggerScreenShake("combo");

        // Broadcast Knockout ke lawan
        if (gameChannelRef.current) {
          gameChannelRef.current.send({
            type: "broadcast",
            event: "PLAYER_KNOCKOUT",
            payload: {
              winner: "p1",
              senderName: playerName,
              p1Score: newScore,
              p2Score: p2.score,
            },
          });
        }

        setP1((prev) => ({
          ...prev,
          health: healedP1Health,
          score: newScore,
          combo: nextCombo,
          currentAction: "taunt_crown",
        }));

        setP2((prev) => ({
          ...prev,
          health: 0,
          currentAction: "knockdown",
        }));

        setAnswerHistory((prev) => [
          ...prev,
          {
            questionNumber: newTotal,
            timeSeconds,
            correct: newCorrect,
            wrong: newWrong,
            accuracy,
            score: newScore,
          },
        ]);

        setTimeout(() => {
          setStage("game_over");
        }, 600);
      } else {
        // Broadcast the next question and attack state to the opponent over Socket.IO
        if (gameChannelRef.current) {
          gameChannelRef.current.send({
            type: "broadcast",
            event: "PLAYER_ATTACK",
            payload: {
              punchType: randomPunch,
              earnedScore,
              totalScore: newScore, // Total skor P1
              p1Health: healedP1Health, // Status HP P1 (termasuk heal)
              p2Health: newP2Health, // Sisa HP P2 setelah dipukul
              nextQuestion: nextQ, // Soal baru hasil sinkronisasi
              levelingStreak: nextLevelingStreak,
            },
          });
        }

        setP1((prev) => ({
          ...prev,
          health: healedP1Health,
          score: newScore,
          combo: nextCombo,
          currentAction: randomPunch,
        }));

        setP2((prev) => ({
          ...prev,
          health: newP2Health,
          currentAction: "hit",
        }));

        setAnswerHistory((prev) => [
          ...prev,
          {
            questionNumber: newTotal,
            timeSeconds,
            correct: newCorrect,
            wrong: newWrong,
            accuracy,
            score: newScore,
          },
        ]);

        setTimeout(() => {
          setP1((p) => ({ ...p, currentAction: "idle" }));
          setP2((p) => ({ ...p, currentAction: "idle" }));
        }, 400);

        // Set soal baru secara lokal
        setCurrentQuestion(nextQ);
      }
    } else {
      audio.playWrong();
      setWrongCount(newWrong);
      setIsNumpadLocked(true);
      triggerScreenShake("light");

      // Jawaban salah: reset combo dan leveling streak ke 0
      setLevelingStreak(0);
      setP1((prev) => ({ ...prev, combo: 0 }));

      setAnswerHistory((prev) => [
        ...prev,
        {
          questionNumber: newTotal,
          timeSeconds,
          correct: newCorrect,
          wrong: newWrong,
          accuracy,
          score: p1.score,
        },
      ]);

      setTimeout(() => {
        setIsNumpadLocked(false);
      }, 1000);
    }
  };

  // Broadcast Emote
  const handleTriggerEmote = useCallback(
    (
      emoteAction:
        | "taunt_crown"
        | "taunt_flex"
        | "taunt_dance"
        | "taunt_shuffle",
    ) => {
      audio.playEmoteSound(emoteAction);
      setP1((prev) => ({ ...prev, currentAction: emoteAction }));
      triggerScreenShake("light");

      if (gameChannelRef.current) {
        gameChannelRef.current.send({
          type: "broadcast",
          event: "PLAYER_EMOTE",
          payload: { action: emoteAction },
        });
      }

      setTimeout(() => {
        setP1((prev) =>
          prev.currentAction === emoteAction
            ? { ...prev, currentAction: "idle" }
            : prev,
        );
      }, 2000);
    },
    [triggerScreenShake],
  );

  const handleRematchClick = () => {
    const isMultiplayer = mode === "quick_match" || mode === "private_room";

    if (!isMultiplayer) {
      startMatch({
        duration: activeDuration,
        educationLevel: activeEducationLevel,
        category,
        isBot: true,
        opponentName: `Bot AI (${aiDifficulty.toUpperCase()})`,
      });
      return;
    }

    if (!gameChannelRef.current) {
      if (mode === "private_room" && roomCode) {
        setStage("matchmaking");
      } else {
        startMatch({ roomId: activeRoomId });
      }
      return;
    }

    if (rematchStatus === "requested_by_opponent") {
      // Lawan sudah mengajak rematch, kita setujui dan mulai pertandingan bersama (mulai dari pemanasan easy)
      const currentEdu = activeEducationLevelRef.current || activeEducationLevel || "sd";
      const firstQ = MathGenerator.generateQuestion(
        category,
        "easy",
        undefined,
        false,
        currentEdu,
      );
      try {
        gameChannelRef.current.send({
          type: "broadcast",
          event: "GAME_REMATCH_START",
          payload: {
            initialQuestion: firstQ,
            educationLevel: currentEdu,
            senderName: playerName || "Player 1",
          },
        });
      } catch (e) {
        console.error("Gagal mengirim GAME_REMATCH_START:", e);
      }

      startMatch({
        roomId: activeRoomId,
        initialQuestion: firstQ,
        educationLevel: currentEdu,
      });
    } else {
      // Kita mengajak rematch ke lawan
      setRematchStatus("requested_by_me");
      try {
        gameChannelRef.current.send({
          type: "broadcast",
          event: "PLAYER_REMATCH_REQUEST",
          payload: {
            playerName: playerName || "Player 1",
          },
        });
      } catch (e) {
        console.error("Gagal mengirim PLAYER_REMATCH_REQUEST:", e);
      }
    }
  };

  const handleExitMatch = () => {
    if (matchTimerRef.current) clearInterval(matchTimerRef.current);
    if (aiIntervalRef.current) clearInterval(aiIntervalRef.current);
    if (gameChannelRef.current) {
      try {
        gameChannelRef.current.send({
          type: "broadcast",
          event: "PLAYER_LEFT_MATCH",
          payload: { playerName },
        });
      } catch {}
      realtime.removeChannel(gameChannelRef.current);
      gameChannelRef.current = null;
    }
    setRematchStatus("idle");
    setOpponentLeft(false);
    setStage("main_menu");
  };

  const isEffectiveFs = isFullscreen || isSimulatedFullscreen;

  return (
    <div
      className={`min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col justify-between select-none relative overflow-x-hidden ${
        isEffectiveFs
          ? "fixed inset-0 z-40 w-full h-[100dvh] max-h-[100dvh] overflow-y-auto"
          : ""
      }`}
    >
      {stage === "main_menu" && (
        <MainMenu
          onStartGame={handleStartGame}
          selectedCategory={category}
          onSelectCategory={setCategory}
          selectedDuration={selectedDuration}
          onSelectDuration={handleSelectDuration}
          selectedEducationLevel={selectedEducationLevel}
          onSelectEducationLevel={handleSelectEducationLevel}
          playerName={playerName}
          onUpdatePlayerName={setPlayerName}
          lifetimeScore={lifetimeScore}
          selectedSkinId={selectedSkinId}
          onSelectSkin={handleSelectSkin}
          isFullscreen={isEffectiveFs}
          onToggleFullscreen={toggleFullscreen}
          onAddLifetimePoints={(pts) => {
            setLifetimeScore((prev) => {
              const updated = prev + pts;
              localStorage.setItem("mb_lifetime_score", updated.toString());
              saveMatchScoreToLeaderboard({
                playerName:
                  currentUser?.displayName ||
                  currentUser?.name ||
                  playerName ||
                  "Player 1",
                scoreEarned: pts,
                newLifetimeScore: updated,
                matchResult: "win",
                category,
                avatar: currentUser?.photoURL || currentUser?.avatar_url || "🥊",
              });
              return updated;
            });
          }}
          currentUser={currentUser}
          onUserLogin={(user) => {
            setCurrentUser(user);
            setPlayerName(user.name || "Petinju");
            if (user.high_score && user.high_score > lifetimeScore) {
              setLifetimeScore(user.high_score);
            }
          }}
          onUserLogout={() => {
            setCurrentUser(null);
            setPlayerName("Player 1");
          }}
          defaultActiveTab={mainMenuDefaultTab}
        />
      )}

      {stage === "matchmaking" && (
        <MatchmakingModal
          mode={mode}
          roomCode={roomCode}
          category={category}
          duration={selectedDuration}
          educationLevel={selectedEducationLevel}
          playerName={playerName}
          userId={currentUser?.uid || (currentUser as any)?.id}
          selectedSkinId={selectedSkinId}
          onCancel={() => setStage("main_menu")}
          onMatchFound={(roomData) => {
            if (roomData?.isBot) {
              setMode("practice");
            }
            startMatch(roomData);
          }}
          onSwitchToBot={() => {
            setMode("practice");
            startMatch({
              duration: selectedDuration,
              educationLevel: selectedEducationLevel,
              opponentName: "Bot Juara AI",
              isBot: true,
            });
          }}
        />
      )}

      {stage === "in_game" && currentQuestion && (
        <div
          className={`game-screen w-full max-w-lg mx-auto h-[100dvh] max-h-[100dvh] flex flex-col justify-between p-1.5 sm:p-2.5 safe-pt safe-pb safe-px overflow-hidden select-none relative gap-1 sm:gap-1.5 transition-transform ${shakeClass} ${
            isFullscreen || isSimulatedFullscreen ? "fixed inset-0 z-50 bg-slate-950" : ""
          }`}
        >
          {/* 1. Compact Arcade Combat Header */}
          <div className="game-hud bg-slate-900/95 border border-slate-800 rounded-xl px-2.5 py-1 sm:py-1.5 flex items-center justify-between shadow-lg shrink-0">
            {/* P1 Score & Avatar */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-red-500 flex items-center justify-center font-arcade font-black text-xs text-slate-950 shadow-sm shrink-0">
                P1
              </div>
              <div>
                <span className="text-[9px] sm:text-[10px] text-slate-400 uppercase font-bold block leading-none truncate max-w-[70px] sm:max-w-[100px]">
                  {p1.name}
                </span>
                <span className="font-arcade text-lg sm:text-xl text-amber-400 font-bold leading-tight">
                  {p1.score} <span className="text-[10px] text-amber-300">PTS</span>
                </span>
              </div>
            </div>

            {/* Match Timer & Fullscreen Quick Control */}
            <div className="flex items-center gap-1.5">
              <div className="flex flex-col items-center px-2.5 py-0.5 bg-slate-950 border border-slate-800 rounded-lg shadow-inner">
                <span className="text-[8px] sm:text-[9px] text-slate-400 font-bold flex items-center gap-1 uppercase tracking-wider">
                  <Timer className="w-2.5 h-2.5 text-amber-400" /> WAKTU
                </span>
                <span
                  className={`font-arcade text-base sm:text-lg font-black leading-none ${
                    timeRemaining <= (activeDuration <= 60 ? 10 : 20)
                      ? "text-red-500 animate-pulse drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]"
                      : "text-slate-100"
                  }`}
                >
                  {formatTimer(timeRemaining)}
                </span>
              </div>

              <button
                onClick={toggleFullscreen}
                className="p-1 sm:p-1.5 bg-slate-800/80 hover:bg-slate-700 rounded-lg border border-slate-700 text-amber-400 transition"
                title={isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* P2 Score & Avatar */}
            <div className="flex items-center gap-1.5 sm:gap-2 text-right">
              <div>
                <span className="text-[9px] sm:text-[10px] text-slate-400 uppercase font-bold block leading-none truncate max-w-[70px] sm:max-w-[100px]">
                  {p2.name}
                </span>
                <span className="font-arcade text-lg sm:text-xl text-blue-400 font-bold leading-tight">
                  {p2.score} <span className="text-[10px] text-blue-300">PTS</span>
                </span>
              </div>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-500 flex items-center justify-center font-arcade font-black text-xs text-slate-950 shadow-sm shrink-0">
                P2
              </div>
            </div>
          </div>

          {/* 2. Real-Time Boxing Ring Stage with Integrated Emotes & Combos */}
          <div className="game-combo"><ComboTracker combo={p1.combo} lastBonusPoints={lastBonusPoints} compact={true} /></div>
          <BoxerCanvas
            p1={p1}
            p2={p2}
            lastHitBy={lastHitBy}
            onTriggerEmote={handleTriggerEmote}
            combo={p1.combo}
            lastBonusPoints={lastBonusPoints}
          />

          {/* 3. Math Question Card */}
          <div className="game-question shrink-0">
            <QuestionCard question={currentQuestion} levelingStreak={levelingStreak} />
          </div>

          {/* 4. Ergonomic Responsive Numpad */}
          <div className="game-keypad shrink-0">
            <Numpad
              onSubmitAnswer={handleAnswerSubmitted}
              isLocked={isNumpadLocked}
            />
          </div>

          {/* 5. Minimalistic Match Controls Footer */}
          <div className="game-footer flex items-center justify-between text-[10px] text-slate-500 px-1 shrink-0">
            <button
              onClick={handleExitMatch}
              className="hover:text-rose-400 active:text-rose-300 transition flex items-center gap-1 font-semibold"
            >
              <LogOut className="w-3 h-3" /> KELUAR MATCH
            </button>

            <button
              onClick={toggleFullscreen}
              className="text-[9px] uppercase font-bold text-amber-400/80 hover:text-amber-300 flex items-center gap-1 transition"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3 h-3" /> NORMAL SCREEN
                </>
              ) : (
                <>
                  <Maximize2 className="w-3 h-3" /> FULLSCREEN MODE
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {stage === "game_over" && (
        <GameOverModal
          p1={p1}
          p2={p2}
          totalAnswered={totalAnswered}
          correctCount={correctCount}
          wrongCount={wrongCount}
          highestCombo={highestCombo}
          duration={activeDuration}
          finishReason={finishReason}
          answerHistory={answerHistory}
          isMultiplayer={mode === "quick_match" || mode === "private_room"}
          rematchStatus={rematchStatus}
          opponentLeft={opponentLeft}
          lifetimeScore={lifetimeScore}
          scoreBreakdown={latestScoreBreakdown || undefined}
          onRematch={handleRematchClick}
          onExit={handleExitMatch}
          onOpenLeaderboard={() => {
            setMainMenuDefaultTab("leaderboard");
            handleExitMatch();
          }}
        />
      )}

      {showIosFullscreenHint && (
        <div className="fixed bottom-4 left-4 right-4 max-w-sm mx-auto z-[9999] bg-slate-900/95 border border-amber-500/50 shadow-2xl rounded-2xl p-3 flex items-start gap-2.5 text-xs text-slate-200">
          <div className="p-1.5 bg-amber-500/20 text-amber-400 rounded-lg shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-amber-400 mb-0.5">Layar Penuh iPhone Aktif!</p>
            <p className="text-[11px] text-slate-300 leading-snug">
              Agar bilah Safari tersembunyi 100%, ketuk tombol <strong className="text-amber-300">Bagikan (Share)</strong> lalu pilih <strong className="text-amber-300">&quot;Tambahkan ke Layar Utama&quot;</strong>.
            </p>
          </div>
          <button
            onClick={() => setShowIosFullscreenHint(false)}
            className="text-slate-400 hover:text-slate-200 p-1 text-sm font-bold"
            aria-label="Tutup"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
