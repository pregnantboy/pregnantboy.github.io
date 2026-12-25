// Shared site content. Every view (3D OS, plain page) reads from here.
export const OWNER = {
  name: "Ian",
  handle: "pboy",
  role: "Makes software. Some of it has users. I am most of them.",
  blurb: "Interests include starting things.",
};

// The fake company the OS, the game and Microdata Cleaning belong to. Change it here.
export const COMPANY = { name: "Pboy Inc", short: "Pboy" };

// A text file on the desktop. To swap the text, replace the file at src (keep the name or change both).
export const NOVEL = { name: "novel_final_v9.txt", src: "/crt/files/novel_final_v9.txt" };

export const LINKS = {
  resume: null, // deleted on purpose; the OS shows a missing-file message instead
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
