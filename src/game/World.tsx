"use client";

import { useMemo } from "react";
import { Water } from "./Water";
import { Instance, Instances } from "@react-three/drei";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import {
  ABOUT_HALL,
  CAR_START,
  LAKE,
  LIBRARY,
  PAGODA,
  TRACK_WIDTH,
  trackProject,
  GALLERY_FIRING,
  GALLERY_X,
  CALL_KIOSK,
  TARGET_RANGE,
  POST_BOX,
  bounds,
  projectBooths,
  roads,
  skillBlocks,
  experiencePosts,
  type Vec2,
} from "./layout";
import { palette } from "./palette";

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Scatter trees deterministically, keeping clear of roads, stops and the lake. */
function useTrees() {
  return useMemo(() => {
    const rand = mulberry32(7);
    const keepOut: { p: Vec2; r: number }[] = [
      { p: ABOUT_HALL, r: 7 },
      { p: POST_BOX, r: 4 },
      { p: CALL_KIOSK, r: 5 },
      { p: LIBRARY, r: 6 },
      { p: PAGODA, r: 7 },
      { p: TARGET_RANGE, r: 9 },
      { p: CAR_START.pos, r: 6 },
      // chase camera sits ~9–13 units behind the start position
      { p: [CAR_START.pos[0], CAR_START.pos[1] + 10], r: 8 },
      { p: LAKE.pos, r: LAKE.radius + 2.5 },
      ...experiencePosts.map((e) => ({ p: e.pos, r: 3 })),
      ...projectBooths.map((b) => ({ p: b.pos, r: 5 })),
      ...skillBlocks.map((b) => ({ p: b.pos, r: 2.8 })),
    ];
    const inRoad = (x: number, z: number) =>
      roads.some((r) => Math.abs(x - r.x) < r.w / 2 + 3 && Math.abs(z - r.z) < r.d / 2 + 3);
    const trees: TreeData[] = [];
    let tries = 0;
    while (trees.length < 95 && tries++ < 6000) {
      const x = bounds.minX + 3 + rand() * (bounds.maxX - bounds.minX - 6);
      const z = bounds.minZ + 3 + rand() * (bounds.maxZ - bounds.minZ - 6);
      if (inRoad(x, z)) continue;
      if (trackProject(x, z).off < TRACK_WIDTH / 2 + 3.5) continue;
      // gallery stays clear
      if (x < GALLERY_FIRING[0] + 3 && x > GALLERY_X - 4 && z > 8 && z < 28) continue;
      if (keepOut.some((k) => Math.hypot(x - k.p[0], z - k.p[1]) < k.r)) continue;
      if (trees.some((t) => Math.hypot(x - t.x, z - t.z) < 3.2)) continue;
      trees.push({ x, z, s: 0.8 + rand() * 0.6, kind: rand() > 0.45 ? 0 : 1 });
    }
    return trees;
  }, []);
}

type TreeData = { x: number; z: number; s: number; kind: number };

/**
 * All trees drawn with 4 instanced meshes (trunks, two cone layers, round
 * canopies) instead of ~250 separate meshes; colliders share one fixed body.
 */
function Forest({ trees }: { trees: TreeData[] }) {
  const pines = trees.filter((t) => t.kind === 0);
  const rounds = trees.filter((t) => t.kind === 1);
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        {trees.map((t, i) => (
          <CylinderCollider key={i} args={[1, 0.3 * t.s]} position={[t.x, 1, t.z]} />
        ))}
      </RigidBody>
      <Instances limit={trees.length} castShadow>
        <cylinderGeometry args={[0.18, 0.25, 1.4, 6]} />
        <meshStandardMaterial color={palette.wood} flatShading />
        {trees.map((t, i) => (
          <Instance key={i} position={[t.x, 0.7 * t.s, t.z]} scale={t.s} />
        ))}
      </Instances>
      <Instances limit={Math.max(1, pines.length)} castShadow>
        <coneGeometry args={[1.2, 2.2, 7]} />
        <meshStandardMaterial color={palette.teal} flatShading />
        {pines.map((t, i) => (
          <Instance key={i} position={[t.x, 2.1 * t.s, t.z]} scale={t.s} />
        ))}
      </Instances>
      <Instances limit={Math.max(1, pines.length)} castShadow>
        <coneGeometry args={[0.85, 1.6, 7]} />
        <meshStandardMaterial color={palette.tealLight} flatShading />
        {pines.map((t, i) => (
          <Instance key={i} position={[t.x, 3.1 * t.s, t.z]} scale={t.s} />
        ))}
      </Instances>
      <Instances limit={Math.max(1, rounds.length)} castShadow>
        <icosahedronGeometry args={[1.15, 0]} />
        <meshStandardMaterial color={palette.grassDark} flatShading />
        {rounds.map((t, i) => (
          <Instance key={i} position={[t.x, 2.1 * t.s, t.z]} scale={t.s} rotation={[0, t.x * 1.7, 0]} />
        ))}
      </Instances>
    </>
  );
}

export function World() {
  const trees = useTrees();
  const w = bounds.maxX - bounds.minX;
  const d = bounds.maxZ - bounds.minZ;
  const cx = (bounds.maxX + bounds.minX) / 2;
  const cz = (bounds.maxZ + bounds.minZ) / 2;

  return (
    <>
      {/* Ground */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[w / 2 + 20, 0.5, d / 2 + 20]} position={[cx, -0.5, cz]} friction={0.4} />
        {/* Boundary walls */}
        <CuboidCollider args={[0.5, 3, d / 2]} position={[bounds.minX, 3, cz]} />
        <CuboidCollider args={[0.5, 3, d / 2]} position={[bounds.maxX, 3, cz]} />
        <CuboidCollider args={[w / 2, 3, 0.5]} position={[cx, 3, bounds.minZ]} />
        <CuboidCollider args={[w / 2, 3, 0.5]} position={[cx, 3, bounds.maxZ]} />
      </RigidBody>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[w + 160, d + 160]} />
        <meshStandardMaterial color={palette.grass} />
      </mesh>

      {/* Low hedge marking the edge of the drivable area */}
      {[
        { p: [bounds.minX, cz], s: [1, d] },
        { p: [bounds.maxX, cz], s: [1, d] },
        { p: [cx, bounds.minZ], s: [w, 1] },
        { p: [cx, bounds.maxZ], s: [w, 1] },
      ].map((h, i) => (
        <mesh key={i} position={[h.p[0], 0.4, h.p[1]]} castShadow receiveShadow>
          <boxGeometry args={[h.s[0], 0.8, h.s[1]]} />
          <meshStandardMaterial color={palette.grassDark} flatShading />
        </mesh>
      ))}

      {/* Roads */}
      {roads.map((r, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[r.x, 0.01 + i * 0.002, r.z]} receiveShadow>
          <planeGeometry args={[r.w, r.d]} />
          <meshStandardMaterial color={palette.road} />
        </mesh>
      ))}

      {/* Lake with a stone rim the car bumps into */}
      <RigidBody type="fixed" colliders={false} position={[LAKE.pos[0], 0, LAKE.pos[1]]}>
        <CylinderCollider args={[0.5, LAKE.radius + 0.4]} position={[0, 0.5, 0]} />
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <cylinderGeometry args={[LAKE.radius + 0.6, LAKE.radius + 0.8, 0.24, 28]} />
          <meshStandardMaterial color={palette.stone} flatShading />
        </mesh>
        {/* above the stone base (top at y 0.24), so the whole surface shows */}
        <Water radius={LAKE.radius + 0.05} y={0.3} />
        {/* little jetty */}
        <mesh position={[-LAKE.radius + 1, 0.35, -1.5]} castShadow>
          <boxGeometry args={[3, 0.15, 1.2]} />
          <meshStandardMaterial color={palette.wood} flatShading />
        </mesh>
      </RigidBody>

      {/* Trees */}
      <Forest trees={trees} />
    </>
  );
}
