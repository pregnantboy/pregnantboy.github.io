// Shared site content. Every view (3D OS, plain page) reads from here.
export const OWNER = {
  name: "Ian Chen",
  handle: "pboy",
  role: "Tech lead and product manager at Open Government Products, Singapore.",
  blurb: "By day I lead a product team at Open Government Products, building tools for the Singapore government. By night I make small apps for problems my friends and I keep having, mostly at 2am, mostly for fun.",
};

export const LINKS = {
  resume: "/Resume%20-%20Chen%20Wei%20Ian.pdf",
  github: "https://github.com/pregnantboy",
  linkedin: "https://www.linkedin.com/in/chenweiian/",
};

// tag: "new" for recent work, "archive" for older projects with a /portfolio page.
export const PROJECTS = [
  { id: "kat", name: "Kat", year: "2026", tag: "new", desc: "Quit apps and free up ports from the macOS menu bar.", url: "https://kat.pboy.dev", color: "#e0a03a" },
  { id: "lololofi", name: "Lololofi", year: "2026", tag: "new", desc: "A lofi pomodoro timer to keep you company while you work.", url: "https://lololo.fi", color: "#c86b9b" },
  { id: "splitdong", name: "Splitdong", year: "2026", tag: "new", desc: "Splitwise as a Telegram Mini App. Split the bill without leaving the group chat.", url: "https://splitdong.vercel.app", color: "#3f8fd6" },
  { id: "pepo", name: "Pepo", year: "", tag: "archive", desc: "A shower water tracker.", url: "/portfolio/pepo/", color: "#2aa39a" },
  { id: "fickle", name: "Fickle", year: "", tag: "archive", desc: "Ask your friends, then decide.", url: "/portfolio/fickle/", color: "#d9643a" },
  { id: "vault", name: "Vault", year: "", tag: "archive", desc: "A password manager for teams.", url: "/portfolio/vault/", color: "#6a5acd" },
  { id: "aed", name: "AED", year: "", tag: "archive", desc: "A crowdsourced map of AEDs.", url: "/portfolio/aed/", color: "#c0392b" },
  { id: "bigtube", name: "Bigtube", year: "", tag: "archive", desc: "A YouTube browser extension.", url: "/portfolio/bigtube/", color: "#d35400" },
  { id: "dmgify", name: "DMGify", year: "", tag: "archive", desc: "Make custom .dmg installers.", url: "/portfolio/dmgify/", color: "#5d8a2f" },
  { id: "minecraft", name: "Minecraft AI", year: "", tag: "archive", desc: "Minecraft bots that build with fuzzy logic.", url: "/portfolio/minecraft/", color: "#4f7f3a" },
  { id: "interweb", name: "Interweb", year: "", tag: "archive", desc: "An early web experiment.", url: "/portfolio/interweb/", color: "#7f8c8d" },
];
