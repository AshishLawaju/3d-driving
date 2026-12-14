"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { Color, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, type Mesh, type MeshBasicMaterial } from "three";
import { palette } from "./palette";

/** Sun direction, matching the directional light in Scene.tsx. */
const SUN = new Vector3(30, 60, 20).normalize();

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uRadius;
  varying vec3 vWorld;
  varying float vR;
  varying float vAngle;
  #include <fog_pars_vertex>
  void main() {
    vec3 p = position;               // ring geometry in the XY plane, mesh turned flat
    float r = length(p.xy);
    vR = r / uRadius;
    vAngle = atan(p.y, p.x);
    // a few crossing swells, calmer near the shore
    float h = sin(p.x * 0.9 + uTime * 1.3) * 0.07
            + sin(p.y * 1.25 - uTime * 1.05) * 0.06
            + sin((p.x + p.y) * 2.2 + uTime * 2.1) * 0.025;
    h *= smoothstep(uRadius, uRadius - 1.6, r);
    p.z += h;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform vec3 uSun;
  varying vec3 vWorld;
  varying float vR;
  varying float vAngle;
  #include <fog_pars_fragment>
  void main() {
    // faceted normal from screen-space derivatives: matches the low-poly look
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (n.y < 0.0) n = -n;
    vec3 view = normalize(cameraPosition - vWorld);

    // deeper in the middle, lighter toward the shore
    vec3 col = mix(uDeep, uShallow, smoothstep(0.15, 0.95, vR));
    // soft light bands drifting across the surface (fake caustics)
    float bands = sin(vWorld.x * 1.7 + uTime * 0.8) * sin(vWorld.z * 1.4 - uTime * 0.6);
    col += 0.05 * bands;

    float diff = 0.72 + 0.28 * max(dot(n, uSun), 0.0);
    col *= diff;

    // sky reflection at grazing angles, sun glints on the facets
    float fres = pow(1.0 - max(dot(n, view), 0.0), 3.0);
    col = mix(col, vec3(0.80, 0.92, 0.94), fres * 0.28);
    vec3 hv = normalize(uSun + view);
    float spec = pow(max(dot(n, hv), 0.0), 90.0);
    col += vec3(1.0, 0.97, 0.9) * spec * 0.9;

    // wobbling foam line along the stone rim
    float wobble = 0.025 * sin(vAngle * 14.0 + uTime * 1.6) + 0.015 * sin(vAngle * 31.0 - uTime * 2.3);
    float foam = smoothstep(0.92, 0.97, vR + wobble) * (1.0 - smoothstep(0.985, 1.0, vR));
    col = mix(col, uFoam, foam * 0.85);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const RIPPLES = 4;
const RIPPLE_LIFE = 2.4;

/**
 * Stylised animated lake surface: rolling faceted swells, sun glints, a
 * deep-to-shallow gradient, shoreline foam, expanding ripples and lily pads.
 * Motion freezes for prefers-reduced-motion.
 */
export function Water({ radius, y }: { radius: number; y: number }) {
  const reduced = useReducedMotion();
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        fog: true,
        uniforms: UniformsUtils.merge([
          UniformsLib.fog,
          {
            uTime: { value: 0 },
            uRadius: { value: radius },
            uDeep: { value: new Color("#1d6a80") },
            uShallow: { value: new Color(palette.water) },
            uFoam: { value: new Color("#f4fbf8") },
            uSun: { value: SUN.clone() },
          },
        ]),
      }),
    [radius],
  );

  const surface = useRef<Mesh>(null);
  const ripples = useRef<(Mesh | null)[]>([]);
  const pads = useRef<(Mesh | null)[]>([]);
  const padSpots = useMemo(
    () => [
      { x: 2.6, z: 3.1, s: 0.55, rot: 0.4 },
      { x: 3.4, z: 2.2, s: 0.38, rot: 2.1 },
      { x: -2.8, z: 3.6, s: 0.48, rot: 4.0 },
      { x: 4.2, z: -2.5, s: 0.42, rot: 1.2 },
    ],
    [],
  );
  // Ripple centres/ages: mutable per frame, so they live in a ref.
  const rippleState = useRef(
    Array.from({ length: RIPPLES }, (_, i) => ({ x: 0, z: 0, age: (i / RIPPLES) * RIPPLE_LIFE })),
  );

  useFrame((state, dt) => {
    if (reduced) return;
    const t = state.clock.elapsedTime;
    const mat = surface.current?.material as ShaderMaterial | undefined;
    if (mat) mat.uniforms.uTime.value = t;

    rippleState.current.forEach((r, i) => {
      r.age += Math.min(dt, 0.1);
      if (r.age > RIPPLE_LIFE) {
        r.age = 0;
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * (radius - 2);
        r.x = Math.cos(a) * d;
        r.z = Math.sin(a) * d;
      }
      const m = ripples.current[i];
      if (!m) return;
      const k = r.age / RIPPLE_LIFE;
      m.position.set(r.x, y + 0.12, r.z);
      m.scale.setScalar(0.3 + k * 2.2);
      (m.material as MeshBasicMaterial).opacity = 0.5 * (1 - k);
    });

    pads.current.forEach((m, i) => {
      if (!m) return;
      m.position.y = y + 0.1 + Math.sin(t * 1.2 + i * 1.7) * 0.04;
      m.rotation.z = padSpots[i].rot + Math.sin(t * 0.4 + i) * 0.15;
    });
  });

  return (
    <group>
      <mesh ref={surface} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} material={material}>
        <ringGeometry args={[0.02, radius, 56, 14]} />
      </mesh>
      {Array.from({ length: RIPPLES }, (_, i) => (
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, 0]}
          ref={(m) => void (ripples.current[i] = m)}
        >
          <ringGeometry args={[0.85, 1, 28]} />
          <meshBasicMaterial color="#f4fbf8" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      {padSpots.map((p, i) => (
        <mesh
          key={i}
          position={[p.x, y + 0.1, p.z]}
          rotation={[-Math.PI / 2, 0, p.rot]}
          scale={p.s}
          ref={(m) => void (pads.current[i] = m)}
        >
          {/* a lily pad: a disc with a notch cut out */}
          <circleGeometry args={[1, 12, 0.35, Math.PI * 2 - 0.35]} />
          <meshStandardMaterial color={i % 2 ? "#5f9a4a" : "#6fae55"} flatShading />
        </mesh>
      ))}
      {/* one pink flower on the biggest pad */}
      <mesh position={[padSpots[0].x + 0.1, y + 0.22, padSpots[0].z - 0.05]}>
        <coneGeometry args={[0.16, 0.18, 5]} />
        <meshStandardMaterial color="#f3a6c0" flatShading />
      </mesh>
    </group>
  );
}
