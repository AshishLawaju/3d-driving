"use client";

import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useReducedMotion } from "motion/react";
import { Euler, type Group, type MeshBasicMaterial } from "three";
import { site } from "@/content/site";
import {
  ABOUT_HALL,
  LIBRARY,
  PAGODA,
  CALL_KIOSK,
  CALL_TRIGGER,
  FORECOURT_PAD_X,
  PAGODA_SCALE,
  POST_BOX,
  SKILL_LANE_Z,
  experiencePosts,
  projectBooths,
  skillBlocks,
} from "./layout";
import { palette } from "./palette";
import { Pagoda } from "./Pagoda";
import { useGame } from "./store";

export const FONT = "/fonts/display-700.woff";

/** Turns a 3-sided cylinder into a gable prism: ridge along x, apex up. */
const GABLE = new Euler(0, -Math.PI / 2, -Math.PI / 2, "ZYX");

/** Sign boards: a touch of self-glow so they stay readable when facing away from the sun. */
export function SignMaterial({ color }: { color: string }) {
  return <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />;
}

/** Gentle vertical bob (+ optional sway). Disabled for prefers-reduced-motion. */
export function Bob({
  children,
  amp = 0.12,
  speed = 1.4,
  offset = 0,
  sway = false,
}: {
  children: ReactNode;
  amp?: number;
  speed?: number;
  offset?: number;
  sway?: boolean;
}) {
  const ref = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    if (reduced) {
      g.position.y = 0;
      g.rotation.y = 0;
      return;
    }
    const t = clock.elapsedTime * speed + offset;
    g.position.y = Math.sin(t) * amp;
    if (sway) g.rotation.y = Math.sin(t * 0.5) * 0.12;
  });
  return <group ref={ref}>{children}</group>;
}

/** Glowing ring on the ground that lights up when the car is parked at a stop. */
export function Pad({ x, z, id, r = 1.6 }: { x: number; z: number; id: string; r?: number }) {
  const active = useGame((s) => s.nearby === id);
  const reduced = useReducedMotion();
  const mat = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const m = mat.current;
    if (!m) return;
    if (active) m.opacity = 0.95;
    else m.opacity = reduced ? 0.6 : 0.5 + 0.12 * Math.sin(clock.elapsedTime * 1.6 + x * 0.35);
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.06, z]}>
      <ringGeometry args={[r - 0.25, r, 32]} />
      <meshBasicMaterial ref={mat} color={active ? palette.terracotta : palette.marigold} transparent opacity={active ? 0.95 : 0.6} />
    </mesh>
  );
}

export function Label({
  text,
  size = 0.5,
  color = palette.ink,
  maxWidth,
}: {
  text: string;
  size?: number;
  color?: string;
  maxWidth?: number;
}) {
  return (
    <Text
      font={FONT}
      fontSize={size}
      color={color}
      anchorX="center"
      anchorY="middle"
      maxWidth={maxWidth}
      textAlign="center"
    >
      {text}
    </Text>
  );
}

function AboutHall() {
  const [x, z] = ABOUT_HALL;
  return (
    <group>
      <RigidBody type="fixed" colliders={false} position={[x, 0, z]}>
        <CuboidCollider args={[3.5, 2, 3]} position={[0, 2, 0]} />
        <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[7, 3.6, 6]} />
          <meshStandardMaterial color={palette.cream} flatShading />
        </mesh>
        <mesh position={[0, 4.6, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[5.2, 2.2, 4]} />
          <meshStandardMaterial color={palette.terracotta} flatShading />
        </mesh>
        {/* door + windows facing the plaza (+x) */}
        <mesh position={[3.51, 1.1, 0]}>
          <boxGeometry args={[0.05, 2.2, 1.4]} />
          <meshStandardMaterial color={palette.teal} />
        </mesh>
        {[-2, 2].map((wz) => (
          <mesh key={wz} position={[3.51, 2, wz]}>
            <boxGeometry args={[0.05, 1, 1]} />
            <meshStandardMaterial color={palette.glass} />
          </mesh>
        ))}
        {/* clock tower */}
        <mesh position={[0, 6.3, 0]} castShadow>
          <boxGeometry args={[1.2, 1.6, 1.2]} />
          <meshStandardMaterial color={palette.cream} flatShading />
        </mesh>
      </RigidBody>
      {/* floating sign */}
      <group position={[x + 4.2, 4.6, z]} rotation={[0, Math.PI / 2, 0]}>
        <Bob>
          <mesh>
            <boxGeometry args={[4.4, 1.3, 0.15]} />
            <SignMaterial color={palette.sign} />
          </mesh>
          <group position={[0, 0.15, 0.09]}>
            <Label text="ABOUT ME" size={0.5} color={palette.cream} />
          </group>
          <group position={[0, -0.32, 0.09]}>
            <Label text={site.displayName} size={0.26} color={palette.marigold} />
          </group>
        </Bob>
      </group>
      <Pad x={-5.5} z={z} id="about" />
    </group>
  );
}

function Signposts() {
  return (
    <>
      {experiencePosts.map((p, i) => {
        const job = site.experience[i];
        // Face toward the road and slightly toward an oncoming (north-bound) car.
        const yaw = p.side > 0 ? -0.6 : 0.6;
        return (
          <group key={i}>
            <RigidBody type="fixed" colliders={false} position={[p.pos[0], 0, p.pos[1]]}>
              <CylinderCollider args={[1.5, 0.2]} position={[0, 1.5, 0]} />
              <mesh position={[0, 1.6, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.15, 3.2, 8]} />
                <meshStandardMaterial color={palette.wood} flatShading />
              </mesh>
            </RigidBody>
            <group position={[p.pos[0], 3.2, p.pos[1]]} rotation={[0, yaw, 0]}>
              <Bob amp={0.06} offset={i * 1.3} sway>
                <mesh castShadow>
                  <boxGeometry args={[3.6, 1.4, 0.12]} />
                  <SignMaterial color={palette.sign} />
                </mesh>
                <mesh position={[0, 0.62, 0.07]}>
                  <boxGeometry args={[3.6, 0.16, 0.02]} />
                  <meshStandardMaterial color={palette.marigold} />
                </mesh>
                <group position={[0, 0.18, 0.08]}>
                  <Label text={job.company} size={0.36} color={palette.cream} maxWidth={3.3} />
                </group>
                <group position={[0, -0.32, 0.08]}>
                  <Label text={`${job.role} · ${job.period}`} size={0.18} color={palette.marigold} maxWidth={3.3} />
                </group>
              </Bob>
            </group>
            <Pad x={p.trigger[0]} z={p.trigger[1]} id={`experience-${i}`} />
          </group>
        );
      })}
    </>
  );
}

function Booths() {
  return (
    <>
      {projectBooths.map((b, i) => {
        const project = site.projects[i];
        const awning = i % 2 === 0 ? palette.terracotta : palette.teal;
        return (
          <group key={i}>
            <RigidBody type="fixed" colliders={false} position={[b.pos[0], 0, b.pos[1]]}>
              <CuboidCollider args={[2.2, 1.6, 1.4]} position={[0, 1.6, -0.3]} />
              {/* counter */}
              <mesh position={[0, 0.6, 0.8]} castShadow receiveShadow>
                <boxGeometry args={[4.2, 1.2, 0.9]} />
                <meshStandardMaterial color={palette.wood} flatShading />
              </mesh>
              {/* back wall */}
              <mesh position={[0, 1.5, -1.6]} castShadow receiveShadow>
                <boxGeometry args={[4.4, 3, 0.2]} />
                <meshStandardMaterial color={palette.cream} flatShading />
              </mesh>
              {/* posts */}
              {[-2, 2].map((px) => (
                <mesh key={px} position={[px, 1.6, 1.15]} castShadow>
                  <boxGeometry args={[0.18, 3.2, 0.18]} />
                  <meshStandardMaterial color={palette.wood} />
                </mesh>
              ))}
              {/* striped awning */}
              {[-1.65, -0.55, 0.55, 1.65].map((sx, si) => (
                <mesh key={sx} position={[sx, 3.3, 0]} rotation={[0.25, 0, 0]} castShadow>
                  <boxGeometry args={[1.1, 0.12, 3.3]} />
                  <meshStandardMaterial color={si % 2 === 0 ? awning : palette.cream} flatShading />
                </mesh>
              ))}
            </RigidBody>
            <group position={[b.pos[0], 4.9, b.pos[1] + 0.6]}>
              <Bob offset={i * 0.9}>
                <mesh>
                  <boxGeometry args={[5.6, 1.7, 0.12]} />
                  <SignMaterial color={palette.sign} />
                </mesh>
                <mesh position={[0, 0.78, 0.07]}>
                  <boxGeometry args={[5.6, 0.14, 0.02]} />
                  <meshStandardMaterial color={palette.marigold} />
                </mesh>
                <group position={[0, 0.22, 0.08]}>
                  <Label text={project.name} size={0.6} color={palette.cream} maxWidth={5.2} />
                </group>
                <group position={[0, -0.5, 0.08]}>
                  {/* long lists get smaller type so they stay on one line */}
                  <Label
                    text={project.tech.join(" · ")}
                    size={Math.min(0.3, 9.4 / project.tech.join(" · ").length)}
                    color={palette.marigold}
                  />
                </group>
              </Bob>
            </group>
            <Pad x={b.trigger[0]} z={b.trigger[1]} id={`project-${i}`} />
          </group>
        );
      })}
      {/* street sign at the corner */}
      <group position={[5, 2.6, -14.6]} rotation={[0, -0.4, 0]}>
        <Bob amp={0.05} sway>
          <mesh>
            <boxGeometry args={[2.8, 0.7, 0.1]} />
            <SignMaterial color={palette.sign} />
          </mesh>
          <group position={[0, 0, 0.06]}>
            <Label text="PROJECTS →" size={0.3} color={palette.cream} />
          </group>
        </Bob>
      </group>
    </>
  );
}

function SkillBlocks() {
  return (
    <>
      {skillBlocks.map((b, i) => {
        const color = palette.blocks[b.groupIndex % palette.blocks.length];
        return (
          <group key={i} position={[b.pos[0], 0, b.pos[1]]}>
            <RigidBody type="fixed" colliders={false}>
              <CuboidCollider args={[1.1, 1.1, 1.1]} position={[0, 1.1, 0]} />
              <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.2, 2.2, 2.2]} />
                <meshStandardMaterial color={color} flatShading />
              </mesh>
            </RigidBody>
            <group position={[0, 1.25, 1.12]}>
              <Label text={b.name} size={0.32} color={palette.cream} maxWidth={2} />
            </group>
            <group position={[0, 0.55, 1.12]}>
              <Label text={b.group.toUpperCase()} size={0.14} color={palette.sand} maxWidth={2} />
            </group>
            <group position={[0, 3, 0]}>
              <Bob amp={0.1} offset={i * 0.7}>
                <mesh rotation={[0, Math.PI / 4, 0]} castShadow>
                  <octahedronGeometry args={[0.3, 0]} />
                  <meshStandardMaterial color={color} flatShading />
                </mesh>
              </Bob>
            </group>
          </group>
        );
      })}
      {/* lane sign */}
      <group position={[-6, 2.6, SKILL_LANE_Z + 3]} rotation={[0, 0.5, 0]}>
        <Bob amp={0.05} sway>
          <mesh>
            <boxGeometry args={[2.6, 0.7, 0.1]} />
            <SignMaterial color={palette.sign} />
          </mesh>
          <group position={[0, 0, 0.06]}>
            <Label text="← SKILLS" size={0.3} color={palette.cream} />
          </group>
        </Bob>
      </group>
      {skillBlocks.map((b, i) => (
        <Pad key={i} x={b.pos[0]} z={SKILL_LANE_Z} id="skills" r={1.2} />
      ))}
    </>
  );
}

function Library() {
  const [x, z] = LIBRARY;
  const paper = site.research[0];
  return (
    <group>
      <RigidBody type="fixed" colliders={false} position={[x, 0, z]}>
        <CuboidCollider args={[2.9, 1.8, 2.5]} position={[-0.4, 1.8, 0]} />
        <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[5, 3, 5]} />
          <meshStandardMaterial color={palette.teal} flatShading />
        </mesh>
        {/* pediment roof */}
        <mesh position={[0, 3.45, 0]} rotation={GABLE} scale={[3.2, 1, 1]} castShadow>
          <cylinderGeometry args={[0.9, 0.9, 5.6, 3]} />
          <meshStandardMaterial color={palette.cream} flatShading />
        </mesh>
        {/* columns facing the plaza (-x) */}
        {[-1.6, -0.55, 0.55, 1.6].map((cz) => (
          <mesh key={cz} position={[-2.8, 1.4, cz]} castShadow>
            <cylinderGeometry args={[0.18, 0.18, 2.8, 8]} />
            <meshStandardMaterial color={palette.cream} flatShading />
          </mesh>
        ))}
        <mesh position={[-2.51, 1, 0]}>
          <boxGeometry args={[0.05, 2, 1]} />
          <meshStandardMaterial color={palette.wood} />
        </mesh>
        {/* steps */}
        <mesh position={[-3.1, 0.1, 0]} receiveShadow>
          <boxGeometry args={[1, 0.2, 4.2]} />
          <meshStandardMaterial color={palette.stone} flatShading />
        </mesh>
      </RigidBody>
      {/* floating open book + sign */}
      <group position={[x - 3.4, 5.3, z]} rotation={[0, -Math.PI / 2, 0]}>
        <Bob>
          <mesh>
            <boxGeometry args={[4.2, 1.3, 0.12]} />
            <SignMaterial color={palette.sign} />
          </mesh>
          <group position={[0, 0.2, 0.08]}>
            <Label text="RESEARCH" size={0.42} color={palette.cream} />
          </group>
          {paper && (
            <group position={[0, -0.3, 0.08]}>
              <Label text={`${paper.shortTitle} · ${paper.year}`} size={0.22} color={palette.marigold} maxWidth={3.9} />
            </group>
          )}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.38, 1.1, 0]} rotation={[0, 0, side * -0.3]}>
              <boxGeometry args={[0.75, 0.05, 0.55]} />
              <meshStandardMaterial color={palette.sand} />
            </mesh>
          ))}
        </Bob>
      </group>
      <Pad x={FORECOURT_PAD_X} z={z} id="research" />
    </group>
  );
}

function PostBox() {
  const [x, z] = POST_BOX;
  return (
    <group>
      <RigidBody type="fixed" colliders={false} position={[x, 0, z]}>
        <CylinderCollider args={[0.9, 0.5]} position={[0, 0.9, 0]} />
        <mesh position={[0, 0.85, 0]} castShadow>
          <cylinderGeometry args={[0.45, 0.5, 1.7, 14]} />
          <meshStandardMaterial color={palette.terracottaDark} flatShading />
        </mesh>
        <mesh position={[0, 1.8, 0]} castShadow>
          <sphereGeometry args={[0.47, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={palette.terracottaDark} flatShading />
        </mesh>
        <mesh position={[-0.47, 1.3, 0]}>
          <boxGeometry args={[0.05, 0.1, 0.5]} />
          <meshStandardMaterial color={palette.ink} />
        </mesh>
      </RigidBody>
      <group position={[x, 3.1, z]} rotation={[0, -Math.PI / 2, 0]}>
        <Bob>
          <mesh>
            <boxGeometry args={[2.8, 0.8, 0.1]} />
            <SignMaterial color={palette.sign} />
          </mesh>
          <group position={[0, 0, 0.06]}>
            <Label text="CONTACT" size={0.38} color={palette.cream} />
          </group>
        </Bob>
      </group>
      <Pad x={FORECOURT_PAD_X} z={z} id="contact" />
    </group>
  );
}

const WA_GREEN = "#1f8f4e";
const WA_DARK = "#146b39";

/**
 * Call centre: a little green phone kiosk with a counter window, a desk phone
 * and a bobbing chat-bubble sign. Its panel links to WhatsApp. Built with its
 * front at +z, then turned so the window faces the plaza (-x).
 */
function CallKiosk() {
  const [x, z] = CALL_KIOSK;
  return (
    <group>
      <RigidBody type="fixed" colliders={false} position={[x, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
        <CuboidCollider args={[1.3, 1.4, 1.1]} position={[0, 1.4, 0]} />
        {/* plinth, back + side walls, counter, roof with a white trim band */}
        <mesh position={[0, 0.1, 0]} receiveShadow>
          <boxGeometry args={[2.8, 0.2, 2.4]} />
          <meshStandardMaterial color={palette.stone} flatShading />
        </mesh>
        <mesh position={[0, 1.45, -0.95]} castShadow>
          <boxGeometry args={[2.6, 2.5, 0.3]} />
          <meshStandardMaterial color={WA_GREEN} flatShading />
        </mesh>
        {[-1.15, 1.15].map((sx) => (
          <mesh key={sx} position={[sx, 1.45, 0]} castShadow>
            <boxGeometry args={[0.3, 2.5, 2.2]} />
            <meshStandardMaterial color={WA_GREEN} flatShading />
          </mesh>
        ))}
        <mesh position={[0, 0.6, 0.85]} castShadow>
          <boxGeometry args={[2.6, 0.8, 0.5]} />
          <meshStandardMaterial color={WA_DARK} flatShading />
        </mesh>
        <mesh position={[0, 1.05, 0.9]}>
          <boxGeometry args={[2.7, 0.1, 0.7]} />
          <meshStandardMaterial color={palette.cream} flatShading />
        </mesh>
        <mesh position={[0, 2.85, 0.05]} castShadow>
          <boxGeometry args={[3.0, 0.3, 2.7]} />
          <meshStandardMaterial color={palette.cream} flatShading />
        </mesh>
        <mesh position={[0, 2.62, 1.39]}>
          <boxGeometry args={[3.0, 0.16, 0.04]} />
          <meshStandardMaterial color={WA_GREEN} />
        </mesh>
        {/* desk phone on the counter */}
        <group position={[0.55, 1.1, 0.85]} rotation={[0, -0.35, 0]}>
          <mesh position={[0, 0.09, 0]} castShadow>
            <boxGeometry args={[0.5, 0.18, 0.36]} />
            <meshStandardMaterial color={palette.ink} flatShading />
          </mesh>
          <mesh position={[0, 0.24, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <capsuleGeometry args={[0.06, 0.4, 2, 6]} />
            <meshStandardMaterial color={palette.ink} flatShading />
          </mesh>
          <mesh position={[0, 0.185, 0.12]}>
            <boxGeometry args={[0.22, 0.02, 0.1]} />
            <meshStandardMaterial color={WA_GREEN} emissive={WA_GREEN} emissiveIntensity={0.6} />
          </mesh>
        </group>
        {/* chat bubble icon painted on the back wall, visible through the window */}
        <group position={[0, 1.75, -0.79]}>
          <mesh>
            <circleGeometry args={[0.42, 20]} />
            <meshStandardMaterial color={palette.cream} />
          </mesh>
          <mesh position={[-0.3, -0.34, 0]} rotation={[0, 0, 0.6]}>
            <circleGeometry args={[0.13, 3]} />
            <meshStandardMaterial color={palette.cream} />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <ringGeometry args={[0.16, 0.24, 20, 1, 0.5, 4.6]} />
            <meshStandardMaterial color={WA_GREEN} />
          </mesh>
        </group>
      </RigidBody>
      <group position={[x, 4.25, z]} rotation={[0, -Math.PI / 2, 0]}>
        <Bob offset={1.7}>
          <mesh>
            <boxGeometry args={[3.4, 1.15, 0.1]} />
            <SignMaterial color={palette.sign} />
          </mesh>
          <group position={[0, 0.18, 0.06]}>
            <Label text="CALL CENTRE" size={0.38} color={palette.cream} />
          </group>
          <group position={[0, -0.28, 0.06]}>
            <Label text="Chat on WhatsApp" size={0.2} color={palette.marigold} />
          </group>
        </Bob>
      </group>
      <Pad x={CALL_TRIGGER[0]} z={CALL_TRIGGER[1]} id="call" />
    </group>
  );
}

export function Stops() {
  return (
    <>
      <Pagoda position={[PAGODA[0], 0, PAGODA[1]]} scale={PAGODA_SCALE} />
      <AboutHall />
      <Signposts />
      <Booths />
      <SkillBlocks />
      <Library />
      <PostBox />
      <CallKiosk />
    </>
  );
}
