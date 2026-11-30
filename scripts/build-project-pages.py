"""Rebuild the 8 project pages as Live "full replays" (feat/wildcard, layout A).

Each page is that match's extended replay: the clock carries on from the
minute the replay holds on the home page, the cover gets a lower third and a
team sheet, the case study runs as team talk / first half / second half, and
the gallery becomes a multi-cam Highlights accordion.

Content (copy, metadata, images, SEO head) is read from the pre-redesign
pages at git commit SOURCE_REF, so the script can be re-run safely:

    python3 scripts/build-project-pages.py

The home page opens the same <article class="mr"> in a pinned overlay
(assets/live.js fetches the page); a direct visit renders it full page.
Styles: assets/live.css + assets/replay.css. Behaviour: assets/replay.js.
"""
import html
import re
import sys
import subprocess
from pathlib import Path

from bs4 import BeautifulSoup

sys.path.insert(0, str(Path(__file__).resolve().parent))
from project_alts import ALTS  # noqa: E402

SOURCE_REF = "8eebf5e"  # last commit with the original project pages
ROOT = Path(__file__).resolve().parent.parent

# Homepage order (First half replays), with the minute each replay holds on the home page
ORDER = [
    "ac-milan-2026", "bein-sports", "icc", "qatar-2022",
    "the-open", "rmc-sport", "scg", "ac-milan-2015",
]
MINUTES = [6, 11, 17, 22, 28, 33, 39, 44]
HALF_TIME = 45
NAMES = {
    "ac-milan-2026": ("AC Milan 2026", "Club"),
    "bein-sports": ("beIN Sports", "Media"),
    "icc": ("International Cricket Council", "Federation"),
    "qatar-2022": ("Qatar 2022", "Hospitality App"),
    "the-open": ("The Open", "Competition"),
    "rmc-sport": ("RMC Sport", "Media & Broadcast"),
    "scg": ("Sydney Cricket Ground", "Sports Venue"),
    "ac-milan-2015": ("AC Milan 2015", "Club"),
}

ARROW_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7V17" /></svg>'
ARROW_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12H19M19 12L12 5M19 12L12 19" /></svg>'
ARROW_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M5 12L12 19M5 12L12 5" /></svg>'
CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>'
ZOOM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>'


def source(slug):
    return subprocess.check_output(
        ["git", "show", f"{SOURCE_REF}:project-{slug}/index.html"], cwd=ROOT, text=True
    )


def inner(el):
    return re.sub(r"\s+", " ", el.decode_contents()).strip()


def text(el):
    return re.sub(r"\s+", " ", el.get_text(" ")).strip()


def minute_at(m0, m1, t):
    return int(round(m0 + (m1 - m0) * t))


def build(slug):
    raw = source(slug)
    soup = BeautifulSoup(raw, "html.parser")
    i = ORDER.index(slug)
    m0 = MINUTES[i]
    m1 = MINUTES[i + 1] if i + 1 < len(MINUTES) else HALF_TIME
    name, category = NAMES[slug]

    # ── Head: keep SEO / JSON-LD, swap the inline <style> for the Live stylesheets
    head = raw[: raw.index("</head>")]
    fonts = (
        '\n    <link rel="preconnect" href="https://fonts.googleapis.com" />'
        '\n    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />'
        '\n    <link href="https://fonts.googleapis.com/css2?family=Syne:wght@500;600;700;800&family=Manrope:wght@300;400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet" />'
    )
    head = re.sub(r"\s*<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>", "", head, flags=re.S)
    head = re.sub(
        r"\s*<style>.*?</style>",
        fonts
        + '\n    <link rel="stylesheet" href="../assets/live.css" />'
        + '\n    <link rel="stylesheet" href="../assets/replay.css" />'
        + '\n    <script>document.documentElement.classList.add("js");</script>',
        head,
        flags=re.S,
    )
    head = head.replace("<!DOCTYPE html>", "<!doctype html>")

    eyebrow = text(soup.select_one(".project-hero-eyebrow"))
    title_html = inner(soup.select_one(".project-hero-title"))
    lines = [l.strip() for l in re.split(r"<br\s*/?>", title_html) if l.strip()]
    title_plain = " ".join(lines)
    subtitle = inner(soup.select_one(".project-hero-subtitle"))

    meta = {}
    for block in soup.select(".meta-block"):
        meta[text(block.select_one(".meta-label"))] = block.select_one(".meta-value")
    tags = [text(t) for t in meta["Deliverables"].select(".meta-tag")]
    cover = soup.select_one(".project-cover img")
    year = text(meta["Year"])

    heading = inner(soup.select_one(".project-desc-heading"))
    paras = [inner(p) for p in soup.select(".project-desc-body p")]
    brief, challenge, approach = paras[0], paras[1], " ".join(paras[2:])

    imgs = [img["src"] for img in soup.select(".gallery-item img")]
    alts = [html.escape(a) for a in ALTS[slug]]
    assert len(alts) == len(imgs) + 1, f"{slug}: {len(imgs)} gallery images, {len(alts) - 1} alts"
    cover_alt = alts[0]
    imgs = list(zip(imgs, alts[1:]))
    n = len(imgs)

    def tline(k, l):
        content = l if k == 0 else "<em>" + l + "</em>"
        return f'<span class="w"><span>{content}</span></span>'

    title_lines = "".join(tline(k, l) for k, l in enumerate(lines))
    # Fit the longest title line to the column (Syne 800 ≈ 0.74em per glyph)
    longest = max(len(re.sub(r"<[^>]+>", "", l)) for l in lines)
    fit = round(min(9.5, 78 / (longest * 0.8)), 2)

    lineup = "\n".join(
        f'              <li><span class="mr-no">{k + 1:02d}</span><span class="mr-pos">{html.escape(t)}</span></li>'
        for k, t in enumerate(tags)
    )
    facts = "\n".join(
        f'              <div><dt>{k}</dt><dd>{inner(meta[k])}</dd></div>' for k in ("Client", "Year", "Role")
    )

    chapters = [
        ("brief", "Team talk", "Brief", minute_at(m0, m1, 0.12), f'<h2 class="mr-ch-title" id="{slug}-brief">{heading}</h2>\n              <p class="mr-ch-text">{brief}</p>'),
        ("challenge", "First half", "Challenge", minute_at(m0, m1, 0.36), f'<h2 class="mr-ch-title mr-ch-title--sm" id="{slug}-challenge">The challenge</h2>\n              <p class="mr-ch-lead">{challenge}</p>'),
        ("approach", "Second half", "Approach", minute_at(m0, m1, 0.6), f'<h2 class="mr-ch-title mr-ch-title--sm" id="{slug}-approach">The approach</h2>\n              <p class="mr-ch-lead">{approach}</p>'),
    ]
    ch_html = "\n".join(
        f"""            <section class="mr-ch" id="{cid}" aria-labelledby="{slug}-{cid}">
              <p class="mr-ch-tag"><span class="mr-ch-min">{mm}'</span><span>{period}</span><span>{label}</span></p>
              {body}
            </section>"""
        for cid, period, label, mm, body in chapters
    )

    panels = "\n".join(
        f"""              <button type="button" class="acc-panel" data-full="{src}" data-alt="{alt}" aria-label="Camera {k + 1} of {n}, view full screen: {alt}">
                <img src="{src}" alt="" loading="lazy" decoding="async" />
                <span class="acc-cam" aria-hidden="true"><i></i>Cam {k + 1:02d}</span>
                <span class="acc-cap" aria-hidden="true">Full screen{ZOOM}</span>
              </button>"""
        for k, (src, alt) in enumerate(imgs)
    )

    # Next fixture: the following replay, or back to the match at half-time after the last one
    if i + 1 < len(ORDER):
        nslug = ORDER[i + 1]
        nname, ncat = NAMES[nslug]
        next_html = f"""            <a class="mr-next" href="../project-{nslug}/" data-replay-next data-minute="{MINUTES[i + 1]}">
              <span class="mr-next-label">Next fixture</span>
              <span class="mr-next-min">{MINUTES[i + 1]}'</span>
              <span class="mr-next-name">{nname}</span>
              <span class="mr-next-cat">{ncat}</span>
              <span class="mr-next-thumb" aria-hidden="true"><img src="../images/{nslug}/card.webp" alt="" loading="lazy" /></span>
              <span class="mr-next-go" aria-hidden="true">{ARROW_R}</span>
            </a>"""
    else:
        next_html = f"""            <a class="mr-next mr-next--ht" href="../#about" data-replay-exit="about">
              <span class="mr-next-label">Whistle</span>
              <span class="mr-next-min">HT</span>
              <span class="mr-next-name">Half-time</span>
              <span class="mr-next-cat">Back to the match</span>
              <span class="mr-next-go" aria-hidden="true">{ARROW_R}</span>
            </a>"""
    prev_html = ""
    if i > 0:
        pslug = ORDER[i - 1]
        prev_html = f"""
            <a class="mr-prev" href="../project-{pslug}/" data-replay-next data-minute="{MINUTES[i - 1]}">{ARROW_L}<span>Previous replay</span><b>{NAMES[pslug][0]}</b></a>"""

    article = f"""<article class="mr" data-replay="{slug}" data-minute="{m0}" data-end="{m1}" aria-labelledby="{slug}-title">
        <header class="mr-bug">
          <a class="bug-logo" href="../" data-replay-exit="work"><img src="../logo.svg" alt="Nicolas Bousset, back to the match" width="36" height="28" /></a>
          <span class="bug-live mr-live"><span class="replay-badge-mark" aria-hidden="true"></span>Replay</span>
          <span class="bug-clock" aria-hidden="true" data-replay-clock>{m0:02d}:00</span>
          <span class="mr-bug-name" aria-hidden="true">{name}</span>
          <a class="mr-close" href="../#work" data-replay-exit="work"><span>Back to the match</span>{CLOSE}</a>
        </header>

        <section class="mr-hero" aria-label="Kick-off">
          <div class="mr-stage">
            <div class="mr-kick">
              <p class="mr-eyebrow">{eyebrow}</p>
              <p class="mr-case">Replay {i + 1:02d} / {len(ORDER):02d}</p>
            </div>
            <h1 class="mr-title" id="{slug}-title" aria-label="{title_plain}" style="--fit: {fit}">{title_lines}</h1>
            <div class="mr-shot">
              <figure class="replay-frame mr-frame">
                <img src="{cover['src']}" alt="{cover_alt}" width="{cover.get('width', '2544')}" height="{cover.get('height', '1090')}" fetchpriority="high" />
                <span class="replay-badge" aria-hidden="true"><span class="replay-badge-mark"></span>Replay</span>
                <span class="replay-minute" aria-hidden="true">{m0}'</span>
              </figure>
              <div class="l3 mr-l3">
                <div class="l3-head"><p class="l3-name">{name}</p><p class="l3-strap"><span>{year}</span><span>{category}</span></p></div>
                <p class="l3-desc">{subtitle}</p>
              </div>
            </div>
            <div class="mr-sheet" aria-label="Team sheet">
              <dl class="mr-facts">
{facts}
              </dl>
              <div class="mr-lineup">
                <p class="mr-sheet-label" id="{slug}-lineup">Line-up</p>
                <ol aria-labelledby="{slug}-lineup">
{lineup}
                </ol>
              </div>
            </div>
          </div>
        </section>

        <div class="mr-chapters">
{ch_html}
        </div>

        <section class="mr-hl" id="highlights" aria-labelledby="{slug}-hl">
          <div class="mr-hl-pin">
            <div class="mr-hl-stage">
              <div class="mr-hl-head">
                <p class="mr-ch-tag"><span class="mr-ch-min">{minute_at(m0, m1, 0.82)}'</span><span>Highlights</span><span>Gallery</span></p>
                <h2 class="mr-ch-title mr-ch-title--sm" id="{slug}-hl">Every angle</h2>
                <p class="mr-hl-count" aria-hidden="true"><b>Cam 01</b><i> / {n:02d}</i></p>
              </div>
              <div class="acc">
{panels}
              </div>
            </div>
          </div>
        </section>

        <nav class="mr-end" aria-label="More replays">
{next_html}{prev_html}
        </nav>
      </article>"""

    body = f"""
  <body class="is-replay-page">
    <a class="skip" href="#main">Skip to content</a>
    <div class="grain" aria-hidden="true"></div>
    <main id="main">
      {article}
    </main>
    <script src="../assets/vendor/gsap.min.js" defer></script>
    <script src="../assets/vendor/ScrollTrigger.min.js" defer></script>
    <script src="../assets/vendor/lenis.min.js" defer></script>
    <script src="../assets/replay.js" defer></script>
  </body>
</html>
"""
    out = ROOT / f"project-{slug}" / "index.html"
    out.write_text(head.rstrip() + "\n  </head>" + body)
    print(f"built {out.relative_to(ROOT)}: {n} images, {len(paras)} paragraphs, {m0}' to {m1}'")


if __name__ == "__main__":
    for s in ORDER:
        build(s)
