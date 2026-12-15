"use client";

import dynamic from "next/dynamic";
// import Link from "next/link"; // re-enable with the simple page (src/app/_simple)
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { site } from "@/content/site";
import { sectionTitles, stopById, stops, type Section } from "@/game/layout";
import {
  clearInput,
  commands,
  game,
  input,
  jumpTo,
  look,
  openStop,
  stick,
  turnView,
  useGame,
} from "@/game/store";
import { SectionBody } from "./Sections";
import { MiniGameHud } from "./MiniGameHud";
import { useSoundPrefs } from "@/game/useSoundPrefs";

const Scene = dynamic(() => import("@/game/Scene"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-sky" />,
});

const DRIVE_KEYS: Record<string, keyof typeof input> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  Space: "brake",
  ShiftLeft: "run",
  ShiftRight: "run",
  KeyK: "fire",
};

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent, down: boolean) => {
      const s = game.get();
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable]");
      if (typing) return;

      const drive = DRIVE_KEYS[e.code];
      if (drive) {
        // Let Space/Enter activate focused buttons in panels and menus.
        if (s.open || s.menuOpen || !s.started) return;
        e.preventDefault();
        look.touch = false; // a tablet with a keyboard: back to key steering
        input[drive] = down;
        return;
      }
      if (!down || e.repeat) return;
      if (e.code === "Escape") {
        if (s.open || s.menuOpen) game.set({ open: null, menuOpen: false });
      } else if (e.code === "KeyE") {
        if (!s.started) return;
        if (s.open) game.set({ open: null });
        else if (s.nearby && !s.menuOpen) openStop(s.nearby);
      } else if (e.code === "KeyM") {
        if (s.started) game.set({ menuOpen: !s.menuOpen, open: null });
      } else if (e.code === "KeyF") {
        if (s.started && !s.open && !s.menuOpen) commands.toggleVehicle = true;
      } else if (e.code === "KeyR") {
        if (s.started && !s.open && !s.menuOpen) commands.reset = true;
      }
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", clearInput);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", clearInput);
    };
  }, []);
}

const introItem = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const } },
};

function PinIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 fill-current">
      <path d="M8 1.5a4.75 4.75 0 0 0-4.75 4.75C3.25 9.9 8 14.5 8 14.5s4.75-4.6 4.75-8.25A4.75 4.75 0 0 0 8 1.5Zm0 6.5a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5Z" />
    </svg>
  );
}

function CarIcon({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`fill-none stroke-current ${className}`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 16H3.5v-3.2l1.9-4.6A2 2 0 0 1 7.2 7h9.6a2 2 0 0 1 1.8 1.2l1.9 4.6V16H19" />
      <path d="M9 16h6" />
      <circle cx="7" cy="16.5" r="1.8" />
      <circle cx="17" cy="16.5" r="1.8" />
    </svg>
  );
}

function Intro({ details }: { details?: ReactNode }) {
  const started = useGame((s) => s.started);
  const startRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Focus Start for keyboard users; on touch screens the ring is just noise.
    if (!started && window.matchMedia("(pointer: fine)").matches) startRef.current?.focus();
  }, [started]);

  return (
    <AnimatePresence>
      {!started && (
        <motion.div
          key="intro"
          className="absolute inset-0 z-40 flex overflow-y-auto bg-sand/90 px-6 pt-[max(2rem,env(safe-area-inset-top))] pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))] backdrop-blur-[2px] sm:bg-transparent sm:bg-[linear-gradient(90deg,var(--color-sand)_0%,color-mix(in_oklab,var(--color-sand)_94%,transparent)_42%,color-mix(in_oklab,var(--color-sand)_35%,transparent)_75%,transparent_100%)] sm:px-[max(3rem,7vw)] sm:backdrop-blur-none short:py-4"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        >
          <motion.div
            data-intro-card
            className="my-auto w-full max-w-xl text-left"
            initial="hidden"
            animate="shown"
            variants={{ hidden: { opacity: 0 }, shown: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
          >
            <motion.p data-intro-card
              variants={introItem} className="flex items-center gap-2 text-[15px] font-medium text-teal short:text-sm">
              <PinIcon />
              {site.location}
            </motion.p>
            <motion.h1
              data-intro-card
              variants={introItem}
              className="mt-3 font-display text-[clamp(3rem,11vw,5.25rem)] leading-[0.92] font-extrabold tracking-[-0.035em] text-balance text-ink short:mt-1 short:text-5xl"
            >
              {site.displayName}
            </motion.h1>
            <motion.div data-intro-card
              variants={introItem} className="mt-5 max-w-md short:mt-2">
              <p className="font-display text-xl font-semibold text-teal sm:text-2xl">{site.role}</p>
              <p className="mt-1 text-lg text-ink/80">{site.tagline}</p>
            </motion.div>
            <motion.div
              data-intro-card
              variants={introItem}
              className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6 short:mt-4"
            >
              <button
                ref={startRef}
                type="button"
                onClick={() => game.set({ started: true })}
                className="group inline-flex min-h-14 w-full shrink-0 items-center whitespace-nowrap justify-center gap-3 rounded-2xl bg-terracotta-dark px-7 font-display text-xl font-bold text-cream shadow-[0_1px_0_rgb(255_255_255/0.25)_inset,0_10px_24px_-10px_var(--color-terracotta-deep)] transition-colors hover:bg-terracotta-deep focus-visible:outline-offset-4 sm:w-auto short:min-h-12"
              >
                Start driving
                <CarIcon className="size-6 transition-transform duration-300 group-hover:translate-x-1" />
              </button>
              <p className="text-sm leading-relaxed text-ink/75">
                <span className="pointer-coarse:hidden">
                  Drive with <kbd className="keycap">W</kbd> <kbd className="keycap">A</kbd>{" "}
                  <kbd className="keycap">S</kbd> <kbd className="keycap">D</kbd>, open a stop with{" "}
                  <kbd className="keycap">E</kbd>
                </span>
                <span className="hidden pointer-coarse:inline">Drive with the joystick, drag the world to look around, and tap a stop to open it.</span>
              </p>
            </motion.div>
            {/* Simple reading page: parked until the next stage (route lives in src/app/_simple).
            <p className="mt-3">
              <Link
                href="/simple"
                className="inline-flex min-h-11 items-center font-semibold text-teal underline underline-offset-4"
              >
                Prefer reading? Open the simple page
              </Link>
            </p>
            */}
            {details && (
              <motion.div
                data-intro-card
              variants={introItem}
                className="max-w-md [&_h2]:font-display [&_h2]:text-[15px] [&_h2]:font-bold [&_h2]:tracking-normal [&_h2]:text-ink [&_h2]:normal-case [&_ul]:justify-start"
              >
                {details}
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const hudButton =
  "inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold shadow-[0_10px_24px_-14px_rgb(0_0_0/0.7)] transition-colors sm:px-4 sm:text-[15px]";

function MapIcon({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={`fill-none stroke-current ${className}`} strokeWidth="1.6" strokeLinejoin="round">
      <path d="M1.75 3.5 5.5 2l5 1.75 3.75-1.5v10.25L10.5 14l-5-1.75-3.75 1.5V3.5Z" />
      <path d="M5.5 2v10.25M10.5 3.75V14" />
    </svg>
  );
}

function Hud() {
  const started = useGame((s) => s.started);
  const menuOpen = useGame((s) => s.menuOpen);
  if (!started) return null;
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] select-none sm:p-4 sm:pt-[max(1rem,env(safe-area-inset-top))] sm:pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))]">
      <div
        data-plate
        className="pointer-events-auto min-w-0 rounded-xl bg-sign px-3 py-1.5 text-cream shadow-[0_10px_24px_-14px_rgb(0_0_0/0.7)] ring-1 ring-white/10 sm:px-4 sm:py-2"
      >
        <p className="truncate font-display text-sm leading-tight font-bold tracking-[-0.01em] sm:text-lg">{site.displayName}</p>
        <p className="truncate text-xs text-cream/75 sm:text-sm">{site.role}</p>
      </div>
      <nav className="pointer-events-auto flex shrink-0 gap-1.5 sm:gap-2" aria-label="Portfolio">
        <button
          id="stops-button"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="stop-menu"
          onClick={() => game.set({ menuOpen: !menuOpen, open: null })}
          className={`${hudButton} gap-2 bg-cream/95 text-ink ring-1 ring-ink/10 hover:bg-cream`}
        >
          <MapIcon className="hidden size-4 text-teal sm:block" />
          Stops
          <kbd className="keycap hidden sm:pointer-fine:inline-flex">M</kbd>
        </button>
        <button
          type="button"
          onClick={() => openStop("contact")}
          className={`${hudButton} bg-terracotta-dark text-cream hover:bg-terracotta-deep`}
        >
          Contact
        </button>
        <SoundToggle />
        {/* Simple reading page: parked until the next stage.
        <Link
          href="/simple"
          className="flex min-h-11 items-center rounded-full bg-cream/90 px-3 text-sm font-semibold sm:px-4 sm:text-base text-ink shadow-md backdrop-blur hover:bg-cream"
        >
          <span className="hidden sm:inline">Simple page</span>
          <span className="sr-only sm:hidden">Simple page</span>
          <span className="sm:hidden" aria-hidden>Read</span>
        </Link>
        */}
      </nav>
    </header>
  );
}

function Prompt() {
  const nearby = useGame((s) => s.nearby);
  const open = useGame((s) => s.open);
  const menuOpen = useGame((s) => s.menuOpen);
  const started = useGame((s) => s.started);
  const mode = useGame((s) => s.mode);
  const nearCar = useGame((s) => s.nearCar);
  const stop = stopById(nearby);
  const show = started && stop && !open && !menuOpen;
  const showGetIn = started && mode === "foot" && nearCar && !open && !menuOpen;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2 px-4 pointer-coarse:bottom-auto pointer-coarse:top-[calc(5.5rem+env(safe-area-inset-top))]">
      <AnimatePresence>
        {show && (
          <motion.button
            key={stop.id}
            type="button"
            onClick={() => openStop(stop.id)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.25 }}
            data-plate
            className="pointer-events-auto flex min-h-14 items-center gap-3.5 rounded-2xl bg-sign py-2.5 pr-6 pl-3 text-cream shadow-[0_18px_40px_-18px_rgb(0_0_0/0.8)] ring-1 ring-white/10 transition-colors hover:bg-teal"
          >
            <kbd className="keycap text-xl pointer-coarse:hidden">E</kbd>
            <span aria-hidden className="hidden size-8 place-items-center rounded-lg bg-marigold text-sign pointer-coarse:grid">
              <svg viewBox="0 0 16 16" className="size-4 fill-current"><path d="M6 3.5 11 8l-5 4.5v-9Z" /></svg>
            </span>
            <span className="text-left leading-tight">
              <span className="block font-display text-lg font-bold tracking-[-0.01em]">{stop.label}</span>
              <span className="block text-[13px] text-cream/75">
                <span className="pointer-coarse:hidden">Press E to open</span>
                <span className="hidden pointer-coarse:inline">Tap to open</span>
              </span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showGetIn && (
          <motion.button
            key="get-in"
            type="button"
            onClick={() => (commands.toggleVehicle = true)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto flex min-h-11 items-center gap-2.5 rounded-xl bg-cream/95 py-2 pr-4 pl-2.5 text-[15px] font-semibold text-ink shadow-[0_12px_28px_-16px_rgb(0_0_0/0.7)] ring-1 ring-ink/10 pointer-coarse:pl-4"
          >
            <kbd className="keycap pointer-coarse:hidden">F</kbd>
            <span className="pointer-coarse:hidden">Get in the car</span>
            <span className="hidden pointer-coarse:inline">Tap to get in the car</span>
          </motion.button>
        )}
      </AnimatePresence>
      {/* Screen-reader announcement */}
      <p className="sr-only" aria-live="polite">
        {show ? `${stop.label}. Press E to open.` : ""}
      </p>
    </div>
  );
}

function Panel() {
  const openId = useGame((s) => s.open);
  const stop = stopById(openId);
  const closeRef = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!stop) return;
    closeRef.current?.focus({ preventScroll: true });
    if (stop.index !== undefined) {
      const el = document.getElementById(stop.id);
      el?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
    }
  }, [stop, reduced]);

  return (
    <AnimatePresence>
      {stop && (
        <motion.aside
          key="panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="panel-title"
          initial={{ x: "100%", opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 34 }}
          className="absolute inset-y-0 right-0 z-30 flex w-full flex-col bg-sand shadow-[-24px_0_60px_-30px_rgb(0_0_0/0.55)] sm:w-[460px]"
        >
          <div
            data-plate
            className="flex items-start justify-between gap-4 bg-sign px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-5 text-cream short:pt-[max(0.75rem,env(safe-area-inset-top))] short:pb-3"
          >
            <div className="min-w-0 pt-1">
              {/* Where you are in the town: the stall name for a project/job, the building otherwise. */}
              <p className="flex items-center gap-1.5 text-sm font-medium text-marigold">
                <PinIcon />
                <span className="truncate">{stop.index !== undefined ? stop.label : stop.sub}</span>
              </p>
              <h2
                id="panel-title"
                className="mt-1 font-display text-4xl leading-none font-extrabold tracking-[-0.03em] short:text-3xl"
              >
                {sectionTitles[stop.section]}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => game.set({ open: null })}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-white/10 pr-2.5 pl-4 font-semibold text-cream ring-1 ring-white/15 transition-colors hover:bg-white/20 pointer-coarse:pr-4"
            >
              Close
              <kbd className="keycap text-[11px] pointer-coarse:hidden">Esc</kbd>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-6 pt-6 pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))]">
            <SectionBody section={stop.section} highlight={stop.index} />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

const sectionOrder: Section[] = ["about", "experience", "projects", "skills", "research", "contact", "call", "race", "gallery"];

/**
 * Menu groups: sections with several stops (jobs, projects) get a titled group;
 * runs of single-stop sections share one untitled group, so "About" isn't listed under "About".
 */
type Stop = (typeof stops)[number];
const menuGroups: { title?: string; stops: Stop[] }[] = [];
for (const section of sectionOrder) {
  const list = stops.filter((s) => s.section === section);
  if (list.length === 0) continue;
  const last = menuGroups[menuGroups.length - 1];
  if (list.length > 1) menuGroups.push({ title: sectionTitles[section], stops: list });
  else if (last && !last.title) last.stops.push(...list);
  else menuGroups.push({ stops: [...list] });
}

function StopMenu() {
  const menuOpen = useGame((s) => s.menuOpen);
  const firstRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const dialog = dialogRef.current;
    firstRef.current?.focus();
    return () => {
      // Hand focus back to the Stops button unless it moved elsewhere (e.g. a panel).
      const active = document.activeElement;
      if (!active || active === document.body || dialog?.contains(active)) {
        document.getElementById("stops-button")?.focus({ preventScroll: true });
      }
    };
  }, [menuOpen]);

  // aria-modal dialog: keep Tab focus inside it.
  const trapTab = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const items = dialogRef.current.querySelectorAll<HTMLElement>("button, a[href]");
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  return (
    <AnimatePresence>
      {menuOpen && (
        <motion.div
          key="menu"
          className="absolute inset-0 z-30 flex items-end justify-center bg-sign/45 sm:items-center sm:p-6 short:p-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) game.set({ menuOpen: false });
          }}
        >
          <motion.div
            id="stop-menu"
            ref={dialogRef}
            onKeyDown={trapTab}
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-title"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="max-h-[85dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-sand pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)] sm:max-w-lg sm:rounded-3xl sm:pb-5 short:max-h-[calc(100dvh-1rem)]"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-sand/95 px-5 pt-4 pb-3 backdrop-blur sm:px-6 sm:pt-5">
              <div>
                <h2 id="menu-title" className="font-display text-2xl font-extrabold tracking-[-0.02em]">
                  Jump to a stop
                </h2>
                <p className="text-sm text-ink/70">Pick a place and you&apos;ll be driven straight there.</p>
              </div>
              <button
                type="button"
                onClick={() => game.set({ menuOpen: false })}
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 font-semibold text-teal transition-colors hover:bg-teal/10"
              >
                Close
                <kbd className="keycap text-[11px] pointer-coarse:hidden">Esc</kbd>
              </button>
            </div>
            <div className="space-y-5 px-5 sm:px-6">
              {menuGroups.map((group, gi) => (
                <section key={group.title ?? `places-${gi}`} aria-labelledby={group.title ? `menu-${gi}` : undefined}>
                  {group.title && (
                    <h3 id={`menu-${gi}`} className="mb-2 flex items-baseline justify-between font-display text-[15px] font-bold text-ink">
                      {group.title}
                      <span className="font-sans text-xs font-medium text-ink/70">{group.stops.length} stops</span>
                    </h3>
                  )}
                  <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl bg-cream ring-1 ring-ink/10">
                    {group.stops.map((s, i) => (
                      <li key={s.id}>
                        <button
                          ref={gi === 0 && i === 0 ? firstRef : undefined}
                          type="button"
                          onClick={() => jumpTo(s.id)}
                          className="group flex min-h-13 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors -outline-offset-3 hover:bg-white"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{s.label}</span>
                            {s.sub && <span className="block truncate text-sm text-ink/65">{s.sub}</span>}
                          </span>
                          <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0 fill-none stroke-current text-ink/35 transition-transform group-hover:translate-x-0.5 group-hover:text-terracotta-dark" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m6 3.5 4.5 4.5L6 12.5" />
                          </svg>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Radians the view turns per pixel of finger movement. */
const TOUCH_LOOK_SPEED = 0.0055;

function HoldButton({
  control,
  label,
  children,
  caption,
  aims = false,
}: {
  control: keyof typeof input;
  label: string;
  children: ReactNode;
  /** Small visible word under the icon, for actions an arrow can't explain. */
  caption?: string;
  /** Dragging while holding turns the view, so one thumb can shoot and aim. */
  aims?: boolean;
}) {
  // Track pressed state ourselves: iOS doesn't reliably apply :active when
  // pointerdown is prevented. Each button captures its own pointer, so
  // holding one while the other thumb steers works.
  const [pressed, setPressed] = useState(false);
  const last = useRef({ x: 0, y: 0 });
  const set = (v: boolean, e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    last.current = { x: e.clientX, y: e.clientY };
    if (v) e.currentTarget.setPointerCapture(e.pointerId);
    input[control] = v;
    setPressed(v);
  };
  const release = () => {
    input[control] = false;
    setPressed(false);
  };
  // Never leave a control stuck "on" if the button unmounts mid-press.
  useEffect(() => () => void (input[control] = false), [control]);
  return (
    <button
      type="button"
      aria-label={label}
      tabIndex={-1}
      onPointerDown={(e) => set(true, e)}
      onPointerMove={(e) => {
        if (!aims || !pressed) return;
        turnView(e.clientX - last.current.x, e.clientY - last.current.y, TOUCH_LOOK_SPEED);
        last.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => set(false, e)}
      onPointerCancel={(e) => set(false, e)}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      className={`pointer-events-auto flex size-16 touch-none flex-col items-center justify-center rounded-2xl text-2xl font-bold shadow-[0_10px_24px_-14px_rgb(0_0_0/0.7)] ring-1 backdrop-blur transition-transform select-none [-webkit-touch-callout:none] short:size-14 ${
        pressed ? "scale-95 bg-terracotta-dark text-cream ring-terracotta-deep" : "bg-cream/85 text-ink ring-ink/10"
      }`}
    >
      <span aria-hidden className={caption ? "text-xl leading-none" : undefined}>
        {children}
      </span>
      {caption && (
        <span aria-hidden className="mt-1 text-[11px] font-semibold">
          {caption}
        </span>
      )}
    </button>
  );
}

/** Share of the stick's travel that counts as centred. */
const STICK_DEAD = 0.14;

/** Thumb stick: drives the car or walks, depending on the mode. */
function Joystick({ label }: { label: string }) {
  const knob = useRef<HTMLSpanElement>(null);
  const finger = useRef<number | null>(null);

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (finger.current !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    const reach = r.width * 0.36;
    const dx = (e.clientX - r.left - r.width / 2) / reach;
    const dy = (e.clientY - r.top - r.height / 2) / reach;
    const len = Math.hypot(dx, dy);
    const k = len > 1 ? 1 / len : 1;
    // Rescale so movement starts from zero at the edge of the dead zone.
    const live = len < STICK_DEAD ? 0 : (Math.min(1, len) - STICK_DEAD) / (1 - STICK_DEAD) / len;
    stick.x = dx * live;
    stick.y = -dy * live;
    // Written straight to the DOM: this runs on every touch move.
    if (knob.current) knob.current.style.transform = `translate(${dx * k * reach}px, ${dy * k * reach}px)`;
  };
  const release = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (finger.current !== e.pointerId) return;
    finger.current = null;
    stick.x = stick.y = 0;
    if (knob.current) knob.current.style.transform = "";
  };
  // Never leave the stick pushed if it unmounts mid-drag.
  useEffect(() => () => void (stick.x = stick.y = 0), []);

  return (
    <div
      role="img"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        if (finger.current !== null) return;
        finger.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      className="pointer-events-auto relative grid size-36 touch-none place-items-center rounded-full bg-sign/45 shadow-[0_10px_24px_-14px_rgb(0_0_0/0.7)] ring-2 ring-cream/60 backdrop-blur-sm select-none [-webkit-touch-callout:none] short:size-32"
    >
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 text-cream/80" fill="currentColor">
        <path d="m50 5 6 8H44ZM50 95l-6-8h12ZM5 50l8-6v12ZM95 50l-8 6V44Z" />
      </svg>
      <span ref={knob} aria-hidden className="size-16 rounded-full bg-cream shadow-lg ring-1 ring-ink/15 short:size-14" />
    </div>
  );
}

function TouchControls() {
  const started = useGame((s) => s.started);
  const mode = useGame((s) => s.mode);
  const nearCar = useGame((s) => s.nearCar);
  const open = useGame((s) => s.open);
  const menuOpen = useGame((s) => s.menuOpen);
  if (!started || open || menuOpen) return null;
  // Only the controls themselves take touches; the gaps between them turn the view.
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden items-end justify-between p-4 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] select-none pointer-coarse:flex">
      <div className="flex flex-col items-start gap-3">
        {(mode === "car" || nearCar) && (
          <button
            type="button"
            onClick={() => (commands.toggleVehicle = true)}
            className="pointer-events-auto min-h-11 rounded-xl bg-sign px-4 text-sm font-semibold text-cream shadow-[0_10px_24px_-14px_rgb(0_0_0/0.7)] ring-1 ring-white/10 select-none [-webkit-touch-callout:none]"
          >
            {mode === "car" ? "Get out" : "Get in"}
          </button>
        )}
        <Joystick label={mode === "car" ? "Drive joystick" : "Walk joystick"} />
      </div>
      <div className="flex flex-col items-end gap-3">
        <button
          type="button"
          aria-label="Reset car"
          onClick={() => (commands.reset = true)}
          className="pointer-events-auto flex size-12 items-center justify-center rounded-full bg-cream/85 text-lg font-bold text-ink shadow-[0_10px_24px_-14px_rgb(0_0_0/0.7)] ring-1 ring-ink/10 backdrop-blur select-none [-webkit-touch-callout:none]"
        >
          ↺
        </button>
        {mode === "car" ? (
          <HoldButton control="brake" label="Brake" caption="Brake">
            ■
          </HoldButton>
        ) : (
          <div className="flex gap-3">
            <HoldButton control="brake" label="Jump" caption="Jump">
              ⤒
            </HoldButton>
            <HoldButton control="fire" label="Shoot" caption="Shoot" aims>
              ◎
            </HoldButton>
          </div>
        )}
      </div>
    </div>
  );
}

/** Sound on/off. Mirrors the N key; the choice is remembered by SoundEngine. */
function SoundToggle() {
  const muted = useGame((s) => s.muted);
  return (
    <button
      type="button"
      onClick={() => game.set({ muted: !muted })}
      aria-pressed={!muted}
      aria-label="Sound"
      title={muted ? "Sound off (N)" : "Sound on (N)"}
      className="grid size-11 place-items-center rounded-xl bg-cream/95 text-ink shadow-[0_10px_24px_-14px_rgb(0_0_0/0.7)] ring-1 ring-ink/10 transition-colors hover:bg-cream"
    >
      <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
        {muted ? (
          <path d="m16 9 5 6m0-6-5 6" />
        ) : (
          <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
        )}
      </svg>
    </button>
  );
}

type KeyHint = { keys: string[]; label: string };

function KeyHelp() {
  const started = useGame((s) => s.started);
  const mode = useGame((s) => s.mode);
  const mouseLook = useGame((s) => s.mouseLook);
  if (!started) return null;
  const hints: KeyHint[] =
    mode === "car"
      ? [
          { keys: ["W", "A", "S", "D"], label: "drive" },
          { keys: ["Space"], label: "brake, steer to drift" },
          { keys: ["F"], label: "get out" },
          { keys: ["R"], label: "reset" },
          { keys: ["E"], label: "open" },
          { keys: ["M"], label: "stops" },
          { keys: ["N"], label: "sound" },
        ]
      : [
          { keys: ["W", "A", "S", "D"], label: mouseLook ? "walk and strafe" : "walk" },
          { keys: ["Shift"], label: "run" },
          { keys: ["Space"], label: "jump" },
          { keys: ["K"], label: "or click to shoot" },
          { keys: ["F"], label: "get in" },
          { keys: ["E"], label: "open" },
          { keys: ["M"], label: "stops" },
          { keys: ["N"], label: "sound" },
        ];
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden max-w-[23rem] rounded-xl bg-cream/85 px-3 py-2.5 text-xs text-ink/80 shadow-[0_10px_24px_-16px_rgb(0_0_0/0.6)] ring-1 ring-ink/10 backdrop-blur pointer-fine:block">
      <p className="mb-1.5 font-medium text-ink">
        {mouseLook ? (
          <>
            Mouse to look, <kbd className="keycap text-[10px]">Esc</kbd> to free the cursor
          </>
        ) : (
          "Click the world to look around with the mouse"
        )}
      </p>
      <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
        {hints.map((h) => (
          <li key={h.label} className="flex items-center gap-1">
            <span className="flex gap-0.5">
              {h.keys.map((k) => (
                <kbd key={k} className="keycap text-[10px]">
                  {k}
                </kbd>
              ))}
            </span>
            {h.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

const LOOK_SPEED = 0.0024;

/** GTA-style mouse look via pointer lock. */
function useMouseLook(world: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const onLockChange = () => {
      const locked = document.pointerLockElement === world.current;
      look.active = locked;
      if (!locked) input.fire = false;
      game.set({ mouseLook: locked });
    };
    const onMove = (e: MouseEvent) => {
      if (!look.active) return;
      turnView(e.movementX, e.movementY, LOOK_SPEED);
    };
    // Release the mouse whenever a panel or the menu needs the cursor.
    const unsub = game.subscribe(() => {
      const s = game.get();
      if ((s.open || s.menuOpen || !s.started) && document.pointerLockElement) document.exitPointerLock();
    });
    document.addEventListener("pointerlockchange", onLockChange);
    document.addEventListener("mousemove", onMove);
    return () => {
      unsub();
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("mousemove", onMove);
    };
  }, [world]);
}

/** Drag a finger across the world to look around, like the mouse does on desktop. */
function useTouchLook() {
  const finger = useRef<{ id: number; x: number; y: number } | null>(null);
  // Follow whichever pointer was used last, so laptops with touch screens work both ways.
  useEffect(() => {
    const onDown = (e: PointerEvent) => void (look.touch = e.pointerType !== "mouse");
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, []);

  const end = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (finger.current?.id !== e.pointerId) return;
    finger.current = null;
    look.dragging = false;
    look.lastMove = performance.now();
  };
  return {
    start: (e: ReactPointerEvent<HTMLDivElement>) => {
      const s = game.get();
      if (finger.current || !s.started || s.open || s.menuOpen) return;
      finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
      look.dragging = true;
    },
    move: (e: ReactPointerEvent<HTMLDivElement>) => {
      const f = finger.current;
      if (f?.id !== e.pointerId) return;
      turnView(e.clientX - f.x, e.clientY - f.y, TOUCH_LOOK_SPEED);
      f.x = e.clientX;
      f.y = e.clientY;
    },
    end,
  };
}

function Crosshair() {
  const started = useGame((s) => s.started);
  const mode = useGame((s) => s.mode);
  const open = useGame((s) => s.open);
  const menuOpen = useGame((s) => s.menuOpen);
  if (!started || mode !== "foot" || open || menuOpen) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-6 -translate-x-1/2 -translate-y-1/2">
      <span className="absolute top-1/2 left-0 h-0.5 w-2 -translate-y-1/2 rounded bg-cream shadow" />
      <span className="absolute top-1/2 right-0 h-0.5 w-2 -translate-y-1/2 rounded bg-cream shadow" />
      <span className="absolute top-0 left-1/2 h-2 w-0.5 -translate-x-1/2 rounded bg-cream shadow" />
      <span className="absolute bottom-0 left-1/2 h-2 w-0.5 -translate-x-1/2 rounded bg-cream shadow" />
      <span className="absolute top-1/2 left-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-terracotta" />
    </div>
  );
}

/** Page heading for screen readers once the intro card (which holds the visible H1) is gone. */
function DrivingHeading() {
  const started = useGame((s) => s.started);
  if (!started) return null;
  return (
    <h1 className="sr-only">
      {site.displayName} — {site.role}. Interactive portfolio.
    </h1>
  );
}

export default function Portfolio({ intro }: { intro?: ReactNode }) {
  useSoundPrefs();
  useKeyboard();
  const worldRef = useRef<HTMLDivElement>(null);
  useMouseLook(worldRef);
  const touchLook = useTouchLook();
  return (
    <MotionConfig reducedMotion="user">
      <main data-game className="relative h-dvh w-full overflow-hidden bg-sky text-ink">
        <DrivingHeading />
        {/* touch-none: no pinch-zoom / scroll / callouts while driving on iOS. */}
        <div
          className="absolute inset-0 touch-none select-none"
          ref={worldRef}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse") return touchLook.start(e);
            if (e.button !== 0) return;
            const s = game.get();
            // Clicking the world dismisses an open panel (expected modal behaviour).
            if (s.open) {
              game.set({ open: null });
              return;
            }
            if (!s.started || s.menuOpen) return;
            // First click captures the mouse (GTA-style look); after that, clicks shoot on foot.
            if (!look.active) {
              const req = worldRef.current?.requestPointerLock() as unknown as Promise<void> | undefined;
              req?.catch?.(() => {});
            } else if (s.mode === "foot") input.fire = true;
          }}
          onPointerMove={touchLook.move}
          onPointerUp={(e) => {
            // Only the mouse: lifting the look finger must not stop the Shoot button.
            if (e.pointerType === "mouse") input.fire = false;
            else touchLook.end(e);
          }}
          onPointerCancel={touchLook.end}
          onLostPointerCapture={touchLook.end}
        >
          <Scene />
        </div>
        <Hud />
        <Crosshair />
        <KeyHelp />
        <MiniGameHud />
        <Prompt />
        <TouchControls />
        <StopMenu />
        <Panel />
        <Intro details={intro} />
      </main>
    </MotionConfig>
  );
}
