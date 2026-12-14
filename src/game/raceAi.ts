import { trackCurvature, trackTurn } from "./layout";

/**
 * Computer-driver model: a speed plan from the route's curvature (corner speed
 * is sqrt(grip x radius), and the car must be able to brake down to it in time),
 * plus a racing line (swing wide before a bend, clip the apex). The player's car
 * tops out at 13 and accelerates at 7.5, so these numbers are fractions of that.
 */
export type Difficulty = "easy" | "medium" | "hard";
export const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

export type AiTuning = {
  /** Straight-line top speed. */
  vmax: number;
  /** Sideways acceleration the car can hold through a bend (corner speed = sqrt(grip / curvature)). */
  grip: number;
  accel: number;
  /** Braking the speed plan allows for. */
  brake: number;
  /** 0..1: how much of the racing line is used. */
  line: number;
  /** Max lateral speed when changing line. */
  steer: number;
  /** Rubber-banding: units behind (+) / ahead (-) of the player before it starts, and its strength. */
  bandBehind: number;
  bandAhead: number;
  speedUp: number;
  slowDown: number;
  /** Mistakes: average seconds between wide/slow moments (0 = never). */
  mistakeEvery: number;
};

export const AI_TUNING: Record<Difficulty, AiTuning> = {
  easy: { vmax: 11.2, grip: 12.5, accel: 5, brake: 10, line: 0.3, steer: 1.0, bandBehind: 50, bandAhead: 20, speedUp: 0.1, slowDown: 0.2, mistakeEvery: 7 },
  medium: { vmax: 12.6, grip: 22, accel: 7, brake: 17, line: 0.8, steer: 1.6, bandBehind: 35, bandAhead: 25, speedUp: 0.06, slowDown: 0.08, mistakeEvery: 0 },
  hard: { vmax: 12.9, grip: 27, accel: 7.5, brake: 20, line: 1, steer: 2.2, bandBehind: Infinity, bandAhead: Infinity, speedUp: 0, slowDown: 0, mistakeEvery: 0 },
};

/** Per-car pace spread so the three computers aren't identical. */
export const AI_PACE = [0.975, 1, 0.99];

/** The fastest speed allowed at `progress`, given the bends ahead and the braking available. */
export function plannedSpeed(progress: number, t: AiTuning, pace = 1) {
  let v = t.vmax * pace;
  const g = t.grip * pace * pace;
  for (let s = 0; s <= 60; s += 3) {
    const k = trackCurvature(progress + s);
    const corner = Math.max(5, Math.sqrt(g / Math.max(k, 1e-3)));
    // from here we must be at `corner` after s units of braking
    const allowed = Math.sqrt(corner * corner + 2 * t.brake * s);
    if (allowed < v) v = allowed;
  }
  return v;
}

/**
 * Preferred lateral offset (positive toward the (dz, -dx) side): wide on the way
 * into a bend, on the inside at the apex, drifting back out on exit.
 */
export function lineOffset(progress: number, t: AiTuning, maxOff: number) {
  const now = trackTurn(progress + 1);
  if (Math.abs(now) > 0.09) return Math.sign(now) * maxOff * t.line; // apex: toward the centre
  let ahead = 0;
  for (let s = 6; s <= 22; s += 4) {
    const k = trackTurn(progress + s);
    if (Math.abs(k) > Math.abs(ahead)) ahead = k;
  }
  if (Math.abs(ahead) > 0.09) return -Math.sign(ahead) * maxOff * t.line; // entry: swing outside
  return 0;
}
