import { site } from "@/content/site";
import type { Section } from "@/game/layout";
import { GallerySection, RaceSection } from "./MiniGamePanels";

/**
 * Section content shared by the in-game side panel and the /simple page.
 * Plain server-safe components (no hooks).
 */

const linkCls =
  "font-semibold text-terracotta-dark underline decoration-2 underline-offset-4 hover:text-teal";

/** Outbound link styled as a compact action: big enough to tap, quiet enough for a card. */
const actionCls =
  "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-[15px] font-semibold text-terracotta-dark ring-1 ring-terracotta-dark/35 transition-colors hover:bg-terracotta-dark hover:text-cream";

/** Lead line at the top of a section. */
const leadCls = "font-display text-[1.75rem] leading-[1.1] font-bold tracking-[-0.02em] text-teal";

/** Card for a project or paper; the stop you are parked at gets a terracotta ring. */
const cardCls = (active: boolean) =>
  `scroll-mt-6 rounded-2xl bg-cream p-5 transition-shadow ${
    active ? "shadow-[0_14px_30px_-18px_rgb(0_0_0/0.45)] ring-2 ring-terracotta-dark" : "ring-1 ring-ink/10"
  }`;

function ExternalIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3.5h6.5V10M12.5 3.5 4 12" />
    </svg>
  );
}

export function AboutSection() {
  return (
    <div className="space-y-4">
      <p className={leadCls}>{site.about.heading}</p>
      {site.about.paragraphs.map((p, i) => (
        <p key={i} className="leading-relaxed text-ink/85">
          {p}
        </p>
      ))}
      <p className="border-t border-ink/10 pt-4 text-sm text-ink/70">
        {site.role}, based in {site.location}.
      </p>
    </div>
  );
}

export function ExperienceSection({ highlight }: { highlight?: number }) {
  return (
    // A timeline: jobs are a real sequence, so a rail with stations fits.
    <ol className="relative space-y-4 before:absolute before:top-3 before:bottom-3 before:left-[7px] before:w-0.5 before:rounded before:bg-ink/12">
      {site.experience.map((job, i) => (
        <li key={i} id={`experience-${i}`} className="relative scroll-mt-6 pl-8">
          <span
            aria-hidden
            className={`absolute top-5 left-0 size-4 rounded-full ring-4 ring-sand ${
              highlight === i ? "bg-terracotta-dark" : "bg-teal"
            }`}
          />
          <div className={cardCls(highlight === i)}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h3 className="font-display text-lg font-bold tracking-[-0.01em]">{job.company}</h3>
              <span className="text-sm text-ink/65 tabular-nums">{job.period}</span>
            </div>
            <p className="font-medium text-teal">
              {job.role}
              {job.location ? <span className="font-normal text-ink/65">, {job.location}</span> : null}
            </p>
            <p className="mt-2.5 leading-relaxed text-ink/85">{job.summary}</p>
            <ul className="mt-2.5 space-y-1.5">
              {job.highlights.map((h, j) => (
                <li key={j} className="relative pl-4 leading-relaxed text-ink/85 before:absolute before:top-[0.6em] before:left-0 before:size-1.5 before:rounded-full before:bg-terracotta">
                  {h}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ProjectsSection({ highlight }: { highlight?: number }) {
  return (
    <ul className="space-y-4">
      {site.projects.map((p, i) => (
        <li key={i} id={`project-${i}`} className={cardCls(highlight === i)}>
          <h3 className="font-display text-lg font-bold tracking-[-0.01em]">{p.name}</h3>
          <p className="mt-1 leading-relaxed text-ink/85">{p.blurb}</p>
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Technologies">
            {p.tech.map((t) => (
              <li key={t} className="rounded-md bg-teal/10 px-2 py-0.5 text-[13px] font-medium text-teal">
                {t}
              </li>
            ))}
          </ul>
          {(p.url || p.repo) && (
            <p className="mt-4 flex flex-wrap gap-2">
              {p.url && (
                <a className={actionCls} href={p.url} target="_blank" rel="noreferrer">
                  Visit site
                  <ExternalIcon />
                </a>
              )}
              {p.repo && (
                <a className={actionCls} href={p.repo} target="_blank" rel="noreferrer">
                  Source code
                  <ExternalIcon />
                </a>
              )}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function SkillsSection() {
  return (
    <div className="space-y-5">
      {site.skills.map((g) => (
        <div key={g.group}>
          <h3 className="mb-2 font-display text-[15px] font-bold">{g.group}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {g.items.map((s) => (
              <li key={s} className="rounded-lg bg-cream px-3 py-1.5 text-[15px] font-medium ring-1 ring-ink/10">
                {s}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function ResearchSection() {
  return (
    <ul className="space-y-5">
      {site.research.map((paper, i) => (
        <li key={i} id={`research-${i}`} className={cardCls(false)}>
          <p className="text-sm font-medium text-terracotta-dark">Conference paper, {paper.year}</p>
          <h3 className="mt-1 font-display text-[1.2rem] leading-snug font-bold tracking-[-0.01em]">
            {paper.title}
          </h3>
          <p className="mt-2 text-sm text-ink/80">
            {paper.authors.map((a, j) => (
              <span key={a}>
                {j > 0 && ", "}
                {a === site.name ? <strong className="text-ink">{a}</strong> : a}
              </span>
            ))}
          </p>
          <p className="mt-1 text-sm text-teal">{paper.venue}</p>
          <p className="mt-3 leading-relaxed text-ink/85">{paper.summary}</p>
          {paper.doi && (
            <p className="mt-2 text-sm text-ink/80">
              DOI:{" "}
              <a className={linkCls} href={`https://doi.org/${paper.doi}`} target="_blank" rel="noreferrer">
                {paper.doi}
              </a>
            </p>
          )}
          <p className="mt-4 flex flex-wrap gap-2">
            {paper.links.map((l) => (
              <a key={l.url} className={actionCls} href={l.url} target="_blank" rel="noreferrer">
                {l.label}
                <ExternalIcon />
              </a>
            ))}
          </p>
        </li>
      ))}
    </ul>
  );
}

const contactRowCls =
  "flex min-h-14 flex-col justify-center px-4 py-2.5 -outline-offset-3 transition-colors hover:bg-white";

export function ContactSection() {
  return (
    <div className="space-y-4">
      <p className={leadCls}>{site.contact.heading}</p>
      <p className="leading-relaxed text-ink/85">{site.contact.blurb}</p>
      <ul className="divide-y divide-ink/10 overflow-hidden rounded-2xl bg-cream ring-1 ring-ink/10">
        <li>
          <a className={contactRowCls} href={`mailto:${site.email}`}>
            <span className="text-sm text-ink/65">Email</span>
            <span className="truncate font-semibold text-terracotta-dark">{site.email}</span>
          </a>
        </li>
        <li>
          <a className={contactRowCls} href={whatsappHref} target="_blank" rel="noreferrer">
            <span className="text-sm text-ink/65">WhatsApp</span>
            <span className="font-semibold text-terracotta-dark">Chat on WhatsApp</span>
          </a>
        </li>
        <li>
          <a className={contactRowCls} href={site.links.github} target="_blank" rel="noreferrer">
            <span className="text-sm text-ink/65">Code</span>
            <span className="font-semibold text-terracotta-dark">GitHub</span>
          </a>
        </li>
        <li>
          <a className={contactRowCls} href={site.links.linkedin} target="_blank" rel="noreferrer">
            <span className="text-sm text-ink/65">Profile</span>
            <span className="font-semibold text-terracotta-dark">LinkedIn</span>
          </a>
        </li>
      </ul>
    </div>
  );
}

const whatsappHref = `${site.whatsapp.url}?text=${encodeURIComponent(site.whatsapp.message)}`;

/** WhatsApp glyph (simple outline), sized by the parent's font size. */
function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-[1.25em] shrink-0" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.4-.3Z" />
    </svg>
  );
}

export function CallSection() {
  return (
    <div className="space-y-4">
      <p className={leadCls}>Message me on WhatsApp</p>
      <p>
        The quickest way to reach me. Tap below to open a WhatsApp chat — on a phone it opens the app, on a
        computer it opens WhatsApp Web.
      </p>
      <a
        href={whatsappHref}
        target="_blank"
        rel="noreferrer"
        autoFocus
        className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#177a40] px-6 py-3 font-display text-lg font-bold text-white shadow-[0_1px_0_rgb(255_255_255/0.2)_inset,0_12px_26px_-14px_#0d4a27] transition-colors hover:bg-[#126535] focus-visible:outline-offset-4"
      >
        <WhatsAppIcon />
        Chat on WhatsApp
      </a>
    </div>
  );
}

export function SectionBody({ section, highlight }: { section: Section; highlight?: number }) {
  switch (section) {
    case "about":
      return <AboutSection />;
    case "experience":
      return <ExperienceSection highlight={highlight} />;
    case "projects":
      return <ProjectsSection highlight={highlight} />;
    case "skills":
      return <SkillsSection />;
    case "research":
      return <ResearchSection />;
    case "contact":
      return <ContactSection />;
    case "call":
      return <CallSection />;
    case "race":
      return <RaceSection />;
    case "gallery":
      return <GallerySection />;
  }
}
