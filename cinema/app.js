/* ianchen.xyz: terminal cinema. No dependencies. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  var $ = function (id) { return document.getElementById(id); };

  var RESUME = "/Resume%20-%20Chen%20Wei%20Ian.pdf";
  var PROJECTS = [
    ["Kat", "Quit apps and free ports from the macOS menu bar", "https://kat.pboy.dev", "#3dff9a", "new"],
    ["Lololofi", "A lofi pomodoro timer", "https://lololo.fi", "#ff4d8d", "new"],
    ["Splitdong", "Splitwise as a Telegram Mini App", "https://splitdong.vercel.app", "#5cc8ff", "new"],
    ["Pepo", "Shower water tracker", "/portfolio/pepo/", "#7dffd1", "archive"],
    ["Fickle", "Ask friends, then decide", "/portfolio/fickle/", "#ffd24a", "archive"],
    ["Vault", "Team password manager", "/portfolio/vault/", "#b69cff", "archive"],
    ["AED", "Crowdsourced AED map", "/portfolio/aed/", "#ff6b5a", "archive"],
    ["Bigtube", "YouTube browser extension", "/portfolio/bigtube/", "#ffb36b", "archive"],
    ["DMGify", "Custom .dmg maker", "/portfolio/dmgify/", "#a6f05f", "archive"],
    ["Minecraft AI", "Fuzzy logic Minecraft bots", "/portfolio/minecraft/", "#6bd6ff", "archive"],
    ["Interweb", "An early web experiment", "/portfolio/interweb/", "#e6edf7", "archive"]
  ].map(function (p, i) {
    return {
      i: i, name: p[0], desc: p[1], url: p[2], color: p[3], tag: p[4],
      num: String(i + 1).padStart(2, "0"),
      slug: p[0].toLowerCase().replace(/\s+/g, "-"),
      external: p[2].indexOf("http") === 0
    };
  });
  var N = PROJECTS.length;
  var COMMANDS = [
    ["work", "list projects (or ls)"],
    ["about", "who is this (or whoami)"],
    ["contact", "ways to reach Ian"],
    ["resume", "open resume"],
    ["matrix", "wake up"],
    ["party", "you'll see"],
    ["clear", "clear the screen"]
  ];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function link(text, href) {
    var a = el("a", null, text);
    a.href = href;
    if (href.indexOf("http") === 0) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }

  /* ---------- Hero: decode the name, rotate the word ---------- */
  var nameSpan = $("name").firstElementChild;
  (function decode() {
    var target = "IAN CHEN", glyphs = "!<>-_/[]{}=+*^?#01", f = 0, end = 6 + target.length * 3;
    if (reduced) return;
    var t = setInterval(function () {
      f++;
      nameSpan.textContent = target.split("").map(function (ch, i) {
        return ch === " " || f > 6 + i * 3 ? ch : glyphs[Math.floor(Math.random() * glyphs.length)];
      }).join("");
      if (f > end) { clearInterval(t); nameSpan.textContent = target; }
    }, 55);
  })();

  var words = ["government tools", "lofi timers", "menubar apps", "bill splitters", "things at 2am"];
  var wordEl = $("word"), w = 0;
  if (!reduced) {
    // The CSS loop is 2.4s; swap the word while it is hidden at the loop's edge.
    wordEl.addEventListener("animationiteration", function () {
      w = (w + 1) % words.length;
      wordEl.textContent = words[w];
    });
  }

  /* ---------- Background: starfield, or matrix rain ---------- */
  var sky = $("sky"), ctx = sky.getContext("2d");
  var mx = 0.5, my = 0.5, matrix = false, raf = 0, cols = [];
  var stars = [];
  for (var s = 0; s < 380; s++) stars.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() });
  function fit() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    sky.width = sky.clientWidth * d;
    sky.height = sky.clientHeight * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    cols = [];
    for (var c = 0; c < Math.ceil(sky.clientWidth / 16); c++) cols.push(Math.random() * -40);
  }
  function frame() {
    var wd = sky.clientWidth, ht = sky.clientHeight;
    if (matrix) {
      ctx.fillStyle = "rgba(5,7,13,0.12)"; ctx.fillRect(0, 0, wd, ht);
      ctx.fillStyle = "#3dff9a"; ctx.font = "15px 'JetBrains Mono', monospace";
      for (var i = 0; i < cols.length; i++) {
        var y = cols[i];
        ctx.fillText(String.fromCharCode(0x30a0 + Math.floor(Math.random() * 96)), i * 16, y * 16);
        cols[i] = y * 16 > ht && Math.random() > 0.97 ? 0 : y + 1;
      }
    } else {
      ctx.fillStyle = "rgba(5,7,13,0.35)"; ctx.fillRect(0, 0, wd, ht);
      var cx = wd * (0.3 + mx * 0.4), cy = ht * (0.3 + my * 0.4);
      for (var j = 0; j < stars.length; j++) {
        var st = stars[j];
        if (!reduced) st.z -= 0.004;
        if (st.z <= 0.02) { st.x = Math.random() * 2 - 1; st.y = Math.random() * 2 - 1; st.z = 1; }
        var r = (1 - st.z) * 2.2;
        ctx.fillStyle = st.z < 0.3 ? "#3dff9a" : "#8fa3c2";
        ctx.fillRect(cx + (st.x / st.z) * wd * 0.4, cy + (st.y / st.z) * ht * 0.4, r, r);
      }
    }
    if (!reduced) raf = requestAnimationFrame(frame);
  }
  fit();
  frame();
  window.addEventListener("resize", function () { fit(); if (reduced) frame(); });

  /* ---------- Cursor: steer the stars, tilt the terminal ---------- */
  if (finePointer) {
    window.addEventListener("pointermove", function (e) {
      mx = e.clientX / (window.innerWidth || 1);
      my = e.clientY / (window.innerHeight || 1);
      if (!reduced) {
        root.style.setProperty("--ry", ((mx - 0.5) * 16).toFixed(2) + "deg");
        root.style.setProperty("--rx", ((0.5 - my) * 12).toFixed(2) + "deg");
      }
    }, { passive: true });
  }

  /* ---------- Reveal on scroll, and boot the terminal when it shows ---------- */
  var term = $("term");
  if ("IntersectionObserver" in window && !reduced) {
    term.classList.add("waiting");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        if (en.target === term) {
          term.classList.remove("waiting");
          term.classList.add("booting");
          term.addEventListener("animationend", function () { term.classList.remove("booting"); }, { once: true });
        } else {
          en.target.classList.add("seen");
        }
      });
    }, { threshold: 0.2 });
    io.observe(term);
    document.querySelectorAll(".rv").forEach(function (n) { io.observe(n); });
  } else {
    document.querySelectorAll(".rv").forEach(function (n) { n.classList.add("seen"); });
  }

  /* ---------- Shell ---------- */
  var screen = $("screen"), log = $("log"), input = $("cmd");
  var cmdList = $("cmd-list");
  COMMANDS.forEach(function (c) {
    var row = el("div", "row");
    row.appendChild(el("span", "cmd-name", "  " + c[0].padEnd(9, " ")));
    row.appendChild(document.createTextNode(c[1]));
    cmdList.appendChild(row);
  });
  var tip = el("div", "row muted", "  ...or type a project name, like kat");
  tip.style.marginBottom = "12px";
  cmdList.appendChild(tip);

  function print(parts, delay) {
    var row = el("div", "row in");
    if (delay) row.style.animationDelay = delay + "ms";
    (Array.isArray(parts) ? parts : [parts]).forEach(function (p) {
      row.appendChild(typeof p === "string" ? document.createTextNode(p) : p);
    });
    log.appendChild(row);
  }
  function scrollDown() { screen.scrollTop = screen.scrollHeight; }

  function run(raw) {
    var c = raw.trim().toLowerCase();
    var echo = el("div", "row muted", "ian@chen:~$ " + raw);
    log.appendChild(echo);
    var out = respond(c);
    out.forEach(function (line, i) { print(line, i * 40); });
    while (log.children.length > 60) log.removeChild(log.firstChild);
    scrollDown();
  }

  function respond(c) {
    if (c === "") return [];
    if (c === "clear" || c === "cls") { log.textContent = ""; return []; }
    if (c === "help" || c === "?") return COMMANDS.map(function (x) { return "  " + x[0].padEnd(9, " ") + x[1]; });
    if (c === "work" || c === "ls" || c === "dir") {
      return PROJECTS.map(function (p) {
        return [p.num + "  ", link(p.name, p.url), " ".repeat(Math.max(1, 13 - p.name.length)) + p.desc];
      });
    }
    if (c === "about" || c === "whoami") {
      return ["Ian Chen. Tech lead and product manager at Open Government Products, Singapore.",
              "Builds side projects after midnight. Answers to pboy."];
    }
    if (c === "contact" || c === "ping") {
      return [["github    ", link("@pregnantboy", "https://github.com/pregnantboy")],
              ["linkedin  ", link("chenweiian", "https://www.linkedin.com/in/chenweiian/")]];
    }
    if (c === "resume" || c === "cv") {
      return [["opening ", link("Resume - Chen Wei Ian.pdf", RESUME), " ..."]];
    }
    if (c === "matrix") {
      matrix = !matrix;
      if (reduced) frame();
      return [matrix ? "Wake up, Ian. Type matrix again to leave." : "Back to the stars."];
    }
    if (c === "party") {
      var on = root.classList.toggle("party");
      return [on ? "Party mode on. Type party again to stop." : "Party over."];
    }
    if (c === "sudo" || c.indexOf("sudo ") === 0) return ["Nice try."];
    var hit = PROJECTS.filter(function (p) { return p.name.toLowerCase() === c || p.slug === c; })[0];
    if (hit) {
      setFront(hit.i);
      setTimeout(function () { openModal(hit.i); }, 350);
      return ["opening " + hit.name + " ..."];
    }
    return ["command not found: " + c + ". Try work, about, contact or resume."];
  }

  $("prompt").addEventListener("submit", function (e) {
    e.preventDefault();
    run(input.value.slice(0, 60));
    input.value = "";
  });
  screen.addEventListener("click", function (e) {
    if (e.target.closest("a")) return;
    if (window.getSelection && String(window.getSelection())) return;
    input.focus({ preventScroll: true });
  });

  /* ---------- Work: 3D ring ---------- */
  var ring = $("ring"), stage = $("stage"), front = 0, paused = false, openIdx = -1;
  var per = 360 / N;
  var cards = PROJECTS.map(function (p) {
    var b = el("button", "card");
    b.type = "button";
    b.style.setProperty("--t", (p.i * per).toFixed(3) + "deg");
    b.style.setProperty("--c", p.color);
    b.setAttribute("aria-label", "Project " + p.name + ", " + p.desc);
    var top = el("span", "card-top");
    top.appendChild(el("span", null, p.num));
    var tag = el("span", null, p.tag);
    tag.style.color = p.color;
    top.appendChild(tag);
    var art = el("span", "card-art", p.name.charAt(0));
    var txt = el("span");
    txt.appendChild(el("span", "card-name", p.name));
    txt.appendChild(el("span", "card-desc", p.desc));
    b.appendChild(top); b.appendChild(art); b.appendChild(txt);
    b.addEventListener("click", function () {
      if (dragged) return;
      if (p.i === front) openModal(p.i); else setFront(p.i);
    });
    ring.appendChild(b);
    return b;
  });

  var turns = 0; // keeps rotation continuous when wrapping past the ends
  function setFront(i, dir) {
    var next = (i + N) % N;
    if (dir) turns += dir;
    else {
      var diff = next - front;
      if (diff > N / 2) diff -= N;
      if (diff < -N / 2) diff += N;
      turns += diff;
    }
    front = next;
    ring.style.setProperty("--a", (-turns * per).toFixed(3) + "deg");
    cards.forEach(function (c, k) {
      c.classList.toggle("front", k === front);
      c.tabIndex = k === front ? 0 : -1;
    });
    var p = PROJECTS[front];
    $("front-label").textContent = p.num + " / " + N + " · " + p.name;
    $("open-front").textContent = "open " + p.name;
  }
  function step(d) { setFront(front + d, d); }
  setFront(0);

  $("prev").addEventListener("click", function () { step(-1); });
  $("next").addEventListener("click", function () { step(1); });
  $("open-front").addEventListener("click", function () { openModal(front); });
  ring.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); cards[front].focus(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); cards[front].focus(); }
  });

  var dx = null, dragged = false;
  stage.addEventListener("pointerdown", function (e) { dx = e.clientX; dragged = false; });
  stage.addEventListener("pointerup", function (e) {
    if (dx == null) return;
    var d = e.clientX - dx;
    dx = null;
    if (Math.abs(d) > 40) {
      dragged = true;
      step(d < 0 ? 1 : -1);
      setTimeout(function () { dragged = false; }, 0);
    }
  });
  stage.addEventListener("pointercancel", function () { dx = null; });
  stage.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") paused = true; });
  stage.addEventListener("pointerleave", function () { paused = false; });
  stage.addEventListener("focusin", function () { paused = true; });
  stage.addEventListener("focusout", function () { paused = false; });

  var ringVisible = false;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { ringVisible = en[0].isIntersecting; }).observe(stage);
  }
  if (!reduced) {
    setInterval(function () {
      if (ringVisible && !paused && openIdx < 0 && !document.hidden) step(1);
    }, 3200);
  }

  /* ---------- Project modal ---------- */
  var modal = $("modal"), lastFocus = null;
  function openModal(i) {
    var p = PROJECTS[i];
    openIdx = i;
    lastFocus = document.activeElement;
    modal.style.setProperty("--c", p.color);
    $("m-path").textContent = "~/work/" + p.slug;
    $("m-name").textContent = p.name;
    $("m-desc").textContent = p.desc + ".";
    var a = $("m-link");
    a.href = p.url;
    a.textContent = (p.external ? "open site" : "read more") + " ↗";
    if (p.external) { a.target = "_blank"; a.rel = "noopener"; } else { a.removeAttribute("target"); a.removeAttribute("rel"); }
    var m = modal.querySelector(".modal");
    m.style.animation = "none"; void m.offsetWidth; m.style.animation = "";
    modal.hidden = false;
    $("m-close").focus();
  }
  function closeModal() {
    if (openIdx < 0) return;
    openIdx = -1;
    modal.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $("m-close").addEventListener("click", closeModal);
  modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", function (e) {
    if (openIdx < 0) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "Tab") {
      // keep focus inside the dialog
      var f = [$("m-close"), $("m-link")];
      var at = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(at + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  });
})();
