"use client";

import { useSyncExternalStore } from "react";
import type { RapierRigidBody } from "@react-three/rapier";
import type { Object3D } from "three";
import { randomSkin } from "./gunSkins";

/** Tiny UI store shared by the DOM overlay and the 3D scene. */
export type GameState = {
  started: boolean;
  /** Stop the car is currently parked at, if any. */
  nearby: string | null;
  /** Stop whose panel is open, if any. */
  open: string | null;
  menuOpen: boolean;
  /** Driving the car, or walking around on foot. */
  mode: "car" | "foot";
  /** On foot and close enough to the car to get back in. */
  nearCar: boolean;
  /** Bumped on reset to put the knocked-over targets back. */
  targetsVersion: number;
  /** Mouse is captured (pointer lock) for GTA-style mouse look. */
  mouseLook: boolean;
  /** Index into GUN_SKINS: re-rolled every time the player steps out of the car. */
  gunSkin: number;
  /** Sound off (N key / HUD button). Remembered in localStorage. */
  muted: boolean;
};

const initial: GameState = {
  started: false,
  nearby: null,
  open: null,
  menuOpen: false,
  mode: "car",
  nearCar: false,
  targetsVersion: 0,
  mouseLook: false,
  gunSkin: randomSkin(),
  muted: false,
};
let state = initial;
const listeners = new Set<() => void>();

export const game = {
  get: () => state,
  set(patch: Partial<GameState>) {
    const next = { ...state, ...patch };
    if ((Object.keys(next) as (keyof GameState)[]).every((k) => next[k] === state[k])) return;
    state = next;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useGame<T>(select: (s: GameState) => T): T {
  return useSyncExternalStore(
    game.subscribe,
    () => select(state),
    () => select(initial),
  );
}

/** Driving input, written by keyboard + touch buttons, read every frame by the car. */
export const input = {
  forward: false,
  back: false,
  left: false,
  right: false,
  brake: false,
  /** Shift: run (on foot). */
  run: false,
  /** Held to shoot (on foot only). */
  fire: false,
};

/** Touch joystick, each axis -1..1: x right, y forward. Zero when released. */
export const stick = { x: 0, y: 0 };

const clamp1 = (v: number) => Math.min(1, Math.max(-1, v));

/** Walking: keys and stick combined. `turn` is positive to the left. */
export function walkAxes() {
  return {
    throttle: clamp1(Number(input.forward) - Number(input.back) + stick.y),
    turn: clamp1(Number(input.left) - Number(input.right) - stick.x),
  };
}

/**
 * Driving: the stick is gas and wheel in one. How far it is pushed sets the
 * speed, so holding it sideways still drives through the bend; only pulling it
 * clearly down brakes and reverses.
 */
export function driveAxes() {
  const push = Math.min(1, Math.hypot(stick.x, stick.y));
  const gas = stick.y < -0.5 * push ? -push : push;
  return {
    throttle: clamp1(Number(input.forward) - Number(input.back) + gas),
    steer: clamp1(Number(input.left) - Number(input.right) - stick.x),
  };
}

export function clearInput() {
  stick.x = stick.y = 0;
  input.forward = input.back = input.left = input.right = input.brake = input.run = input.fire = false;
}

/** One-shot commands for the car, consumed inside the frame loop. */
export const commands: {
  teleportTo: string | null;
  reset: boolean;
  toggleVehicle: boolean;
  /** Put the car at an exact spot (race grid). */
  placeCarAt: { pos: [number, number]; yaw: number } | null;
} = {
  placeCarAt: null,
  teleportTo: null,
  reset: false,
  toggleVehicle: false,
};

/** Live physics bodies, registered by the Car and Person components. */
export const actors: {
  car: RapierRigidBody | null;
  person: RapierRigidBody | null;
  /** Person's facing (car convention: 0 = facing -z). */
  personYaw: number;
  /** Blaster barrel tip, for spawning shots. */
  muzzle: Object3D | null;
  /** performance.now() of the last shot, for recoil. */
  lastShot: number;
  /** Where the person appears when getting out of the car. */
  exitAt: { x: number; z: number; yaw: number };
  /** Car telemetry for sound and effects: forward speed, throttle (-1..1), sideways slip speed. */
  carSpeed: number;
  carThrottle: number;
  carSlip: number;
  /** In a race and off the asphalt (on grass). */
  carOffTrack: boolean;
} = {
  car: null,
  person: null,
  carSpeed: 0,
  carThrottle: 0,
  carSlip: 0,
  carOffTrack: false,
  personYaw: 0,
  muzzle: null,
  lastShot: 0,
  exitAt: { x: 0, z: 10, yaw: 0 },
};

export function openStop(id: string) {
  game.set({ open: id, menuOpen: false });
  clearInput();
}

export function jumpTo(id: string) {
  commands.teleportTo = id;
  openStop(id);
}

/**
 * Mouse look (GTA-style). `yaw` is the camera's world heading (0 = looking
 * toward -z), `pitch` how far it looks down (negative = looking up at the sky,
 * signs, temple). `active` = pointer is locked. `touch` = playing by touch,
 * `dragging` = a finger is turning the view right now.
 */
export const look = { yaw: 0, pitch: 0.42, active: false, touch: false, dragging: false, lastMove: 0 };

/** The player aims with the view (mouse captured, or touch) rather than turning with A/D. */
export const freeLook = () => look.active || look.touch;

/** Turn the view by a pointer movement; `speed` is radians per pixel. */
export function turnView(dx: number, dy: number, speed: number) {
  look.yaw -= dx * speed;
  look.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, look.pitch + dy * speed));
  look.lastMove = performance.now();
}

export const PITCH_MIN = -0.6;
export const PITCH_MAX = 1.1;

/** Smallest signed difference between two angles. */
export function angleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
