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
  let lastChapter = "";
  let lastText = "";
  const tick = () => {
    const mid = window.scrollY + window.innerHeight * 0.5;
    const [, work, about, exp, contact] = tops;
    let text;
    if (mid < work) text = "00:00";
    else if (mid < about) text = fmt(lerpAnchors(mid, firstHalf));
    else if (mid < exp) text = "HT";
    else if (mid < contact) text = fmt(45 + (45 * (mid - exp)) / (contact - exp));
    else text = "FT";
    if (text !== lastText) {
      clock.textContent = text;
      lastText = text;
    }

    let idx = 0;
    tops.forEach((t, i) => {
      if (mid >= t) idx = i;
    });
    // The last chapter is short: count it once its top enters the lower third of the screen.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) idx = sections.length - 1;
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

  const wipe = { clipPath: "inset(0% 100% 0% 0%)" };
  const wiped = { clipPath: "inset(0% 0% 0% 0%)" };

  // Going to air: floodlights strike, the pitch draws in, the graphics package lands.
  const lines = $$(".pitch .lines > *");
  const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
  gsap.set(".pitch-wrap", { xPercent: -50, transformPerspective: 1600, rotationX: 58, transformOrigin: "50% 0%" });
  tl.fromTo(".flood-l", { opacity: 0 }, { keyframes: { opacity: [0, 0.8, 0.2, 1] }, duration: 0.55, ease: "none" }, 0.1)
    .fromTo(".flood-r", { opacity: 0 }, { keyframes: { opacity: [0, 0.6, 0.1, 1] }, duration: 0.55, ease: "none" }, 0.3)
    .fromTo(".haze", { opacity: 0 }, { opacity: 1, duration: 1.6, ease: "power2.out" }, 0.45)
    .fromTo(lines, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.5, ease: "power2.inOut", stagger: 0.045 }, 0.4)
    .fromTo(".pitch .spots circle", { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.1 }, 1.3)
    .fromTo(".pitch-wrap", { rotationX: 70, y: 80 }, { rotationX: 58, y: 0, duration: 2.4 }, 0.2)
    .fromTo(".headline .w > span", { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.085 }, 0.6)
    .fromTo(".prematch-desc", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.9 }, 1.05)
    .fromTo(".bug", { y: -24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 }, 0.9)
    .fromTo(".l3-hero > *", wipe, { ...wiped, duration: 0.75, ease: "power3.inOut", stagger: 0.12 }, 1.25)
    .fromTo(".ticker", { yPercent: 100 }, { yPercent: 0, duration: 0.7 }, 1.5)
    .fromTo(".kickoff", { opacity: 0 }, { opacity: 1, duration: 0.6 }, 1.8);

  // Leaving the pre-match: the camera lifts off the pitch, lights dim.
  gsap
    .timeline({ scrollTrigger: { trigger: ".prematch", start: "top top", end: "bottom top", scrub: 0.6 } })
    .to(".pitch-wrap", { rotationX: 44, y: -120, ease: "none" }, 0)
    .to(".flood, .haze", { opacity: 0.35, ease: "none" }, 0);

  // Each replay rolls its lower third in when it comes on screen.
  $$(".replay").forEach((r) => {
    gsap.fromTo(
      $$(".l3 > *", r),
      wipe,
      { ...wiped, duration: 0.7, ease: "power3.inOut", stagger: 0.09, scrollTrigger: { trigger: r, start: "top 70%", once: true } }
    );
  });

  // Second half: the events bar fills with the clock.
  gsap.fromTo(
    ".events-fill",
    { scaleX: 0 },
    { scaleX: 1, ease: "none", scrollTrigger: { trigger: ".second-half", start: "top 70%", end: "bottom 60%", scrub: 0.5 } }
  );
})();
