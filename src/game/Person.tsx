"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import type { Group, Object3D } from "three";
import { actors, angleDelta, freeLook, game, input, look, stick, walkAxes } from "./store";
import { approach } from "./Car";
import { PersonModel, emptyRig, type PersonRig, type RigPart } from "./PersonModel";

const WALK = 4.2;
const RUN = 7.5;
const JUMP = 7;
const BACK = 2.2;
const TURN = 2.8;

/** Cheap ground check: low enough to be on the ground, or on a crate/table. */
function isLowEnough(rb: RapierRigidBody) {
  return rb.translation().y < 2.6;
}

/**
 * The driver on foot. Tank-style controls (same keys/buttons as the car):
 * W/S walk forward/back, A/D turn, Shift run, Space jump. Mounted only while game.mode === "foot".
 * The mesh lives in PersonModel.tsx; this file moves and animates it.
 */
export function Person() {
  const [spawn] = useState(() => ({ ...actors.exitAt }));
  const body = useRef<RapierRigidBody>(null);
  const model = useRef<Group>(null);
  const rig = useRef<PersonRig>(emptyRig());
  const register = useCallback((part: RigPart, el: Object3D | null) => {
    const r = rig.current;
    const g = el as Group | null;
    if (part === "leg0") r.legs[0] = g;
    else if (part === "leg1") r.legs[1] = g;
    else if (part === "arm0") r.arms[0] = g;
    else if (part === "arm1") r.arms[1] = g;
    else if (part === "torso") r.torso = g;
    else r.muzzle = el;
  }, []);
  const yaw = useRef(spawn.yaw);
  const speed = useRef(0);
  const strafe = useRef(0);
  const phase = useRef(0);
  const hop = useRef(0);

  useEffect(() => {
    actors.person = body.current;
    actors.personYaw = yaw.current;
    return () => {
      actors.person = null;
      actors.muzzle = null;
    };
  }, []);

  useFrame((_, rawDt) => {
    const rb = body.current;
    if (!rb) return;
    actors.muzzle = rig.current.muzzle;
    const dt = Math.min(rawDt, 1 / 20);
    const { open, menuOpen } = game.get();
    const can = !open && !menuOpen;
    const axes = walkAxes();
    const throttle = can ? axes.throttle : 0;
    const turn = can ? axes.turn : 0;

    // Mouse captured or touch: face where the camera looks and strafe (GTA-style).
    // Otherwise (keyboard-only): A/D turn, like the car.
    const mouse = freeLook();
    if (mouse) yaw.current += angleDelta(yaw.current, look.yaw) * (1 - Math.exp(-dt * 18));
    else yaw.current += turn * TURN * dt;
    actors.personYaw = yaw.current;
    const target = throttle > 0 ? (input.run || stick.y > 0.9 ? RUN : WALK * throttle) : BACK * throttle;
    speed.current = approach(speed.current, target, 18 * dt);
    strafe.current = approach(strafe.current, mouse ? -turn * WALK * 0.85 : 0, 18 * dt);

    const fx = -Math.sin(yaw.current);
    const fz = -Math.cos(yaw.current);
    // right vector
    const rx = -fz;
    const rz = fx;
    const v = rb.linvel();
    // Space jumps when standing on something (resting vertical speed ~0).
    const grounded = Math.abs(v.y) < 0.4 && isLowEnough(rb);
    const vy = can && input.brake && grounded ? JUMP : v.y;
    rb.setLinvel(
      { x: fx * speed.current + rx * strafe.current, y: vy, z: fz * speed.current + rz * strafe.current },
      true,
    );

    // Visuals: face the walking direction, little hop out of the car, walk cycle, recoil.
    hop.current = Math.min(1, hop.current + dt * 3);
    const g = model.current;
    if (g) {
      g.rotation.y = yaw.current;
      g.position.y = Math.sin(hop.current * Math.PI) * 0.35;
    }
    const pace = Math.hypot(speed.current, strafe.current);
    const moving = Math.min(1, pace / 2);
    phase.current += (speed.current < 0 ? -pace : pace) * dt * 2.6;
    const swing = Math.sin(phase.current) * moving * 0.7;
    const [legL, legR] = rig.current.legs;
    if (legL) legL.rotation.x = swing;
    if (legR) legR.rotation.x = -swing;
    if (rig.current.torso) rig.current.torso.position.y = Math.abs(Math.cos(phase.current)) * moving * 0.04;
    const sinceShot = (performance.now() - actors.lastShot) / 1000;
    const recoil = sinceShot < 0.15 ? -0.25 * (1 - sinceShot / 0.15) : 0;
    rig.current.arms.forEach((a) => {
      if (a) a.rotation.x = recoil;
    });
  });

  return (
    <RigidBody
      ref={body}
      colliders={false}
      position={[spawn.x, 1, spawn.z]}
      lockRotations
      linearDamping={0.5}
      ccd
    >
      <CapsuleCollider args={[0.45, 0.32]} friction={0} />
      {/* feet are at y = -0.77 relative to the capsule centre */}
      <group ref={model}>
        <group position={[0, -0.77, 0]}>
          <PersonModel register={register} />
        </group>
      </group>
    </RigidBody>
  );
}
