"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { formatTime, loadBests, raceNav, useMini } from "@/game/minigames";
import { actors } from "@/game/store";

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** Re-render ~10×/s while a timer is showing. */
function useNow(active: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    let id = 0;
    const tick = () => {
      setNow(performance.now());
      id = window.setTimeout(tick, 100);
    };
    tick();
    return () => window.clearTimeout(id);
  }, [active]);
  return now;
}

function Countdown({ goAt, now }: { goAt: number; now: number }) {
  const left = Math.ceil((goAt - now) / 1000);
  const label = left > 0 ? String(left) : "GO!";
  return (
    <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center" aria-live="assertive">
      <AnimatePresence mode="popLayout">
        <motion.div
          key={label}
          initial={{ scale: 1.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={{ duration: 0.25 }}
          className={`font-display text-8xl font-bold drop-shadow-[0_4px_0_rgba(0,0,0,0.25)] sm:text-9xl ${left > 0 ? "text-cream" : "text-marigold"}`}
        >
          {label}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Plate({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none absolute top-[calc(env(safe-area-inset-top)+4.5rem)] left-1/2 z-20 -translate-x-1/2 sm:top-4">
      <div className="flex items-stretch gap-px overflow-hidden rounded-xl bg-sign/95 text-cream shadow-lg ring-1 ring-black/10 backdrop-blur">
        {children}
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex min-w-16 flex-col items-center px-3 py-1.5 sm:min-w-20 sm:px-4">
      <span className="text-[11px] font-medium text-cream/70">{label}</span>
      <span className={`font-display text-lg leading-tight font-bold tabular-nums sm:text-xl ${accent ? "text-marigold" : ""}`}>
        {value}
      </span>
    </div>
  );
}


/** Arrow toward the next checkpoint. Its rotation is written straight to the DOM every frame. */
function NextGate({ label, index, total }: { label: string; index: number; total: number }) {
  const arrow = useRef<HTMLDivElement>(null);
  const dist = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      if (arrow.current) arrow.current.style.transform = `rotate(${raceNav.angle}rad)`;
      if (dist.current) dist.current.textContent = `${Math.round(raceNav.dist)} m`;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="pointer-events-none absolute top-[calc(env(safe-area-inset-top)+8.5rem)] left-1/2 z-20 -translate-x-1/2 sm:top-[5.25rem]">
      <div className="flex items-center gap-3 rounded-xl bg-sign/95 px-3 py-1.5 text-cream shadow-lg ring-1 ring-black/10">
        <div ref={arrow} className="grid size-9 place-items-center" aria-hidden>
          <svg viewBox="0 0 24 24" className="size-8 fill-marigold drop-shadow">
            <path d="M12 2 20 20 12 15 4 20Z" />
          </svg>
        </div>
        <div className="leading-tight">
          <p className="text-[11px] font-medium text-cream/70">
            Next gate {Math.min(index + 1, total)}/{total}
          </p>
          <p className="font-display text-base font-bold">
            {label} <span ref={dist} className="text-xs font-normal text-cream/70" />
          </p>
        </div>
      </div>
    </div>
  );
}

/** Small "Off track" warning while the car is on the grass (the game slows it down there). */
function OffTrackHint() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setOff(actors.carOffTrack), 100);
    return () => window.clearInterval(id);
  }, []);
  if (!off) return null;
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-[calc(env(safe-area-inset-top)+12rem)] left-1/2 z-20 -translate-x-1/2 rounded-full bg-terracotta-dark/95 px-3 py-1 text-sm font-semibold text-cream shadow-lg sm:top-[8.25rem]"
    >
      Off track: slow down on the grass
    </div>
  );
}

/** Non-blocking profile card for the gate just passed (first lap only). */
function ProfileCard({ card }: { card: { id: number; title: string; line: string } | null }) {
  const [hidden, setHidden] = useState<number | null>(null);
  const id = card?.id ?? null;
  useEffect(() => {
    if (id === null) return;
    const t = window.setTimeout(() => setHidden(id), 3000);
    return () => window.clearTimeout(t);
  }, [id]);
  return (
    <AnimatePresence>
      {card && hidden !== card.id && (
        <motion.div
          key={card.id}
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 16, opacity: 0 }}
          role="status"
          className="pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+7rem)] max-sm:pointer-coarse:bottom-[calc(env(safe-area-inset-bottom)+14.5rem)] left-1/2 z-20 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl bg-sign/95 px-4 py-3 text-cream shadow-xl ring-1 ring-black/10 sm:bottom-24"
        >
          <p className="font-display text-xl font-bold text-marigold">{card.title}</p>
          {card.line && <p className="mt-0.5 text-sm leading-snug">{card.line}</p>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Result({ title, lines, hint }: { title: string; lines: string[]; hint: string }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setShown(false), 9000);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          initial={{ y: -16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -16, opacity: 0 }}
          role="status"
          className="pointer-events-none absolute top-[calc(env(safe-area-inset-top)+4.5rem)] left-1/2 z-20 w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl bg-sign/95 p-4 text-center text-cream shadow-xl sm:top-4"
        >
          <p className="font-display text-3xl font-bold text-marigold">{title}</p>
          {lines.map((l) => (
            <p key={l} className="mt-1 text-base">
              {l}
            </p>
          ))}
          <p className="mt-2 text-sm text-cream/70">{hint}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Overlay for the race and the shooting gallery. Renders nothing when idle. */
export function MiniGameHud() {
  const race = useMini((s) => s.race);
  const gallery = useMini((s) => s.gallery);
  useEffect(() => loadBests(), []);
  const timing =
    race.phase === "countdown" || race.phase === "running" || gallery.phase === "countdown" || gallery.phase === "running";
  const now = useNow(timing);

  if (race.phase === "countdown" || race.phase === "running") {
    return (
      <>
        <Plate>
          <Stat label="Lap" value={`${Math.min(race.lap + 1, race.laps)}/${race.laps}`} />
          <Stat label="Place" value={`${ordinal(race.position)}/${race.racers}`} accent={race.position === 1} />
          <Stat label={race.pausedAt !== null ? "Paused" : "Time"} value={formatTime(race.phase === "running" ? (race.pausedAt ?? now) - race.goAt : 0)} />
          {race.best !== null && <Stat label="Best" value={formatTime(race.best)} />}
        </Plate>
        {race.phase === "running" && <NextGate label={race.nextLabel} index={race.cp} total={race.cpTotal} />}
        {race.phase === "running" && <ProfileCard card={race.card} />}
        {race.phase === "running" && <OffTrackHint />}
        {race.phase === "countdown" && <Countdown goAt={race.goAt} now={now} />}
      </>
    );
  }
  if (race.phase === "finished") {
    return (
      <Result
        key={`race-${race.time}`}
        title={race.position === 1 ? "You win!" : `${ordinal(race.position)} place`}
        lines={[`Time ${formatTime(race.time)}`, race.newBest ? "New best time!" : race.best !== null ? `Best ${formatTime(race.best)}` : ""].filter(Boolean)}
        hint="Race again from the Race track stop (by the start line)."
      />
    );
  }
  if (gallery.phase === "countdown" || gallery.phase === "running") {
    const left = gallery.phase === "running" ? gallery.endsAt - now : gallery.endsAt - gallery.goAt;
    return (
      <>
        <Plate>
          <Stat label="Score" value={String(gallery.score)} accent />
          <Stat label="Combo" value={gallery.combo > 1 ? `×${gallery.combo}` : "–"} />
          <Stat label="Time" value={`${Math.max(0, Math.ceil(left / 1000))}s`} />
          {gallery.best !== null && <Stat label="Best" value={String(gallery.best)} />}
        </Plate>
        {gallery.phase === "countdown" && <Countdown goAt={gallery.goAt} now={now} />}
      </>
    );
  }
  if (gallery.phase === "finished") {
    const acc = gallery.shots ? Math.round((gallery.hits / gallery.shots) * 100) : 0;
    return (
      <Result
        key={`gallery-${gallery.score}-${gallery.endsAt}`}
        title={`${gallery.score} points`}
        lines={[`${gallery.hits} hits · ${acc}% accuracy`, gallery.newBest ? "New high score!" : gallery.best !== null ? `Best ${gallery.best}` : ""].filter(Boolean)}
        hint="Play again from the Shooting gallery stop."
      />
    );
  }
  return null;
}
