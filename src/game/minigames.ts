"use client";

import { useSyncExternalStore } from "react";
import { MAX_RACE_LAPS, RACE_LAPS } from "./layout";
import type { Difficulty } from "./raceAi";

/**
 * State for the two mini-games (race and shooting gallery). Kept apart from
 * the main game store: it changes often while a game runs, and only the
 * mini-game HUD listens to it.
 */

export type RacePhase = "idle" | "countdown" | "running" | "finished";
export type GalleryPhase = "idle" | "countdown" | "running" | "finished";

export type MiniState = {
  race: {
    phase: RacePhase;
    /** performance.now() when the lights go green. */
    goAt: number;
    /** Completed laps for the player (shown as lap + 1 while racing). */
    lap: number;
    laps: number;
    difficulty: Difficulty;
    /** 1-based place among the player and the computer cars. */
    position: number;
    racers: number;
    /** Finishing time in ms, once finished. */
    time: number;
    best: number | null;
    newBest: boolean;
    /** Checkpoints passed on the current lap, and gates per lap (finish line excluded). */
    cp: number;
    cpTotal: number;
    /** Label of the next gate ("Finish" once all are passed). */
    nextLabel: string;
    /** Profile card for the gate just passed (first lap only). */
    card: { id: number; title: string; line: string } | null;
    /** performance.now() while the race is paused (a profile panel is open). */
    pausedAt: number | null;
  };
  gallery: {
    phase: GalleryPhase;
    goAt: number;
    endsAt: number;
    score: number;
    combo: number;
    hits: number;
    shots: number;
    best: number | null;
    newBest: boolean;
  };
};

export const COUNTDOWN_MS = 3000;
export const GALLERY_ROUND_MS = 30000;
const RACE_BEST_KEY = "portfolio-race-best-ms";
const RACE_LAPS_KEY = "portfolio-race-laps";
const RACE_DIFF_KEY = "portfolio-race-difficulty";
const bestKey = (laps: number, diff: Difficulty) => `${RACE_BEST_KEY}-${laps}-${diff}`;
const GALLERY_BEST_KEY = "portfolio-gallery-best";

const initial: MiniState = {
  race: {
    phase: "idle",
    goAt: 0,
    lap: 0,
    laps: RACE_LAPS,
    difficulty: "medium",
    position: 1,
    racers: 4,
    time: 0,
    best: null,
    newBest: false,
    cp: 0,
    cpTotal: 0,
    nextLabel: "",
    card: null,
    pausedAt: null,
  },
  gallery: { phase: "idle", goAt: 0, endsAt: 0, score: 0, combo: 0, hits: 0, shots: 0, best: null, newBest: false },
};

let state = initial;
const listeners = new Set<() => void>();

function readBest(key: string): number | null {
  if (typeof window === "undefined") return null;
  const v = Number(window.localStorage.getItem(key));
  return Number.isFinite(v) && v > 0 ? v : null;
}

export const mini = {
  get: () => state,
  setRace(patch: Partial<MiniState["race"]>) {
    state = { ...state, race: { ...state.race, ...patch } };
    listeners.forEach((l) => l());
  },
  setGallery(patch: Partial<MiniState["gallery"]>) {
    state = { ...state, gallery: { ...state.gallery, ...patch } };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export function useMini<T>(select: (s: MiniState) => T): T {
  return useSyncExternalStore(
    mini.subscribe,
    () => select(state),
    () => select(initial),
  );
}

/**
 * One-shot requests from the UI, consumed every frame by the race and gallery
 * directors inside the 3D scene (same pattern as `commands` in store.ts).
 */
export const miniCommands = { startRace: false, startGallery: false };

export const clampLaps = (n: number) => (Number.isFinite(n) ? Math.max(1, Math.min(MAX_RACE_LAPS, Math.round(n))) : RACE_LAPS);

/** Choose the number of laps (1-100): remembered, and swaps in that lap count's best time. */
export function setRaceLaps(n: number) {
  const laps = clampLaps(n);
  window.localStorage.setItem(RACE_LAPS_KEY, String(laps));
  mini.setRace({ laps, best: readBest(bestKey(laps, state.race.difficulty)) });
}

/** Choose the computer drivers' level: remembered, and swaps in that level's best time. */
export function setRaceDifficulty(difficulty: Difficulty) {
  window.localStorage.setItem(RACE_DIFF_KEY, difficulty);
  mini.setRace({ difficulty, best: readBest(bestKey(state.race.laps, difficulty)) });
}

export function requestRace(laps: number, difficulty: Difficulty) {
  setRaceLaps(laps);
  setRaceDifficulty(difficulty);
  miniCommands.startRace = true;
}
export function requestGallery() {
  miniCommands.startGallery = true;
}

export function loadBests() {
  const saved = Number(window.localStorage.getItem(RACE_LAPS_KEY));
  const laps = saved ? clampLaps(saved) : RACE_LAPS;
  const savedDiff = window.localStorage.getItem(RACE_DIFF_KEY);
  const difficulty: Difficulty = savedDiff === "easy" || savedDiff === "hard" ? savedDiff : "medium";
  mini.setRace({ laps, difficulty, best: readBest(bestKey(laps, difficulty)) });
  mini.setGallery({ best: readBest(GALLERY_BEST_KEY) });
}

/** Record a race time; returns true if it's a new best (lower is better). */
export function saveRaceTime(ms: number) {
  const best = state.race.best;
  const isBest = best === null || ms < best;
  if (isBest) window.localStorage.setItem(bestKey(state.race.laps, state.race.difficulty), String(Math.round(ms)));
  mini.setRace({ time: ms, best: isBest ? ms : best, newBest: isBest });
  return isBest;
}

/** Record a gallery score; returns true if it's a new best (higher is better). */
export function saveGalleryScore(score: number) {
  const best = state.gallery.best;
  const isBest = score > 0 && (best === null || score > best);
  if (isBest) window.localStorage.setItem(GALLERY_BEST_KEY, String(score));
  mini.setGallery({ best: isBest ? score : best, newBest: isBest });
  return isBest;
}

export function formatTime(ms: number) {
  const s = Math.max(0, ms) / 1000;
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest.toFixed(1).padStart(4, "0")}`;
}

/** True while player input must be held (race countdown). */
export function raceLocked() {
  return state.race.phase === "countdown";
}

/**
 * Live pointer to the next checkpoint, written by the race director every
 * frame and read by the HUD arrow (kept out of `mini` so it doesn't re-render React).
 * `angle` is radians clockwise from straight ahead.
 */
export const raceNav = { active: false, angle: 0, dist: 0 };
