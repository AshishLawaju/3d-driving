"use client";

import { Quaternion, Vector3, type Group, type Object3D } from "three";
import { palette } from "./palette";
import { GUN_SKINS } from "./gunSkins";
import { useGame } from "./store";

/**
 * Contract between the character mesh and Person.tsx (which animates it). Every part
 * below is handed to Person.tsx through `register(part, el)` callback refs:
 * - Model space: feet at y = 0, total height ≈ 1.6, FRONT FACES -Z.
 * - legs[0|1]: pivot groups at the hips; rest rotation 0. Person.tsx swings rotation.x.
 * - arms[0|1]: pivot groups at the shoulders, holding the blaster; rest rotation 0.
 *   Person.tsx adds a small recoil to rotation.x — build the aiming pose INSIDE them.
 * - torso: group above the hips; Person.tsx may set a small position.y bob.
 * - muzzle: an empty Object3D at the blaster's barrel tip (shots spawn here, travel -z).
 */
export type PersonRig = {
  legs: (Group | null)[];
  arms: (Group | null)[];
  torso: Group | null;
  muzzle: Object3D | null;
};

export const emptyRig = (): PersonRig => ({ legs: [], arms: [], torso: null, muzzle: null });

export type RigPart = "leg0" | "leg1" | "arm0" | "arm1" | "torso" | "muzzle";
export type RegisterRig = (part: RigPart, el: Object3D | null) => void;

const SKIN = "#e8b98f";
const HAIR = "#2f2420";
const BLUSH = "#e8907a";
const MUSTARD = palette.blocks[2];
const JACKET = palette.teal;
const JACKET_DARK = "#174845";

type V3 = [number, number, number];

const HIP_Y = 0.55;
const HIP_X = 0.11;
const SHOULDER: V3 = [0.27, 0.98, 0];

/** Blaster centreline, in the right-arm (arms[1]) pivot space. */
const GUN: V3 = [-0.19, -0.08, 0];
const GRIP: V3 = [GUN[0], GUN[1] - 0.1, -0.26];
const MUZZLE_Z = -0.69;
// The foregrip, expressed in the left-arm pivot space (mirror shoulder at -x).
const FOREGRIP: V3 = [GUN[0] + 2 * SHOULDER[0], GUN[1] - 0.09, -0.4];

const UP = new Vector3(0, 1, 0);

/** A blocky limb segment spanning a → b. */
function Seg({ a, b, w, color }: { a: V3; b: V3; w: number; color: string }) {
  const va = new Vector3(...a);
  const d = new Vector3(...b).sub(va);
  const len = d.length();
  const mid = va.addScaledVector(d, 0.5);
  const q = new Quaternion().setFromUnitVectors(UP, d.normalize());
  return (
    <mesh position={mid} quaternion={q} castShadow>
      <boxGeometry args={[w, len + w * 0.5, w]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

function Arm({ elbow, hand }: { elbow: V3; hand: V3 }) {
  return (
    <>
      <Seg a={[0, 0, 0]} b={elbow} w={0.14} color={JACKET} />
      <Seg a={elbow} b={hand} w={0.125} color={JACKET} />
      <mesh position={hand} castShadow>
        <boxGeometry args={[0.11, 0.11, 0.11]} />
        <meshStandardMaterial color={SKIN} flatShading />
      </mesh>
    </>
  );
}

function Block({ position, size, color, shadow = true }: { position: V3; size: V3; color: string; shadow?: boolean }) {
  return (
    <mesh position={position} castShadow={shadow}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

/** Low-poly cylinder lying along -z (the barrel axis). */
function Tube({ z, r, len, color, sides = 8, y = 0, glow = false }: { z: number; r: number; len: number; color: string; sides?: number; y?: number; glow?: boolean }) {
  return (
    <mesh position={[0, y, z]} rotation={[Math.PI / 2, 0, 0]} castShadow={!glow}>
      <cylinderGeometry args={[r, r, len, sides]} />
      {glow ? (
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} toneMapped={false} />
      ) : (
        <meshStandardMaterial color={color} flatShading metalness={0.15} roughness={0.55} />
      )}
    </mesh>
  );
}

function Lit({ position, size, color, intensity = 1.8 }: { position: V3; size: V3; color: string; intensity?: number }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} toneMapped={false} />
    </mesh>
  );
}

/**
 * Toy sci-fi blaster, barrel along -z. Child of the right arm so it kicks with
 * recoil. Paint job comes from GUN_SKINS and is re-rolled on every exit.
 * Hands sit on the grip (z -0.26) and the foregrip (z -0.42); muzzle at MUZZLE_Z.
 */
function Blaster({ register }: { register: RegisterRig }) {
  const skin = GUN_SKINS[useGame((s) => s.gunSkin)] ?? GUN_SKINS[0];
  const { body, accent, trim, glow } = skin;
  return (
    <group position={GUN}>
      {/* stock + butt pad */}
      <Block position={[0, -0.01, -0.08]} size={[0.08, 0.1, 0.13]} color={accent} />
      <Block position={[0, -0.01, -0.012]} size={[0.09, 0.12, 0.025]} color={trim} />
      {/* receiver, top cover, side energy strip (one box shows on both sides) */}
      <Block position={[0, 0, -0.3]} size={[0.13, 0.14, 0.3]} color={body} />
      <Block position={[0, 0.085, -0.31]} size={[0.09, 0.035, 0.26]} color={accent} />
      <Lit position={[0, -0.015, -0.31]} size={[0.136, 0.024, 0.2]} color={glow} />
      {/* scope: tube, rings, glowing lens */}
      <Tube y={0.145} z={-0.31} r={0.032} len={0.16} color={trim} sides={6} />
      <Block position={[0, 0.115, -0.27]} size={[0.03, 0.03, 0.025]} color={trim} shadow={false} />
      <Block position={[0, 0.115, -0.35]} size={[0.03, 0.03, 0.025]} color={trim} shadow={false} />
      <Tube y={0.145} z={-0.392} r={0.026} len={0.006} color={glow} sides={6} glow />
      {/* pistol grip, trigger guard, trigger */}
      <mesh position={[0, -0.1, -0.24]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.065, 0.15, 0.08]} />
        <meshStandardMaterial color={trim} flatShading />
      </mesh>
      <Block position={[0, -0.1, -0.32]} size={[0.02, 0.02, 0.09]} color={trim} shadow={false} />
      <Lit position={[0, -0.08, -0.3]} size={[0.018, 0.04, 0.016]} color={glow} intensity={1.2} />
      {/* foregrip under the shroud (left hand) */}
      <Block position={[0, -0.09, -0.43]} size={[0.055, 0.1, 0.07]} color={trim} />
      {/* barrel shroud, barrel, cooling rings, hex muzzle brake, muzzle glow */}
      <Block position={[0, 0.005, -0.5]} size={[0.1, 0.1, 0.12]} color={accent} />
      <Tube z={-0.6} r={0.034} len={0.16} color={trim} />
      <Tube z={-0.575} r={0.046} len={0.016} color={glow} glow />
      <Tube z={-0.62} r={0.046} len={0.016} color={glow} glow />
      <Tube z={-0.665} r={0.058} len={0.05} color={body} sides={6} />
      <Tube z={-0.692} r={0.034} len={0.006} color={glow} glow />
      <object3D position={[0, 0, MUZZLE_Z]} ref={(el) => register("muzzle", el)} />
    </group>
  );
}

/**
 * Chunky voxel-toy explorer: big boxy head under a block of dark hair, teal jacket
 * with a terracotta belt, mustard backpack, rolled ink trousers, chunky shoes with
 * cream soles, holding a toy blaster two-handed. ~43 meshes.
 */
export function PersonModel({ register }: { register: RegisterRig }) {
  return (
    <group>
      {/* legs (pivot at the hips) */}
      {[-HIP_X, HIP_X].map((x, i) => (
        <group key={x} position={[x, HIP_Y, 0]} ref={(el) => register(i === 0 ? "leg0" : "leg1", el)}>
          <Block position={[0, -0.19, 0]} size={[0.17, 0.38, 0.19]} color={palette.ink} />
          {/* rolled cuff */}
          <Block position={[0, -0.355, 0]} size={[0.2, 0.065, 0.22]} color="#3a4441" />
          {/* chunky shoe + cream sole */}
          <Block position={[0, -0.445, -0.04]} size={[0.19, 0.12, 0.3]} color={palette.terracottaDark} />
          <Block position={[0, -0.525, -0.045]} size={[0.21, 0.05, 0.32]} color={palette.cream} />
        </group>
      ))}

      <group ref={(el) => register("torso", el)}>
        {/* jacket + belt */}
        <Block position={[0, 0.82, 0]} size={[0.46, 0.42, 0.28]} color={JACKET} />
        <Block position={[0, 0.6, 0]} size={[0.47, 0.08, 0.29]} color={palette.terracotta} />
        <Block position={[0, 0.6, -0.15]} size={[0.08, 0.06, 0.02]} color={palette.cream} shadow={false} />
        <Block position={[0, 0.83, -0.145]} size={[0.025, 0.36, 0.015]} color={palette.cream} shadow={false} />
        <Block position={[0, 1.05, 0]} size={[0.34, 0.07, 0.26]} color={JACKET_DARK} />
        {/* backpack straps (front) + pack */}
        {[-0.13, 0.13].map((x) => (
          <Block key={x} position={[x, 0.86, -0.148]} size={[0.05, 0.36, 0.02]} color={palette.ink} shadow={false} />
        ))}
        <Block position={[0, 0.84, 0.2]} size={[0.34, 0.32, 0.13]} color={MUSTARD} />
        <Block position={[0, 0.96, 0.22]} size={[0.36, 0.1, 0.15]} color={palette.terracottaDark} />

        {/* big boxy head */}
        <Block position={[0, 1.3, 0]} size={[0.44, 0.4, 0.4]} color={SKIN} />
        {/* hair: layered blocks over the top and back */}
        <Block position={[0, 1.5, 0.02]} size={[0.48, 0.14, 0.46]} color={HAIR} />
        <Block position={[0, 1.6, 0.04]} size={[0.32, 0.06, 0.32]} color={HAIR} />
        <Block position={[0, 1.34, 0.19]} size={[0.48, 0.34, 0.1]} color={HAIR} />
        <Block position={[0.03, 1.44, -0.2]} size={[0.42, 0.08, 0.06]} color={HAIR} />
        {[-0.23, 0.23].map((x) => (
          <Block key={x} position={[x, 1.4, 0.05]} size={[0.04, 0.18, 0.3]} color={HAIR} />
        ))}
        {/* face (front is -z) */}
        {[-0.09, 0.09].map((x) => (
          <Block key={x} position={[x, 1.3, -0.205]} size={[0.05, 0.08, 0.02]} color={palette.ink} shadow={false} />
        ))}
        {[-0.15, 0.15].map((x) => (
          <Block key={x} position={[x, 1.22, -0.203]} size={[0.07, 0.03, 0.01]} color={BLUSH} shadow={false} />
        ))}

        {/* left arm: reaches across to the foregrip */}
        <group
          position={[-SHOULDER[0], SHOULDER[1], SHOULDER[2]]}
          ref={(el) => register("arm0", el)}
        >
          <Arm elbow={[0.08, -0.22, -0.16]} hand={FOREGRIP} />
        </group>
        {/* right arm: holds the grip, carries the blaster */}
        <group position={SHOULDER} ref={(el) => register("arm1", el)}>
          <Arm elbow={[0.04, -0.22, -0.02]} hand={GRIP} />
          <Blaster register={register} />
        </group>
      </group>
    </group>
  );
}
