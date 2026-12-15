"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Euler, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { CAR_START, TRIGGER_RADIUS, stopById, stops, type Vec2 } from "./layout";
import { actors, angleDelta, commands, freeLook, game, look } from "./store";
import { forwardOf } from "./Car";
import { mini } from "./minigames";
import { randomSkin } from "./gunSkins";

const ENTER_RADIUS = 3.2;
/** Lowest the chase camera may sit above the ground plane (y = 0). */
const CAM_MIN_Y = 0.5;
/** Default downward pitch; the camera eases back to it when recentring. */
const PITCH_REST = 0.42;
/** Stepping out on touch: start nearly level, so the crosshair isn't on the ground. */
const PITCH_AIM = 0.12;

const quat = new Quaternion();
const euler = new Euler();
const fwd = new Vector3();
const camTarget = new Vector3();
const lookTarget = new Vector3();
const lookCurrent = new Vector3();

function nearestStop(x: number, z: number) {
  let best: string | null = null;
  let bestD = TRIGGER_RADIUS;
  const phase = mini.get().race.phase;
  for (const s of stops) {
    // the race ring sits on the track: ignore it while racing over it
    if (s.id === "race" && (phase === "countdown" || phase === "running")) continue;
    for (const [tx, tz] of s.triggers) {
      const d = Math.hypot(x - tx, z - tz);
      if (d < bestD) {
        bestD = d;
        best = s.id;
      }
    }
  }
  return best;
}

/**
 * Glue that runs every frame: one-shot commands (teleport, reset, get in/out),
 * stop detection for whichever actor is active, and the chase camera.
 */
export function Rig() {
  const snap = useRef(true);

  const placeCar = (pos: Vec2, yaw: number) => {
    const rb = actors.car;
    if (!rb) return;
    quat.setFromEuler(euler.set(0, yaw, 0));
    rb.setTranslation({ x: pos[0], y: 0.7, z: pos[1] }, true);
    rb.setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }, true);
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
    game.set({ mode: "car", nearCar: false });
    snap.current = true;
  };

  useFrame((state, rawDt) => {
    const car = actors.car;
    if (!car) return;
    const dt = Math.min(rawDt, 1 / 20);

    // --- commands
    if (commands.teleportTo) {
      const stop = stopById(commands.teleportTo);
      commands.teleportTo = null;
      if (stop) placeCar(stop.spawn.pos, stop.spawn.yaw);
    }
    if (commands.placeCarAt) {
      const { pos, yaw } = commands.placeCarAt;
      commands.placeCarAt = null;
      placeCar(pos, yaw);
    }
    if (commands.reset) {
      commands.reset = false;
      placeCar(CAR_START.pos, CAR_START.yaw);
      game.set({ targetsVersion: game.get().targetsVersion + 1 });
    }
    if (car.translation().y < -5) placeCar(CAR_START.pos, CAR_START.yaw);
    if (actors.person && actors.person.translation().y < -5) placeCar(CAR_START.pos, CAR_START.yaw);

    const { mode, nearCar } = game.get();
    if (commands.toggleVehicle) {
      commands.toggleVehicle = false;
      if (mode === "car") {
        // Step out on the driver's (left) side.
        const t = car.translation();
        forwardOf(car, fwd);
        actors.exitAt = {
          x: t.x + fwd.z * 2.1,
          z: t.z - fwd.x * 2.1,
          yaw: Math.atan2(-fwd.x, -fwd.z),
        };
        if (look.touch) look.pitch = PITCH_AIM;
        game.set({ mode: "foot", nearCar: true, gunSkin: randomSkin(game.get().gunSkin) });
        return; // Person mounts next render
      } else if (nearCar) {
        game.set({ mode: "car", nearCar: false });
      }
    }

    // --- who are we following?
    const person = mode === "foot" ? actors.person : null;
    const target = person ?? car;
    const t = target.translation();
    if (person) {
      const yaw = actors.personYaw;
      fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      const ct = car.translation();
      const close = Math.hypot(t.x - ct.x, t.z - ct.z) < ENTER_RADIUS;
      if (close !== nearCar) game.set({ nearCar: close });
    } else {
      forwardOf(car, fwd);
    }

    const near = nearestStop(t.x, t.z);
    if (near !== game.get().nearby) game.set({ nearby: near });

    // --- chase camera (GTA-style): orbit by mouse yaw/pitch; without recent
    // mouse movement, swing back behind whatever we're following.
    const actorYaw = Math.atan2(-fwd.x, -fwd.z);
    const idle = !look.dragging && performance.now() - look.lastMove > 1400;
    if (snap.current) look.yaw = actorYaw;
    else if (idle && !(person && freeLook())) {
      const ease = 1 - Math.exp(-dt * 2.5);
      look.yaw += angleDelta(look.yaw, actorYaw) * ease;
      look.pitch += (PITCH_REST - look.pitch) * ease;
    }

    const aspect = state.size.width / Math.max(1, state.size.height);
    const narrow = Math.min(1, Math.max(0, (1.25 - aspect) / 0.75));
    const onFoot = !!person;
    const len = (onFoot ? 6.2 : 10.3) + (onFoot ? 2.5 : 4.5) * narrow;
    const pitch = look.pitch + 0.1 * narrow;
    const fov = 50 + 14 * narrow;
    const cam = state.camera;
    if (cam instanceof PerspectiveCamera && Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const vx = -Math.sin(look.yaw);
    const vz = -Math.cos(look.yaw);
    // Over-the-shoulder offset on foot (camera's right), like third-person shooters.
    const shoulder = onFoot ? 0.55 : 0;
    const rx = -vz;
    const rz = vx;
    const pivotY = t.y + (onFoot ? 1.0 : 0.8);
    // Camera distance from the pivot. Looking down (pitch > 0) it sits above the
    // pivot at full length. Looking up (pitch < 0) it dips below, so slide it in
    // along the same line of sight until it is CAM_MIN_Y above the ground.
    let dist = len;
    if (pitch < 0) dist = Math.min(len, Math.max(0, pivotY - CAM_MIN_Y) / -Math.sin(pitch));
    const camDist = dist * Math.cos(pitch);
    camTarget.set(
      t.x - vx * camDist + rx * shoulder,
      pivotY + dist * Math.sin(pitch),
      t.z - vz * camDist + rz * shoulder,
    );
    // Look a little ahead; on foot look further and higher so the crosshair aims level.
    const ahead = onFoot ? 2.5 : 3;
    const aimY = pivotY + (onFoot ? 0.3 : 0);
    lookTarget.set(t.x + vx * ahead + rx * shoulder, aimY, t.z + vz * ahead + rz * shoulder);
    if (pitch < 0) {
      // Aim along the same upward line of sight so the sky, not the ground, fills the top of the view.
      const skyY = camTarget.y + Math.tan(-pitch) * (camDist + ahead);
      if (skyY > aimY) lookTarget.y = skyY;
    }
    if (snap.current) {
      cam.position.copy(camTarget);
      lookCurrent.copy(lookTarget);
      snap.current = false;
    } else {
      const direct = look.active || look.dragging || (look.touch && onFoot);
      const k = direct ? 12 : 3.5; // mouse look should feel direct
      cam.position.lerp(camTarget, 1 - Math.exp(-dt * k));
      lookCurrent.lerp(lookTarget, 1 - Math.exp(-dt * (direct ? 14 : 6)));
    }
    cam.lookAt(lookCurrent);
  });

  return null;
}
