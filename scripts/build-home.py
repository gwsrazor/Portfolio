"""Build the home page (index.html) from scripts/home.tpl.html.

The eight replay cards and the ticker are generated here so their markup stays
identical; everything else lives in the template. Run: python3 scripts/build-home.py
"""
import html, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

P = [
    ("ac-milan-2026", "2026", "Club", "AC Milan 2026", "Second digital transformation for AC Milan: redesigning the club's entire digital ecosystem across web and mobile platforms.", ["Creative Direction", "UI Design", "Web", "App", "Design System"], "AC Milan 2026 app and web screens"),
    ("bein-sports", "2023", "Media", "beIN Sports", "Full redesign of beIN Sports News digital platforms, delivering a modern, content-first experience for one of the world's largest sports broadcasters.", ["Creative Direction", "UI Design", "Web", "App", "Design System"], "beIN Sports News platform screens"),
    ("icc", "2023", "Federation", "International Cricket Council", "Full redesign of the ICC's digital platforms for 2.5 billion cricket fans: editorial hubs, tournament centres, and live matchcenters.", ["Creative Direction", "UI/UX Design", "Web", "App"], "ICC editorial hub and matchcenter screens"),
    ("qatar-2022", "2022", "Hospitality App", "Qatar 2022", "Dedicated second-screen digital product for the FIFA World Cup 2022 in Qatar, serving fans on-site with live data and hospitality features.", ["Creative Direction", "UI/UX Design", "App"], "Qatar 2022 hospitality app screens"),
    ("the-open", "2021", "Competition", "The Open", "Championship app for golf's oldest major: real-time leaderboards, live content, and editorial depth.", ["UI/UX Design", "App"], "The Open championship app screens"),
    ("rmc-sport", "2020", "Media & Broadcast", "RMC Sport", "End-to-end streaming platform for Altice Media: live channels, on-demand replays, and documentaries across TV, web, and mobile.", ["Creative Direction", "UI/UX Design", "Web", "App", "TV"], "RMC Sport streaming platform screens"),
    ("scg", "2020", "Sports Venue", "Sydney Cricket Ground", "Digital fan experience for one of Australia's most iconic venues: match-day companion app with live stats, wayfinding, and in-seat ordering.", ["UI Design", "App"], "Sydney Cricket Ground companion app screens"),
    ("ac-milan-2015", "2015", "Club", "AC Milan 2015", "First digital overhaul for AC Milan: designing the club's first official app and web platform from scratch, setting the foundation for their digital presence.", ["Creative Direction", "UI Design", "Web", "App"], "AC Milan 2015 app and web screens"),
]
MINUTES = [6, 11, 17, 22, 28, 33, 39, 44]
e = html.escape

replays = []
for i, (slug, year, cat, name, desc, tags, alt) in enumerate(P):
    tag_html = "".join(f"<li>{e(t)}</li>" for t in tags)
    replays.append(f"""
          <article class="replay" data-minute="{MINUTES[i]}">
            <a class="replay-link" href="project-{slug}/" aria-labelledby="t-{slug}" aria-describedby="d-{slug}">
              <figure class="replay-frame">
                <img src="images/{slug}/cover.webp" alt="{e(alt)}" width="2544" height="1090" loading="{'eager' if i == 0 else 'lazy'}" decoding="async" />
                <span class="replay-badge" aria-hidden="true"><span class="replay-badge-mark"></span>Replay</span>
                <span class="replay-minute" aria-hidden="true">{MINUTES[i]}'</span>
              </figure>
              <div class="l3">
                <div class="l3-head"><h3 class="l3-name" id="t-{slug}">{e(name)}</h3><p class="l3-strap"><span>{year}</span><span>{e(cat)}</span></p></div>
                <div class="l3-body">
                  <p class="l3-desc" id="d-{slug}">{e(desc)}</p>
                  <ul class="l3-tags" aria-label="Disciplines">{tag_html}</ul>
                </div>
                <span class="l3-cta">Watch the full replay<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7V17" /></svg></span>
              </div>
            </a>
          </article>""")

ticker_items = ["Sports &amp; Medias for 10+ years", "Broadcast-First UI", "Stadium-to-Screen Products", "Design Systems at Scale", "Creative Direction", "Global Brand Identity"]
ticker_li = "".join(f"<li>{t}</li>" for t in ticker_items)

tpl = (pathlib.Path(__file__).parent / "home.tpl.html").read_text()
out = tpl.replace("{{REPLAYS}}", "".join(replays)).replace("{{TICKER}}", ticker_li)
(ROOT / "index.html").write_text(out)
print("ok", len(out))
