"use client";

import { useState } from "react";
import { MAX_RACE_LAPS } from "@/game/layout";
import { DIFFICULTIES, type Difficulty } from "@/game/raceAi";
import { GALLERY_ROUND_MS, clampLaps, formatTime, requestGallery, requestRace, setRaceDifficulty, setRaceLaps, useMini } from "@/game/minigames";
import { game } from "@/game/store";

const startCls =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-terracotta-dark px-6 py-3 font-display text-lg font-bold text-cream shadow-md transition hover:bg-terracotta focus-visible:outline-4 focus-visible:outline-offset-4";

function Best({ label, value }: { label: string; value: string | null }) {
  return (
    <p className="text-sm text-ink/70">
      {label}: <span className="font-semibold text-ink">{value ?? "not set yet"}</span>
    </p>
  );
}

const LEVEL_LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
const LEVEL_HINT: Record<Difficulty, string> = {
  easy: "Relaxed drivers who make mistakes. Good for a first tour.",
  medium: "Close racing: they hold the racing line and stay on your tail.",
  hard: "Full pace and no mercy. Clean driving and drifts needed to win.",
};

const stepCls =
  "grid size-11 min-h-11 min-w-11 place-items-center rounded-xl bg-teal font-display text-2xl font-bold text-cream shadow-sm transition hover:bg-teal/85 focus-visible:outline-4 focus-visible:outline-offset-2 disabled:opacity-40";

export function RaceSection() {
  const best = useMini((s) => s.race.best);
  const laps = useMini((s) => s.race.laps);
  const difficulty = useMini((s) => s.race.difficulty);
  const [text, setText] = useState(String(laps));
  const choose = (n: number) => {
    const v = clampLaps(n);
    setText(String(v));
    setRaceLaps(v);
  };
  return (
    <div className="space-y-4">
      <p className="font-display text-2xl leading-tight text-teal">Race through the whole town</p>
      <p>
        The track winds past every stop: About, Skills, Experience, Projects, Research, Contact and the Call centre.
        Drive through each glowing gate in order, and read a little of my profile as you go. Three computer cars race
        you. Hold <b>Space</b> while steering through the bends to drift (on a phone: the Brake button). Opening a
        stop&apos;s panel pauses the race.
      </p>
      <div className="flex items-center gap-3">
        <label htmlFor="race-laps" className="font-semibold">
          Laps
        </label>
        <button type="button" className={stepCls} aria-label="Fewer laps" disabled={laps <= 1} onClick={() => choose(laps - 1)}>
          −
        </button>
        <input
          id="race-laps"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_RACE_LAPS}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const n = Number(e.target.value);
            if (e.target.value !== "" && Number.isFinite(n)) setRaceLaps(n);
          }}
          onBlur={() => choose(Number(text) || 1)}
          className="h-11 w-20 rounded-xl border-2 border-teal/40 bg-cream text-center font-display text-xl font-bold tabular-nums text-ink focus-visible:outline-4 focus-visible:outline-offset-2"
        />
        <button type="button" className={stepCls} aria-label="More laps" disabled={laps >= MAX_RACE_LAPS} onClick={() => choose(laps + 1)}>
          +
        </button>
        <span className="text-sm text-ink/70">1 to {MAX_RACE_LAPS}</span>
      </div>
      <div role="radiogroup" aria-label="Computer drivers" className="flex items-center gap-3">
        <span className="font-semibold">Rivals</span>
        <div className="flex overflow-hidden rounded-xl border-2 border-teal/40">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={difficulty === d}
              onClick={() => setRaceDifficulty(d)}
              className={`min-h-11 min-w-20 px-3 font-display text-base font-bold capitalize transition focus-visible:outline-4 focus-visible:-outline-offset-4 ${
                difficulty === d ? "bg-teal text-cream" : "bg-cream text-ink hover:bg-sand"
              }`}
            >
              {LEVEL_LABEL[d]}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-ink/70">{LEVEL_HINT[difficulty]}</p>
      <button
        type="button"
        autoFocus
        className={startCls}
        onClick={() => {
          game.set({ open: null });
          requestRace(clampLaps(Number(text) || laps), difficulty);
        }}
      >
        Start race
      </button>
      <Best label={`Your best time (${laps} ${laps === 1 ? "lap" : "laps"}, ${difficulty})`} value={best !== null ? formatTime(best) : null} />
    </div>
  );
}

export function GallerySection() {
  const best = useMini((s) => s.gallery.best);
  return (
    <div className="space-y-4">
      <p className="font-display text-2xl leading-tight text-teal">{GALLERY_ROUND_MS / 1000}-second challenge</p>
      <p>
        Targets pop up along the wall. Hit them before they drop: 10 points each, gold ones 25, and quick
        streaks add a combo bonus. A target you miss resets the combo.
      </p>
      <button
        type="button"
        autoFocus
        className={startCls}
        onClick={() => {
          game.set({ open: null });
          requestGallery();
        }}
      >
        Start round
      </button>
      <Best label="Your high score" value={best !== null ? String(best) : null} />
    </div>
  );
}
