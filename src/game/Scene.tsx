"use client";

import { Suspense, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { Car } from "./Car";
import { Person } from "./Person";
import { Rig } from "./Rig";
import { Blaster } from "./Blaster";
import { DriftSmoke } from "./DriftSmoke";
import { Track } from "./Track";
import { Gallery } from "./Gallery";
import { SoundEngine } from "./SoundEngine";
import { Targets } from "./Targets";
import { PerfProbe } from "./PerfProbe";
import { ShadowThrottle } from "./ShadowThrottle";
import { World } from "./World";
import { Stops } from "./Stops";
import { palette } from "./palette";
import { useGame } from "./store";
import { bounds } from "./layout";

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Phones/tablets: touch-first or small screens get a lighter render. */
function isLowPower() {
  return window.matchMedia("(pointer: coarse), (max-width: 640px)").matches;
}

export default function Scene() {
  const [supported] = useState(hasWebGL);
  const [perf] = useState(() => new URLSearchParams(window.location.search).has("perf"));
  const [lowPower] = useState(isLowPower);
  // Adaptive quality: drop resolution when the frame rate sags, raise it when there's headroom.
  const maxDpr = lowPower ? 1.5 : 1.75;
  const [dpr, setDpr] = useState(maxDpr);
  const started = useGame((s) => s.started);
  const mode = useGame((s) => s.mode);
  // The light targets the origin, so the shadow box must reach the far edges.
  const span =
    Math.max(Math.abs(bounds.minX), bounds.maxX, Math.abs(bounds.minZ), bounds.maxZ) + 6;

  if (!supported) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <p className="max-w-sm">
          Your browser can&apos;t show the 3D scene. Please try a recent version of Chrome, Firefox, Edge or Safari.
          {/* Simple reading page: parked until the next stage.
          <a className="font-semibold text-terracotta underline" href="/simple">
            Read the simple version instead.
          </a>
          */}
        </p>
      </div>
    );
  }

  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      gl={{ powerPreference: lowPower ? "default" : "high-performance" }}
      camera={{ fov: 50, near: 0.5, far: 260, position: [0, 6, 20] }}
      aria-label="3D town you can drive around"
    >
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.sky, 55, 140]} />
      <hemisphereLight args={["#fffaf0", palette.grassDark, 0.9]} />
      <directionalLight
        position={[30, 60, 20]}
        intensity={2.2}
        castShadow
        shadow-mapSize={lowPower ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-near={1}
        shadow-camera-far={200}
      />
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(0.75, +(d - 0.25).toFixed(2)))}
        onIncline={() => setDpr((d) => Math.min(maxDpr, +(d + 0.25).toFixed(2)))}
        flipflops={3}
        onFallback={() => setDpr(1)}
      />
      <ShadowThrottle every={lowPower ? 3 : 2} />
      {perf && <PerfProbe />}
      <Suspense fallback={null}>
        <Physics paused={!started} gravity={[0, -20, 0]}>
          <World />
          <Stops />
          <Car />
          {mode === "foot" && <Person />}
          <Targets />
          <Blaster />
          <Track />
          <Gallery />
          <Rig />
        </Physics>
        <DriftSmoke />
        <SoundEngine />
      </Suspense>
    </Canvas>
  );
}
