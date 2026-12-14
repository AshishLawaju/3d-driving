/**
 * PARKED until the next stage: the leading underscore keeps this folder out of
 * routing, so /simple is not served. Rename back to src/app/simple to restore it
 * (and un-comment the links in Portfolio.tsx and Scene.tsx).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/content/site";
import {
  AboutSection,
  ContactSection,
  ExperienceSection,
  ProjectsSection,
  ResearchSection,
  SkillsSection,
} from "@/components/Sections";

export const metadata: Metadata = {
  title: `${site.name} — ${site.role} (simple version)`,
  description: site.tagline,
};

const sections = [
  { id: "about", title: "About", body: <AboutSection /> },
  { id: "experience", title: "Experience", body: <ExperienceSection /> },
  { id: "projects", title: "Projects", body: <ProjectsSection /> },
  { id: "skills", title: "Skills", body: <SkillsSection /> },
  { id: "research", title: "Research", body: <ResearchSection /> },
  { id: "contact", title: "Contact", body: <ContactSection /> },
];

export default function SimplePage() {
  return (
    <div className="min-h-dvh bg-sand pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <header className="sticky top-0 z-10 border-b border-ink/10 bg-sand/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 py-2">
          <Link href="/" className="flex min-h-11 items-center font-display text-lg font-extrabold">
            {site.name}
          </Link>
          <nav aria-label="Sections" className="-mx-2 flex max-w-[calc(100%+1rem)] gap-1 overflow-x-auto text-sm">
            {sections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="flex min-h-11 items-center rounded-full px-3 font-medium whitespace-nowrap hover:bg-teal/10"
              >
                {s.title}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 pb-[max(6rem,env(safe-area-inset-bottom))]">
        <div className="py-14 sm:py-20">
          <p className="text-sm font-semibold tracking-[0.2em] text-terracotta-dark uppercase">
            {site.location}
          </p>
          <h1 className="mt-2 font-display text-5xl leading-none font-extrabold sm:text-6xl">
            {site.name}
          </h1>
          <p className="mt-3 text-xl text-teal">{site.role}</p>
          <p className="mt-4 max-w-xl text-lg">{site.tagline}</p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-11 items-center rounded-full bg-terracotta-dark px-5 font-semibold text-cream hover:bg-teal"
          >
            Explore the 3D version →
          </Link>
        </div>

        {sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-32 border-t sm:scroll-mt-20 border-ink/10 py-12">
            <h2 id={`${s.id}-h`} className="mb-6 font-display text-3xl font-extrabold">
              {s.title}
            </h2>
            {s.body}
          </section>
        ))}
      </main>
    </div>
  );
}
