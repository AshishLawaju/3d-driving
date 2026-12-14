/**
 * Paint jobs for the toy blaster. A random one is picked every time the
 * player steps out of the car, so each walk gets a fresh-looking gun.
 */
export type GunSkin = {
  name: string;
  /** Main receiver shell. */
  body: string;
  /** Top cover, stock and barrel shroud. */
  accent: string;
  /** Grip, trigger, sights and other small dark parts. */
  trim: string;
  /** Energy cell, side strip and muzzle glow. */
  glow: string;
};

export const GUN_SKINS: GunSkin[] = [
  { name: "Seafoam", body: "#fbf6ee", accent: "#1f5e5b", trim: "#1e2422", glow: "#7af5e4" },
  { name: "Ember", body: "#2b2f36", accent: "#d2693c", trim: "#14171b", glow: "#ffb347" },
  { name: "Bubblegum", body: "#f7c6dc", accent: "#b45f7d", trim: "#3a2430", glow: "#ff7ad9" },
  { name: "Lime", body: "#e9f5c9", accent: "#4f8a2e", trim: "#1f2a17", glow: "#b6ff5c" },
  { name: "Royal", body: "#2c3e8f", accent: "#e3a72f", trim: "#141a3a", glow: "#ffe066" },
  { name: "Grape", body: "#5b3a8c", accent: "#f4ebdd", trim: "#21152f", glow: "#c38bff" },
  { name: "Arctic", body: "#e6f1f7", accent: "#5aa6b2", trim: "#24323a", glow: "#7fd8ff" },
  { name: "Cherry", body: "#c83a3a", accent: "#fbf6ee", trim: "#2a1414", glow: "#ff6b6b" },
];

/** Random skin index; pass `avoid` so a re-roll never repeats the current one. */
export function randomSkin(avoid = -1): number {
  if (GUN_SKINS.length < 2) return 0;
  let i = avoid;
  while (i === avoid) i = Math.floor(Math.random() * GUN_SKINS.length);
  return i;
}

/** Bright pellet colours: every shot picks one at random. */
export const PELLET_COLORS = ["#ffd27a", "#7af5e4", "#ff7ad9", "#b6ff5c", "#7fd8ff", "#ff6b6b", "#c38bff", "#ffb347"];
