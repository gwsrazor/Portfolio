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
  // With reduced motion the ticker becomes a scrollable strip, so keyboards need to reach it
  const tickerWindow = $(".ticker-window");
  const syncTickerFocus = () => {
    if (reduce.matches) tickerWindow.setAttribute("tabindex", "0");
    else tickerWindow.removeAttribute("tabindex");
  };
  if (tickerWindow) {
    tickerWindow.setAttribute("aria-label", "Specialties");
    tickerWindow.setAttribute("role", "region");
    syncTickerFocus();
    reduce.addEventListener("change", syncTickerFocus);
  }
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

  /* ── Full replay: a project plays in a pinned overlay over the match ──
     The page behind keeps its place; the replay's clock carries on from the replay's minute.
     Falls back to the project page if anything fails. */
  const replayLinks = $$(".replay-link");
  const homeURL = location.pathname + location.search;
  const homeTitle = document.title;
  let layer = null;
  let scrollBox = null;
  let contentBox = null;
  let sting = null;
  let loading = null;
  let active = null; // { replay, slug, url }
  let busy = false;
  const behind = () => [bug, $("main"), ticker, $(".skip")].filter(Boolean);
  const animateCuts = () => hasGsap && !reduce.matches;

  const buildLayer = () => {
    layer = document.createElement("div");
    layer.className = "mr-layer";
    layer.hidden = true;
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-modal", "true");
    layer.setAttribute("aria-label", "Full replay");
    layer.setAttribute("data-lenis-prevent", "");
    layer.innerHTML = '<div class="mr-scroll"><div class="mr-content"></div></div>';
    loading = document.createElement("p");
    loading.className = "sr-only";
    loading.setAttribute("role", "status");
    scrollBox = $(".mr-scroll", layer);
    contentBox = $(".mr-content", layer);
    sting = document.createElement("div");
    sting.className = "mr-sting";
    sting.setAttribute("aria-hidden", "true");
    sting.innerHTML = "<i></i><i></i><b><span></span>Replay</b>";
    document.body.append(layer, sting, loading);
    if (animateCuts()) gsap.set($$("i", sting), { skewX: -14, x: 0, xPercent: -130 });
  };

  /* Stinger: graphite then vermillion sweep across and hold the screen while the replay loads.
     load: a promise to wait on while covered (the fetch, started on click); swap(data) runs under cover. */
  const cut = (label, swap, load = Promise.resolve()) => {
    if (!animateCuts()) return load.then((d) => swap(d));
    const word = $("b", sting);
    word.lastChild.textContent = label;
    const [dark, red] = $$("i", sting);
    gsap.killTweensOf([dark, red, word]);
    gsap.set(word, { opacity: 0, x: -40 });
    const cover = gsap
      .timeline()
      .set(sting, { visibility: "visible" })
      .fromTo(dark, { xPercent: -130 }, { xPercent: 0, duration: 0.5, ease: "power3.inOut" }, 0)
      .fromTo(red, { xPercent: -130 }, { xPercent: 0, duration: 0.5, ease: "power3.inOut" }, 0.08)
      .to(word, { opacity: 1, x: 0, duration: 0.3, ease: "power2.out" }, 0.42);
    const covered = new Promise((r) => cover.eventCallback("onComplete", r));
    return Promise.all([load, covered]).then(([data]) => {
      sting.classList.remove("is-waiting");
      swap(data);
      return new Promise((resolve) =>
        gsap
          .timeline({
            delay: 0.15,
            onComplete: () => {
              gsap.set(sting, { visibility: "hidden" });
              resolve();
            },
          })
          .to(word, { opacity: 0, x: 40, duration: 0.25, ease: "power2.in" }, 0)
          .to(red, { xPercent: 130, duration: 0.55, ease: "power3.inOut" }, 0.15)
          .to(dark, { xPercent: 130, duration: 0.55, ease: "power3.inOut" }, 0.25)
      );
    });
  };

  const fetchReplay = async (href) => {
    const url = new URL(href, location.href);
    let res = await fetch(url.href, { credentials: "same-origin" });
    // Hosts without directory indexes: ask for the file itself
    if (!res.ok && url.pathname.endsWith("/")) res = await fetch(url.href + "index.html", { credentials: "same-origin" });
    if (!res.ok) throw new Error("replay " + res.status);
    const parsed = new DOMParser().parseFromString(await res.text(), "text/html");
    const article = parsed.querySelector("article.mr");
    if (!article) throw new Error("no replay");
    // Paths in the project page are relative to it: resolve them against its URL
    article.querySelectorAll("[src], [href], [data-full]").forEach((el) => {
      ["src", "href", "data-full"].forEach((attr) => {
        const v = el.getAttribute(attr);
        if (v && !/^(#|[a-z]+:)/i.test(v)) el.setAttribute(attr, new URL(v, url.href).href);
      });
    });
    return { article: document.importNode(article, true), title: parsed.title, url: url.href };
  };

  // Slow network: say so after a beat, in the bug's place
  const withLoading = (promise) => {
    const t = setTimeout(() => {
      loading.textContent = "Loading replay";
      if (sting) sting.classList.add("is-waiting");
    }, 400);
    const done = () => {
      clearTimeout(t);
      loading.textContent = "";
    };
    return promise.then((v) => (done(), v), (e) => { done(); throw e; });
  };

  const slugOf = (url) => (url.match(/project-([^/]+)\//) || [])[1];
  const homeReplay = (slug) => (slug ? $('.replay-link[href="project-' + slug + '/"]') : null);

  const mountReplay = (data) => {
    if (active) active.replay.destroy();
    contentBox.replaceChildren(data.article);
    scrollBox.scrollTop = 0;
    document.title = data.title || homeTitle;
    active = {
      slug: slugOf(data.url),
      url: data.url,
      replay: window.LiveReplay.mount(data.article, {
        scroller: scrollBox,
        content: contentBox,
        onExit: (where) => exitReplay(where),
        onNext: (href) => nextReplay(href),
      }),
    };
    const h1 = $(".mr-title", data.article);
    layer.removeAttribute("aria-label");
    layer.setAttribute("aria-labelledby", h1.id);
    h1.setAttribute("tabindex", "-1");
    h1.focus({ preventScroll: true });
  };

  const openReplay = async (href, push) => {
    if (busy || !window.LiveReplay) return;
    busy = true;
    try {
      if (!layer) buildLayer();
      await cut("Replay", (data) => {
        layer.hidden = false;
        doc.classList.add("has-replay");
        behind().forEach((el) => (el.inert = true));
        if (lenis) lenis.stop();
        setMenu(false);
        mountReplay(data);
        if (push) history.pushState({ replay: data.url }, "", data.url);
      }, withLoading(fetchReplay(href)));
    } catch (err) {
      location.href = href; // the project page itself
    } finally {
      busy = false;
    }
  };

  const nextReplay = async (href) => {
    if (busy) return;
    busy = true;
    try {
      await cut("Next fixture", (data) => {
        mountReplay(data);
        history.replaceState({ replay: data.url }, "", data.url);
      }, withLoading(fetchReplay(href)));
    } catch (err) {
      location.href = href;
    } finally {
      busy = false;
    }
  };

  // Close: back to the match, on the replay that was just watched (or half-time after the last one)
  let exitTo = null;
  const closeReplay = (where) => {
    if (!active) return Promise.resolve();
    const slug = active.slug;
    return cut("Live", () => {
      active.replay.destroy();
      active = null;
      contentBox.replaceChildren();
      layer.hidden = true;
      doc.classList.remove("has-replay");
      behind().forEach((el) => (el.inert = false));
      document.title = homeTitle;
      const toHT = where === "about";
      const link = toHT ? null : homeReplay(slug);
      const target = toHT ? document.getElementById("about") : link ? link.closest(".replay") : null;
      if (lenis) {
        lenis.start();
        lenis.resize();
        if (target) lenis.scrollTo(target, { immediate: true, force: true, offset: toHT ? 0 : -window.innerHeight * 0.18 });
      } else if (target) target.scrollIntoView({ block: toHT ? "start" : "center" });
      measure();
      tick();
      if (hasGsap) ScrollTrigger.refresh();
      const focusEl = link || target;
      if (focusEl) {
        if (!link && !focusEl.hasAttribute("tabindex")) focusEl.setAttribute("tabindex", "-1");
        focusEl.focus({ preventScroll: true });
      }
    });
  };
  const exitReplay = (where) => {
    if (busy) return;
    if (history.state && history.state.replay) {
      exitTo = where; // popstate does the closing, so the Back button and this button agree
      history.back();
    } else {
      closeReplay(where);
      history.replaceState(null, "", homeURL + (where === "about" ? "#about" : ""));
    }
  };
  window.addEventListener("popstate", (e) => {
    const s = e.state;
    if (s && s.replay) {
      if (!active) openReplay(s.replay, false);
      else if (s.replay !== active.url) nextReplay(s.replay);
    } else if (active) {
      const where = exitTo;
      exitTo = null;
      closeReplay(where).then(() => {
        if (where === "about") history.replaceState(null, "", homeURL + "#about");
      });
    }
  });

  replayLinks.forEach((a) => {
    a.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!window.LiveReplay || !window.fetch) return;
      e.preventDefault();
      openReplay(a.getAttribute("href"), true);
    });
  });

  /* ── Motion (skipped for reduced motion) ───── */
  if (!hasGsap || reduce.matches) {
    doc.classList.add("is-ready");
    return;
  }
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
  gsap.set(".pitch-wrap", { xPercent: -50, yPercent: -50, transformPerspective: 2600, transformOrigin: "50% 50%" });
  doc.classList.add("is-ready");
  gsap
    .timeline({ defaults: { ease: "expo.out" } })
    .fromTo(".bug", { y: -24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 }, 0.1)
    .fromTo(".headline .w > span", { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.085 }, 0.2)
    .fromTo(".prematch .wire", { clipPath: "inset(-3rem 100% -1rem -1rem)" }, { clipPath: "inset(-3rem -1rem -1rem -1rem)", duration: 0.9, ease: "power3.inOut", stagger: 0.12 }, 0.5)
    .fromTo(".ticker", { yPercent: 100 }, { yPercent: 0, duration: 0.7 }, 0.9);

  /* Drag-and-drop: a design cursor carries each component onto the canvas and drops it in place.
     Positions come from layout offsets (transform-free), so they survive pinning and refreshes. */
  const vw = (n) => (window.innerWidth * n) / 100;
  const vh = (n) => (window.innerHeight * n) / 100;
  const offsetIn = (el, box) => {
    let x = 0;
    let y = 0;
    let n = el;
    while (n && n !== box) {
      x += n.offsetLeft;
      y += n.offsetTop;
      n = n.offsetParent;
    }
    return { x, y };
  };
  const makeCursor = (box) => {
    const c = document.createElement("span");
    c.className = "drag-cursor";
    c.setAttribute("aria-hidden", "true");
    c.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M4 2.5l15.5 9.2-6.9 1.6-3.4 6.6z" /></svg><span class="drag-cursor-tag">Nico</span>';
    box.appendChild(c);
    return c;
  };
  // Adds one pick-up, drag and drop to a timeline. from() returns the loose position in px.
  const drag = (tl, { el, box, cursor, from, grip = { x: 20, y: 16 }, at, move = 0.05, dur = 0.16 }) => {
    const pick = () => {
      const o = offsetIn(el, box);
      const f = from();
      return { x: o.x + f.x + grip.x, y: o.y + f.y + grip.y };
    };
    const drop = () => {
      const o = offsetIn(el, box);
      return { x: o.x + grip.x, y: o.y + grip.y };
    };
    tl.fromTo(
      el,
      { x: () => from().x, y: () => from().y, rotation: () => from().r, "--lift": 1 },
      { x: 0, y: 0, rotation: 0, duration: dur, ease: "power3.inOut" },
      at + move
    )
      .to(el, { "--lift": 0, duration: 0.03 }, at + move + dur)
      .to(cursor, { x: () => pick().x, y: () => pick().y, duration: move, ease: "power1.inOut" }, at)
      .to(cursor, { scale: 0.82, duration: 0.012 }, at + move - 0.012)
      .to(cursor, { x: () => drop().x, y: () => drop().y, duration: dur, ease: "power3.inOut" }, at + move)
      .to(cursor, { scale: 1, duration: 0.02 }, at + move + dur);
  };

  /* Pre-match: scroll builds the broadcast. The pitch rises from plan view while components get placed. */
  bug.classList.add("is-draft");
  const heroBox = $(".prematch-inner");
  const heroCursor = makeCursor(heroBox);
  const headline = $(".headline");
  const heroTl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: ".prematch",
      start: "top top",
      end: () => "+=" + Math.round(window.innerHeight * 1.6),
      pin: true,
      scrub: 0.6,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        heroProgress = self.progress;
        bug.classList.toggle("is-draft", self.progress < 0.7);
        tick();
      },
    },
  });
  heroTl
    // the cursor starts parked on the headline's selection frame
    .fromTo(
      heroCursor,
      { x: () => offsetIn(headline, heroBox).x + 24, y: () => offsetIn(headline, heroBox).y + 18, opacity: 1 },
      { x: () => offsetIn(headline, heroBox).x + 24, y: () => offsetIn(headline, heroBox).y + 18, duration: 0.001 },
      0
    )
    .fromTo(".pitch-wrap", { rotationX: 18 }, { rotationX: 58, duration: 0.55, ease: "power1.inOut" }, 0)
    .fromTo(lines, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.3, stagger: 0.012 }, 0)
    .fromTo(headline, { "--r": 0 }, { "--r": 1, duration: 0.16 }, 0.03);
  drag(heroTl, {
    el: $(".prematch-desc"),
    box: heroBox,
    cursor: heroCursor,
    from: () => ({ x: Math.min(vw(46), 640), y: -vh(4), r: 4 }),
    at: 0.1,
    move: 0.06,
    dur: 0.16,
  });
  heroTl.fromTo(".prematch-desc", { "--r": 0 }, { "--r": 1, duration: 0.12 }, 0.3);
  drag(heroTl, {
    el: $(".l3-hero"),
    box: heroBox,
    cursor: heroCursor,
    from: () => ({ x: Math.min(vw(50), 760), y: vh(2), r: -3 }),
    at: 0.33,
    move: 0.06,
    dur: 0.16,
  });
  heroTl
    .fromTo(".l3-hero", { "--r": 0 }, { "--r": 1, duration: 0.12 }, 0.52)
    .to(heroCursor, { x: "+=" + 140, y: "+=" + 60, opacity: 0, duration: 0.08, ease: "power1.in" }, 0.6)
    .fromTo(".pitch .spots circle", { opacity: 0 }, { opacity: 1, duration: 0.05, stagger: 0.02 }, 0.56)
    .fromTo(".flood-l", { opacity: 0 }, { keyframes: { opacity: [0, 0.8, 0.2, 1] }, duration: 0.08 }, 0.62)
    .fromTo(".flood-r", { opacity: 0 }, { keyframes: { opacity: [0, 0.6, 0.1, 1] }, duration: 0.08 }, 0.66)
    .fromTo(".haze", { opacity: 0 }, { opacity: 1, duration: 0.12 }, 0.66)
    .to({}, { duration: 0.24 }); // hold the finished shot before the page moves on

  /* First half: each replay is dragged onto the canvas, renders, then gets its lower third. */
  $$(".replay").forEach((r, i) => {
    const side = i % 2 ? -1 : 1;
    const frame = $(".replay-frame", r);
    const l3 = $(".l3", r);
    const cursor = makeCursor(r);
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: r, start: "top 95%", end: "top 18%", scrub: 0.5, invalidateOnRefresh: true },
    });
    tl.fromTo(cursor, { opacity: 0 }, { opacity: 1, duration: 0.04 }, 0);
    drag(tl, {
      el: frame,
      box: r,
      cursor,
      from: () => ({ x: side * Math.min(vw(30), 420), y: vh(12), r: side * 3 }),
      grip: { x: 28, y: 22 },
      at: 0,
      move: 0.02,
      dur: 0.36,
    });
    tl.fromTo(frame, { "--r": 0 }, { "--r": 1, duration: 0.3, ease: "power1.inOut" }, 0.32);
    drag(tl, {
      el: l3,
      box: r,
      cursor,
      from: () => ({ x: -side * Math.min(vw(26), 360), y: vh(8), r: -side * 2 }),
      at: 0.42,
      move: 0.08,
      dur: 0.26,
    });
    tl.fromTo(l3, { "--r": 0 }, { "--r": 1, duration: 0.2 }, 0.72).to(cursor, { opacity: 0, duration: 0.06 }, 0.86);
  });

  // Second half: the events bar fills with the clock.
  gsap.fromTo(
    ".events-fill",
    { scaleX: 0 },
    { scaleX: 1, ease: "none", scrollTrigger: { trigger: ".second-half", start: "top 70%", end: "bottom 60%", scrub: 0.5 } }
  );
})();
