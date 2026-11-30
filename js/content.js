/*
  ─────────────────────────────────────────────────────────────
  ALL SITE CONTENT LIVES HERE.
  Edit text, links and image paths below — no other file needs
  to change. Anything marked  ✎  is placeholder copy to replace.
  ─────────────────────────────────────────────────────────────
*/
window.SITE = {
  name: { first: "Alpesh", last: "Inspire" },

  // Hero, top-left (desktop) / big line (mobile)
  intro: "I design brands, campaigns and the stories behind them.", // ✎
  // Hero, top-right
  status: "Currently a Creative Designer @ Crafters",

  // The hanging ID badge
  badge: {
    name: { first: "Alpesh", last: "Kanzariya" }, // name printed on the ID card
    currentlyLabel: "Currently",
    currently: "Creative Designer @ Crafters",
    previouslyLabel: "Previously at",
    previously: [
      // color: blue | orange | pink | black | red | violet
      { label: "Digital Wing", color: "black" },
      { label: "Freelance", color: "violet" },
    ],
  },

  // About page (about.html) and the "[more]" drawer
  about: {
    title: "About Me",
    paragraphs: [
      "I'm a Creative Designer at Crafters with 2.5+ years of experience, including time at Digital Wing and as a freelancer. I turn ideas into visuals that look good and say the right thing, across branding, social media, campaigns, packaging and presentations.",
      "I take projects from first concept to final execution on my own, with care for consistency and detail. For me, great design solves problems, tells stories and leaves a lasting impression.",
    ],
    expertise: ["Branding", "Social Media Creatives", "Marketing Campaigns", "Digital Creatives", "Packaging Design", "Presentations"],
    photo: "media/alpesh.webp", // set to null to hide
    photoAlt: "Alpesh Kanzariya",
    experience: [
      { years: "1.5 years", org: "Crafters", role: "Creative Designer" },
      { years: "6 months", org: "Digital Wing", role: "Designer" }, // ✎ your role title there
      { years: "8 months", org: "Freelance", role: "Freelance Designer" },
    ],
  },

  socials: [
    { label: "LinkedIn", short: "LinkedIn", url: "https://www.linkedin.com/in/alpesh-design/", color: "blue" },
    { label: "Instagram", short: "Instagram", url: "https://www.instagram.com/", color: "pink" }, // ✎ add your handle
    { label: "Behance", short: "Behance", url: "https://www.behance.net/alpeshkanzariya1", color: "violet" },
  ],
  email: "kanzariyaalpesh2023@gmail.com",
  resume: { label: "Resume", url: "https://drive.google.com/file/d/1qSQ1SjDHZ_ojxDV39ZvRfSLdwFTKllsa/view?usp=sharing" },

  // Work section on the home page
  work: {
    title: "Featured projects",
    moreLabel: "See more projects",
    moreUrl: "https://www.behance.net/alpeshkanzariya1",
  },

  // Work list + case study pages (work.html?p=<slug>)
  // Images can be .webp/.jpg or short looping .mp4 clips.
  projects: [
    {
      slug: "orvex",
      // Work card (home page)
      cover: "media/work/orvex/orvex-08.webp",
      cardTitle: "ORVEX, a brand for future leaders",
      tags: ["Leadership", "Events"], // on the image
      services: ["Branding", "Event", "Motion"], // under the image
      title: "ORVEX",
      date: "Nov 2026",
      blurb:
        "Brand identity and event branding for a premium leadership programme, built on four pillars: collaboration, growth, focus and elevation.",
      color: "#d4ecfb",
      previews: ["media/work/orvex/orvex-08.webp", "media/work/orvex/orvex-09.webp", "media/work/orvex/orvex-12.webp"],
      heroImages: ["media/work/orvex/orvex-08.webp", "media/work/orvex/orvex-13.webp"],
      link: { label: "View on Behance", url: "https://www.behance.net/gallery/258037059/ORVEX-Brand-Identity-Event-Branding" },
      meta: { Role: "Brand Identity & Art Direction", Scope: "Logo, visual language, event collateral", Year: "2026" },
      what:
        "A branding concept for a premium management and leadership programme. The identity uses geometric forms, horizontal line patterns and a calm blue palette to feel modern, focused and consistent across every touchpoint.",
      goal:
        "Give the programme one recognisable visual voice, from the logo to the stage, that reflects its vision of inspiring future leaders.",
      film: { src: "media/work/orvex/orvex-logo.mp4", poster: "media/work/orvex/orvex-logo.jpg" },
      sections: [
        {
          title: "The mark",
          body: [
            "The symbol starts from the “O” of ORVEX. Subtle geometric cuts reveal a “V” inside it, and the horizontal stripes stand for movement, progression and continuous development.",
          ],
          images: ["media/work/orvex/orvex-04.webp"],
        },
        {
          title: "Visual language",
          body: [
            "Each pillar gets its own line pattern, so the system can flex across formats while always reading as ORVEX. A serif and a clean sans carry the typography; five colours hold it together.",
          ],
          images: ["media/work/orvex/orvex-type.mp4", "media/work/orvex/orvex-05.webp", "media/work/orvex/orvex-07.webp"],
        },
        {
          title: "On site",
          body: [
            "The identity carries through the event: stage screens, roll-up standees, the podium, lanyards and tote bags.",
          ],
          images: ["media/work/orvex/orvex-12.webp", "media/work/orvex/orvex-13.webp", "media/work/orvex/orvex-09.webp"],
        },
        {
          title: "In print",
          body: ["Booklets and posters extend the four pillars into long-form communication."],
          images: ["media/work/orvex/orvex-booklet.mp4", "media/work/orvex/orvex-11.webp"],
        },
      ],
    },
    {
      slug: "winning-negotiation",
      // Work card (home page)
      cover: "media/work/negotiation/negotiation-02.webp",
      cardTitle: "Winning Negotiation, a training booklet built for clarity",
      tags: ["Corporate", "Training"], // on the image
      services: ["Editorial", "Print"], // under the image
      title: "Winning Negotiation",
      date: "Nov 2026",
      blurb:
        "A corporate training booklet for a negotiation and influencing programme, with a deep teal palette and a staircase visual for growth.",
      color: "#dcebe3",
      previews: ["media/work/negotiation/negotiation-02.webp", "media/work/negotiation/negotiation-05.webp", "media/work/negotiation/negotiation-03.webp"],
      heroImages: ["media/work/negotiation/negotiation-02.webp", "media/work/negotiation/negotiation-04.webp"],
      link: { label: "View on Behance", url: "https://www.behance.net/gallery/257548745/Winning-Negotiation-Corporate-Training-Booklet-Design" },
      meta: { Role: "Editorial Design", Scope: "Cover, layouts, print-ready files", Year: "2026" },
      what:
        "A training booklet that explains why negotiation and influencing skills matter, covering the programme overview, methodology, key takeaways, faculty and who should attend.",
      goal: "Make dense programme information easy to navigate while keeping a polished corporate look across every page.",
      film: { src: "media/work/negotiation/negotiation-pages.mp4", poster: "media/work/negotiation/negotiation-pages.jpg" },
      sections: [
        {
          title: "The cover",
          body: ["Deep teal, fresh green and a warm off-white set the tone. The staircase image carries the idea of step-by-step growth."],
          images: ["media/work/negotiation/negotiation-05.webp", "media/work/negotiation/negotiation-02.webp"],
        },
        {
          title: "Inside pages",
          body: ["Structured layouts, clear typography and small icons keep a consistent rhythm from the programme overview to the faculty and fees."],
          images: ["media/work/negotiation/negotiation-06.webp", "media/work/negotiation/negotiation-07.webp", "media/work/negotiation/negotiation-08.webp", "media/work/negotiation/negotiation-09.webp"],
        },
      ],
    },
    {
      slug: "packaging",
      // Work card (home page)
      cover: "media/work/packaging/packaging-00.webp",
      cardTitle: "One packaging system, eleven products",
      tags: ["FMCG", "Retail"], // on the image
      services: ["Packaging", "Print"], // under the image
      title: "Pouches, Bottles & Jars",
      date: "May 2025",
      blurb:
        "A packaging system of 11 products, including 5 custom pouches, bottles and jars, designed from concept to print-ready files.",
      color: "#e7f0d8",
      previews: ["media/work/packaging/packaging-00.webp", "media/work/packaging/packaging-04.webp", "media/work/packaging/packaging-11.webp"],
      heroImages: ["media/work/packaging/packaging-03.webp", "media/work/packaging/packaging-06.webp"],
      link: { label: "View on Behance", url: "https://www.behance.net/gallery/225551489/Packaging-Design-Pouches-Bottles-Jars" },
      meta: { Role: "Packaging Design", Scope: "11 SKUs: pouches, bottles, jars", Year: "2025" },
      what:
        "A complete packaging design system for a real commercial range, with Gujarati typography and product photography on every pack.",
      goal: "One cohesive, modern design language across many formats, with clear communication and strong shelf appeal.",
      film: null,
      sections: [
        {
          title: "Pouches",
          body: ["Each pouch gets its own colour while sharing the same layout, logo lock-up and type system, so the range reads as a family on the shelf."],
          images: ["media/work/packaging/packaging-00.webp", "media/work/packaging/packaging-02.webp", "media/work/packaging/packaging-03.webp", "media/work/packaging/packaging-04.webp", "media/work/packaging/packaging-05.webp"],
        },
        {
          title: "Bottles & jars",
          body: ["The same language carries over to labels for oils, powders and masalas."],
          images: ["media/work/packaging/packaging-06.webp", "media/work/packaging/packaging-07.webp", "media/work/packaging/packaging-08.webp", "media/work/packaging/packaging-09.webp", "media/work/packaging/packaging-10.webp", "media/work/packaging/packaging-11.webp"],
        },
      ],
    },
    {
      slug: "social-campaigns",
      // Work card (home page)
      cover: "media/work/barista/barista-cover.webp",
      cardTitle: "Barista Coffee and three more brands, told in posts",
      tags: ["Food", "Construction", "Health"], // on the image
      services: ["Social Media", "Campaigns"], // under the image
      title: "Social Campaigns",
      date: "2025",
      blurb:
        "Social media campaigns for a café, a ready-mix concrete brand, an agriculture company and a healthcare clinic.",
      color: "#fde7d2",
      previews: ["media/work/barista/barista-00.webp", "media/work/barista/barista-02.webp", "media/work/barista/barista-08.webp"],
      previewAspect: "4 / 5", // social posts: show them uncropped
      heroImages: ["media/work/barista/barista-07.webp", "media/work/barista/barista-12.webp"],
      link: { label: "View on Behance", url: "https://www.behance.net/alpeshkanzariya1" },
      meta: { Role: "Social Media Design", Clients: "Barista Coffee, Avermix, GreenMd, Agile Health", Year: "2025" },
      what: "Four campaigns for four very different brands, each with its own art direction, photography treatment and typography.",
      goal: "Posts that stop the scroll while staying unmistakably on-brand.",
      film: null,
      sections: [
        { title: "Barista Coffee", body: ["Warm, food-first posts for a café's events and weekend offers."], images: ["media/work/barista/barista-00.webp", "media/work/barista/barista-02.webp", "media/work/barista/barista-07.webp", "media/work/barista/barista-08.webp", "media/work/barista/barista-10.webp", "media/work/barista/barista-12.webp"] },
        { title: "Avermix", body: ["Bold, technical creatives for a ready-mix concrete brand."], images: ["media/work/avermix/avermix-00.webp", "media/work/avermix/avermix-04.webp", "media/work/avermix/avermix-05.webp", "media/work/avermix/avermix-07.webp", "media/work/avermix/avermix-10.webp", "media/work/avermix/avermix-11.webp"] },
        { title: "GreenMd", body: ["Fresh, earthy visuals for an agriculture brand."], images: ["media/work/greenmd/greenmd-00.webp", "media/work/greenmd/greenmd-02.webp", "media/work/greenmd/greenmd-03.webp", "media/work/greenmd/greenmd-05.webp", "media/work/greenmd/greenmd-08.webp", "media/work/greenmd/greenmd-09.webp"] },
        { title: "Agile Health", body: ["Clean, trustworthy creatives for a healthcare clinic."], images: ["media/work/agilehealth/agilehealth-00.webp", "media/work/agilehealth/agilehealth-02.webp", "media/work/agilehealth/agilehealth-03.webp", "media/work/agilehealth/agilehealth-05.webp"] },
      ],
    },
  ],

  // Pin board. An item with `src` plays a muted looping video; without it, it shows the image.
  explorations: {
    title: "Explorations",
    lead: "Lately I've been exploring",
    categories: [
      { id: "motion", label: "motion", color: "blue" },
      { id: "brand", label: "branding", color: "orange" },
      { id: "social", label: "social media", color: "pink" },
      { id: "print", label: "print & packaging", color: "black" },
    ],
    // orient: "landscape" (16:9) or "portrait" (2:3). Up to 9 items fill the board.
    items: [
      { src: "media/explore/orvex-logo.mp4", poster: "media/explore/orvex-logo.jpg", cat: "motion", orient: "landscape", caption: "ORVEX logo reveal" },
      { poster: "media/explore/barista-july.webp", cat: "social", orient: "portrait", caption: "Barista Coffee" },
      { poster: "media/explore/skillspark-billboard.webp", cat: "brand", orient: "landscape", caption: "SkillSpark street ad" },
      { src: "media/explore/orvex-type.mp4", poster: "media/explore/orvex-type.jpg", cat: "motion", orient: "landscape", caption: "ORVEX typography" },
      { src: "media/explore/orvex-booklet.mp4", poster: "media/explore/orvex-booklet.jpg", cat: "print", orient: "portrait", caption: "ORVEX booklet" },
      { poster: "media/explore/packaging-pouch.webp", cat: "print", orient: "landscape", caption: "Pouch packaging" },
      { poster: "media/explore/orvex-lanyard.webp", cat: "brand", orient: "landscape", caption: "ORVEX lanyard & tote" },
      { poster: "media/explore/negotiation-cover.webp", cat: "print", orient: "portrait", caption: "Winning Negotiation cover" },
      { src: "media/explore/negotiation-pages.mp4", poster: "media/explore/negotiation-pages.jpg", cat: "print", orient: "landscape", caption: "Winning Negotiation booklet" },
    ],
  },

  footer: {
    headline: "Making motion that people remember", // ✎
    text: "I love designing brands and the stories behind them. I'd love to connect on", // ✎
  },
};
