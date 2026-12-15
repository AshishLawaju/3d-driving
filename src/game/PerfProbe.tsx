"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import type { InstancedMesh, Mesh } from "three";
import { actors, look } from "./store";

type PerfSample = {
  calls: number;
  triangles: number;
  geometries: number;
  avgMs: number;
  p95Ms: number;
  meshes: number;
  instanced: number;
  shadowCasters: number;
};

declare global {
  interface Window {
    __perf?: PerfSample;
    /** Live car telemetry, only with ?perf (for automated drift checks). */
    __car?: { speed: number; slip: number; pos?: number[]; vel?: number[] };
    /** Camera heading and tilt, and where the person is standing (?perf only). */
    __view?: { yaw: number; pitch: number; person?: number[] };
    /** Test helper (?perf only): set the car's forward speed directly. */
    __boostCar?: (speed: number) => void;
  }
}

/**
 * Opt-in metrics (visit with ?perf): publishes draw calls, triangles and
 * frame times on window.__perf so we can measure optimisations.
 */
export function PerfProbe() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const times = useRef<number[]>([]);
  const calls = useRef<number[]>([]);
  useFrame((_, dt) => {
    const t = times.current;
    t.push(dt * 1000);
    if (t.length > 240) t.shift();
    calls.current.push(gl.info.render.calls);
    if (calls.current.length > 60) calls.current.shift();
    const sorted = [...t].sort((a, b) => a - b);
    let meshes = 0;
    let instanced = 0;
    let shadowCasters = 0;
    scene.traverseVisible((o) => {
      if ((o as Mesh).isMesh) {
        meshes++;
        if ((o as InstancedMesh).isInstancedMesh) instanced++;
        if (o.castShadow) shadowCasters++;
      }
    });
    window.__boostCar ??= (v: number) => {
      const car = actors.car;
      if (!car) return;
      const r = car.rotation();
      // forward is -z rotated by the body's yaw quaternion
      const fx = -2 * (r.x * r.z + r.w * r.y);
      const fz = -(1 - 2 * (r.x * r.x + r.y * r.y));
      car.setLinvel({ x: fx * v, y: 0, z: fz * v }, true);
    };
    const ct = actors.car?.translation();
    const cv = actors.car?.linvel();
    window.__car = {
      speed: actors.carSpeed,
      slip: actors.carSlip,
      pos: ct && [ct.x, ct.y, ct.z],
      vel: cv && [cv.x, cv.y, cv.z],
    };
    const pt = actors.person?.translation();
    window.__view = { yaw: look.yaw, pitch: look.pitch, person: pt && [pt.x, pt.y, pt.z] };
    window.__perf = {
      calls: Math.round(calls.current.reduce((a, b) => a + b, 0) / calls.current.length),
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      avgMs: t.reduce((a, b) => a + b, 0) / t.length,
      p95Ms: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
      meshes,
      instanced,
      shadowCasters,
    };
  });
  return null;
}
