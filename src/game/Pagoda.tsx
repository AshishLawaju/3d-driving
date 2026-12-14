"use client";

import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { palette } from "./palette";

/* Pagoda colours (low-poly Newari temple). */
const BRICK = "#b05a3a";
const BRICK_DARK = "#97482f";
const WALL = "#7a3324";
const WOOD = "#4a2e20";
const STRUT = "#6b4129";
const ROOF = "#5e3a28";
const EAVE = palette.terracottaDark;
const GOLD = "#d9a441";

const SQ2 = Math.SQRT2;
const Q = Math.PI / 4;

/* Plinth: 5 brick terraces, ~40% of the total height (Nyatapola proportions). */
const STEP_H = 1.2;
const TERRACES = [3.0, 2.6, 2.2, 1.85, 1.55]; // half-widths
const PLINTH_H = STEP_H * TERRACES.length; // 6
const PZ = -0.5; // terraces sit back so the steep stair projects to the front (+z)
const FRONT = 3.5;
const TOP_FRONT = TERRACES[4] + PZ;
const STAIR_STEPS = 12;
const STAIR_RISE = PLINTH_H / STAIR_STEPS;
const STAIR_RUN = (FRONT - TOP_FRONT) / STAIR_STEPS;
/** z of the stair nosing at height h. */
const stairZ = (h: number) => FRONT - ((FRONT - TOP_FRONT) * h) / PLINTH_H;

/* Temple body: colonnade + cella. */
const BASE_H = 0.15;
const BODY_Y = PLINTH_H + BASE_H;
const COL_H = 1.7;
const COL_HALF = 1.35;
const PILLARS = [-1.35, -0.45, 0.45, 1.35];

/* Tiers: e = eave half-width, w = wall half-width below the roof, h = wall height, r = roof height, s = struts/side. */
const TIERS = [
  { e: 2.85, w: COL_HALF, h: COL_H, r: 0.95, s: 3, tips: true },
  { e: 2.35, w: 1.02, h: 0.55, r: 0.85, s: 2, tips: true },
  { e: 1.9, w: 0.82, h: 0.5, r: 0.75, s: 0, tips: false },
  { e: 1.5, w: 0.65, h: 0.45, r: 0.65, s: 0, tips: false },
  { e: 1.15, w: 0.5, h: 0.4, r: 0.95, s: 0, tips: false },
];
const BAND_H = 0.15;
const EAVE_RISE = 0.16;

type Tier = (typeof TIERS)[number] & { y: number; top: number };
/** Stack the tiers: y = base of the wall, roof sits at y + h + band. */
const STACK: Tier[] = [];
{
  let y = BODY_Y;
  TIERS.forEach((t, i) => {
    const top = i < TIERS.length - 1 ? TIERS[i + 1].w : 0;
    STACK.push({ ...t, y, top });
    y += t.h + BAND_H + t.r;
  });
}
const SUMMIT = STACK[4].y + STACK[4].h + BAND_H + STACK[4].r;

function Mat({ color, metal }: { color: string; metal?: boolean }) {
  return metal ? (
    <meshStandardMaterial
      color={color}
      metalness={0.6}
      roughness={0.35}
      flatShading
    />
  ) : (
    <meshStandardMaterial color={color} flatShading />
  );
}

type Box = {
  p: [number, number, number];
  s: [number, number, number];
  c: string;
};
/**
 * Stand-in guardians, bottom to top: wrestlers, elephants, lions, griffins, goddesses.
 * Each is 3 boxes in a unit frame facing +z; scaled down as they climb.
 */
const GUARDIANS: Box[][] = [
  [
    { p: [0, 0.3, 0], s: [0.3, 0.6, 0.22], c: "#8c7d6c" },
    { p: [0, 0.72, 0], s: [0.2, 0.22, 0.2], c: "#8c7d6c" },
    { p: [0.2, 0.45, 0.08], s: [0.07, 0.7, 0.07], c: palette.wood },
  ],
  [
    { p: [0, 0.3, -0.05], s: [0.38, 0.38, 0.6], c: "#9a948c" },
    { p: [0, 0.42, 0.3], s: [0.3, 0.3, 0.2], c: "#9a948c" },
    { p: [0, 0.2, 0.42], s: [0.09, 0.36, 0.09], c: "#9a948c" },
  ],
  [
    { p: [0, 0.25, -0.05], s: [0.3, 0.5, 0.36], c: "#c2a878" },
    { p: [0, 0.6, 0.06], s: [0.34, 0.3, 0.24], c: "#b08a55" },
    { p: [0, 0.6, 0.2], s: [0.22, 0.2, 0.12], c: "#c2a878" },
  ],
  [
    { p: [0, 0.28, 0], s: [0.28, 0.56, 0.3], c: "#b3a58f" },
    { p: [0, 0.4, -0.1], s: [0.7, 0.32, 0.06], c: "#7f8a7a" },
    { p: [0, 0.65, 0.08], s: [0.2, 0.2, 0.26], c: "#b3a58f" },
  ],
  [
    { p: [0, 0.3, 0], s: [0.32, 0.6, 0.26], c: palette.terracotta },
    { p: [0, 0.7, 0], s: [0.2, 0.2, 0.2], c: "#c9a27e" },
    { p: [0, 0.88, 0], s: [0.22, 0.12, 0.22], c: GOLD },
  ],
];

/** Guardian k on a stepped cheek-wall pedestal flanking the stair. */
function Guardian({ k, x }: { k: number; x: number }) {
  const h = k * STEP_H + 0.12;
  const z = stairZ(k * STEP_H) - 0.28;
  const sc = 1.5 - 0.18 * k;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.55, h, 0.56]} />
        <Mat color={i2brick(k)} />
      </mesh>
      <group position={[0, h, 0]} scale={sc}>
        {GUARDIANS[k].map((b, i) => (
          <mesh key={i} position={b.p} castShadow>
            <boxGeometry args={b.s} />
            <Mat color={b.c} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
const i2brick = (k: number) => (k % 2 ? BRICK : BRICK_DARK);

/** Wide flared roof: steep main frustum + shallow eave frustum (reads as upturned). */
function Roof({ t, last }: { t: Tier; last: boolean }) {
  const b = t.y + t.h + BAND_H;
  const inner = t.e - Math.min(0.6, t.e * 0.22);
  return (
    <group>
      {/* eave lip */}
      <mesh
        position={[0, b + EAVE_RISE / 2, 0]}
        rotation={[0, Q, 0]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[inner * SQ2, t.e * SQ2, EAVE_RISE, 4, 1]} />
        <meshStandardMaterial
          color={EAVE}
          emissive={ROOF}
          emissiveIntensity={0.35}
          flatShading
        />
      </mesh>
      {/* main pitch */}
      <mesh
        position={[0, b + EAVE_RISE + (t.r - EAVE_RISE) / 2, 0]}
        rotation={[0, Q, 0]}
        castShadow
        receiveShadow
      >
        {last ? (
          <coneGeometry args={[inner * SQ2, t.r - EAVE_RISE, 4, 1]} />
        ) : (
          <cylinderGeometry
            args={[t.top * SQ2, inner * SQ2, t.r - EAVE_RISE, 4, 1]}
          />
        )}
        <meshStandardMaterial
          color={ROOF}
          emissive={ROOF}
          emissiveIntensity={0.25}
          flatShading
        />
      </mesh>
      {/* upturned corner tips */}
      {t.tips &&
        [0, 1, 2, 3].map((k) => (
          <group
            key={k}
            position={[0, b + EAVE_RISE * 0.5, 0]}
            rotation={[0, -Q + (k * Math.PI) / 2, 0]}
          >
            <mesh
              position={[t.e * SQ2 - 0.05, 0.12, 0]}
              rotation={[0, 0, -1.0]}
            >
              <coneGeometry args={[0.09, 0.42, 4]} />
              <Mat color={EAVE} />
            </mesh>
          </group>
        ))}
    </group>
  );
}

/** Diagonal carved struts from the wall up to the underside of the eave, on all 4 sides. */
function Struts({ t }: { t: Tier }) {
  if (!t.s) return null;
  const b = t.y + t.h + BAND_H;
  const y0 = b - Math.min(1.0, t.h * 0.75);
  const z0 = t.w;
  const z1 = t.e * 0.78;
  const dy = b - 0.04 - y0;
  const dz = z1 - z0;
  const len = Math.hypot(dy, dz);
  const ang = Math.atan2(dz, dy);
  const xs = Array.from({ length: t.s }, (_, k) =>
    t.s === 1 ? 0 : -t.w * 0.8 + (k * t.w * 1.6) / (t.s - 1),
  );
  return (
    <>
      {[0, 1, 2, 3].map((side) => (
        <group key={side} rotation={[0, (side * Math.PI) / 2, 0]}>
          {xs.map((x) => (
            <mesh
              key={x}
              position={[x, y0 + dy / 2, z0 + dz / 2]}
              rotation={[ang, 0, 0]}
            >
              <boxGeometry args={[0.1, len, 0.08]} />
              <Mat color={STRUT} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

/** Five-tiered Nepali pagoda on a stepped brick plinth. Footprint 7x7, ~15 units tall at scale 1. */
export function Pagoda({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position}>
      {/* collider sized explicitly rather than inheriting the visual group's scale */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[TERRACES[0] * scale, (PLINTH_H / 2) * scale, 3.5 * scale]}
          position={[0, (PLINTH_H / 2) * scale, 0]}
        />
      </RigidBody>
      <group scale={scale}>
        {/* terraces */}
        {TERRACES.map((hw, i) => (
          <mesh
            key={i}
            position={[0, STEP_H * (i + 0.5), PZ]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[hw * 2, STEP_H, hw * 2]} />
            <Mat color={i % 2 ? BRICK_DARK : BRICK} />
          </mesh>
        ))}
        {/* central staircase on the front (+z) */}
        {Array.from({ length: STAIR_STEPS }, (_, k) => {
          const front = FRONT - k * STAIR_RUN;
          const d = front - TOP_FRONT + 0.3;
          const h = (k + 1) * STAIR_RISE;
          return (
            <mesh
              key={k}
              position={[0, h / 2, front - d / 2]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[1.1, h, d]} />
              <Mat color={palette.stone} />
            </mesh>
          );
        })}

        {/* a guardian pair at every terrace level */}
        {GUARDIANS.map((_, k) =>
          [-0.85, 0.85].map((x) => <Guardian key={`${k}${x}`} k={k} x={x} />),
        )}

        <group position={[0, 0, PZ]}>
          {/* temple base + cella */}
          <mesh
            position={[0, PLINTH_H + BASE_H / 2, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry
              args={[COL_HALF * 2 + 0.3, BASE_H, COL_HALF * 2 + 0.3]}
            />
            <Mat color={palette.stone} />
          </mesh>
          <mesh position={[0, BODY_Y + COL_H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.2, COL_H, 2.2]} />
            <Mat color={WALL} />
          </mesh>
          <mesh position={[0, BODY_Y + 0.75, 1.11]}>
            <boxGeometry args={[0.7, 1.5, 0.04]} />
            <Mat color={WOOD} />
          </mesh>
          {/* colonnade */}
          {PILLARS.flatMap((a) =>
            PILLARS.filter(
              (b) => Math.abs(a) === COL_HALF || Math.abs(b) === COL_HALF,
            ).map((b) => (
              <mesh
                key={`${a}${b}`}
                position={[a, BODY_Y + COL_H / 2, b]}
                castShadow
              >
                <boxGeometry args={[0.16, COL_H, 0.16]} />
                <Mat color={WOOD} />
              </mesh>
            )),
          )}

          {/* tiers: wall section, carved band, struts, roof */}
          {STACK.map((t, i) => (
            <group key={i}>
              {i > 0 && (
                <mesh position={[0, t.y + t.h / 2, 0]} castShadow>
                  <boxGeometry args={[t.w * 2, t.h, t.w * 2]} />
                  <Mat color={WALL} />
                </mesh>
              )}
              <mesh position={[0, t.y + t.h + BAND_H / 2, 0]} castShadow>
                <boxGeometry args={[t.w * 2 + 0.2, BAND_H, t.w * 2 + 0.2]} />
                <Mat color={WOOD} />
              </mesh>
              <Struts t={t} />
              <Roof t={t} last={i === STACK.length - 1} />
            </group>
          ))}

          {/* gajur (golden finial) */}
          <group position={[0, SUMMIT - 0.1, 0]}>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.28, 0.34, 0.2, 8]} />
              <Mat color={GOLD} metal />
            </mesh>
            <mesh position={[0, 0.4, 0]}>
              <sphereGeometry args={[0.24, 8, 6]} />
              <Mat color={GOLD} metal />
            </mesh>
            <mesh position={[0, 0.75, 0]}>
              <cylinderGeometry args={[0.12, 0.18, 0.3, 8]} />
              <Mat color={GOLD} metal />
            </mesh>
            <mesh position={[0, 1.15, 0]}>
              <coneGeometry args={[0.14, 0.5, 8]} />
              <Mat color={GOLD} metal />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
