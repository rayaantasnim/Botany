
<p align="center">
  <a href="./">
    <img
      src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJv6NpfC3s6wxxbvtd2vvSuxe4oumEyhdWJV1VN0f0Fw&s=10"
      alt="Plantipedia Botanical Banner — Lush Canopy Foliage and Vascular Flora Specimen"
      width="100%"
    />
  </a>
</p>

<div align="center">

# 🌿 Plantipedia — Digital Botanical Encyclopedia & Worldwide Flora Archive (`Version 4.3`)

**A bilingual (`EN / বাংলা`) botanical knowledge platform uniting 50 deeply curated 15-chapter monographs with an anti-stall 6-source federated Global Botanical Server connecting 1.6M+ (`1,600,000+`) worldwide vascular plant and tree taxa, complete with Garden QR Tag Studio and printable field plaques.**

[![Version](https://img.shields.io/badge/Version-4.3%20(Current%20Active%20Release)-10b981?style=flat-square)](./roadmap/)
[![Architecture](https://img.shields.io/badge/Architecture-Zero--Bundler%20ES6%2B-10b981?style=flat-square)](./docs/ARCHITECTURE.md)
[![Curated Monographs](https://img.shields.io/badge/Curated%20Monographs-50%20Species%20%C2%B7%2015%20Chapters-22d3ee?style=flat-square)](./species/)
[![Global Flora](https://img.shields.io/badge/Global%20Flora-1.6M%2B%20(1%2C600%2C000%2B)%20Taxa-2dd4bf?style=flat-square)](./plant/live/)
[![QR Studio](https://img.shields.io/badge/QR%20Studio-Scannable%20SVG%20%26%20PNG%20Plaques-34d399?style=flat-square)](./qr-studio/)
[![License](https://img.shields.io/badge/License-Open%20Access%20MIT-fbbf24?style=flat-square)](./sources/)

</div>

---

## Executive Overview & Key Capabilities (`Version 4.3`)

Plantipedia **Version 4.3** bridges regional South Asian ethnobotanical scholarship with real-time global biodiversity registries, field-ready QR signage, and instant local taxa persistence in a museum-grade, subpath-safe static web architecture:

- **Garden QR Tag Studio ([`./qr-studio/`](./qr-studio/)):** Interactive waterproof botanical nameplate designer connected to both the **50 curated monographs** and **1.6M+ Global Botanical Server taxa**. Generates standard scannable QR codes (`ECC Level M` black-on-white quiet-zone modules encoding absolute specimen URLs), Portrait Stake / Compact Herbarium / Landscape Arboretum presets, Emerald Dark & Field White themes, optional Bengali script & accession notes, vector SVG & `3×` high-resolution PNG downloads, and A4 cut-line batch printing (up to 12 plaques per sheet).
- **Per-Monograph Printable Field QR Plaques ([`./plant/`](./plant/) & [`./plant/live/`](./plant/live/)):** Every curated and live botanical monograph renders an embedded waterproof Specimen Field QR Plaque at the base of the dossier with a Bengali script toggle, `3×` PNG download, isolated single-plaque A4 print mode, and `?taxon=` / `?species=` deep-linking.
- **Anti-Stall `3.5s` Timeout Federated Engine ([`./plant/live/`](./plant/live/)):** Parallel zero-key synthesis across **6 open botanical databases** (`GBIF`, `MediaWiki`, `Wikidata`, `iNaturalist`, `EOL`, `Open Tree of Life`) with strict **`3,500ms` (`3.5s`) per-source `AbortController` timeouts**, preventing slow endpoints from stalling progress while maintaining **3-Tier Zero-Key Translation** (`EN ↔ বাংলা`) and multi-angle verified imagery.
- **Zero-Requery Persistent Local Taxa Cache:** `localStorage`-backed botanical monograph persistence stores synthesized global taxa locally so repeat lookups render instantaneously at `0ms` without redundant API fetches, paired with an on-demand live refresh trigger.
- **Recent 5 Searches & Global Typo-Tolerant Fuzzy Search:** Unified search across all routes tracks the **5 most recent curated and global specimen lookups** for instant recall, alongside Levenshtein + Plantae-scoped fuzzy recovery, **Instant Emerald Keyword Highlighting**, global **`/`** search focus, and **`Esc`** dismissal.
- **50 Curated 15-Chapter Bilingual (`EN / বাংলা`) Monographs ([`./species/`](./species/) & [`./plant/`](./plant/)):** Structured scientific dossiers spanning Chapters `00–14` with APA/MLA/BibTeX citations and interactive glossary tooltips.
- **Split Specimen Comparator ([`./compare/`](./compare/) & [`./compare/result/`](./compare/result/)):** Side-by-side 15-chapter comparison matrix aligning curated local monographs and cached/live Global Botanical Server taxa with numerical telemetry bars and anti-stall federated fetching.
- **6-Season *Shororitu* Calendar ([`./seasons/`](./seasons/)), 34-Family Taxonomic Explorer ([`./taxonomy/`](./taxonomy/)), Capabilities Suite ([`./services/`](./services/)), & Scientific Sources ([`./sources/`](./sources/)):** Ecological phenology cycles, phylogenetic lineage charts, interactive Map Matrix overlay, and full biodiversity provenance.

---

## Comprehensive Technology Stack

| Layer | Technology & Implementation |
| :--- | :--- |
| **Semantic Structure** | HTML5 Semantic Markup (`<header>`, `<main>`, `<article>`, `<figure>`, `<aside>`, `<footer>`) with clean extensionless directory routes and ARIA landmark accessibility |
| **Styling & Print Media** | Modular CSS3 (`styles/base/`, `styles/components/`, `styles/pages/`) with `text-align: justify;` monograph prose, Tailwind utility layers, and isolated A4 Print Media Queries (`styles/print/` & `qr-studio.css`) |
| **Application Runtime** | Vanilla ES6+ JavaScript Modules with zero build-step bundler overhead and `import.meta.url`-anchored subpath safety (`/` and `/plantipedia/`) |
| **QR & Plaque Engine** | Standard ESM `qrcode` matrix encoder (`ECC Level M`), high-contrast quiet-zone SVG/DOM plaque compiler (`src/engines/qr/`), `3×` PNG raster exporter, and A4 cut-line batch sheet grid |
| **Anti-Stall Federated APIs** | Zero-key parallel client synthesizing **GBIF**, **MediaWiki**, **Wikidata**, **iNaturalist**, **EOL**, and **Open Tree of Life** with strict **`3.5s` (`3,500ms`) per-source `AbortController` timeouts**, **Zero-Requery Persistent Local Cache**, and **3-Tier Translation** |
| **SEO & Structured Data** | Rich OpenGraph, Twitter Cards, and Schema.org `@graph` JSON-LD (`WebApplication`, `Taxon`, `ScholarlyArticle`, `CollectionPage`, `Dataset`, `WebSite`, `BreadcrumbList`) (`v4.3`) |
| **Offline PWA Layer** | Network-first Service Worker (`sw.js`) & W3C Web App Manifest (`manifest.webmanifest`) precaching core shells, QR engines, modules, styles, and datasets |

---

## Architectural Evolution (`v1.0 → v4.3 → v5.0`)

| Version | Milestone | Summary |
| :--- | :--- | :--- |
| **`v1.0`** | **Foundational Herbarium** | 6 static HTML plant sheets establishing Plantipedia's emerald-obsidian editorial typography and Linnaean reference tables. |
| **`v2.0`** | **JSON Engine & Bilingual Search** | 30 curated monographs decoupled into JSON datasets with instant `EN / বাংলা / Latin` fuzzy search. |
| **`v3.0`** | **Global Server & Comparator** | Expanded to 50 local monographs, zero-key Global Botanical Server uplink, and Split Specimen Comparator. |
| **`v3.1`** | **15-Chapter Archive & Visual Suite** | Upgraded all 50 monographs to 15 structured chapters (`00–14`), unified 4-group navbar, paginated Taxonomy/Seasons, and 11-Section Services & Sources portals. |
| **`v3.2`** | **6-Source Federated Engine & Global Fuzzy Search** | Concurrent `GBIF + MediaWiki + Wikidata + iNaturalist + EOL + Open Tree of Life` synthesis across **1.6M+** taxa, 3-Tier Zero-Key Translation, Global Fuzzy Search, keyword highlighting, `/` & `Esc` shortcuts, and Surprise Specimen modal. |
| **`v4.3`** *(Current Active Release)* | **Garden QR Tag Studio, Field QR Plaques & Anti-Stall Federated Engine** | Full **Garden QR Tag Studio** ([`./qr-studio/`](./qr-studio/)) with scannable standard QR plaques, SVG/`3×` PNG export & A4 batch printing; **Per-Monograph Printable Field QR Plaques** on [`./plant/`](./plant/) & [`./plant/live/`](./plant/live/); **Anti-Stall `3.5s` Timeout** federated fetching; **Zero-Requery Persistent Local Taxa Cache**; **Recent 5 Searches** history; and complete `v4.3` Schema.org SEO. |
| **`v5.0`** *(Next Major Milestone)* | **True Offline-First PWA & Multi-Device Native Apps (`.exe` / `.apk` / iOS / Smart Board Kiosk)** | Complete offline-first `sw.js` monograph & media vault, multi-device [`./install/`](./install/) distribution hub supporting standalone Windows (`.exe`), Android (`.apk`), iOS Safari PWA, and Smart Board Kiosk packages, background auto-update notifications, and full **Botanical Akinator** (`./identify/`) rollout. |

---

## Repository Directory Architecture

```text
plantipedia/
├── 404.html                    # Smart specimen-not-found & route recovery handler
├── index.html                  # Primary Plantipedia archive landing route (/)
├── manifest.webmanifest        # W3C Web App Manifest configuration
├── package.json                # Node verification scripts (lint, build, audit, dev)
├── robots.txt                  # Search crawler directives and sitemap pointer
├── server.js                   # Local static development & clean-URL server
├── sitemap.xml                 # Canonical route & 50-monograph XML sitemap
├── sw.js                       # Network-first Service Worker & asset precache manifest
├── assets/                     # Static visual assets and vector emblems
│   └── images/                 # brand-flower.svg and placeholder-botanical.svg
├── compare/                    # Split Specimen Comparator entry route
│   └── result/                 # 15-chapter side-by-side comparison matrix route
├── config/                     # environment, footer, navbar, palette-tokens, routes, site-shell JSON
├── data/                       # Three-tier botanical JSON data lake
│   ├── index/                  # Master species index, glossary, highlights, taxonomy, trivia
│   │   └── pages/              # Route-specific copy, telemetry, and SEO payloads
│   ├── monographs/             # 50 curated 15-chapter botanical monograph JSON datasets
│   └── phenology/              # Bengali 6-season (Shororitu) ecological mappings (seasons.json)
├── docs/                       # System architecture notes and JSON schema guides
├── identify/                   # Botanical Akinator dichotomous key preview route
├── install/                    # Offline PWA & multi-device installer hub route
├── plant/                      # Curated 15-chapter specimen monograph & Field QR Plaque route
│   └── live/                   # Anti-stall Global Botanical Server live monograph gateway route
├── qr-studio/                  # Garden QR Tag Studio plaque generator & A4 print route (v4.3)
├── roadmap/                    # Release progression timeline and milestone tracker
├── seasons/                    # 6-Season Shororitu phenological calendar route
├── services/                   # 11-Section Capabilities & Map Matrix route
├── sources/                    # Scientific references, APIs, and provenance route
├── species/                    # Filterable 50-species bilingual directory atlas route
├── src/                        # Modular Vanilla ES6+ application runtime
│   ├── core/                   # Foundational bootstrap, UI compilers, and telemetry
│   │   ├── bootstrap/          # app.js, registry.js, router.js, state.js
│   │   ├── compilers/          # footer-compiler, navbar-compiler, shell, specimen-not-found
│   │   └── telemetry/          # animations.js, telemetry-meters.js, telemetry-stats.js
│   ├── engines/                # Specialized botanical, QR, and scholarly processing engines
│   │   ├── citation/           # citation-generator.js and glossary-tooltips.js
│   │   ├── comparator/         # synthesis-overlay.js (3-stage federated comparison pipeline)
│   │   ├── global-server/      # api.js, gbs-client.js, global-botanical-server.js (3.5s timeout + cache), live-gateway-controller.js, taxon-parser.js
│   │   ├── qr/                 # qr-encoder.js (ECC M standard QR) and plaque-renderer.js (SVG/PNG/DOM)
│   │   └── search/             # fuzzy-matcher.js (Recent 5 Searches), global-fuzzy.js, navigation.js
│   └── modules/                # Route controllers and reusable presentation helpers
│       ├── pages/              # compare-view, compare-result-view, live-plant-view, plant-monograph, qr-studio-view, seasons-view, services-controller, sources-view, species-directory, taxonomy-view
│       └── utils/              # herbarium.js, seo.js (Schema.org JSON-LD), templates.js, translator.js
├── styles/                     # Layered modular CSS3 and print stylesheets
│   ├── base/                   # variables.css, base.css, layout.css
│   ├── components/             # components.css, footer.css, sections.css
│   ├── pages/                  # compare.css, home.css, pages-responsive.css, plant-live.css, qr-studio.css, services.css, sources.css
│   ├── print/                  # field-sheets.css (A4 botanical & isolated QR plaque print rules)
│   └── tailwind/               # tailwind.config.js, load-tailwind-layers.js, tw-*.css utilities
├── taxonomy/                   # Interactive 34-family phylogenetic lineage explorer
└── tools/                      # audit-archive.mjs & build-catalog.mjs
```

---

## Verification & Local Development

Run static syntax, JSON schema, relative-path, and image-quota verification locally:

```bash
npm run lint
npm run audit
npm run dev
```

---

## Credits & Attribution

- **Chief Patron & Authorization:** **Jalees Habib**
- **Lead Architecture, UI & UX Collaboration:** **Rayaan Tasnim**
- **Special Thanks:** **IDAI Universe**
- **Powered by:** **Olympiad Edge**

*Educational & Open-Access Disclaimer: All monographs, taxonomic classifications, phytochemical summaries, Global Botanical Server records, and curated photography in Plantipedia are provided strictly for non-commercial educational and botanical reference purposes and do not constitute clinical, agricultural, or medical advice.*

<div align="center">

🌺 **Plantipedia** — *Exploring the fascinating world of plants, one species at a time.*  
[Home](./) · [Species Atlas](./species/) · [Global Botanical Server](./plant/live/) · [Garden QR Tag Studio](./qr-studio/) · [Comparator](./compare/) · [Architecture Docs](./docs/ARCHITECTURE.md)

</div>
