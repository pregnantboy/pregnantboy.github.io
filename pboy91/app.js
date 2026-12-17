/* pboy91: error page -> glitch -> boot -> crash -> safe mode terminal. No dependencies. */
(function () {
  "use strict";

  var body = document.body;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var GLITCH_MS = reduced ? 0 : 760;
  var BOOT_MS = reduced ? 400 : 4500;
  var bootTimer = null;

  var RESUME = "/Resume%20-%20Chen%20Wei%20Ian.pdf";
  var PROJECTS = [
    { file: "KAT", desc: "quit apps, free ports (macOS)", url: "https://kat.pboy.dev" },
    { file: "LOLOLOFI", desc: "lofi pomodoro timer", url: "https://lololo.fi" },
    { file: "SPLITDONG", desc: "Splitwise as a Telegram Mini App", url: "https://splitdong.vercel.app" },
    { file: "PEPO", desc: "shower water tracker", url: "/portfolio/pepo/" },
    { file: "FICKLE", desc: "ask friends, decide", url: "/portfolio/fickle/" },
    { file: "VAULT", desc: "team password manager", url: "/portfolio/vault/" },
    { file: "AED", desc: "crowdsourced AED map", url: "/portfolio/aed/" },
    { file: "BIGTUBE", desc: "YouTube extension", url: "/portfolio/bigtube/" },
    { file: "DMGIFY", desc: "custom .dmg maker", url: "/portfolio/dmgify/" },
    { file: "MINECR~1", alias: "MINECRAFT", desc: "minecraft-ai, fuzzy logic builder", url: "/portfolio/minecraft/" },
    { file: "INTERWEB", desc: "early web experiment", url: "/portfolio/interweb/" }
  ];
  var COMMANDS = [
    ["DIR", "list projects"],
    ["RESUME", "open resume"],
    ["CONTACT", "ways to reach Ian"],
    ["CLS", "clear screen"],
    ["REBOOT", "try booting again (it will fail)"]
  ];

  function setStage(stage) {
    body.setAttribute("data-stage", stage);
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") node.textContent = attrs[k];
      else if (k === "class") node.className = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return node;
  }

  function pad(s, n) { while (s.length < n) s += " "; return s; }

  // ---------- 1. Error page ----------
  var enterBtn = document.getElementById("enter");
  enterBtn.addEventListener("click", function () {
    if (body.getAttribute("data-stage") !== "error") return;
    setStage("glitch");
    setTimeout(boot, GLITCH_MS);
  });
  enterBtn.focus({ preventScroll: true });

  // ---------- 2. Boot ----------
  var trail = document.getElementById("trail");
  var colours = ["#f25022", "#7fba00", "#00a4ef", "#ffb900"];
  for (var i = 0; i < 16; i++) {
    var col = i % 4, row = Math.floor(i / 4);
    var sq = el("span");
    sq.style.setProperty("--c", colours[(row + col) % 4]);
    sq.style.setProperty("--o", String(0.25 + col * 0.25));
    sq.style.setProperty("--d", (2.2 + col * 0.08).toFixed(2) + "s");
    trail.appendChild(sq);
  }

  function boot() {
    document.title = "pboy91";
    setStage("boot");
    clearTimeout(bootTimer);
    bootTimer = setTimeout(crash, BOOT_MS);
  }

  // ---------- 3. Crash ----------
  var bsodBtn = document.getElementById("bsod-btn");
  function crash() {
    setStage("bsod");
    bsodBtn.focus({ preventScroll: true });
  }
  bsodBtn.addEventListener("click", safeMode);
  document.addEventListener("keydown", function (e) {
    if (body.getAttribute("data-stage") === "bsod" && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      safeMode();
    }
  });

  // ---------- 4. Terminal ----------
  var input = document.getElementById("cmd");
  var log = document.getElementById("log");
  var screen = document.getElementById("screen");

  function safeMode() {
    document.title = "Ian Chen | PBOY-DOS Prompt";
    setStage("term");
    setTimeout(function () { input.focus({ preventScroll: true }); }, 50);
  }

  var cmdList = document.getElementById("cmd-list");
  COMMANDS.forEach(function (c) {
    var b = el("button", { type: "button", class: "cmd-link", text: c[0] });
    b.addEventListener("click", function () { run(c[0]); });
    cmdList.appendChild(el("div", { class: "pre" }, ["  ", b, pad("", 11 - c[0].length) + c[1]]));
  });

  // Clicking anywhere on the black screen puts the cursor back in the prompt,
  // unless the click was on a link or a command.
  screen.addEventListener("click", function (e) {
    if (e.target.closest("a, button")) return;
    if (window.getSelection && String(window.getSelection())) return;
    input.focus({ preventScroll: true });
  });

  document.getElementById("prompt").addEventListener("submit", function (e) {
    e.preventDefault();
    run(input.value);
    input.value = "";
  });

  function link(text, href) {
    var external = /^https?:/.test(href);
    var a = el("a", { href: href, text: text });
    if (external || /\.pdf$/.test(href)) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }

  function findProject(name) {
    var n = name.replace(/\.EXE$/, "");
    for (var i = 0; i < PROJECTS.length; i++) {
      var p = PROJECTS[i];
      if (p.file === n || p.alias === n) return p;
    }
    return null;
  }

  function output(raw) {
    var c = raw.trim().toUpperCase();
    if (c === "HELP" || c === "?") {
      return COMMANDS.map(function (x) { return [pad(x[0], 11) + x[1]]; })
        .concat([["Or type a project name, like KAT, to open it."]]);
    }
    if (c === "DIR" || c === "LS" || c === "PROJECTS") {
      return [[" Directory of C:\\IAN\\PROJECTS"], [""]]
        .concat(PROJECTS.map(function (p) {
          var name = pad(p.file, 10) + "EXE";
          var desc = "   " + p.desc;
          return p.url ? [link(name, p.url), el("span", { class: "dim", text: desc })] : [name, el("span", { class: "dim", text: desc })];
        }))
        .concat([[""], ["       11 file(s)     0 bytes free"]]);
    }
    if (c === "RESUME" || c === "TYPE RESUME.TXT") {
      return [["Opening RESUME.PDF ..."], [link("Resume - Chen Wei Ian.pdf", RESUME)]];
    }
    if (c === "CONTACT") {
      return [["github    ", link("@pregnantboy", "https://github.com/pregnantboy")],
              ["linkedin  ", link("chenweiian", "https://www.linkedin.com/in/chenweiian/")]];
    }
    if (c === "WIN" || c === "STARTX") return [["You are already in pboy91. Sadly."]];
    if (c.indexOf("SUDO") === 0) return [["pboy91 has no sudo. Everyone is admin. That is the problem."]];
    var p = findProject(c);
    if (p) {
      if (!p.url) return [[p.file + ".EXE has no public link yet."]];
      window.open(p.url, /^https?:/.test(p.url) ? "_blank" : "_self", "noopener");
      return [["Starting " + p.file + ".EXE ..."], [link(p.url.replace(/^https?:\/\//, ""), p.url)]];
    }
    return [["Bad command or file name"]];
  }

  function run(raw) {
    var c = raw.trim().toUpperCase();
    if (c === "CLS" || c === "CLEAR") { log.textContent = ""; input.focus({ preventScroll: true }); return; }
    if (c === "REBOOT" || c === "EXIT") { log.textContent = ""; boot(); return; }
    var entry = el("div", { class: "entry" }, [el("div", { class: "hi", text: "C:\\IAN>" + c })]);
    if (c !== "") {
      output(raw).forEach(function (parts, i) {
        var line = el("div", { class: "out pre" }, parts);
        line.style.setProperty("--d", (i * 0.03).toFixed(2) + "s");
        entry.appendChild(line);
      });
    }
    log.appendChild(entry);
    while (log.children.length > 12) log.removeChild(log.firstChild);
    screen.scrollTop = screen.scrollHeight;
    input.focus({ preventScroll: true });
  }
})();
