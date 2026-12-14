"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Instance, Instances } from "@react-three/drei";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Euler,
  NearestFilter,
  Quaternion,
  RGBAFormat,
  SRGBColorSpace,
  type Group,
  type Mesh,
} from "three";
import {
  CHECKPOINTS,
  CHECKPOINT_RADIUS,
  RACE_GRID,
  RACE_YAW,
  TRACK_LENGTH,
  TRACK_WIDTH,
  stopById,
  trackAt,
  trackProject,
  trackProjectNear,
  trackTurn,
  roads,
} from "./layout";
import { checkpointCard } from "./raceCards";
import { AI_PACE, AI_TUNING, lineOffset, plannedSpeed } from "./raceAi";
import { CarLite, WHEEL_R } from "./Car";
import { COUNTDOWN_MS, mini, miniCommands, raceNav, saveRaceTime } from "./minigames";
import { Label, Pad, SignMaterial } from "./Stops";
import { actors, commands, game } from "./store";
import { playBeep, playChime, playFanfare } from "./sound";
import { palette } from "./palette";

const ASPHALT = "#5d6462";
const KERB_RED = "#d2463c";
const KERB_WHITE = "#f4f1ea";
const Y = 0.035;

/** A flat strip following the route between two lateral offsets. */
function ribbon(inner: number, outer: number, y: number) {
  const segments = Math.round(TRACK_LENGTH);
  const pos = new Float32Array((segments + 1) * 2 * 3);
  for (let i = 0; i <= segments; i++) {
    const p = trackAt((i / segments) * TRACK_LENGTH);
    // left-hand normal of the heading
    const nx = p.dz;
    const nz = -p.dx;
    // on the inside of a bend, never offset further than ~80% of its radius, so the edge can't fold over
    const k = trackTurn((i / segments) * TRACK_LENGTH);
    const lim = k === 0 ? Infinity : 0.8 / Math.abs(k);
    const clamp = (o: number) => (o * k > 0 ? Math.sign(o) * Math.min(Math.abs(o), lim) : o);
    const a = clamp(inner);
    const b = clamp(outer);
    pos.set([p.x + nx * a, y, p.z + nz * a, p.x + nx * b, y, p.z + nz * b], i * 6);
  }
  const idx: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make sure the strip faces up whichever way the winding went
  const n = g.getAttribute("normal");
  if (n.getY(0) < 0) {
    g.setIndex(idx.map((_, k) => idx[k - (k % 3) + (2 - (k % 3))]));
    g.computeVertexNormals();
  }
  return g;
}

function checkerTexture() {
  const w = 8;
  const h = 2;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = (x + y) % 2 ? 30 : 245;
      data.set([v, v, v, 255], (y * w + x) * 4);
    }
  const t = new DataTexture(data, w, h, RGBAFormat);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Static scenery: asphalt, edge lines, kerbs, start gantry and the checkpoint gates. */
function TrackScenery() {
  const half = TRACK_WIDTH / 2;
  const road = useMemo(() => ribbon(-half, half, Y), [half]);
  const lineL = useMemo(() => ribbon(half - 0.5, half - 0.28, Y + 0.004), [half]);
  const lineR = useMemo(() => ribbon(-half + 0.28, -half + 0.5, Y + 0.004), [half]);
  const checker = useMemo(() => checkerTexture(), []);

  // Kerbs: one even strip along the OUTSIDE edge of each real bend, flush with the asphalt,
  // skipping the plaza and anywhere another part of the route comes close.
  const kerbs = useMemo(() => {
    const out: { x: number; z: number; yaw: number; red: boolean }[] = [];
    const plaza = roads[0];
    const kw = 0.7;
    let n = 0;
    for (let d = 0; d < TRACK_LENGTH; d += 1) {
      const k = trackTurn(d);
      if (Math.abs(k) < 0.11) {
        n = 0;
        continue;
      }
      const p = trackAt(d);
      const off = -Math.sign(k) * (half + kw / 2);
      const x = p.x + p.dz * off;
      const z = p.z - p.dx * off;
      if (Math.abs(x - plaza.x) < plaza.w / 2 + 1 && Math.abs(z - plaza.z) < plaza.d / 2 + 1) continue;
      let clash = false;
      for (let e = 0; e < TRACK_LENGTH && !clash; e += 1.5) {
        const gap = Math.abs(e - d);
        if (Math.min(gap, TRACK_LENGTH - gap) < 14) continue;
        const q = trackAt(e);
        clash = Math.hypot(q.x - x, q.z - z) < half + 0.8;
      }
      if (clash) continue;
      out.push({ x, z, yaw: Math.atan2(p.dx, p.dz), red: n++ % 2 === 0 });
    }
    return out;
  }, [half]);

  const gates = useMemo(
    () =>
      CHECKPOINTS.map((c, i) => {
        const p = trackAt(c.d);
        const off = half + 0.35;
        return {
          x: c.x,
          z: c.z,
          yaw: Math.atan2(p.dx, p.dz),
          l: [c.x + p.dz * off, c.z - p.dx * off] as [number, number],
          r: [c.x - p.dz * off, c.z + p.dx * off] as [number, number],
          color: palette.blocks[i % palette.blocks.length],
        };
      }),
    [half],
  );
  const line = useMemo(() => {
    const p = trackAt(0);
    return { x: p.x, z: p.z, yaw: Math.atan2(p.dx, p.dz) };
  }, []);

  return (
    <group>
      <mesh geometry={road} receiveShadow>
        <meshStandardMaterial color={ASPHALT} />
      </mesh>
      <mesh geometry={lineL}>
        <meshStandardMaterial color={KERB_WHITE} />
      </mesh>
      <mesh geometry={lineR}>
        <meshStandardMaterial color={KERB_WHITE} />
      </mesh>
      <Instances limit={Math.max(1, kerbs.length)} castShadow={false}>
        <boxGeometry args={[0.7, 0.1, 1.02]} />
        <meshStandardMaterial />
        {kerbs.map((k, i) => (
          <Instance key={i} position={[k.x, 0.05, k.z]} rotation={[0, k.yaw, 0]} color={k.red ? KERB_RED : KERB_WHITE} />
        ))}
      </Instances>

      {/* start / finish: checkered line + gantry */}
      <group position={[line.x, 0, line.z]} rotation={[0, line.yaw, 0]}>
        <mesh position={[0, Y + 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[TRACK_WIDTH, 1.4]} />
          <meshStandardMaterial map={checker} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (half + 0.7), 2.6, 0]}>
            <boxGeometry args={[0.35, 5.2, 0.35]} />
            <meshStandardMaterial color={palette.ink} />
          </mesh>
        ))}
        <mesh position={[0, 5.3, 0]} castShadow>
          <boxGeometry args={[TRACK_WIDTH + 1.8, 1.1, 0.5]} />
          <SignMaterial color={palette.cream} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[0, 5.3, s * 0.27]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
            <Label text="START  ·  FINISH" size={0.5} color={palette.terracottaDark} />
          </group>
        ))}
      </group>

      {/* checkpoint gates: nothing solid, nothing on the racing line or beside a stop's spawn.
          A painted stripe across the road, a floating diamond and a soft column of light. */}
      <Instances limit={gates.length} castShadow={false}>
        <boxGeometry args={[TRACK_WIDTH, 0.02, 0.5]} />
        <meshStandardMaterial flatShading />
        {gates.map((g, i) => (
          <Instance key={i} position={[g.x, Y + 0.012, g.z]} rotation={[0, g.yaw, 0]} color={g.color} />
        ))}
      </Instances>
      <Instances limit={gates.length} castShadow={false} renderOrder={2}>
        <cylinderGeometry args={[0.3, 0.3, 6, 10, 1, true]} />
        <meshBasicMaterial transparent opacity={0.12} depthWrite={false} side={DoubleSide} />
        {gates.map((g, i) => (
          <Instance key={i} position={[g.x, 3, g.z]} color={g.color} />
        ))}
      </Instances>
      <Instances limit={gates.length} castShadow={false}>
        <octahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial color={palette.marigold} emissive={palette.marigold} emissiveIntensity={0.5} flatShading />
        {gates.map((g, i) => (
          <Instance key={i} position={[g.x, 5.6, g.z]} scale={[1, 1.5, 1]} />
        ))}
      </Instances>
    </group>
  );
}

/** Tall translucent column over the next checkpoint (or the finish line). */
function Beacon({ target }: { target: React.RefObject<Group | null> }) {
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ring.current) ring.current.scale.setScalar(1 + 0.12 * Math.sin(clock.elapsedTime * 4));
  });
  return (
    <group ref={target} visible={false}>
      <mesh position={[0, 9, 0]}>
        <cylinderGeometry args={[0.8, 0.8, 18, 12, 1, true]} />
        <meshBasicMaterial color={palette.marigold} transparent opacity={0.3} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh ref={ring} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[TRACK_WIDTH / 2 - 0.6, TRACK_WIDTH / 2, 32]} />
        <meshBasicMaterial color={palette.marigold} transparent opacity={0.7} depthWrite={false} />
      </mesh>
    </group>
  );
}

// --- Computer drivers ----------------------------------------------------------

const AI_COLORS = ["#2e6fd1", "#e3a72f", "#6a4fb3"];
const AI_COUNT = AI_COLORS.length;
/** How far from the centre line a computer car may run (the track is TRACK_WIDTH wide). */
const AI_MAX_OFF = TRACK_WIDTH / 2 - 1.1;
type AiState = {
  progress: number;
  speed: number;
  lane: number;
  baseLane: number;
  mistakeClock: number;
  mistakeLeft: number;
  mistakeSide: number;
};

const q = new Quaternion();
const e = new Euler();

function placeKinematic(rb: RapierRigidBody, progress: number, lane: number) {
  const p = trackAt(progress);
  rb.setNextKinematicTranslation({ x: p.x + p.dz * lane, y: 0.4, z: p.z - p.dx * lane });
  q.setFromEuler(e.set(0, Math.atan2(-p.dx, -p.dz), 0));
  rb.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
}

function AiCar({ index, register }: { index: number; register: (i: number, rb: RapierRigidBody | null, wheels: (Group | null)[]) => void }) {
  const body = useRef<RapierRigidBody>(null);
  const wheels = useRef<(Group | null)[]>([]);
  useEffect(() => {
    register(index, body.current, wheels.current);
    return () => register(index, null, []);
  }, [index, register]);
  const slot = RACE_GRID[index + 1];
  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[slot.pos[0], 0.4, slot.pos[1]]}
      rotation={[0, RACE_YAW, 0]}
    >
      <CuboidCollider args={[0.9, 0.4, 1.6]} />
      <CarLite paint={AI_COLORS[index]} setWheel={(i, g) => void (wheels.current[i] = g)} />
    </RigidBody>
  );
}

type PlayerState = {
  nextCp: number;
  lapsDone: number;
  /** Unwrapped distance along the route (negative while behind the line). */
  dUn: number;
  lastD: number;
  lastBeep: number;
  cardId: number;
  offSince: number;
  startedAt: number;
  finishedAt: number;
  /** Lateral offset from the route centre, and speed, for the computer cars to steer around. */
  lane: number;
  speed: number;
};
const freshPlayer = (): PlayerState => ({
  nextCp: 0,
  lapsDone: 0,
  dUn: RACE_GRID[0].d,
  lastD: TRACK_LENGTH + RACE_GRID[0].d,
  lastBeep: 4,
  cardId: 0,
  offSince: 0,
  startedAt: 0,
  finishedAt: 0,
  lane: 0,
  speed: 0,
});

/** Leave the car, or stay more than this far from the route for ABANDON_MS, and the race is off. */
const ABANDON_OFF = 30;
const ABANDON_MS = 10000;

/**
 * The race: three computer cars, checkpoints, laps and positions. A race starts
 * from the "Race track" stop panel. Gates must be passed in order on every lap;
 * leaving the car, or staying far off the route for 10 s, cancels it. Opening a
 * profile panel pauses the clock and the computer cars.
 */
export function Track() {
  const ai = useRef<{ rb: RapierRigidBody | null; wheels: (Group | null)[] }[]>(
    Array.from({ length: AI_COUNT }, () => ({ rb: null, wheels: [] })),
  );
  const aiState = useRef<AiState[]>(Array.from({ length: AI_COUNT }, (_, i) => freshAi(i)));
  const player = useRef<PlayerState>(freshPlayer());
  const beacon = useRef<Group>(null);
  // Test helper (?perf only): teleport the car, e.g. to walk the checkpoints in a script.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("perf")) return;
    const w = window as unknown as { __placeCar?: (x: number, z: number, yaw: number) => void };
    w.__placeCar = (x, z, yaw) => void (commands.placeCarAt = { pos: [x, z], yaw });
    (window as unknown as { __race?: () => PlayerState }).__race = () => player.current;
    return () => void delete w.__placeCar;
  }, []);
  const register = useMemo(
    () => (i: number, rb: RapierRigidBody | null, wheels: (Group | null)[]) => {
      ai.current[i] = { rb, wheels };
    },
    [],
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const now = performance.now();
    const race = mini.get().race;
    const car = actors.car;
    const pl = player.current;
    const resetAi = () => void (aiState.current = Array.from({ length: AI_COUNT }, (_, i) => freshAi(i)));
    const stopNav = () => {
      raceNav.active = false;
      if (beacon.current) beacon.current.visible = false;
    };

    // --- start request from the panel
    if (miniCommands.startRace) {
      miniCommands.startRace = false;
      commands.placeCarAt = { pos: RACE_GRID[0].pos, yaw: RACE_YAW };
      resetAi();
      player.current = { ...freshPlayer(), startedAt: now };
      mini.setRace({
        phase: "countdown",
        goAt: now + COUNTDOWN_MS,
        lap: 0,
        position: AI_COUNT + 1,
        racers: AI_COUNT + 1,
        time: 0,
        newBest: false,
        cp: 0,
        cpTotal: CHECKPOINTS.length,
        nextLabel: CHECKPOINTS[0].label,
        card: null,
        pausedAt: null,
      });
      return;
    }

    const active = race.phase === "countdown" || race.phase === "running";
    if (!active) stopNav();
    const total = CHECKPOINTS.length;
    const laps = race.laps;

    // --- pause while a profile panel is open
    const paused = race.phase === "running" && game.get().open !== null;
    if (paused && race.pausedAt === null) mini.setRace({ pausedAt: now });
    if (!paused && race.pausedAt !== null) mini.setRace({ pausedAt: null, goAt: race.goAt + (now - race.pausedAt) });
    const sdt = paused ? 0 : dt;

    // --- player progress
    let playerProgress = -Infinity;
    if (car && active && now - pl.startedAt > 600) {
      const t = car.translation();
      if (game.get().mode !== "car") {
        mini.setRace({ phase: "idle" }); // left the car: race abandoned
        resetAi();
        return;
      }
      const away = trackProject(t.x, t.z).off > ABANDON_OFF;
      if (!away || paused) pl.offSince = 0;
      else if (pl.offSince === 0) pl.offSince = now;
      else if (now - pl.offSince > ABANDON_MS) {
        mini.setRace({ phase: "idle" }); // lost for 10 s: race abandoned
        resetAi();
        return;
      }

      if (race.phase === "running") {
        let near = trackProjectNear(t.x, t.z, pl.lastD, 35);
        // after a respawn or a long cut the local search can latch onto the wrong stretch: re-seed from the whole route
        if (near.off > 10) {
          const whole = trackProject(t.x, t.z);
          if (whole.off < near.off - 5) near = whole;
        }
        let delta = near.d - pl.lastD;
        if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
        else if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
        pl.dUn += delta;
        const c = trackAt(near.d);
        pl.lane = (t.x - c.x) * c.dz - (t.z - c.z) * c.dx;
        const lv = car.linvel();
        pl.speed = Math.hypot(lv.x, lv.z);
        pl.lastD = near.d;

        // gates, strictly in order
        if (pl.nextCp < total) {
          const g = CHECKPOINTS[pl.nextCp];
          if (Math.hypot(t.x - g.x, t.z - g.z) < CHECKPOINT_RADIUS) {
            pl.nextCp++;
            playChime();
            const patch: Partial<typeof race> = {
              cp: pl.nextCp,
              nextLabel: pl.nextCp < total ? CHECKPOINTS[pl.nextCp].label : "Finish",
            };
            if (pl.lapsDone === 0) patch.card = { id: ++pl.cardId, ...checkpointCard(g) };
            mini.setRace(patch);
          }
        }
        // finish line, once every gate of this lap is behind us
        if (pl.nextCp === total && pl.dUn >= (pl.lapsDone + 1) * TRACK_LENGTH) {
          pl.lapsDone++;
          pl.nextCp = 0;
          if (pl.lapsDone < laps) {
            playChime();
            mini.setRace({ lap: pl.lapsDone, cp: 0, nextLabel: CHECKPOINTS[0].label });
          }
        }
        // missed gates hold the ranking progress back until they are collected
        const cap =
          pl.nextCp < total ? pl.lapsDone * TRACK_LENGTH + CHECKPOINTS[pl.nextCp].d + CHECKPOINT_RADIUS : (pl.lapsDone + 1) * TRACK_LENGTH;
        playerProgress = Math.min(pl.dUn, cap);

        // HUD arrow + beacon toward the next gate (or the finish line)
        const tx = pl.nextCp < total ? CHECKPOINTS[pl.nextCp].x : trackAt(0).x;
        const tz = pl.nextCp < total ? CHECKPOINTS[pl.nextCp].z : trackAt(0).z;
        const r = car.rotation();
        const fx = -2 * (r.x * r.z + r.w * r.y);
        const fz = -(1 - 2 * (r.x * r.x + r.y * r.y));
        const vx = tx - t.x;
        const vz = tz - t.z;
        const len = Math.hypot(vx, vz) || 1;
        raceNav.angle = Math.atan2((vx * -fz + vz * fx) / len, (vx * fx + vz * fz) / len);
        raceNav.dist = len;
        raceNav.active = true;
        if (beacon.current) {
          beacon.current.visible = true;
          beacon.current.position.set(tx, 0, tz);
        }
      }
    }

    // --- countdown beeps / green light
    if (race.phase === "countdown") {
      const left = Math.ceil((race.goAt - now) / 1000);
      if (left < pl.lastBeep && left > 0) {
        pl.lastBeep = left;
        playBeep(false);
      }
      if (now >= race.goAt) {
        playBeep(true);
        mini.setRace({ phase: "running" });
      }
    }

    // --- computer cars: speed plan from the bends ahead, racing line, no bumping each other
    const running = race.phase === "running" || race.phase === "finished";
    const tune = AI_TUNING[race.difficulty];
    aiState.current.forEach((s, i) => {
      const slot = ai.current[i];
      if (!slot?.rb) return;
      if (running && !paused) {
        const done = s.progress >= laps * TRACK_LENGTH + 12;
        const pace = AI_PACE[i];
        let target = plannedSpeed(s.progress, tune, pace);
        // rubber-banding (none on hard): ease off when far ahead, push when far behind
        if (race.phase === "running" && Number.isFinite(playerProgress)) {
          const gap = playerProgress - s.progress;
          if (gap > tune.bandBehind) target *= 1 + tune.speedUp * Math.min(1, (gap - tune.bandBehind) / 40);
          else if (-gap > tune.bandAhead) target *= 1 - tune.slowDown * Math.min(1, (-gap - tune.bandAhead) / 40);
        }
        // racing line, or the car's own spot on the straights
        let laneTarget = lineOffset(s.progress, tune, AI_MAX_OFF) || s.baseLane;
        // easy drivers run wide and brake early now and then
        if (tune.mistakeEvery > 0) {
          s.mistakeClock -= sdt;
          if (s.mistakeClock <= 0) {
            s.mistakeClock = tune.mistakeEvery * (0.6 + Math.random() * 0.8);
            s.mistakeLeft = 1.4;
            s.mistakeSide = Math.random() < 0.5 ? -1 : 1;
          }
          if (s.mistakeLeft > 0) {
            s.mistakeLeft -= sdt;
            laneTarget = s.mistakeSide * AI_MAX_OFF;
            target *= 0.8;
          }
        }
        // keep clear of the cars ahead (computers and the player)
        const others = [
          ...aiState.current.filter((o) => o !== s).map((o) => ({ p: o.progress, lane: o.lane, v: o.speed })),
          ...(Number.isFinite(playerProgress) ? [{ p: pl.dUn, lane: pl.lane, v: pl.speed }] : []),
        ];
        for (const o of others) {
          const gap = o.p - s.progress;
          if (gap <= 0 || gap > 10 || Math.abs(o.lane - s.lane) > 2) continue;
          const dir = s.lane >= o.lane ? 1 : -1;
          laneTarget = Math.max(-AI_MAX_OFF, Math.min(AI_MAX_OFF, o.lane + dir * 2.1));
          if (gap < 6) target = Math.min(target, o.v * 0.97 + (gap - 3.6) * 0.6);
        }
        if (done) target = 0;
        const dv = target - s.speed;
        s.speed += Math.max(-tune.brake * 1.3 * sdt, Math.min(tune.accel * sdt, dv));
        s.progress += s.speed * sdt;
        s.lane += Math.max(-tune.steer * sdt, Math.min(tune.steer * sdt, laneTarget - s.lane));
      }
      placeKinematic(slot.rb, s.progress, s.lane);
      const spin = (s.speed * sdt) / WHEEL_R;
      slot.wheels.forEach((w) => {
        if (w) w.children[0].rotation.x -= spin;
      });
    });

    // --- positions, laps, finish
    if (race.phase === "running" && Number.isFinite(playerProgress)) {
      const ahead = aiState.current.filter((s) => s.progress > playerProgress).length;
      const position = ahead + 1;
      const lap = Math.min(laps - 1, pl.lapsDone);
      if (position !== race.position || lap !== race.lap) mini.setRace({ position, lap });
      if (pl.lapsDone >= laps) {
        mini.setRace({ phase: "finished", position, lap: laps, pausedAt: null });
        saveRaceTime(now - race.goAt);
        playFanfare(position === 1);
        pl.finishedAt = now;
        stopNav();
      }
    }

    // --- after the result card, park the computer cars on the grid again
    if (race.phase === "finished" && now - pl.finishedAt > 10000) {
      mini.setRace({ phase: "idle" });
      resetAi();
    }
  });

  const stop = stopById("race");
  return (
    <group>
      <TrackScenery />
      <Beacon target={beacon} />
      {AI_COLORS.map((_, i) => (
        <AiCar key={i} index={i} register={register} />
      ))}
      {stop && <Pad x={stop.triggers[0][0]} z={stop.triggers[0][1]} id="race" r={2.2} />}
    </group>
  );
}

function freshAi(i: number): AiState {
  const g = RACE_GRID[i + 1];
  return { progress: g.d, speed: 0, lane: g.lane, baseLane: g.lane * 0.8, mistakeClock: 3 + i * 2, mistakeLeft: 0, mistakeSide: 1 };
}
