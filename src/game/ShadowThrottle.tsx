"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * Almost everything that casts a shadow is static, so re-rendering the shadow
 * map every frame is wasted work. Refresh it every `every` frames instead; the
 * car/walker shadow lags by at most a frame or two, which isn't noticeable.
 */
export function ShadowThrottle({ every }: { every: number }) {
  const frame = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  useFrame(({ gl }) => {
    frame.current++;
    if (gl.shadowMap.autoUpdate) gl.shadowMap.autoUpdate = false;
    if (frame.current % every === 0) gl.shadowMap.needsUpdate = true;
  });
  return null;
}
