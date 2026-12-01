/* Live: full replay. Plays one project as an extended replay.
   Mounted full page on project pages and inside the home page's replay overlay (live.js).
   The clock carries on from the minute the replay holds on the home page. */
(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wide = window.matchMedia("(min-width: 769px)");
  const held = window.matchMedia("(min-width: 1024px) and (min-height: 640px)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const pad = (n) => String(n).padStart(2, "0");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fmt = (min) => {
    const total = Math.max(0, Math.round(min * 60));
    return pad(Math.floor(total / 60)) + ":" + pad(total % 60);
  };
  const clamp = (v) => Math.min(1, Math.max(0, v));

  /* Design-tool scaffolding shared with the home page build */
  const addWire = (el, label) => {
    if (!el || $(":scope > .wire", el)) return;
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

  /* ── Lightbox (one per mount, appended to body so it sits above the overlay) ── */
  const lightbox = (panels, inertEls) => {
    let lb = null;
    let img;
    let count;
    let li = 0;
    let opener = null;
    const show = (i) => {
      li = (i + panels.length) % panels.length;
      const alt = panels[li].dataset.alt || "";
      img.src = panels[li].dataset.full;
      img.alt = alt;
      count.innerHTML = "";
      count.append("Cam " + pad(li + 1) + " / " + pad(panels.length));
      const sr = document.createElement("span");
      sr.className = "sr-only";
      sr.textContent = ": " + alt;
      count.appendChild(sr);
    };
    const onKey = (e) => {
      if (!lb || !lb.classList.contains("open")) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
      if (e.key === "ArrowRight") show(li + 1);
      if (e.key === "ArrowLeft") show(li - 1);
      if (e.key === "Tab") {
        const f = $$("button", lb);
        const idx = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    const build = () => {
      lb = document.createElement("div");
      lb.className = "lb";
      lb.setAttribute("role", "dialog");
      lb.setAttribute("aria-modal", "true");
      lb.setAttribute("aria-label", "Highlights viewer");
      lb.setAttribute("data-lenis-prevent", "");
      lb.innerHTML =
        '<img alt="" />' +
        '<button type="button" class="lb-close" aria-label="Close viewer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg></button>' +
        '<button type="button" class="lb-prev" aria-label="Previous camera"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M5 12L12 19M5 12L12 5"/></svg></button>' +
        '<button type="button" class="lb-next" aria-label="Next camera"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12H19M19 12L12 5M19 12L12 19"/></svg></button>' +
        '<span class="lb-count" aria-live="polite"></span>';
      document.body.appendChild(lb);
      img = $("img", lb);
      count = $(".lb-count", lb);
      $(".lb-close", lb).addEventListener("click", close);
      $(".lb-prev", lb).addEventListener("click", () => show(li - 1));
      $(".lb-next", lb).addEventListener("click", () => show(li + 1));
      lb.addEventListener("click", (e) => {
        if (e.target === lb) close();
      });
      document.addEventListener("keydown", onKey, true);
    };
    function open(i) {
      if (!lb) build();
      opener = document.activeElement;
      show(i);
      lb.classList.add("open");
      inertEls().forEach((el) => (el.inert = true));
      $(".lb-close", lb).focus();
    }
    function close() {
      lb.classList.remove("open");
      inertEls().forEach((el) => (el.inert = false));
      if (opener && opener.focus) opener.focus({ preventScroll: true });
    }
    return {
      open,
      isOpen: () => !!lb && lb.classList.contains("open"),
      destroy: () => {
        document.removeEventListener("keydown", onKey, true);
        if (lb) lb.remove();
      },
    };
  };

  /* ── Mount one replay ──
     opts.scroller: the scrolling element (overlay) or null for the window.
     opts.onExit(where), opts.onNext(href, minute): set by the overlay to keep the visitor on the home page. */
  const mount = (article, opts = {}) => {
    const scroller = opts.scroller || null;
    const hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
    const motion = hasGsap && !reduce.matches;
    const cleanups = [];
    const on = (target, type, fn, o) => {
      target.addEventListener(type, fn, o);
      cleanups.push(() => target.removeEventListener(type, fn, o));
    };

    const m0 = Number(article.dataset.minute) || 0;
    const m1 = Number(article.dataset.end) || m0 + 5;
    const clock = $("[data-replay-clock]", article);
    const chapters = $(".mr-chapters", article);
    const pin = $(".mr-hl-pin", article);
    const hlMin = $(".mr-hl .mr-ch-min", article);
    const lineTop = chapters ? parseFloat(getComputedStyle(chapters, "::before").top) || 0 : 0;
    const panels = $$(".acc-panel", article);
    const camCount = $(".mr-hl-count b", article);
    const sections = $$(".mr-ch, .mr-hl", article);
    const acc = $(".acc", article);

    /* Smooth scroll for this replay */
    let lenis = opts.lenis || null;
    let ownLenis = null;
    if (!lenis && !reduce.matches && typeof window.Lenis !== "undefined") {
      ownLenis = lenis = scroller
        ? new Lenis({ wrapper: scroller, content: opts.content || scroller.firstElementChild, lerp: 0.11 })
        : new Lenis({ lerp: 0.11 });
      if (hasGsap) {
        gsap.registerPlugin(ScrollTrigger);
        const raf = (t) => ownLenis.raf(t * 1000);
        gsap.ticker.add(raf);
        gsap.ticker.lagSmoothing(0);
        ownLenis.on("scroll", ScrollTrigger.update);
        cleanups.push(() => gsap.ticker.remove(raf));
      } else {
        let id = 0;
        const raf = (t) => {
          ownLenis.raf(t);
          id = requestAnimationFrame(raf);
        };
        id = requestAnimationFrame(raf);
        cleanups.push(() => cancelAnimationFrame(id));
      }
      cleanups.push(() => ownLenis.destroy());
    }

    /* Accordion: hover or keyboard focus opens a camera; a click on the open one goes full screen */
    let current = -1;
    const setPanel = (i) => {
      if (i === current) return;
      current = i;
      panels.forEach((p, k) => p.classList.toggle("on", k === i));
      if (camCount) camCount.textContent = "Cam " + pad(i + 1);
    };
    const box = lightbox(panels, () => [article.closest(".mr-layer") || article]);
    cleanups.push(box.destroy);
    panels.forEach((p, i) => {
      let wasOpen = false;
      on(p, "pointerdown", () => {
        wasOpen = current === i;
      });
      on(p, "mouseenter", () => {
        if (fine.matches && wide.matches) setPanel(i);
      });
      on(p, "focus", () => {
        if (p.matches(":focus-visible")) setPanel(i);
      });
      on(p, "click", (e) => {
        const open = !wide.matches || (e.detail === 0 ? current === i : fine.matches || wasOpen);
        if (open) box.open(i);
        else setPanel(i);
      });
    });
    if (panels.length) setPanel(0);

    /* Clock, match line and camera switching: all read from the scroll position */
    const view = () =>
      scroller
        ? { y: scroller.scrollTop, h: scroller.clientHeight, max: scroller.scrollHeight - scroller.clientHeight }
        : { y: window.scrollY, h: window.innerHeight, max: document.documentElement.scrollHeight - window.innerHeight };
    let last = "";
    let reveal = motion ? 0.22 : 0; // share of the highlights pin spent cutting the cameras in
    const tick = () => {
      const v = view();
      const p = v.max > 0 ? clamp(v.y / v.max) : 0;
      const text = fmt(m0 + (m1 - m0) * p);
      if (text !== last && clock) {
        clock.textContent = text;
        last = text;
      }
      if (chapters) {
        const r = chapters.getBoundingClientRect();
        const top = scroller ? scroller.getBoundingClientRect().top : 0;
        // The line runs on past the chapters down to the Highlights chip
        let reach = 0;
        if (pin && hlMin) {
          const stage = pin.firstElementChild;
          // Offsets, not rects: the stage is sticky on desktop and the chip may be mid-reveal
          const walk = (from, to) => {
            let y = 0, el = from;
            for (; el && el !== to; el = el.offsetParent) y += el.offsetTop;
            return [y, el === to];
          };
          const [y, hit] = walk(hlMin, stage);
          const off = hlMin.offsetHeight / 2 + (hit ? y : y - walk(stage, null)[0]);
          reach = Math.max(0, pin.getBoundingClientRect().top - r.bottom + off);
          chapters.style.setProperty("--reach", reach.toFixed(1) + "px");
        }
        const start = r.top + lineTop;
        const fill = clamp((top + v.h * 0.6 - start) / Math.max(1, r.bottom + reach - start));
        chapters.style.setProperty("--fill", fill.toFixed(4));
      }
      // The chapter crossing the middle of the screen gets the vermillion chip
      const mid = (scroller ? scroller.getBoundingClientRect().top : 0) + v.h * 0.5;
      let live = null;
      sections.forEach((c) => {
        if (c.getBoundingClientRect().top <= mid) live = c;
      });
      sections.forEach((c) => c.classList.toggle("is-live", c === live));
      if (pin && wide.matches && panels.length && !(document.activeElement && document.activeElement.closest && document.activeElement.closest(".mr .acc"))) {
        const r = pin.getBoundingClientRect();
        const top = scroller ? scroller.getBoundingClientRect().top : 0;
        const span = pin.offsetHeight - v.h;
        if (span > 0) {
          const t = clamp((top - r.top) / span);
          const q = clamp((t - reveal) / (1 - reveal));
          setPanel(Math.min(panels.length - 1, Math.floor(q * panels.length * 0.9999)));
        }
      }
    };
    // Mobile: the cameras are a swipe strip; the one snapped in is live
    if (acc) {
      on(acc, "scroll", () => {
        if (wide.matches || !panels.length) return;
        const step = panels[1] ? panels[1].offsetLeft - panels[0].offsetLeft : 1;
        setPanel(Math.min(panels.length - 1, Math.round(acc.scrollLeft / step)));
      }, { passive: true });
    }
    const scrollTarget = scroller || window;
    if (lenis) {
      const off = lenis.on("scroll", tick);
      if (typeof off === "function") cleanups.push(off);
    } else on(scrollTarget, "scroll", tick, { passive: true });
    /* The sticky stage is a full screen tall, so the gallery leaves empty room under it.
       Pull the end board up into that room so the whistle follows the gallery closely. */
    const fitEnd = () => {
      if (!pin || !acc) return;
      const stage = pin.firstElementChild;
      let slack = 0;
      if (wide.matches) {
        let y = 0, el = acc;
        for (; el && el !== stage; el = el.offsetParent) y += el.offsetTop;
        if (el === stage) slack = Math.max(0, stage.clientHeight - (y + acc.offsetHeight));
      }
      article.style.setProperty("--hl-slack", slack.toFixed(0) + "px");
    };
    fitEnd();
    on(window, "resize", fitEnd);
    on(window, "resize", tick);
    tick();

    /* Exits and the next fixture: the overlay intercepts them, a full page just follows the link */
    $$("[data-replay-exit]", article).forEach((a) =>
      on(a, "click", (e) => {
        if (!opts.onExit || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        opts.onExit(a.dataset.replayExit);
      })
    );
    $$("[data-replay-next]", article).forEach((a) =>
      on(a, "click", (e) => {
        if (!opts.onNext || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        opts.onNext(a.href, Number(a.dataset.minute));
      })
    );
    if (opts.onExit) {
      on(document, "keydown", (e) => {
        if (e.key === "Escape" && !box.isOpen()) opts.onExit("work");
      });
    }

    /* ── Motion: the replay builds as it plays ── */
    let ctx = null;
    if (motion) {
      gsap.registerPlugin(ScrollTrigger);
      document.documentElement.classList.add("is-build");
      const hero = $(".mr-hero", article);
      const stage = $(".mr-stage", article);
      const frame = $(".mr-frame", article);
      const l3 = $(".mr-l3", article);
      const sheet = $(".mr-sheet", article);
      const title = $(".mr-title", article);
      addWire(title, "H1 · Syne ExtraBold");
      addWire(frame, "Cover · 2544 × 1090");
      addWire(l3, "Lower third");
      addWire(sheet, "Team sheet");
      $$(".mr-ch", article).forEach((c) => {
        addWire($(".mr-ch-title", c), "Headline · Syne");
        addWire($(".mr-ch-text", c), "Body · Manrope");
      });
      addWire($(".mr-next", article), "Next fixture");

      ctx = gsap.context(() => {
        const st = (o) => Object.assign(scroller ? { scroller } : {}, o);
        const vw = (n) => (window.innerWidth * n) / 100;
        const vh = (n) => (window.innerHeight * n) / 100;

        // Load: the replay graphics come up, title rises
        gsap
          .timeline({ defaults: { ease: "expo.out" } })
          .fromTo(".mr-bug", { y: -24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 }, 0.05)
          .fromTo(".mr-title .w > span", { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.09 }, 0)
          .fromTo(".mr-stage .wire", { clipPath: "inset(-3rem 100% -1rem -1rem)" }, { clipPath: "inset(-3rem -1rem -1rem -1rem)", duration: 0.9, ease: "power3.inOut", stagger: 0.1 }, 0.4);

        // Kick-off: the cursor drags the cover, lower third and team sheet onto the canvas
        const isHeld = held.matches;
        hero.classList.toggle("is-held", isHeld);
        if (isHeld) {
          const cursor = makeCursor(stage);
          const kick = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: st({ trigger: hero, start: "top top", end: "bottom bottom", scrub: 0.6, invalidateOnRefresh: true }),
          });
          kick
            .fromTo(cursor, { x: () => offsetIn(title, stage).x + 30, y: () => offsetIn(title, stage).y + 24, opacity: 0 }, { opacity: 1, duration: 0.03 }, 0)

          drag(kick, { el: frame, box: stage, cursor, from: () => ({ x: Math.min(vw(34), 520), y: vh(14), r: 3 }), grip: { x: 32, y: 26 }, at: 0.04, move: 0.04, dur: 0.16 });
          kick.fromTo(frame, { "--r": 0 }, { "--r": 1, duration: 0.14, ease: "power1.inOut" }, 0.2);
          drag(kick, { el: l3, box: stage, cursor, from: () => ({ x: -Math.min(vw(26), 380), y: vh(10), r: -2.5 }), at: 0.26, move: 0.05, dur: 0.12 });
          kick.fromTo(l3, { "--r": 0 }, { "--r": 1, duration: 0.08 }, 0.4);
          drag(kick, { el: sheet, box: stage, cursor, from: () => ({ x: Math.min(vw(18), 260), y: -vh(16), r: 2 }), grip: { x: 24, y: 18 }, at: 0.46, move: 0.05, dur: 0.12 });
          kick
            .fromTo(sheet, { "--r": 0 }, { "--r": 1, duration: 0.07 }, 0.6)
            .fromTo($$(".mr-lineup li", sheet), { "--r": 0 }, { "--r": 1, duration: 0.05, stagger: 0.02 }, 0.62)
            .to(cursor, { x: "+=" + 140, y: "+=" + 70, opacity: 0, duration: 0.06, ease: "power1.in" }, 0.7)
            .to({}, { duration: 0.05 }, 0.75);
        } else {
          // Phones and short screens: no pinned hold. The pieces stack taller than one screen, so a held,
          // scroll-scrubbed drag would happen partly off screen and feel like scroll-jacking on touch.
          // The same draft to on-air build plays on its own instead, each piece as it comes into view.
          const intro = gsap
            .timeline({ delay: 0.45, defaults: { ease: "power3.out" } })
            .fromTo(frame, { y: 36, scale: 0.96, opacity: 0, "--r": 0, "--lift": 1 }, { y: 0, scale: 1, opacity: 1, duration: 0.7 }, 0)
            .to(frame, { "--lift": 0, duration: 0.35, ease: "power2.in" }, 0.55)
            .to(frame, { "--r": 1, duration: 0.8, ease: "power1.inOut" }, 0.95)
            .fromTo(l3, { x: () => -Math.min(vw(40), 220), opacity: 0, "--r": 0, "--lift": 1 }, { x: 0, opacity: 1, duration: 0.65 }, 1.15)
            .to(l3, { "--lift": 0, duration: 0.3, ease: "power2.in" }, 1.6)
            .to(l3, { "--r": 1, duration: 0.6, ease: "power1.inOut" }, 1.85);
          // The team sheet follows the lower third when it is already on screen, otherwise it waits for the scroll
          const sheetInView = sheet.getBoundingClientRect().top < (scroller ? scroller.getBoundingClientRect().top : 0) + vh(88);
          const sheetTl = sheetInView
            ? gsap.timeline({ defaults: { ease: "power3.out" } })
            : gsap.timeline({ defaults: { ease: "power3.out" }, scrollTrigger: st({ trigger: sheet, start: "top 88%", toggleActions: "play none none none" }) });
          if (sheetInView) intro.add(sheetTl, 2.1);
          sheetTl
            .fromTo(sheet, { y: 40, opacity: 0, "--r": 0, "--lift": 1 }, { y: 0, opacity: 1, duration: 0.6 }, 0)
            .to(sheet, { "--lift": 0, duration: 0.3, ease: "power2.in" }, 0.45)
            .to(sheet, { "--r": 1, duration: 0.6, ease: "power1.inOut" }, 0.7)
            .fromTo($$(".mr-lineup li", sheet), { "--r": 0 }, { "--r": 1, duration: 0.35, stagger: 0.09 }, 0.9);
        }

        // Chapters: each one renders as it reaches the middle of the screen
        $$(".mr-ch", article).forEach((c) => {
          const parts = $$(".mr-ch-title, .mr-ch-text", c);
          gsap
            .timeline({ defaults: { ease: "power2.out" }, scrollTrigger: st({ trigger: c, start: "top 85%", toggleActions: "play none none none" }) })
            .fromTo($(".mr-ch-tag", c), { x: -32, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5 }, 0)
            .fromTo($(".mr-ch-min", c), { scale: 0.6 }, { scale: 1, duration: 0.5, ease: "back.out(2)" }, 0.1)
            .fromTo(parts, { "--r": 0, y: 28 }, { "--r": 1, y: 0, duration: 1.1, ease: "power1.inOut", stagger: 0.2 }, 0.2);
        });

        // Highlights: the cameras cut in one after another
        gsap.fromTo(
          panels,
          { "--r": 0 },
          {
            "--r": 1,
            ease: "none",
            stagger: 0.12,
            scrollTrigger: wide.matches
              ? st({ trigger: pin, start: "top top", end: () => "+=" + Math.round((pin.offsetHeight - window.innerHeight) * reveal), scrub: 0.4, invalidateOnRefresh: true })
              : st({ trigger: acc, start: "top 85%", end: "top 30%", scrub: 0.4 }),
          }
        );
        gsap.fromTo(".mr-hl-head", { y: 40, opacity: 0 }, { y: 0, opacity: 1, ease: "power2.out", scrollTrigger: st({ trigger: ".mr-hl", start: "top 90%", end: "top 55%", scrub: 0.5 }) });

        // Next fixture: the board fills in, the minute drops
        gsap
          .timeline({ defaults: { ease: "none" }, scrollTrigger: st({ trigger: ".mr-end", start: "top 92%", end: "top 45%", scrub: 0.5 }) })
          .fromTo(".mr-next", { "--r": 0, y: 60 }, { "--r": 1, y: 0, duration: 0.6 }, 0)
          .fromTo(".mr-next-min", { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2.2)" }, 0.4);
      }, article);
      if (!wide.matches) reveal = 0;
      requestAnimationFrame(() => ScrollTrigger.refresh());
    }

    return {
      lenis,
      refresh: () => {
        tick();
        if (hasGsap) ScrollTrigger.refresh();
      },
      destroy: () => {
        if (ctx) ctx.revert();
        cleanups.forEach((fn) => fn());
        $$(".drag-cursor, .wire", article).forEach((el) => el.remove());
      },
    };
  };

  window.LiveReplay = { mount };

  // Full page visit: mount on the document
  if (document.body.classList.contains("is-replay-page")) {
    const article = $("article.mr");
    const replay = mount(article);
    window.addEventListener("load", replay.refresh, { once: true });
  }
})();
