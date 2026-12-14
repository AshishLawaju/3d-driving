"use client";

import { useEffect } from "react";
import { game } from "./store";
import { setMuted, unlockAudio } from "./sound";

const MUTE_KEY = "portfolio-muted";

/**
 * Sound on/off preference: restores the saved choice, keeps the audio graph
 * and localStorage in step with `game.muted`, and handles the N key. Mounted
 * by the page shell (not the lazily loaded 3D scene), so the very first
 * N press or Sound click after Start is never lost.
 */
export function useSoundPrefs() {
  useEffect(() => {
    const saved = window.localStorage.getItem(MUTE_KEY) === "1";
    setMuted(saved);
    if (game.get().muted !== saved) game.set({ muted: saved });

    let prev = game.get().muted;
    const unsubscribe = game.subscribe(() => {
      const { muted } = game.get();
      if (muted === prev) return;
      prev = muted;
      setMuted(muted);
      window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    });
    const onKey = (e: KeyboardEvent) => {
      unlockAudio();
      if (e.code !== "KeyN" || e.repeat) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      game.set({ muted: !game.get().muted });
    };
    window.addEventListener("keydown", onKey);
    return () => {
      unsubscribe();
      window.removeEventListener("keydown", onKey);
    };
  }, []);
}
