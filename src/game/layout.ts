import { site } from "@/content/site";

/**
 * Scene layout. Coordinates are [x, z] on the ground plane; "north" is -z.
 * The car starts at the origin plaza facing north up the main road.
 */

export type Section =
  | "about"
  | "experience"
  | "projects"
  | "skills"
  | "research"
  | "contact"
  | "call"
  | "race"
  | "gallery";

export type Vec2 = [number, number];

export type Stop = {
  id: string;
  section: Section;
  /** Index into the section's list (experience/projects). */
  index?: number;
  label: string;
  sub?: string;
  /** Points that count as "arrived" when the car is within TRIGGER_RADIUS. */
  triggers: Vec2[];
  /** Where the car is placed when jumping to this stop from the menu. */
  spawn: { pos: Vec2; yaw: number };
};

export type Rect = { x: number; z: number; w: number; d: number };

export const TRIGGER_RADIUS = 3.4;
/** Nyatapola-style pagoda: centrepiece of the start plaza (plinth ≤ 7×7). */
export const PAGODA: Vec2 = [0, 1];
/** Temple size relative to the modelled one (7x7 footprint, ~15 tall). */
export const PAGODA_SCALE = 0.62;
export const CAR_START: { pos: Vec2; yaw: number } = { pos: [0, 15], yaw: 0 };

/** yaw so the car (which faces -z at yaw 0) looks from `from` toward `to`. */
export function yawToward(from: Vec2, to: Vec2) {
  return Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]));
}

// --- About: town hall west of the start plaza -------------------------------
export const ABOUT_HALL: Vec2 = [-11, 6];
const aboutTrigger: Vec2 = [-5.5, 6];

// --- Experience: signposts alternating along the main road ------------------
export const EXP_START_Z = -22;
export const EXP_STEP = 11;
export const experiencePosts = site.experience.map((_, i) => {
  const side = i % 2 === 0 ? 1 : -1;
  const z = EXP_START_Z - i * EXP_STEP;
  return { pos: [side * 5, z] as Vec2, side, trigger: [side * 1.8, z] as Vec2 };
});
const roadNorthEnd = EXP_START_Z - Math.max(site.experience.length, 2) * EXP_STEP - 6;

// --- Projects: market row along an eastern side street ----------------------
export const PROJECT_STREET_Z = -18;
export const BOOTH_STEP = 9;
export const projectBooths = site.projects.map((_, i) => {
  const x = 12 + i * BOOTH_STEP;
  return { pos: [x, PROJECT_STREET_Z - 5.5] as Vec2, trigger: [x, PROJECT_STREET_Z - 1] as Vec2 };
});
const projectStreetEnd = 12 + Math.max(site.projects.length - 1, 0) * BOOTH_STEP + 6;

// --- Skills: a row of blocks along a western lane ---------------------------
export const SKILL_LANE_Z = -4;
export const SKILL_STEP = 3.1;
export const skillList = site.skills.flatMap((g, gi) =>
  g.items.map((name) => ({ name, group: g.group, groupIndex: gi })),
);
export const skillBlocks = skillList.map((s, i) => ({
  ...s,
  pos: [-14 - i * SKILL_STEP, SKILL_LANE_Z - 4.2] as Vec2,
}));
const skillLaneEnd = -14 - Math.max(skillList.length - 1, 0) * SKILL_STEP - 5;

// --- Contact: a post box by the lake ----------------------------------------
// The library, post box and call centre stand in one line behind a paved
// forecourt, set back from the race track. Pads sit on the paving, off the asphalt.
export const FORECOURT_PAD_X = 11.8;
const FORECOURT_SPAWN_X = 11.2;
export const POST_BOX: Vec2 = [15, 5.5];
export const LAKE = { pos: [28, 12] as Vec2, radius: 8 };
const contactTrigger: Vec2 = [FORECOURT_PAD_X, POST_BOX[1]];

// --- Call centre: a WhatsApp kiosk on the plaza's south-east corner --------
export const CALL_KIOSK: Vec2 = [16, 12];
export const CALL_TRIGGER: Vec2 = [FORECOURT_PAD_X, CALL_KIOSK[1]];

// --- Research: a small library east of the plaza ---------------------------
export const LIBRARY: Vec2 = [17.5, -1.5];
const researchTrigger: Vec2 = [FORECOURT_PAD_X, LIBRARY[1]];

// --- Target range (on-foot blaster fun), south-west of the plaza -------------
export const TARGET_RANGE: Vec2 = [-17, 18];

// --- Shooting gallery: pop-up targets west of the target range ---------------
/** Targets stand in a line at x = GALLERY_X, facing +x toward the firing line. */
export const GALLERY_X = -32;
export const GALLERY_TARGETS: Vec2[] = [12, 14.4, 16.8, 19.2, 21.6, 24].map((z) => [GALLERY_X, z] as Vec2);
export const GALLERY_FIRING: Vec2 = [-23.5, 18];

// --- Race route: one closed loop through the whole town ------------------------
/** Visual width of the race asphalt (the route is drawn over the existing roads). */
export const TRACK_WIDTH = 5.4;
/** Default number of laps (the player can pick 1-100 in the race panel). */
export const RACE_LAPS = 1;
export const MAX_RACE_LAPS = 100;
/** z of the start/finish line, on open ground south of the plaza. */
const LINE_Z = 22;
const LINE_X = 6.9;
/** Turning circles are never tighter than 7 units. */
const HAIR_N = { cx: LINE_X - 7, cz: LINE_Z + 5, r: 7 };
const HAIR_W = { cx: -27, cz: -11, r: 7 };
const CORNER_ABOUT = { cx: -10.3, cz: 1.5, r: 5.5 };
const arc = (c: { cx: number; cz: number; r: number }, from: number, to: number, n: number): Vec2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    return [+(c.cx + c.r * Math.cos(a)).toFixed(2), +(c.cz + c.r * Math.sin(a)).toFixed(2)] as Vec2;
  });

/**
 * Waypoints, in racing order, smoothed with a centripetal Catmull-Rom spline.
 * Start line (heading south) -> hairpin on the open ground south of the plaza ->
 * north past the About hall -> west along the Skills lane, hairpin at its end ->
 * back east -> up the main road past the Experience signposts -> east along the
 * northern edge -> down the eastern end and west along the Projects street ->
 * south past the Library, Post box and Call centre -> the start line again.
 */
const WAYPOINTS: Vec2[] = [
  [LINE_X, LINE_Z],
  [LINE_X, LINE_Z + 5],
  ...arc(HAIR_N, 0, 180, 5).slice(1, -1),
  [-7.1, LINE_Z + 5],
  [-7.0, 21],
  [-6.0, 16],
  [-4.7, 11],
  [-4.7, 6],
  ...arc(CORNER_ABOUT, 0, 90, 4).map(([x, z]) => [x, 2 * CORNER_ABOUT.cz - z] as Vec2),
  [-16, -4],
  [-22, -4],
  [-27, -4],
  ...arc(HAIR_W, 90, 270, 5).slice(1, -1),
  [-27, -18],
  [-20, -18],
  [-12, -18],
  ...arc({ cx: -7, cz: -25, r: 7 }, 90, 0, 4).slice(0, -1),
  [0, -25],
  [0, -34],
  [0, -44],
  [0, -47],
  [1.8, -50.6],
  [6, -52],
  [14, -52],
  [30, -52],
  [41, -52],
  [45.4, -50.4],
  [46.5, -46],
  [46.5, -30],
  [45.3, -19.8],
  [41.5, -18],
  [36, -18],
  [30, -18],
  [20, -18],
  [12, -18],
  [9.6, -17.3],
  [8.1, -14],
  [8.1, -9],
  [7.3, -5],
  [LINE_X, -2],
  [LINE_X, 6],
  [LINE_X, 14],
];

const STEP = 0.5;
const route = (() => {
  const P = WAYPOINTS;
  const n = P.length;
  const dense: Vec2[] = [];
  const knot = (t: number, a: Vec2, b: Vec2) => t + Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n];
    const p1 = P[i];
    const p2 = P[(i + 1) % n];
    const p3 = P[(i + 2) % n];
    const t0 = 0;
    const t1 = knot(t0, p0, p1);
    const t2 = knot(t1, p1, p2);
    const t3 = knot(t2, p2, p3);
    const mix = (a: Vec2, b: Vec2, ta: number, tb: number, t: number): Vec2 => {
      const u = (tb - t) / (tb - ta);
      const v = (t - ta) / (tb - ta);
      return [a[0] * u + b[0] * v, a[1] * u + b[1] * v];
    };
    for (let k = 0; k < 24; k++) {
      const t = t1 + ((t2 - t1) * k) / 24;
      const a1 = mix(p0, p1, t0, t1, t);
      const a2 = mix(p1, p2, t1, t2, t);
      const a3 = mix(p2, p3, t2, t3, t);
      const b1 = mix(a1, a2, t0, t2, t);
      const b2 = mix(a2, a3, t1, t3, t);
      dense.push(mix(b1, b2, t1, t2, t));
    }
  }
  const m = dense.length;
  const cum = [0];
  for (let i = 1; i <= m; i++) {
    const a = dense[i - 1];
    const b = dense[i % m];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[m];
  const count = Math.round(length / STEP);
  const step = length / count;
  const xs = new Float32Array(count);
  const zs = new Float32Array(count);
  let j = 0;
  for (let i = 0; i < count; i++) {
    const d = i * step;
    while (j < m - 1 && cum[j + 1] < d) j++;
    const f = (d - cum[j]) / (cum[j + 1] - cum[j] || 1);
    const a = dense[j];
    const b = dense[(j + 1) % m];
    xs[i] = a[0] + (b[0] - a[0]) * f;
    zs[i] = a[1] + (b[1] - a[1]) * f;
  }
  const hx = new Float32Array(count);
  const hz = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = (i - 2 + count) % count;
    const b = (i + 2) % count;
    const dx = xs[b] - xs[a];
    const dz = zs[b] - zs[a];
    const l = Math.hypot(dx, dz) || 1;
    hx[i] = dx / l;
    hz[i] = dz / l;
  }
  // curvature (rad per unit length), smoothed over about 4 units
  const raw = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = (i - 3 + count) % count;
    const b = (i + 3) % count;
    const cross = hx[a] * hz[b] - hz[a] * hx[b];
    const dot = hx[a] * hx[b] + hz[a] * hz[b];
    // positive = the bend's centre lies on the left-hand normal (dz, -dx) side
    raw[i] = -Math.atan2(cross, dot) / (6 * step);
  }
  const curv = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let s = 0;
    for (let k = -4; k <= 4; k++) s += raw[(i + k + count) % count];
    curv[i] = s / 9; // signed
  }
  return { xs, zs, hx, hz, curv, count, step, length };
})();

export const TRACK_LENGTH = route.length;
/** The route centre line, for drawing (every `STEP` units). */
export const TRACK_POINTS = { count: route.count, step: route.step, xs: route.xs, zs: route.zs };

/** Centre-line point and heading (unit direction) at distance d along the lap. */
export function trackAt(d: number): { x: number; z: number; dx: number; dz: number } {
  const { count, step, xs, zs, hx, hz } = route;
  const f = ((((d / step) % count) + count) % count);
  const i = Math.floor(f) % count;
  const j = (i + 1) % count;
  const t = f - Math.floor(f);
  const dx = hx[i] + (hx[j] - hx[i]) * t;
  const dz = hz[i] + (hz[j] - hz[i]) * t;
  const l = Math.hypot(dx, dz) || 1;
  return { x: xs[i] + (xs[j] - xs[i]) * t, z: zs[i] + (zs[j] - zs[i]) * t, dx: dx / l, dz: dz / l };
}

/** Curvature (radians per unit length) of the route at distance d. */
export function trackCurvature(d: number): number {
  return Math.abs(trackTurn(d));
}

/** Signed curvature: positive when the bend's centre is on the (dz, -dx) side of the heading. */
export function trackTurn(d: number): number {
  const { count, step, curv } = route;
  return curv[((Math.round(d / step) % count) + count) % count];
}

/** True where the route bends noticeably (kerbs). */
export const trackOnBend = (d: number) => trackCurvature(d) > 0.1;

/** Nearest point on the route to (x, z): its distance along the lap and how far off. */
export function trackProject(x: number, z: number): { d: number; off: number } {
  const { count, step, xs, zs } = route;
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < count; i++) {
    const d2 = (xs[i] - x) ** 2 + (zs[i] - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return { d: best * step, off: Math.sqrt(bestD2) };
}

/**
 * Like trackProject but only looks within `win` units either side of `hint`
 * (a distance along the lap), so stretches of road that pass close to each
 * other can't be mistaken for one another.
 */
export function trackProjectNear(x: number, z: number, hint: number, win = 30): { d: number; off: number } {
  const { count, step, xs, zs } = route;
  const c = Math.round(hint / step);
  const w = Math.round(win / step);
  let best = 0;
  let bestD2 = Infinity;
  for (let k = -w; k <= w; k++) {
    const i = (((c + k) % count) + count) % count;
    const d2 = (xs[i] - x) ** 2 + (zs[i] - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return { d: best * step, off: Math.sqrt(bestD2) };
}

// --- Checkpoints: one gate per profile stop, in racing order -----------------
export type Checkpoint = {
  /** Stop id, so the HUD can pull the stop's content. */
  stopId: string;
  section: Section;
  index?: number;
  label: string;
  /** Distance along the lap and gate centre / heading. */
  d: number;
  x: number;
  z: number;
  yaw: number;
};

const gateDefs: { stopId: string; section: Section; index?: number; label: string; at: Vec2 }[] = [
  { stopId: "about", section: "about", label: "About", at: aboutTrigger },
  { stopId: "skills", section: "skills", label: "Skills", at: [-19, SKILL_LANE_Z] },
  ...experiencePosts.map((p, i) => ({
    stopId: `experience-${i}`,
    section: "experience" as Section,
    index: i,
    label: site.experience[i].company,
    at: p.trigger,
  })),
  ...projectBooths.map((b, i) => ({
    stopId: `project-${i}`,
    section: "projects" as Section,
    index: i,
    label: site.projects[i].name,
    at: b.trigger,
  })),
  { stopId: "research", section: "research", label: "Research", at: researchTrigger },
  { stopId: "contact", section: "contact", label: "Contact", at: contactTrigger },
  { stopId: "call", section: "call", label: "Call centre", at: CALL_TRIGGER },
];

export const CHECKPOINTS: Checkpoint[] = gateDefs
  .map((g) => {
    const { d } = trackProject(g.at[0], g.at[1]);
    const p = trackAt(d);
    return { stopId: g.stopId, section: g.section, index: g.index, label: g.label, d, x: p.x, z: p.z, yaw: Math.atan2(-p.dx, -p.dz) };
  })
  // measured from the start line, so the list is in racing order
  .sort((a, b) => a.d - b.d);

/** How close the car must get to a gate's centre to pass it. */
export const CHECKPOINT_RADIUS = 6.5;

/** Starting grid: two columns behind the line (index 0 = the player, who starts third). */
const GRID_SLOTS: { back: number; lane: number }[] = [
  { back: 10.5, lane: -1.3 },
  { back: 3.5, lane: -1.3 },
  { back: 7, lane: 1.3 },
  { back: 14, lane: 1.3 },
];
export const RACE_GRID = GRID_SLOTS.map((s) => {
  const p = trackAt(TRACK_LENGTH - s.back);
  return { d: -s.back, lane: s.lane, pos: [p.x + p.dz * s.lane, p.z - p.dx * s.lane] as Vec2 };
});
export const RACE_YAW = Math.PI; // the route leaves the line heading south (+z)
/** The "start here" ring: on the asphalt itself, just past the start line (the computer cars wait behind it). */
export const raceTrigger: Vec2 = [LINE_X, LINE_Z + 3.4];

// --- Roads (visual only) ----------------------------------------------------
export const roads: Rect[] = [
  // start plaza, wrapping around the pagoda like a roundabout
  { x: 0, z: 5, w: 20, d: 19 },
  // main road north
  { x: 0, z: (roadNorthEnd + 13) / 2, w: 6, d: 13 - roadNorthEnd },
  // project street east
  { x: (3 + projectStreetEnd) / 2, z: PROJECT_STREET_Z, w: projectStreetEnd - 3, d: 5 },
  // skills lane west
  { x: (skillLaneEnd - 3) / 2, z: SKILL_LANE_Z, w: -3 - skillLaneEnd, d: 5 },
  // forecourt for the library, post box and call centre, level with the plaza
  { x: 12, z: 5, w: 5, d: 19 },
  // firing line at the shooting gallery
  { x: GALLERY_FIRING[0], z: GALLERY_FIRING[1], w: 5, d: 14 },
];

// --- World bounds -------------------------------------------------------------
export const bounds = {
  minX: Math.min(-40, skillLaneEnd - 6),
  maxX: Math.max(40, projectStreetEnd + 6, LAKE.pos[0] + LAKE.radius + 6),
  minZ: Math.min(-60, roadNorthEnd - 6),
  maxZ: 42,
};

// --- Stops ------------------------------------------------------------------
export const stops: Stop[] = [
  {
    id: "about",
    section: "about",
    label: "About",
    sub: "Town hall",
    triggers: [aboutTrigger],
    spawn: { pos: [-4, 6], yaw: yawToward([-4, 6], ABOUT_HALL) },
  },
  ...site.experience.map<Stop>((job, i) => {
    const p = experiencePosts[i];
    return {
      id: `experience-${i}`,
      section: "experience",
      index: i,
      label: job.company,
      sub: job.role,
      triggers: [p.trigger],
      spawn: { pos: [p.side * 1.8, p.pos[1] + 3], yaw: 0 },
    };
  }),
  ...site.projects.map<Stop>((project, i) => {
    const b = projectBooths[i];
    // centred in the street so it sits between the race gate's posts
    const from: Vec2 = [b.pos[0], PROJECT_STREET_Z];
    return {
      id: `project-${i}`,
      section: "projects",
      index: i,
      label: project.name,
      sub: project.tech.join(" · "),
      triggers: [b.trigger],
      spawn: { pos: from, yaw: yawToward(from, b.pos) },
    };
  }),
  {
    id: "skills",
    section: "skills",
    label: "Skills",
    sub: `${skillList.length} blocks`,
    triggers: skillBlocks.map((b) => [b.pos[0], SKILL_LANE_Z] as Vec2),
    spawn: { pos: [-11, SKILL_LANE_Z], yaw: yawToward([-11, SKILL_LANE_Z], [-20, SKILL_LANE_Z]) },
  },
  {
    id: "research",
    section: "research",
    label: "Research",
    sub: "Library",
    triggers: [researchTrigger],
    spawn: { pos: [FORECOURT_SPAWN_X, LIBRARY[1]], yaw: -Math.PI / 2 },
  },
  {
    id: "contact",
    section: "contact",
    label: "Contact",
    sub: "Post box",
    triggers: [contactTrigger],
    spawn: { pos: [FORECOURT_SPAWN_X, POST_BOX[1]], yaw: -Math.PI / 2 },
  },
  {
    id: "call",
    section: "call",
    label: "Call centre",
    sub: "WhatsApp",
    triggers: [CALL_TRIGGER],
    spawn: { pos: [FORECOURT_SPAWN_X, CALL_KIOSK[1]], yaw: -Math.PI / 2 },
  },
  {
    id: "race",
    section: "race",
    label: "Race track",
    sub: "Race through the whole town",
    triggers: [raceTrigger],
    spawn: { pos: raceTrigger, yaw: RACE_YAW },
  },
  {
    id: "gallery",
    section: "gallery",
    label: "Shooting gallery",
    sub: "30-second challenge",
    triggers: [GALLERY_FIRING],
    spawn: { pos: [GALLERY_FIRING[0] + 4, GALLERY_FIRING[1] - 4], yaw: yawToward([GALLERY_FIRING[0] + 4, GALLERY_FIRING[1] - 4], [GALLERY_X, GALLERY_FIRING[1]]) },
  },
];

export const stopById = (id: string | null) => stops.find((s) => s.id === id) ?? null;

export const sectionTitles: Record<Section, string> = {
  about: "About",
  experience: "Experience",
  projects: "Projects",
  skills: "Skills",
  research: "Research",
  contact: "Contact",
  call: "Call centre",
  race: "Race track",
  gallery: "Shooting gallery",
};
