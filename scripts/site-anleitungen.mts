// Anleitungen „So geht’s“ für die Webseite (site/): dieselben Texte wie in der App (src/features/guides/guides.ts),
// dieselben Bilder (public/anleitungen, erzeugt von `npm run anleitungen`). Schreibt
//   site/anleitungen/index.html        Übersicht nach Bereichen
//   site/anleitungen/<slug>.html       eine Seite je Anleitung (einzeln auffindbar für Suchmaschinen)
//   site/index.html                    den Abschnitt zwischen <!-- anleitungen:start --> und <!-- anleitungen:end -->
// Die Bilder liegen nicht doppelt im Repository: Das Skript kopiert sie für die lokale Vorschau nach
// site/anleitungen/bilder/ (ignoriert), der Pages-Workflow beim Veröffentlichen genauso.
// Aufruf: npx tsx scripts/site-anleitungen.mts (läuft am Ende von `npm run anleitungen` mit)
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { GUIDE_AREAS, GUIDES, type Guide } from "../src/features/guides/guides";

const root = process.cwd();
const out = path.join(root, "site", "anleitungen");
const images = path.join(root, "public", "anleitungen");

/** Auf der Startseite: drei Aufgaben, an denen man in einer Minute sieht, wie sich quittiert anfühlt */
const TEASER: { slug: string; step: number }[] = [
  { slug: "erste-rechnung", step: 3 },
  { slug: "beleg-verbuchen", step: 2 },
  { slug: "voranmeldung", step: 3 },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const DEMO = "https://quittiert-latest.onrender.com";
const NOTE = "<!-- Erzeugt von scripts/site-anleitungen.mts aus src/features/guides/guides.ts. Nicht von Hand ändern. -->";

function page({ title, description, body, depth }: { title: string; description: string; body: string; depth: number }) {
  const up = "../".repeat(depth);
  return `<!doctype html>
${NOTE}
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f4f5f2" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#09090b" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="${up}assets/logo.svg?v=2" type="image/svg+xml">
  <link rel="icon" href="${up}assets/icon.png?v=2" type="image/png">
  <link rel="apple-touch-icon" href="${up}assets/apple-touch-icon.png?v=2">
  <link rel="stylesheet" href="${up}styles.css">
</head>
<body>
  <a class="skip" href="#inhalt">Zum Inhalt</a>
  <header class="top">
    <div class="wrap top-inner">
      <a class="brand" href="${up}./"><img src="${up}assets/logo.svg" alt="" width="28" height="28"><span>quittiert<span class="brand-dot">.</span></span></a>
      <nav class="top-nav" aria-label="Seitenbereiche">
        <a href="${up}#funktionen">Funktionen</a>
        <a href="${up}anleitungen/">Anleitungen</a>
        <a href="${up}#fragen">Fragen</a>
        <a href="${up}#self-hosting">Self-Hosting</a>
        <a href="https://github.com/dirkschmid/quittiert">GitHub</a>
      </nav>
    </div>
  </header>
  <main id="inhalt" class="guide-page wrap">
${body}
  </main>
  <footer class="foot">
    <div class="wrap foot-inner">
      <p class="foot-disclaimer">quittiert ersetzt keine Steuerberatung. Die Bilder zeigen erfundene Beispieldaten.</p>
      <nav class="foot-nav" aria-label="Rechtliches"><a href="${up}./">Startseite</a><a href="${up}anleitungen/">Anleitungen</a><a href="https://github.com/dirkschmid/quittiert">GitHub</a><a href="${up}impressum.html">Impressum</a><a href="${up}datenschutz.html">Datenschutz</a><a href="https://www.dirkschmid.de">Dirk Schmid</a></nav>
    </div>
  </footer>
</body>
</html>
`;
}

const img = (g: Guide, i: number, prefix: string, lazy: boolean, alt: string) =>
  `<img src="${prefix}bilder/${g.slug}/${i + 1}.webp" width="1280" height="800" ${lazy ? 'loading="lazy" ' : ""}alt="${esc(alt)}">`;

const tryIt = `    <aside class="guide-cta">
      <p>Ausprobieren, ohne etwas zu installieren: Die Demo zeigt eine ausgedachte Firma mit denselben Daten wie diese Bilder.</p>
      <div class="actions">
        <a class="button button-primary" href="${DEMO}">Demo ausprobieren</a>
        <a class="button" href="../#self-hosting">Selbst installieren</a>
      </div>
    </aside>`;

function guidePage(g: Guide) {
  const steps = g.steps
    .map(
      (s, i) => `      <li class="guide-step">
        <h2><span class="guide-num" aria-hidden="true">${i + 1}</span><span class="visually-hidden">Schritt ${i + 1}: </span>${esc(s.title)}</h2>
        <p>${esc(s.text)}</p>
        <figure class="window"><a href="bilder/${g.slug}/${i + 1}.webp">${img(g, i, "", i > 0, `Bildschirmfoto: ${s.title}`)}</a></figure>
      </li>`,
    )
    .join("\n");
  const sameArea = GUIDES.filter((x) => x.area === g.area && x.slug !== g.slug);
  const more = sameArea.length
    ? `    <nav class="guide-more" aria-labelledby="mehr">
      <h2 id="mehr">Mehr zu ${esc(g.area)}</h2>
      <ul>${sameArea.map((x) => `<li><a href="${x.slug}.html">${esc(x.title)}</a></li>`).join("")}</ul>
    </nav>`
    : "";
  const body = `    <p class="guide-crumb"><a href="./">Anleitungen</a> · ${esc(g.area)}</p>
    <h1>${esc(g.title)}</h1>
    <p class="guide-lead">${esc(g.summary)}</p>
    <ol class="guide-steps">
${steps}
    </ol>
${tryIt}
${more}`;
  return page({ title: `${g.title} · quittiert. So geht’s`, description: `${g.summary} Schritt für Schritt mit Bildern aus quittiert.`, body, depth: 1 });
}

function overview() {
  const areas = GUIDE_AREAS.map((area, i) => {
    const list = GUIDES.filter((g) => g.area === area);
    return `    <section class="guide-area" aria-labelledby="bereich-${i}">
      <h2 id="bereich-${i}">${esc(area)}</h2>
      <ul class="guide-list">
${list.map((g) => `        <li><a href="${g.slug}.html"><strong>${esc(g.title)}</strong><span>${esc(g.summary)}</span></a></li>`).join("\n")}
      </ul>
    </section>`;
  }).join("\n");
  const body = `    <h1>So geht’s</h1>
    <p class="guide-lead">${GUIDES.length} kurze Anleitungen nach Aufgaben, jeder Schritt mit einem Bild aus der App. Dieselben Anleitungen findest du in quittiert unter Hilfe.</p>
${areas}
${tryIt}`;
  return page({ title: "Anleitungen · quittiert. So geht’s", description: "Rechnungen, Angebote, Belege, Bankabgleich, Umsatzsteuer-Voranmeldung und mehr: kurze Anleitungen mit Bildern für quittiert.", body, depth: 1 });
}

function teaser() {
  const cards = TEASER.map(({ slug, step }) => {
    const g = GUIDES.find((x) => x.slug === slug);
    if (!g) throw new Error(`Anleitung ${slug} fehlt`);
    return `          <li class="guide-card">
            <a href="anleitungen/${g.slug}.html">
              <figure class="window">${img(g, step - 1, "anleitungen/", true, "")}</figure>
              <strong>${esc(g.title)}</strong>
              <span>${esc(g.summary)}</span>
            </a>
          </li>`;
  }).join("\n");
  return `<!-- anleitungen:start -->
    <section id="anleitungen" class="guides" aria-labelledby="anleitungen-titel">
      <div class="wrap">
        <h2 id="anleitungen-titel" class="section-title">So einfach geht’s</h2>
        <ul class="guide-cards">
${cards}
        </ul>
        <p class="guides-all"><a href="anleitungen/">Alle ${GUIDES.length} Anleitungen</a></p>
      </div>
    </section>
    <!-- anleitungen:end -->`;
}

// Seiten schreiben; alte Seiten entfernen, damit gelöschte Anleitungen nicht stehen bleiben
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (f.endsWith(".html")) rmSync(path.join(out, f));
writeFileSync(path.join(out, "index.html"), overview());
for (const g of GUIDES) writeFileSync(path.join(out, `${g.slug}.html`), guidePage(g));

const indexFile = path.join(root, "site", "index.html");
const index = readFileSync(indexFile, "utf8");
const start = index.indexOf("<!-- anleitungen:start -->");
const end = index.indexOf("<!-- anleitungen:end -->");
if (start < 0 || end < 0) throw new Error("site/index.html: Markierungen <!-- anleitungen:start/end --> fehlen");
writeFileSync(indexFile, index.slice(0, start) + teaser() + index.slice(end + "<!-- anleitungen:end -->".length));

// Bilder für die lokale Vorschau (im Repository ignoriert, beim Veröffentlichen kopiert der Workflow sie)
if (existsSync(images)) cpSync(images, path.join(out, "bilder"), { recursive: true });
console.log(`Webseite: ${GUIDES.length} Anleitungen und Übersicht nach site/anleitungen/ geschrieben.`);
