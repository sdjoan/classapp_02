"use client";

import { useEffect, useState, useRef, useCallback } from "react";

// 슬라이드쇼 이미지 (자연/바다/풍경)
const IMAGES = [
  "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=80",
  "https://images.unsplash.com/photo-1518173946687-a4c8892bbd9f?w=1920&q=80",
  "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&q=80",
  "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1920&q=80",
  "https://images.unsplash.com/photo-1501854140801-50d01698950b?w=1920&q=80",
  "https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=1920&q=80",
  "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?w=1920&q=80",
  "https://images.unsplash.com/photo-1433086966358-54859d0ed716?w=1920&q=80",
  "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1920&q=80",
  "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1920&q=80",
];

type Mode = "class" | "break" | "ending";

function getMode(minutes: number): Mode {
  if (minutes >= 50) return "ending";
  if (minutes >= 40) return "break";
  return "class";
}

function minutesUntilNext(minutes: number): { label: string; remaining: number } {
  if (minutes < 40) return { label: "휴식까지", remaining: 40 - minutes };
  if (minutes < 50) return { label: "마무리까지", remaining: 50 - minutes };
  return { label: "다음 수업까지", remaining: 60 - minutes };
}

function playChime(type: "break" | "ending") {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();

    // break: 상행 화음 (C5-E5-G5-C6), ending: 하행 (G5-E5-C5)
    const notes =
      type === "break"
        ? [523, 659, 784, 1047]
        : [784, 659, 523, 392];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = freq;

      const t = ctx.currentTime + i * 0.22;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.28, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  } catch {
    // AudioContext 미지원 환경 무시
  }
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function BreakTimer() {
  const [now, setNow] = useState<Date | null>(null);
  const [mode, setMode] = useState<Mode>("class");
  const [imgIdx, setImgIdx] = useState(0);
  const [fadeIn, setFadeIn] = useState(true);
  const lastNotified = useRef<number>(-1);

  // 클라이언트에서만 시간 초기화
  useEffect(() => {
    setNow(new Date());
  }, []);

  // 1초 tick
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // 모드 변경 & 알림
  useEffect(() => {
    if (!now) return;
    const m = now.getMinutes();
    const newMode = getMode(m);
    setMode(newMode);

    if ((m === 40 || m === 50) && lastNotified.current !== m) {
      lastNotified.current = m;
      playChime(m === 40 ? "break" : "ending");

      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(m === 40 ? "☕ 휴식 시간입니다!" : "📚 수업 마무리 시간입니다!", {
          body: m === 40 ? "잠시 쉬어가세요." : "수업을 마무리해 주세요.",
          icon: "/favicon.ico",
        });
      }
    }
  }, [now]);

  // 브라우저 알림 권한 요청
  const requestNotification = useCallback(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    requestNotification();
  }, [requestNotification]);

  // 이미지 슬라이드쇼 (break 모드일 때만)
  useEffect(() => {
    if (mode !== "break") return;
    const id = setInterval(() => {
      setFadeIn(false);
      setTimeout(() => {
        setImgIdx((i) => (i + 1) % IMAGES.length);
        setFadeIn(true);
      }, 500);
    }, 8000);
    return () => clearInterval(id);
  }, [mode]);

  // 테스트용 수동 모드 전환
  const testMode = (m: Mode) => {
    setMode(m);
    if (m === "break") {
      setFadeIn(true);
      playChime("break");
    } else if (m === "ending") {
      playChime("ending");
    }
  };

  if (!now) return null;

  const h = now.getHours();
  const m = now.getMinutes();
  const s = now.getSeconds();
  const timeStr = `${pad(h)}:${pad(m)}:${pad(s)}`;
  const { label: countLabel, remaining } = minutesUntilNext(m);

  /* ── 수업 중 ─────────────────────────────────────────── */
  if (mode === "class") {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white select-none">
        <div className="flex flex-col items-center gap-6">
          <span className="text-sm font-medium tracking-widest text-slate-400 uppercase">
            수업 중
          </span>
          <div className="text-8xl md:text-9xl font-mono font-bold tracking-tight tabular-nums">
            {timeStr}
          </div>
          <div className="flex items-center gap-2 text-slate-300 text-lg">
            <span className="text-2xl">⏱</span>
            <span>
              {countLabel}{" "}
              <span className="font-bold text-white">{remaining}분</span>
            </span>
          </div>
          {/* 진행바 */}
          <div className="w-80 h-2 bg-slate-700 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-blue-500 rounded-full transition-all duration-1000"
              style={{ width: `${(m / 40) * 100}%` }}
            />
          </div>
        </div>
        <TestButtons onTest={testMode} />
      </div>
    );
  }

  /* ── 휴식 시간 ───────────────────────────────────────── */
  if (mode === "break") {
    return (
      <div className="min-h-screen relative flex flex-col items-center justify-end overflow-hidden select-none">
        {/* 배경 이미지 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={imgIdx}
          src={IMAGES[imgIdx]}
          alt="휴식 배경"
          className="absolute inset-0 w-full h-full object-cover"
          style={{
            opacity: fadeIn ? 1 : 0,
            transition: "opacity 0.6s ease-in-out",
          }}
        />
        {/* 그라디언트 오버레이 */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* 하단 정보 */}
        <div className="relative z-10 flex flex-col items-center gap-3 pb-16 text-white">
          <span className="text-4xl">☕</span>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight drop-shadow-lg">
            휴식 시간
          </h1>
          <div className="text-3xl md:text-4xl font-mono tabular-nums drop-shadow">
            {timeStr}
          </div>
          <div className="text-slate-200 text-lg">
            마무리까지{" "}
            <span className="font-bold text-white">{minutesUntilNext(m).remaining}분</span>
          </div>
          {/* 이미지 도트 */}
          <div className="flex gap-2 mt-2">
            {IMAGES.map((_, i) => (
              <button
                key={i}
                onClick={() => { setImgIdx(i); setFadeIn(true); }}
                className={`w-2 h-2 rounded-full transition-all ${
                  i === imgIdx ? "bg-white w-4" : "bg-white/50"
                }`}
              />
            ))}
          </div>
        </div>
        <TestButtons onTest={testMode} />
      </div>
    );
  }

  /* ── 수업 마무리 ─────────────────────────────────────── */
  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 flex flex-col items-center justify-center text-white select-none">
      <div className="flex flex-col items-center gap-6">
        <span className="text-6xl animate-bounce">📚</span>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight drop-shadow">
          수업 마무리
        </h1>
        <div className="text-7xl md:text-8xl font-mono font-bold tabular-nums drop-shadow-lg">
          {timeStr}
        </div>
        <div className="text-white/80 text-lg">
          다음 수업까지{" "}
          <span className="font-bold text-white">{minutesUntilNext(m).remaining}분</span>
        </div>
        <div className="w-80 h-2 bg-white/30 rounded-full overflow-hidden mt-2">
          <div
            className="h-full bg-white rounded-full transition-all duration-1000"
            style={{ width: `${((m - 50) / 10) * 100}%` }}
          />
        </div>
      </div>
      <TestButtons onTest={testMode} />
    </div>
  );
}

/* 테스트 버튼 (화면 우하단) */
function TestButtons({ onTest }: { onTest: (m: Mode) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2 z-50">
      {open && (
        <div className="flex flex-col gap-1">
          {(["class", "break", "ending"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => { onTest(m); setOpen(false); }}
              className="px-3 py-1.5 bg-black/60 backdrop-blur text-white text-xs rounded-lg hover:bg-black/80 transition"
            >
              {m === "class" ? "수업 중" : m === "break" ? "☕ 휴식" : "📚 마무리"} 테스트
            </button>
          ))}
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-9 h-9 bg-black/40 backdrop-blur text-white text-lg rounded-full hover:bg-black/60 transition"
        title="테스트"
      >
        ⚙
      </button>
    </div>
  );
}
