"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { Vector3, type Group, type Mesh, type MeshStandardMaterial } from "three";
import { GALLERY_FIRING, GALLERY_TARGETS, GALLERY_X, stopById } from "./layout";
import { aimTargets, shotHitHandlers } from "./Blaster";
import { COUNTDOWN_MS, GALLERY_ROUND_MS, mini, miniCommands, saveGalleryScore } from "./minigames";
import { Bob, Label, Pad, SignMaterial } from "./Stops";
import { actors, commands, game } from "./store";
import { playBeep, playFanfare, playHit } from "./sound";
import { palette } from "./palette";

const DISC_Y = 1.35;
const DOWN = Math.PI / 2; // folded flat, tipped away from the shooter
const RED = "#d2463c";
const GOLD = "#e3a72f";
const MAX_UP = 3;
const AIM_POINTS = GALLERY_TARGETS.map(([x, z]) => new Vector3(x, DISC_Y, z));

type T = { up: boolean; until: number; gold: boolean; angle: number; spin: number };

/** Shooting gallery: pop-up bullseyes, 30-second rounds, score + combo. */
export function Gallery() {
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const hinges = useRef<(Group | null)[]>([]);
  const outer = useRef<(Mesh | null)[]>([]);
  const targets = useRef<T[]>(GALLERY_TARGETS.map(() => ({ up: false, until: 0, gold: false, angle: DOWN, spin: 0 })));
  const run = useRef({ nextPop: 0, lastBeep: 4, lastShot: 0, score: 0, combo: 0, hits: 0, shots: 0 });

  // Hit callbacks are attached lazily (see useFrame): the physics bodies are
  // created by @react-three/rapier after this component's own effects run.
  const registered = useRef(new Set<number>());
  useEffect(() => {
    const handles = registered.current;
    return () => {
      GALLERY_TARGETS.forEach((_, i) => aimTargets.delete(`gallery-${i}`));
      handles.forEach((h) => shotHitHandlers.delete(h));
      handles.clear();
    };
  }, []);

  const onHit = (i: number) => {
    const t = targets.current[i];
    if (!t.up || mini.get().gallery.phase !== "running") return;
    const r = run.current;
    r.combo += 1;
    r.hits += 1;
    r.score += (t.gold ? 25 : 10) + Math.min(r.combo - 1, 10) * 2;
    t.up = false;
    t.spin = 1;
    playHit(t.gold, r.combo);
    mini.setGallery({ score: r.score, combo: r.combo, hits: r.hits });
  };

  useFrame((_, rawDt) => {
    // Real elapsed time (lightly capped): pop-up timings are in wall-clock ms,
    // so the flip animation must keep pace even at low frame rates.
    const dt = Math.min(rawDt, 0.25);
    const now = performance.now();
    const g = mini.get().gallery;
    const r = run.current;

    bodies.current.forEach((rb, i) => {
      if (rb && !registered.current.has(rb.handle)) {
        registered.current.add(rb.handle);
        shotHitHandlers.set(rb.handle, () => onHit(i));
      }
    });

    // --- start request from the panel
    // Wait while a menu jump is still pending: Rig would put us back in the car.
    if (miniCommands.startGallery && !commands.teleportTo && !commands.placeCarAt) {
      miniCommands.startGallery = false;
      if (game.get().mode === "car") {
        // hop out at the firing line, facing the targets
        actors.exitAt = { x: GALLERY_FIRING[0], z: GALLERY_FIRING[1], yaw: Math.PI / 2 };
        game.set({ mode: "foot", nearCar: false });
      }
      run.current = { nextPop: 0.4, lastBeep: 4, lastShot: actors.lastShot, score: 0, combo: 0, hits: 0, shots: 0 };
      targets.current.forEach((t) => (t.up = false));
      mini.setGallery({ phase: "countdown", goAt: now + COUNTDOWN_MS, endsAt: now + COUNTDOWN_MS + GALLERY_ROUND_MS, score: 0, combo: 0, hits: 0, shots: 0, newBest: false });
      return;
    }

    // --- abandon if the player drives off or wanders away
    if (g.phase === "countdown" || g.phase === "running") {
      // grace period: the character only appears a frame or two after hopping out
      const settled = now - (g.goAt - COUNTDOWN_MS) > 1000;
      const p = actors.person?.translation();
      const away = p ? Math.hypot(p.x - GALLERY_FIRING[0], p.z - GALLERY_FIRING[1]) > 16 : settled;
      if ((settled && game.get().mode !== "foot") || away) {
        targets.current.forEach((t) => (t.up = false));
        mini.setGallery({ phase: "idle" });
      }
    }

    if (g.phase === "countdown") {
      const left = Math.ceil((g.goAt - now) / 1000);
      if (left < r.lastBeep && left > 0) {
        r.lastBeep = left;
        playBeep(false);
      }
      if (now >= g.goAt) {
        playBeep(true);
        r.lastShot = actors.lastShot;
        mini.setGallery({ phase: "running" });
      }
    }

    if (g.phase === "running") {
      // count shots for accuracy
      if (actors.lastShot !== r.lastShot) {
        r.lastShot = actors.lastShot;
        r.shots += 1;
        mini.setGallery({ shots: r.shots });
      }
      const progress = Math.min(1, (now - g.goAt) / GALLERY_ROUND_MS);
      // targets that time out unhit break the combo
      targets.current.forEach((t) => {
        if (t.up && now > t.until) {
          t.up = false;
          if (r.combo) {
            r.combo = 0;
            mini.setGallery({ combo: 0 });
          }
        }
      });
      r.nextPop -= dt;
      const upCount = targets.current.filter((t) => t.up).length;
      if (r.nextPop <= 0 && upCount < MAX_UP) {
        const down = targets.current.map((t, i) => (t.up || t.angle < DOWN - 0.1 ? -1 : i)).filter((i) => i >= 0);
        if (down.length) {
          const t = targets.current[down[Math.floor(Math.random() * down.length)]];
          t.up = true;
          t.gold = Math.random() < 0.15;
          t.until = now + (1900 - 700 * progress) * (t.gold ? 0.7 : 1);
        }
        r.nextPop = (0.9 - 0.35 * progress) * (0.8 + Math.random() * 0.4);
      }
      if (now >= g.endsAt) {
        targets.current.forEach((t) => (t.up = false));
        mini.setGallery({ phase: "finished", score: r.score, hits: r.hits, shots: r.shots });
        const best = saveGalleryScore(r.score);
        playFanfare(best || r.score >= 150);
      }
    }

    // --- animate hinges and move colliders with them
    targets.current.forEach((t, i) => {
      const target = t.up ? 0 : DOWN;
      t.angle += Math.max(-dt * 9, Math.min(dt * 6, target - t.angle));
      t.spin = Math.max(0, t.spin - dt * 2.5);
      const h = hinges.current[i];
      if (h) {
        h.rotation.z = t.angle;
        h.rotation.x = t.spin * Math.PI * 2;
      }
      const m = outer.current[i];
      if (m) (m.material as MeshStandardMaterial).color.set(t.gold ? GOLD : RED);
      const [tx, tz] = GALLERY_TARGETS[i];
      if (t.up && t.angle < 0.35) aimTargets.set(`gallery-${i}`, AIM_POINTS[i]);
      else aimTargets.delete(`gallery-${i}`);
      const rb = bodies.current[i];
      if (rb) {
        const [x, z] = [tx, tz];
        // only hittable while standing up
        rb.setNextKinematicTranslation({ x, y: t.up && t.angle < 0.35 ? DISC_Y : -5, z });
      }
    });
  });

  const stop = stopById("gallery");
  const zs = GALLERY_TARGETS.map((t) => t[1]);
  const zMid = (Math.min(...zs) + Math.max(...zs)) / 2;
  const span = Math.max(...zs) - Math.min(...zs) + 3;

  return (
    <group>
      {/* backstop wall */}
      <RigidBody type="fixed" colliders={false} position={[GALLERY_X - 1.6, 0, zMid]}>
        <CuboidCollider args={[0.25, 1.6, span / 2]} position={[0, 1.6, 0]} />
        <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.5, 3.2, span]} />
          <meshStandardMaterial color={palette.wood} flatShading />
        </mesh>
        <mesh position={[0.27, 2.9, 0]}>
          <boxGeometry args={[0.05, 0.25, span]} />
          <meshStandardMaterial color={palette.terracotta} />
        </mesh>
      </RigidBody>
      <group position={[GALLERY_X - 1.2, 4.2, zMid]} rotation={[0, Math.PI / 2, 0]}>
        <Bob offset={2.3}>
          <mesh>
            <boxGeometry args={[6.2, 1.2, 0.12]} />
            <SignMaterial color={palette.teal} />
          </mesh>
          <group position={[0, 0, 0.07]}>
            <Label text="SHOOTING GALLERY" size={0.48} color={palette.cream} />
          </group>
        </Bob>
      </group>

      {GALLERY_TARGETS.map(([x, z], i) => (
        <group key={i}>
          {/* post + base (always there) */}
          <mesh position={[x - 0.1, 0.35, z]} castShadow>
            <boxGeometry args={[0.5, 0.7, 0.9]} />
            <meshStandardMaterial color={palette.ink} flatShading />
          </mesh>
          {/* hinge at the base: the board folds back (toward -x) when down */}
          <group position={[x - 0.1, 0.7, z]} ref={(g) => void (hinges.current[i] = g)} rotation={[0, 0, DOWN]}>
            <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[0.08, 0.6, 0.12]} />
              <meshStandardMaterial color={palette.ink} />
            </mesh>
            <group position={[0.05, DISC_Y - 0.7, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <mesh ref={(m) => void (outer.current[i] = m)} castShadow>
                <cylinderGeometry args={[0.6, 0.6, 0.08, 20]} />
                <meshStandardMaterial color={RED} />
              </mesh>
              <mesh position={[0, 0.01, 0]}>
                <cylinderGeometry args={[0.44, 0.44, 0.08, 20]} />
                <meshStandardMaterial color={palette.cream} />
              </mesh>
              <mesh position={[0, 0.02, 0]}>
                <cylinderGeometry args={[0.28, 0.28, 0.08, 20]} />
                <meshStandardMaterial color={RED} />
              </mesh>
              <mesh position={[0, 0.03, 0]}>
                <cylinderGeometry args={[0.12, 0.12, 0.08, 16]} />
                <meshStandardMaterial color={palette.cream} />
              </mesh>
            </group>
          </group>
          {/* invisible hit box, parked underground while the target is down */}
          <RigidBody
            type="kinematicPosition"
            colliders={false}
            position={[x, -5, z]}
            ref={(rb) => void (bodies.current[i] = rb)}
          >
            <CuboidCollider args={[0.08, 0.6, 0.6]} />
          </RigidBody>
        </group>
      ))}

      {/* firing line */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[GALLERY_FIRING[0] - 2, 0.045, zMid]}>
        <planeGeometry args={[0.3, span]} />
        <meshStandardMaterial color={palette.cream} />
      </mesh>
      {stop && <Pad x={stop.triggers[0][0]} z={stop.triggers[0][1]} id="gallery" r={2} />}
    </group>
  );
}
