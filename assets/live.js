/* Live: the portfolio as a match broadcast.
   Scroll is the match clock. Content is visible without this script. */
(() => {
  const doc = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ── Smooth scroll ─────────────────────────── */
  let lenis = null;
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);
  if (!reduce.matches && typeof window.Lenis !== "undefined") {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 });
    if (hasGsap) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => {
        lenis.raf(t);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
  }

  /* ── Score bug: chapters + menu ────────────── */
  const bug = $(".bug");
  const menuBtn = $(".bug-menu");
  const current = $("[data-current]");
  const navLinks = $$("[data-nav]");
  const setMenu = (open) => {
    bug.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
  };
  menuBtn.addEventListener("click", () => setMenu(!bug.classList.contains("is-open")));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && bug.classList.contains("is-open")) {
      setMenu(false);
      menuBtn.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (!bug.contains(e.target)) setMenu(false);
  });
  $(".bug-nav").addEventListener("focusout", (e) => {
    const next = e.relatedTarget;
    if (bug.classList.contains("is-open") && (!next || !$(".bug-nav").contains(next)) && next !== menuBtn) setMenu(false);
  });

  /* ── Ticker pause control ──────────────────── */
  const ticker = $(".ticker");
  const tickerBtn = $(".ticker-toggle");
  tickerBtn.addEventListener("click", () => {
    const paused = !ticker.classList.contains("is-paused");
    ticker.classList.toggle("is-paused", paused);
    tickerBtn.setAttribute("aria-pressed", String(paused));
    $(".sr-only", tickerBtn).textContent = paused ? "Play ticker" : "Pause ticker";
  });

  /* ── Extra time: the fourth official's board ─ */
  const extra = $(".extra");
  const board = $(".extra-board");
  const extraPanel = $("#extra-time");
  let extraOpen = false;
  extraPanel.hidden = true;
  board.addEventListener("click", () => {
    extraOpen = !extraOpen;
    extraPanel.hidden = !extraOpen;
    board.setAttribute("aria-expanded", String(extraOpen));
    $(".sr-only", board).textContent = extraOpen ? "Hide extra time" : "Show extra time";
    extra.classList.toggle("is-open", extraOpen);
    if (typeof measure === "function") measure();
    if (!extraOpen) return tick();
    const animate = typeof window.gsap !== "undefined" && !reduce.matches;
    if (animate) {
      gsap.fromTo($$(".l3", extraPanel), { "--r": 0, y: 24 }, { "--r": 1, y: 0, duration: 0.7, ease: "power2.out", stagger: 0.14 });
    }
    if (lenis) {
      lenis.resize(); // the page just grew
      lenis.scrollTo(extraPanel, { offset: -120, duration: 1.2 });
    }
    else extraPanel.scrollIntoView({ behavior: animate ? "smooth" : "auto", block: "start" });
    tick();
  });

  // In-page links: scroll, then hand focus to the target for keyboard users.
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href").slice(1);
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      e.preventDefault();
      setMenu(false);
      const focusTarget = () => {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      };
      if (lenis) {
        lenis.scrollTo(target, { duration: 1.4, onComplete: focusTarget });
      } else {
        target.scrollIntoView({ behavior: reduce.matches ? "auto" : "smooth" });
        focusTarget();
      }
      history.replaceState(null, "", id === "top" ? location.pathname : "#" + id);
    });
  });

  /* ── Match clock ───────────────────────────── */
  const clock = $("[data-clock]");
  const sections = ["top", "work", "about", "experience", "contact"].map((id) => document.getElementById(id));
  const names = { top: "Pre-match", work: "First half", about: "Half-time", experience: "Second half", contact: "Full time" };
  const replays = $$(".replay[data-minute]");
  let tops = [];
  let firstHalf = []; // [y, minute] anchors: each replay reads its own minute when its frame is centred
  const pageY = (el) => el.getBoundingClientRect().top + window.scrollY;
  const measure = () => {
    tops = sections.map(pageY);
    firstHalf = [[tops[1], 0]];
    replays.forEach((r) => {
      const f = $(".replay-frame", r) || r;
      firstHalf.push([pageY(f) + f.offsetHeight / 2, Number(r.dataset.minute)]);
    });
    firstHalf.push([tops[2], 45]);
  };
  const lerpAnchors = (y, pts) => {
    for (let i = 1; i < pts.length; i++) {
      const [y0, m0] = pts[i - 1];
      const [y1, m1] = pts[i];
      if (y <= y1) return m0 + ((m1 - m0) * (y - y0)) / Math.max(1, y1 - y0);
    }
    return pts[pts.length - 1][1];
  };
  const fmt = (min) => {
    const total = Math.max(0, Math.round(min * 60));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  };
  let heroProgress = 1; // pre-match build progress; stays 1 when motion is off
  let lastChapter = "";
  let lastText = "";
  const tick = () => {
    const mid = window.scrollY + window.innerHeight * 0.5;
    const [, work, about, exp, contact] = tops;
    let text;
    if (mid < work) text = heroProgress < 1 ? "-" + fmt(5 * (1 - heroProgress)) : "00:00";
    else if (mid < about) text = fmt(lerpAnchors(mid, firstHalf));
    else if (mid < exp) text = "HT";
    else if (mid < contact) text = fmt(45 + (45 * (mid - exp)) / (contact - exp));
    else text = extraOpen ? "90+3" : "FT";
    if (text !== lastText) {
      clock.textContent = text;
      lastText = text;
    }

    let idx = 0;
    tops.forEach((t, i) => {
      if (mid >= t) idx = i;
    });
    // The last chapter is short: count it once its top enters the lower third of the screen.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      idx = sections.length - 1;
      extra.classList.add("is-called"); // the board goes up once the visitor reaches the final whistle
    }
    const id = sections[idx].id;
    if (id !== lastChapter) {
      navLinks.forEach((l) => {
        if (l.dataset.nav === id) l.setAttribute("aria-current", "location");
        else l.removeAttribute("aria-current");
      });
      current.textContent = names[id];
      lastChapter = id;
    }
  };
  measure();
  tick();
  if (lenis) lenis.on("scroll", tick);
  else window.addEventListener("scroll", tick, { passive: true });
  window.addEventListener("resize", () => {
    measure();
    tick();
  });
  window.addEventListener("load", () => {
    measure();
    tick();
    if (hasGsap) ScrollTrigger.refresh();
  });
  if (hasGsap) {
    ScrollTrigger.addEventListener("refresh", () => {
      measure();
      tick();
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  /* ── Motion (skipped for reduced motion) ───── */
  if (!hasGsap || reduce.matches) return;
  doc.classList.add("is-build");

  // Design-tool selection frames: decorative scaffolding that fades as each piece renders.
  const addWire = (el, label) => {
    const w = document.createElement("span");
    w.className = "wire";
    w.setAttribute("aria-hidden", "true");
    const tag = document.createElement("span");
    tag.className = "wire-tag";
    tag.textContent = label;
    w.appendChild(tag);
    for (let i = 0; i < 4; i++) w.appendChild(document.createElement("i"));
    el.appendChild(w);
  };
  addWire($(".headline"), "H1 · Syne Bold");
  addWire($(".prematch-desc"), "Intro · Manrope");
  addWire($(".l3-hero"), "Lower third · Name");
  $$(".replay").forEach((r) => {
    addWire($(".replay-frame", r), "Replay · " + $(".l3-name", r).textContent);
    addWire($(".l3", r), "Lower third");
  });

  /* Load: the graphics rig powers up, still in rehearsal. */
  const lines = $$(".pitch .lines > *");
  gsap.set(".pitch-wrap", { xPercent: -50, transformPerspective: 1600, transformOrigin: "50% 0%" });
  gsap
    .timeline({ defaults: { ease: "expo.out" } })
    .fromTo(".bug", { y: -24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 }, 0.1)
    .fromTo(".headline .w > span", { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.085 }, 0.2)
    .fromTo(".prematch .wire", { clipPath: "inset(-3rem 100% -1rem -1rem)" }, { clipPath: "inset(-3rem -1rem -1rem -1rem)", duration: 0.9, ease: "power3.inOut", stagger: 0.12 }, 0.5)
    .fromTo(".ticker", { yPercent: 100 }, { yPercent: 0, duration: 0.7 }, 0.9);

  /* Pre-match: scroll builds the broadcast, from plan view to on air. */
  bug.classList.add("is-draft");
  gsap
    .timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: ".prematch",
        start: "top top",
        end: () => "+=" + Math.round(window.innerHeight * 1.2),
        pin: true,
        scrub: 0.6,
        onUpdate: (self) => {
          heroProgress = self.progress;
          bug.classList.toggle("is-draft", self.progress < 0.78);
          tick();
        },
      },
    })
    .fromTo(".pitch-wrap", { rotationX: 18 }, { rotationX: 58, duration: 0.55, ease: "power1.inOut" }, 0)
    .fromTo(lines, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.3, stagger: 0.012 }, 0)
    .fromTo(".headline", { "--r": 0 }, { "--r": 1, duration: 0.22 }, 0.06)
    .fromTo(".prematch-desc", { "--r": 0 }, { "--r": 1, duration: 0.2 }, 0.22)
    .fromTo(".l3-hero", { "--r": 0 }, { "--r": 1, duration: 0.2 }, 0.38)
    .fromTo(".pitch .spots circle", { opacity: 0 }, { opacity: 1, duration: 0.05, stagger: 0.02 }, 0.5)
    .fromTo(".flood-l", { opacity: 0 }, { keyframes: { opacity: [0, 0.8, 0.2, 1] }, duration: 0.1 }, 0.58)
    .fromTo(".flood-r", { opacity: 0 }, { keyframes: { opacity: [0, 0.6, 0.1, 1] }, duration: 0.1 }, 0.63)
    .fromTo(".haze", { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0.62)
    .to({}, { duration: 0.22 }); // hold the finished shot before the page moves on

  /* First half: every replay builds from a placeholder frame as it scrolls in. */
  $$(".replay").forEach((r) => {
    gsap
      .timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: r, start: "top 88%", end: "top 22%", scrub: 0.5 } })
      .fromTo($(".replay-frame", r), { "--r": 0 }, { "--r": 1, duration: 0.6, ease: "power1.inOut" }, 0)
      .fromTo($(".l3", r), { "--r": 0 }, { "--r": 1, duration: 0.55 }, 0.4);
  });

  // Second half: the events bar fills with the clock.
  gsap.fromTo(
    ".events-fill",
    { scaleX: 0 },
    { scaleX: 1, ease: "none", scrollTrigger: { trigger: ".second-half", start: "top 70%", end: "bottom 60%", scrub: 0.5 } }
  );
})();
