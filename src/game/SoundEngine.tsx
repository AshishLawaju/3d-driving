"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { actors, game, input } from "./store";
import {
  playChime,
  playDoor,
  playJump,
  playShot,
  playStep,
  suspendAudio,
  unlockAudio,
  updateEngine,
  updateSkid,
} from "./sound";


/**
 * Drives the synthesized sound kit from game state: engine and tyre screech
 * every frame, plus one-shot sounds for shots, doors and opening a stop.
 * Audio starts on the first click/tap/key press (browser autoplay rules).
 * N toggles sound; the choice is remembered.
 */
export function SoundEngine() {
  const lastShot = useRef(actors.lastShot);
  const step = useRef({ clock: 0, airborne: false });

  useEffect(() => {
    // Mute preference + N key live in useSoundPrefs (page shell).
    const unlock = () => unlockAudio();
    const onVisibility = () => suspendAudio(document.hidden);

    // One-shots on state changes, and keep the audio graph in step with `muted`.
    let prev = game.get();
    const unsubscribe = game.subscribe(() => {
      const s = game.get();
      if (s.mode !== prev.mode) playDoor();
      if (s.open && s.open !== prev.open) playChime();
      prev = s;
    });

    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsubscribe();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", onVisibility);
      updateEngine(false, 0, 0);
      updateSkid(0);
    };
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const { started, mode, open, menuOpen } = game.get();
    const driving = started && mode === "car";
    updateEngine(driving, actors.carSpeed, open || menuOpen ? 0 : actors.carThrottle);
    updateSkid(driving ? actors.carSlip : 0);
    // footsteps + jump on foot
    const person = mode === "foot" ? actors.person : null;
    if (person && started) {
      const v = person.linvel();
      const flat = Math.hypot(v.x, v.z);
      const st = step.current;
      if (!st.airborne && v.y > 3.5) {
        st.airborne = true;
        playJump();
      } else if (st.airborne && Math.abs(v.y) < 0.3) {
        st.airborne = false;
        playStep(true); // landing
      }
      if (!st.airborne && flat > 1) {
        st.clock -= dt;
        if (st.clock <= 0) {
          const run = input.run || flat > 5.5;
          st.clock = run ? 0.27 : 0.4;
          playStep(run);
        }
      } else st.clock = 0.05;
    }
    if (actors.lastShot !== lastShot.current) {
      lastShot.current = actors.lastShot;
      if (mode === "foot") playShot();
    }
  });

  return null;
}
