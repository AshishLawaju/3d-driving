"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import { Vector3, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { actors, freeLook, game, input } from "./store";
import { PELLET_COLORS } from "./gunSkins";

const MAX_SHOTS = 24;
const MAX_SPARKS = 12;
const SPEED = 45;
const LIFE = 1.1;
const FIRE_INTERVAL = 0.16;
const PUSH = 1.6;
const SPARK_LIFE = 0.28;
const FLASH_MS = 70;
/** Colour of the most recent shot, for the muzzle flash. */
let lastColor = 0;

type Shot = { alive: boolean; pos: Vector3; dir: Vector3; age: number; color: number };
type Spark = { alive: boolean; pos: Vector3; age: number; color: number };

const tmp = new Vector3();
const camDir = new Vector3();
const aimPoint = new Vector3();
const AIM_RANGE = 80;

/**
 * Rigid-body handle -> callback, for things that react to being shot (the
 * shooting-gallery targets register here).
 */
export const shotHitHandlers = new Map<number, (point: Vector3) => void>();

/** World positions shots may snap to (aim assist), e.g. raised gallery targets. */
export const aimTargets = new Map<string, Vector3>();

// Object pools live at module scope: they are mutated every frame, which React
// state/memo values must not be. There is only ever one Blaster mounted.
const shots: Shot[] = Array.from({ length: MAX_SHOTS }, () => ({
  alive: false,
  pos: new Vector3(),
  dir: new Vector3(),
  age: 0,
  color: 0,
}));
const sparks: Spark[] = Array.from({ length: MAX_SPARKS }, () => ({ alive: false, pos: new Vector3(), age: 0, color: 0 }));

/**
 * On-foot blaster: fires glowing pellets from the muzzle in the facing
 * direction. Each pellet ray-casts ahead every frame; hits on dynamic bodies
 * (cans, crates) give them a shove, and every hit leaves a little spark.
 */
export function Blaster() {
  const { world, rapier } = useRapier();
  const shotMeshes = useRef<(Group | null)[]>([]);
  const sparkMeshes = useRef<(Mesh | null)[]>([]);
  const cooldown = useRef(0);
  const nextSpark = useRef(0);

  // Clear leftover pellets/sparks if the scene remounts.
  useEffect(() => {
    shots.forEach((s) => (s.alive = false));
    sparks.forEach((s) => (s.alive = false));
  }, []);

  const flash = useRef<Mesh>(null);

  const addSpark = (p: Vector3, color: number) => {
    const s = sparks[nextSpark.current];
    nextSpark.current = (nextSpark.current + 1) % MAX_SPARKS;
    s.alive = true;
    s.pos.copy(p);
    s.age = 0;
    s.color = color;
  };

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    cooldown.current -= dt;

    // Fire
    const { mode, open, menuOpen, started } = game.get();
    const canFire = started && mode === "foot" && !open && !menuOpen && actors.muzzle;
    if (canFire && input.fire && cooldown.current <= 0) {
      const shot = shots.find((s) => !s.alive);
      if (shot) {
        actors.muzzle!.getWorldPosition(shot.pos);
        // Aim at whatever is under the screen-centre crosshair.
        const cam = state.camera;
        cam.getWorldDirection(camDir);
        const camRay = new rapier.Ray(cam.position, camDir);
        const camHit = world.castRay(camRay, AIM_RANGE, true, undefined, undefined, undefined, actors.person ?? undefined);
        aimPoint.copy(camDir).multiplyScalar(camHit ? camHit.timeOfImpact : AIM_RANGE).add(cam.position);
        shot.dir.copy(aimPoint).sub(shot.pos).normalize();
        // Never shoot backwards (target between camera and player): fall back to facing.
        const fx = -Math.sin(actors.personYaw);
        const fz = -Math.cos(actors.personYaw);
        if (shot.dir.x * fx + shot.dir.z * fz < 0.2) shot.dir.set(fx, 0, fz);
        // Without mouse look the camera tilts down, so the screen centre is the
        // ground: shoot level in the facing direction instead.
        if (!freeLook()) shot.dir.set(fx, 0, fz);
        // Aim assist: snap to the nearest raised target within ~12° of the shot.
        let bestCos = Math.cos(0.21);
        let snap: Vector3 | null = null;
        aimTargets.forEach((p) => {
          tmp.copy(p).sub(shot.pos);
          const dist = tmp.length();
          if (dist > 30) return;
          const flat = Math.hypot(tmp.x, tmp.z);
          const c = (tmp.x * shot.dir.x + tmp.z * shot.dir.z) / (flat * Math.hypot(shot.dir.x, shot.dir.z) || 1);
          if (c > bestCos) {
            bestCos = c;
            snap = p;
          }
        });
        if (snap) shot.dir.copy(snap).sub(shot.pos).normalize();
        shot.age = 0;
        shot.alive = true;
        shot.color = Math.floor(Math.random() * PELLET_COLORS.length);
        lastColor = shot.color;
        cooldown.current = FIRE_INTERVAL;
        actors.lastShot = performance.now();
      }
    }

    // Move + hit-test pellets
    for (const s of shots) {
      if (!s.alive) continue;
      const step = SPEED * dt;
      const ray = new rapier.Ray(s.pos, s.dir);
      const hit = world.castRay(ray, step, true, undefined, undefined, undefined, actors.person ?? undefined);
      if (hit) {
        tmp.copy(s.dir).multiplyScalar(hit.timeOfImpact).add(s.pos);
        const body = hit.collider.parent();
        if (body) shotHitHandlers.get(body.handle)?.(tmp);
        if (body && body.isDynamic()) {
          body.applyImpulseAtPoint(
            { x: s.dir.x * PUSH, y: 0.4 * PUSH, z: s.dir.z * PUSH },
            { x: tmp.x, y: tmp.y, z: tmp.z },
            true,
          );
        }
        addSpark(tmp, s.color);
        s.alive = false;
      } else {
        s.pos.addScaledVector(s.dir, step);
        s.age += dt;
        if (s.age > LIFE) s.alive = false;
      }
    }

    // Sync visuals
    shots.forEach((s, i) => {
      const m = shotMeshes.current[i];
      if (!m) return;
      m.visible = s.alive;
      if (s.alive) {
        m.position.copy(s.pos);
        m.lookAt(tmp.copy(s.pos).add(s.dir));
        ((m.children[0] as Mesh).material as MeshBasicMaterial).color.set(PELLET_COLORS[s.color]);
      }
    });
    sparks.forEach((s, i) => {
      const m = sparkMeshes.current[i];
      if (!m) return;
      if (s.alive) {
        s.age += dt;
        if (s.age > SPARK_LIFE) s.alive = false;
      }
      m.visible = s.alive;
      if (s.alive) {
        const k = s.age / SPARK_LIFE;
        m.position.copy(s.pos);
        m.scale.setScalar(0.15 + k * 0.6);
        const mat = m.material as MeshBasicMaterial;
        mat.opacity = 1 - k;
        mat.color.set(PELLET_COLORS[s.color]);
      }
    });

    // Muzzle flash: a short star burst at the barrel tip in the shot's colour.
    const f = flash.current;
    if (f) {
      const since = performance.now() - actors.lastShot;
      const on = mode === "foot" && actors.muzzle !== null && since < FLASH_MS;
      f.visible = on;
      if (on) {
        actors.muzzle!.getWorldPosition(f.position);
        const k = 1 - since / FLASH_MS;
        f.scale.setScalar(0.08 + 0.14 * k);
        f.rotation.set(Math.random() * 6.3, Math.random() * 6.3, 0);
        const mat = f.material as MeshBasicMaterial;
        mat.color.set(PELLET_COLORS[lastColor]);
        mat.opacity = k;
      }
    }
  });

  return (
    <>
      {shots.map((_, i) => (
        <group key={i} visible={false} ref={(g) => void (shotMeshes.current[i] = g)}>
          {/* capsule's long axis is +y; lay it along +z, which lookAt points at the target */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.07, 0.45, 3, 6]} />
            <meshBasicMaterial color={PELLET_COLORS[0]} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {sparks.map((_, i) => (
        <mesh key={i} visible={false} ref={(m) => void (sparkMeshes.current[i] = m)}>
          <icosahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color={PELLET_COLORS[0]} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={flash} visible={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={PELLET_COLORS[0]} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}
