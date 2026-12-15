/**
 * All portfolio content lives here. Edit this file only — the 3D scene
 * (number of booths, signposts, skill blocks) and the /simple page are
 * generated from it.
 *
 * Everything below is PLACEHOLDER text. Replace it with your own details.
 */

export type Experience = {
  company: string;
  role: string;
  period: string;
  location?: string;
  summary: string;
  highlights: string[];
};

export type Project = {
  name: string;
  blurb: string;
  tech: string[];
  url?: string;
  repo?: string;
};

export type SkillGroup = {
  group: string;
  items: string[];
};

export type Publication = {
  title: string;
  /** Shown on the 3D sign. */
  shortTitle: string;
  authors: string[];
  venue: string;
  year: number;
  summary: string;
  doi?: string;
  links: { label: string; url: string }[];
};

export const site = {
  name: "Ashish Lawaju",
  /** Professional title shown before the name ("Er." = Engineer, as used in Nepal). */
  honorific: "Er.",
  /** Name as displayed on the site. Keep `name` plain for author lists and structured data. */
  displayName: "Er. Ashish Lawaju",
  role: "Software Engineer II",
  location: "Bhaktapur, Nepal",
  tagline: "I build friendly, fast things for the web.",

  email: "ashishlawaju5@gmail.com",
  /** WhatsApp "call centre" stop on the map. The number is never displayed; `url` opens a chat. */
  whatsapp: {
    url: "https://wa.me/9779741664337",
    message: "Hi Ashish, I found you through your portfolio.",
  },
  links: {
    github: "https://github.com/AshishLawaju",
    linkedin: "https://www.linkedin.com/in/ashish-lawaju/",
  },

  about: {
    heading: "Hello, I'm Ashish.",
    paragraphs: [
      "I'm a Software Engineer II based in Bhaktapur, Nepal. I build for the web and for phones: frontends people enjoy using, the backends behind them, and mobile apps.",
      "I also work on digital marketing, so I care about how a product is found and used, not just how it's built. On the research side, I co-authored Prasta Nepali, a Transformer model for correcting Nepali grammar.",
      "I work with clients here in Nepal and with teams around the world.",
    ],
  },

  experience: [
    {
      company: "Company One",
      role: "Senior Engineer",
      period: "2023 — Present",
      location: "Remote",
      summary: "Placeholder: one line about the team and what you owned.",
      highlights: [
        "Placeholder achievement with a number, e.g. cut page load by 40%.",
        "Placeholder achievement about leading or shipping something.",
      ],
    },
    {
      company: "Company Two",
      role: "Software Engineer",
      period: "2021 — 2023",
      summary: "Placeholder: one line about the product you worked on.",
      highlights: [
        "Placeholder achievement.",
        "Placeholder achievement.",
      ],
    },
    {
      company: "Company Three",
      role: "Junior Developer",
      period: "2019 — 2021",
      summary: "Placeholder: where you started and what you learned.",
      highlights: ["Placeholder achievement."],
    },
  ] satisfies Experience[],

  // Two real projects + two SAMPLE projects (invented for this version:
  // replace "Bazaar Mobile" and "Campaign Pulse" with real work later).
  projects: [
    {
      name: "3D Portfolio",
      blurb:
        "This site: a little Bhaktapur-inspired town you can drive, walk, race and explore, with every part of my profile as a stop.",
      tech: ["Next.js", "React Three Fiber", "Rapier"],
      url: "https://ashishlawaju.com.np",
      repo: "https://github.com/AshishLawaju",
    },
    {
      name: "Prasta Nepali",
      blurb:
        "Research project: a Transformer model that finds and fixes grammar (Byakaran) errors in Nepali text. Published at IEEE ICICT 2025.",
      tech: ["Python", "Transformers", "NLP"],
      url: "https://ieeexplore.ieee.org/document/11004703/",
    },
    {
      name: "Bazaar Mobile",
      blurb: "A shopping app for local stores: browse products, order for pickup, and get order updates by notification.",
      tech: ["Flutter", "Django REST Framework", "PostgreSQL"],
    },
    {
      name: "Campaign Pulse",
      blurb: "A dashboard that brings ad, social and website numbers into one place, so small businesses can see what's working.",
      tech: ["Next.js", "PostgreSQL", "Google Analytics"],
    },
  ] satisfies Project[],

  skills: [
    // One item per group keeps the skills lane at four blocks, which the race route is built around.
    { group: "Frontend", items: ["React / Next.js"] },
    { group: "Backend", items: ["Node.js / DRF"] },
    { group: "Mobile", items: ["Flutter"] },
    { group: "Marketing", items: ["Digital Marketing"] },
  ] satisfies SkillGroup[],

  research: [
    {
      title:
        "Prasta Nepali: A Transformer Based Approach for Automated Nepali Grammar (Byakaran) Error Detection and Correction",
      shortTitle: "Prasta Nepali",
      authors: [
        "Sangam Thapa",
        "Aakash Pradhan",
        "Deepesh Kayastha",
        "Ashish Lawaju",
        "Prem Bahadur Rana",
        "Maulik Basnet",
      ],
      venue: "2025 International Conference on Inventive Computation Technologies (ICICT), Kirtipur, Nepal",
      year: 2025,
      summary:
        "A Transformer-based approach for automatically detecting and correcting grammar (Byakaran) errors in Nepali text.",
      doi: "10.1109/ICICT64420.2025.11004703",
      links: [
        { label: "IEEE Xplore", url: "https://ieeexplore.ieee.org/document/11004703/" },
        {
          label: "ResearchGate",
          url: "https://www.researchgate.net/publication/392049851_Prasta_Nepali_A_Transformer_Based_Approach_for_Automated_Nepali_Grammar_Byakaran_Error_Detection_and_Correction",
        },
      ],
    },
  ] satisfies Publication[],

  contact: {
    heading: "Say hello",
    blurb:
      "Open to freelance projects and full-time roles. The quickest way to reach me is WhatsApp; email works too.",
  },
};

export type Site = typeof site;
