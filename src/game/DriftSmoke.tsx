"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4, Quaternion, Vector3, type InstancedMesh, type Mesh, type MeshBasicMaterial } from "three";
import { forwardOf } from "./Car";
import { actors, game } from "./store";

const MAX_PUFFS = 36;
const LIFE = 0.9;
/** Sideways slip (m/s) needed before the tyres start smoking. */
const SLIP_MIN = 2.2;

type Puff = { alive: boolean; pos: Vector3; vel: Vector3; age: number; size: number; dust: boolean };

// Pool at module scope (mutated every frame; only one DriftSmoke is mounted).
const puffs: Puff[] = Array.from({ length: MAX_PUFFS }, () => ({
  alive: false,
  pos: new Vector3(),
  vel: new Vector3(),
  age: 0,
  size: 0,
  dust: false,
}));
const fwd = new Vector3();

// --- skid marks: one instanced mesh, a ring buffer of short dark strips
const MAX_MARKS = 260;
const MARK_LIFE = 7;
const MARK_STEP = 0.35; // metres between strips
type Mark = { age: number; x: number; z: number; yaw: number; len: number };
const marks: Mark[] = Array.from({ length: MAX_MARKS }, () => ({ age: MARK_LIFE, x: 0, z: 0, yaw: 0, len: 0 }));
const lastMark = [new Vector3(NaN, 0, 0), new Vector3(NaN, 0, 0)];
const m4 = new Matrix4();
const mq = new Quaternion();
const mpos = new Vector3();
const mscale = new Vector3();
const UP = new Vector3(0, 1, 0);

/** Little grey tyre-smoke puffs from the rear wheels while the car slides. */
export function DriftSmoke() {
  const meshes = useRef<(Mesh | null)[]>([]);
  const skid = useRef<InstancedMesh>(null);
  const nextMark = useRef(0);
  const next = useRef(0);
  const emitClock = useRef(0);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const car = actors.car;
    const slip = actors.carSlip;
    const sliding = car && game.get().mode === "car" && slip > SLIP_MIN * 0.8;
    if (car && sliding) {
      const t = car.translation();
      forwardOf(car, fwd);
      [-1, 1].forEach((side, w) => {
        mpos.set(t.x - fwd.x * 1.05 - fwd.z * 0.84 * side, 0.045, t.z - fwd.z * 1.05 + fwd.x * 0.84 * side);
        const prev = lastMark[w];
        if (Number.isNaN(prev.x)) {
          prev.copy(mpos);
          return;
        }
        const d = prev.distanceTo(mpos);
        if (d < MARK_STEP) return;
        if (d < 3) {
          const m = marks[nextMark.current];
          nextMark.current = (nextMark.current + 1) % MAX_MARKS;
          m.age = 0;
          m.x = (prev.x + mpos.x) / 2;
          m.z = (prev.z + mpos.z) / 2;
          m.yaw = Math.atan2(mpos.x - prev.x, mpos.z - prev.z);
          m.len = d + 0.05;
        }
        prev.copy(mpos);
      });
    } else {
      lastMark[0].x = NaN;
      lastMark[1].x = NaN;
    }
    // grass dust when racing off the asphalt
    const dusty = car && game.get().mode === "car" && actors.carOffTrack && Math.abs(actors.carSpeed) > 2.5;
    if (car && (dusty || (game.get().mode === "car" && slip > SLIP_MIN))) {
      emitClock.current -= dt;
      if (emitClock.current <= 0) {
        emitClock.current = 0.035;
        const t = car.translation();
        forwardOf(car, fwd);
        // rear axle sits ~1 unit behind the centre; wheels ±0.84 to the sides
        for (const side of [-1, 1]) {
          const p = puffs[next.current];
          next.current = (next.current + 1) % MAX_PUFFS;
          p.alive = true;
          p.age = 0;
          p.size = 0.35 + Math.min(slip, 10) * 0.05;
          p.dust = !!dusty && slip <= SLIP_MIN;
          p.pos.set(
            t.x - fwd.x * 1.05 + -fwd.z * 0.84 * side,
            0.25,
            t.z - fwd.z * 1.05 + fwd.x * 0.84 * side,
          );
          p.vel.set((Math.random() - 0.5) * 0.8, 0.9 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8);
        }
      }
    }

    const sk = skid.current;
    if (sk) {
      marks.forEach((m, i) => {
        if (m.age < MARK_LIFE) m.age += dt;
        const k = m.age >= MARK_LIFE ? 0 : 1 - Math.max(0, (m.age - MARK_LIFE * 0.6) / (MARK_LIFE * 0.4));
        mq.setFromAxisAngle(UP, m.yaw);
        mpos.set(m.x, 0.045 + (i % 7) * 0.0004, m.z);
        mscale.set(0.26 * k, 1, m.len * (k > 0 ? 1 : 0));
        sk.setMatrixAt(i, m4.compose(mpos, mq, mscale));
      });
      sk.instanceMatrix.needsUpdate = true;
    }

    puffs.forEach((p, i) => {
      const m = meshes.current[i];
      if (!m) return;
      if (p.alive) {
        p.age += dt;
        if (p.age > LIFE) p.alive = false;
      }
      m.visible = p.alive;
      if (!p.alive) return;
      const k = p.age / LIFE;
      p.pos.addScaledVector(p.vel, dt);
      m.position.copy(p.pos);
      m.scale.setScalar(p.size * (1 + k * 1.8));
      const mat = m.material as MeshBasicMaterial;
      mat.opacity = (p.dust ? 0.45 : 0.55) * (1 - k);
      mat.color.set(p.dust ? "#a8935f" : "#e9e4da");
    });
  });

  return (
    <>
      <instancedMesh ref={skid} args={[undefined, undefined, MAX_MARKS]} frustumCulled={false}>
        {/* unit strip lying flat: 1 wide (x) × 1 long (z) */}
        <boxGeometry args={[1, 0.002, 1]} />
        <meshBasicMaterial color="#3b3a37" transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
      {puffs.map((_, i) => (
        <mesh key={i} visible={false} ref={(m) => void (meshes.current[i] = m)}>
          <icosahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color="#e9e4da" transparent depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}
