"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CoefficientCombineRule, CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { Group, Quaternion, Vector3 } from "three";
import { CAR_START, TRACK_WIDTH, trackProject } from "./layout";
import { actors, driveAxes, game, input } from "./store";
import { palette } from "./palette";
import { mini, raceLocked } from "./minigames";

const MAX_SPEED = 13;
const MAX_REVERSE = 5;
const ACCEL = 7.5;
const BRAKE = 28;
const COAST = 4;
const STEER = 2.1;
/** Sideways grip (1/s): how fast lateral slip dies out. Low grip = sliding. */
const GRIP = 10;
const DRIFT_GRIP = 1.1;
/** Extra yaw while drifting, so the tail swings out. */
const DRIFT_YAW = 1.65;
/** Forward speed lost per second while handbrake-drifting. */
const DRIFT_DRAG = 3.5;
/** Below this speed the handbrake is just a brake. */
const DRIFT_MIN_SPEED = 5;
/** During a race, leaving the asphalt caps speed and drags the car down. */
const GRASS_MAX_SPEED = 6;
const GRASS_DRAG = 16;
/** Grace beyond the track edge before it counts as grass (kerbs, wide lines). */
const EDGE_GRACE = 0.9;
export const WHEEL_R = 0.44;

const quat = new Quaternion();
const fwd = new Vector3();
const right = new Vector3();

export const approach = (v: number, target: number, step: number) =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);

/** Flat-ish forward vector of a body (cars and people both face -z at yaw 0). */
export function forwardOf(rb: RapierRigidBody, out: Vector3) {
  const r = rb.rotation();
  quat.set(r.x, r.y, r.z, r.w);
  out.set(0, 0, -1).applyQuaternion(quat);
  out.y = 0;
  return out.normalize();
}

export const WHEELS: { x: number; z: number; front: boolean }[] = [
  { x: -0.84, z: -1.0, front: true },
  { x: 0.84, z: -1.0, front: true },
  { x: -0.84, z: 1.0, front: false },
  { x: 0.84, z: 1.0, front: false },
];

const TRIM = "#454b49";
const RIM = "#d9dcd8";
const HUB = "#7d8481";
const SIDE_GLASS = "#4f8288";
const SCREEN_GLASS = "#cfe7ea";

export function Wheel({ setRef }: { setRef: (g: Group | null) => void }) {
  return (
    <group ref={setRef}>
      {/* spinning part */}
      <group>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.3, 12]} />
          <meshStandardMaterial color={palette.ink} roughness={0.9} flatShading />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.26, 0.26, 0.32, 8]} />
          <meshStandardMaterial color={RIM} roughness={0.5} metalness={0.2} flatShading />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.12, 0.35, 6]} />
          <meshStandardMaterial color={HUB} flatShading />
        </mesh>
      </group>
    </group>
  );
}

/** A chunky toy hatchback: low nose, raised tail, faceted panels. Front is -z. */
export function CarBody({ paint = palette.terracotta }: { paint?: string }) {
  // Cabin is a 4-sided frustum (square-section cylinder) squashed to a rectangle.
  const cabinZ = 0.2;
  const rake = 0.377; // slope of the frustum faces
  return (
    <group>
      {/* dark chassis / skirt */}
      <mesh position={[0, -0.2, 0]} castShadow>
        <boxGeometry args={[1.6, 0.16, 3.0]} />
        <meshStandardMaterial color={palette.ink} />
      </mesh>
      {/* main body */}
      <mesh position={[0, 0.04, 0.02]} castShadow receiveShadow>
        <boxGeometry args={[1.66, 0.42, 3.15]} />
        <meshStandardMaterial color={paint} flatShading />
      </mesh>
      {/* hood sloping down to the nose, with twin cream stripes */}
      <group position={[0, 0.27, -0.95]} rotation={[-0.1, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.64, 0.14, 1.15]} />
          <meshStandardMaterial color={paint} flatShading />
        </mesh>
        {[-0.14, 0.14].map((x) => (
          <mesh key={x} position={[x, 0.075, 0]}>
            <boxGeometry args={[0.12, 0.01, 1.15]} />
            <meshStandardMaterial color={palette.cream} />
          </mesh>
        ))}
      </group>
      {/* raised belt / rear deck: the wedge rises toward the tail */}
      <mesh position={[0, 0.33, 0.6]} rotation={[-0.05, 0, 0]} castShadow>
        <boxGeometry args={[1.66, 0.2, 1.95]} />
        <meshStandardMaterial color={paint} flatShading />
      </mesh>
      {/* glass cabin (darker side glass) */}
      <group position={[0, 0.64, cabinZ]} scale={[0.78, 1, 0.95]}>
        <mesh rotation={[0, Math.PI / 4, 0]} castShadow>
          <cylinderGeometry args={[0.8 * Math.SQRT2, Math.SQRT2, 0.48, 4]} />
          <meshStandardMaterial color={SIDE_GLASS} roughness={0.2} metalness={0.3} flatShading />
        </mesh>
      </group>
      {/* bright windscreen + rear window */}
      <mesh position={[0, 0.64, cabinZ - 0.855 - 0.012]} rotation={[rake, 0, 0]}>
        <boxGeometry args={[1.22, 0.46, 0.02]} />
        <meshStandardMaterial color={SCREEN_GLASS} roughness={0.1} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.64, cabinZ + 0.855 + 0.012]} rotation={[-rake, 0, 0]}>
        <boxGeometry args={[1.1, 0.4, 0.02]} />
        <meshStandardMaterial color={SCREEN_GLASS} roughness={0.1} metalness={0.1} />
      </mesh>
      {/* cream roof */}
      <mesh position={[0, 0.9, cabinZ]} castShadow>
        <boxGeometry args={[1.36, 0.08, 1.56]} />
        <meshStandardMaterial color={palette.cream} flatShading />
      </mesh>
      {/* B-pillars */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.71, 0.64, cabinZ + 0.1]} rotation={[0, 0, s * 0.32]}>
          <boxGeometry args={[0.03, 0.5, 0.12]} />
          <meshStandardMaterial color={palette.cream} />
        </mesh>
      ))}
      {/* flared wheel arches */}
      {WHEELS.map((w) => (
        <mesh
          key={`${w.x}${w.z}`}
          position={[Math.sign(w.x) * 0.9, -0.4 + WHEEL_R, w.z]}
          rotation={[0, Math.PI / 2, 0]}
          castShadow
        >
          <torusGeometry args={[WHEEL_R + 0.07, 0.08, 4, 8, Math.PI]} />
          <meshStandardMaterial color={TRIM} flatShading />
        </mesh>
      ))}
      {/* bumpers wrapping the corners */}
      {[-1, 1].map((e) => (
        <group key={e} position={[0, -0.1, e * 1.6]}>
          <mesh castShadow>
            <boxGeometry args={[1.62, 0.2, 0.2]} />
            <meshStandardMaterial color={TRIM} flatShading />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.8, 0, -e * 0.02]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <boxGeometry args={[0.2, 0.2, 0.2]} />
              <meshStandardMaterial color={TRIM} flatShading />
            </mesh>
          ))}
        </group>
      ))}
      {/* grille */}
      <mesh position={[0, 0.1, -1.56]}>
        <boxGeometry args={[0.6, 0.12, 0.03]} />
        <meshStandardMaterial color={palette.ink} />
      </mesh>
      {/* headlights */}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.13, -1.57]}>
          <boxGeometry args={[0.34, 0.13, 0.04]} />
          <meshStandardMaterial color="#ffe9a8" emissive="#ffd76a" emissiveIntensity={0.6} />
        </mesh>
      ))}
      {/* tail lights */}
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} position={[x, 0.3, 1.6]}>
          <boxGeometry args={[0.24, 0.1, 0.04]} />
          <meshStandardMaterial color="#d23a2c" emissive="#c8382c" emissiveIntensity={0.4} />
        </mesh>
      ))}
      {/* number plate */}
      <mesh position={[0, 0.12, 1.6]}>
        <boxGeometry args={[0.5, 0.13, 0.02]} />
        <meshStandardMaterial color={palette.cream} />
      </mesh>
      {/* side mirrors */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.88, 0.5, -0.5]} castShadow>
          <boxGeometry args={[0.12, 0.1, 0.18]} />
          <meshStandardMaterial color={paint} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Low-detail car for the computer racers: the same silhouette and colours as
 * CarBody + Wheel (~11 meshes instead of ~42), with only the body casting a
 * shadow. Wheels are plain groups so callers can spin `children[0]`.
 */
export function CarLite({
  paint = palette.terracotta,
  setWheel,
}: {
  paint?: string;
  setWheel?: (i: number, g: Group | null) => void;
}) {
  return (
    <group>
      <mesh position={[0, -0.08, 0.02]} castShadow>
        <boxGeometry args={[1.66, 0.5, 3.15]} />
        <meshStandardMaterial color={paint} flatShading />
      </mesh>
      <mesh position={[0, 0.33, 0.6]}>
        <boxGeometry args={[1.66, 0.2, 1.95]} />
        <meshStandardMaterial color={paint} flatShading />
      </mesh>
      <group position={[0, 0.64, 0.2]} scale={[0.78, 1, 0.95]}>
        <mesh rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[0.8 * Math.SQRT2, Math.SQRT2, 0.48, 4]} />
          <meshStandardMaterial color={SIDE_GLASS} roughness={0.2} metalness={0.3} flatShading />
        </mesh>
      </group>
      <mesh position={[0, 0.9, 0.2]}>
        <boxGeometry args={[1.36, 0.08, 1.56]} />
        <meshStandardMaterial color={palette.cream} flatShading />
      </mesh>
      {WHEELS.map((w, i) => (
        <group key={i} position={[w.x, -0.4 + WHEEL_R, w.z]}>
          <group ref={(g) => setWheel?.(i, g)}>
            <group>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.3, 8]} />
                <meshStandardMaterial color={palette.ink} flatShading />
              </mesh>
            </group>
          </group>
        </group>
      ))}
    </group>
  );
}

export function Car() {
  const body = useRef<RapierRigidBody>(null);
  const wheels = useRef<(Group | null)[]>([]);
  /** 0..1 blend toward drift handling, eased so grip returns smoothly. */
  const driftAmt = useRef(0);

  useEffect(() => {
    actors.car = body.current;
    return () => {
      actors.car = null;
    };
  }, []);

  useFrame((_, rawDt) => {
    const rb = body.current;
    if (!rb) return;
    const dt = Math.min(rawDt, 1 / 20);
    forwardOf(rb, fwd);

    // Arcade driving: control the forward speed directly; sideways slip is
    // damped by tyre grip. Handbrake (Space) + steering at speed drops the
    // grip and adds yaw, so the tail swings out and the car slides: a drift.
    const { started, open, menuOpen, mode } = game.get();
    const canDrive = started && !open && !menuOpen && mode === "car" && !raceLocked();
    const v = rb.linvel();
    right.set(-fwd.z, 0, fwd.x);
    const speed = v.x * fwd.x + v.z * fwd.z;
    const lateral = v.x * right.x + v.z * right.z;
    const axes = driveAxes();
    const throttle = canDrive ? axes.throttle : 0;
    const steer = canDrive ? axes.steer : 0;

    const wantsDrift = canDrive && input.brake && Math.abs(steer) > 0.25 && speed > DRIFT_MIN_SPEED;
    // Keep sliding while the car is still sideways, even after letting go.
    const sliding = driftAmt.current > 0.05 && Math.abs(lateral) > 2 && steer !== 0;
    driftAmt.current = approach(driftAmt.current, wantsDrift || sliding ? 1 : 0, dt * (wantsDrift ? 5 : 1.6));
    const drift = driftAmt.current;

    // Off the racing surface during a race = grass: slow and draggy, so
    // cutting corners doesn't pay.
    let offTrack = false;
    if (mini.get().race.phase === "running") {
      const t = rb.translation();
      offTrack = trackProject(t.x, t.z).off > TRACK_WIDTH / 2 + EDGE_GRACE;
    }
    actors.carOffTrack = offTrack;
    const top = offTrack ? GRASS_MAX_SPEED : MAX_SPEED;

    let next: number;
    if (wantsDrift) next = approach(speed, throttle > 0 ? MAX_SPEED * 0.85 : 0, (throttle > 0 ? ACCEL * 0.4 : DRIFT_DRAG) * dt);
    else if (!canDrive || input.brake) next = approach(speed, 0, BRAKE * dt);
    else if (throttle > 0) {
      // The joystick can ask for part throttle: ease down to it rather than braking.
      const want = top * throttle;
      const rate = speed < 0 || speed > top ? GRASS_DRAG : speed > want ? COAST : ACCEL;
      next = approach(speed, want, rate * dt);
    } else if (throttle < 0) next = approach(speed, MAX_REVERSE * throttle, (speed > 0 ? BRAKE : ACCEL) * dt);
    else next = approach(speed, 0, COAST * dt);

    if (offTrack && next > GRASS_MAX_SPEED) next = approach(next, GRASS_MAX_SPEED, GRASS_DRAG * dt);
    const grip = GRIP + (DRIFT_GRIP - GRIP) * drift;
    const nextLat = lateral * Math.exp(-grip * dt);
    rb.setLinvel(
      { x: fwd.x * next + right.x * nextLat, y: v.y, z: fwd.z * next + right.z * nextLat },
      true,
    );
    const steerFactor = Math.max(-1, Math.min(1, next / 4));
    rb.setAngvel({ x: 0, y: steer * STEER * steerFactor * (1 + (DRIFT_YAW - 1) * drift), z: 0 }, true);

    actors.carSpeed = next;
    actors.carThrottle = throttle;
    actors.carSlip = canDrive ? Math.abs(nextLat) : 0;

    // Wheels: spin + front steering
    const spin = (next * dt) / WHEEL_R;
    wheels.current.forEach((w, i) => {
      if (!w) return;
      w.children[0].rotation.x -= spin;
      if (WHEELS[i].front) w.rotation.y = approach(w.rotation.y, steer * 0.45, dt * 4);
    });
  });

  return (
    <RigidBody
      ref={body}
      colliders={false}
      position={[CAR_START.pos[0], 0.7, CAR_START.pos[1]]}
      rotation={[0, CAR_START.yaw, 0]}
      enabledRotations={[false, true, false]}
      linearDamping={0.2}
      angularDamping={4}
      ccd
    >
      {/* No contact friction: speed and sideways grip are set by the driving
          model above. With friction the ground fought the throttle (and killed
          drifts), most visibly at low frame rates. */}
      <CuboidCollider
        args={[0.9, 0.4, 1.6]}
        friction={0}
        frictionCombineRule={CoefficientCombineRule.Min}
        restitution={0.1}
      />
      <CarBody />
      {WHEELS.map((w, i) => (
        <group key={i} position={[w.x, -0.4 + WHEEL_R, w.z]}>
          <Wheel setRef={(g) => void (wheels.current[i] = g)} />
        </group>
      ))}
    </RigidBody>
  );
}
