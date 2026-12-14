"use client";

import { Text } from "@react-three/drei";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { TARGET_RANGE } from "./layout";
import { palette } from "./palette";
import { useGame } from "./store";
import { FONT } from "./Stops";

const CAN_R = 0.17;
const CAN_HH = 0.24;
const TABLE_TOP = 0.9;
const CAN_COLORS = [palette.terracotta, palette.teal, "#e3a72f", palette.cream];

/** Pyramid of cans (3-2-1) on a table at local x. */
function CanStack({ x, z, seed }: { x: number; z: number; seed: number }) {
  const cans: [number, number][] = [];
  [3, 2, 1].forEach((count, row) => {
    for (let i = 0; i < count; i++) {
      cans.push([(i - (count - 1) / 2) * (CAN_R * 2 + 0.04), TABLE_TOP + CAN_HH + row * (CAN_HH * 2 + 0.01)]);
    }
  });
  return (
    <group>
      <RigidBody type="fixed" colliders={false} position={[x, 0, z]}>
        <CuboidCollider args={[0.9, TABLE_TOP / 2, 0.45]} position={[0, TABLE_TOP / 2, 0]} />
        <mesh position={[0, TABLE_TOP - 0.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.1, 0.9]} />
          <meshStandardMaterial color={palette.wood} flatShading />
        </mesh>
        {[-0.8, 0.8].map((lx) => (
          <mesh key={lx} position={[lx, TABLE_TOP / 2 - 0.05, 0]} castShadow>
            <boxGeometry args={[0.12, TABLE_TOP - 0.1, 0.8]} />
            <meshStandardMaterial color={palette.wood} />
          </mesh>
        ))}
      </RigidBody>
      {cans.map(([cx, cy], i) => (
        <RigidBody key={i} colliders={false} position={[x + cx, cy, z]} mass={0.15} linearDamping={0.3}>
          <CylinderCollider args={[CAN_HH, CAN_R]} friction={0.6} restitution={0.2} />
          <mesh castShadow>
            <cylinderGeometry args={[CAN_R, CAN_R, CAN_HH * 2, 10]} />
            <meshStandardMaterial color={CAN_COLORS[(i + seed) % CAN_COLORS.length]} flatShading />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[CAN_R + 0.005, CAN_R + 0.005, 0.12, 10]} />
            <meshStandardMaterial color={palette.cream} />
          </mesh>
        </RigidBody>
      ))}
    </group>
  );
}

function Crate({ x, z, y = 0.4, s = 0.8 }: { x: number; z: number; y?: number; s?: number }) {
  return (
    <RigidBody colliders={false} position={[x, y, z]} mass={0.6}>
      <CuboidCollider args={[s / 2, s / 2, s / 2]} friction={0.7} />
      <mesh castShadow receiveShadow>
        <boxGeometry args={[s, s, s]} />
        <meshStandardMaterial color="#c99a62" flatShading />
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[0, 0, (d * s) / 2]}>
          <boxGeometry args={[s * 0.98, s * 0.16, 0.02]} />
          <meshStandardMaterial color={palette.wood} />
        </mesh>
      ))}
    </RigidBody>
  );
}

/** A little target range south-west of the plaza: cans, crates and a sign. */
export function Targets() {
  // Bumping the version (R / reset) remounts everything back in place.
  const version = useGame((s) => s.targetsVersion);
  const [x, z] = TARGET_RANGE;
  return (
    <group key={version}>
      <CanStack x={x - 2.4} z={z} seed={0} />
      <CanStack x={x + 0.4} z={z - 0.6} seed={1} />
      <CanStack x={x + 3.2} z={z} seed={2} />
      <Crate x={x - 4.6} z={z + 0.8} />
      <Crate x={x - 4.6} z={z + 0.8} y={1.2} s={0.7} />
      <Crate x={x + 5.2} z={z + 0.6} />
      <Crate x={x + 5.6} z={z - 0.6} />
      {/* sign */}
      {/* off to the east side, clear of the shooting gallery firing line */}
      <RigidBody type="fixed" colliders={false} position={[x + 7.5, 0, z + 2.5]}>
        <CuboidCollider args={[0.1, 1.2, 0.1]} position={[0, 1.2, 0]} />
        <mesh position={[0, 1.2, 0]} castShadow>
          <boxGeometry args={[0.15, 2.4, 0.15]} />
          <meshStandardMaterial color={palette.wood} />
        </mesh>
        <mesh position={[0, 2.5, 0]} rotation={[0, Math.PI, 0]} castShadow>
          <boxGeometry args={[3.2, 0.7, 0.1]} />
          <meshStandardMaterial color={palette.sign} emissive={palette.sign} emissiveIntensity={0.35} />
        </mesh>
        <Text font={FONT} fontSize={0.28} color={palette.cream} position={[0, 2.5, -0.06]} rotation={[0, Math.PI, 0]} anchorX="center" anchorY="middle">
          TARGET RANGE
        </Text>
      </RigidBody>
    </group>
  );
}
