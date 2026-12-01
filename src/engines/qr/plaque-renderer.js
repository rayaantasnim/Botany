/**
 * Botanical Nameplate & QR Plaque Renderer (DOM + Standalone Vector SVG + High-Res PNG)
 * - Subpath-safe canonical URL generation via import.meta.url
 * - Supports 3 Plaque Formats: portrait (65x100mm), compact (95x58mm), landscape (135x82mm)
 * - Supports 2 Themes: dark ("Signature Emerald Dark") & light ("High-Contrast Field White")
 * - Pure DOM construction (zero innerHTML interpolation) + self-contained SVG/Canvas export
 */

import { resolveRootPath } from "../../core/bootstrap/router.js";
import { buildQrSvgPathData, createQrSvgElement, encodeQrMatrix } from "./qr-encoder.js";

const SITE_ROOT_URL = new URL("../../../", import.meta.url);
const SVG_NS = "http://www.w3.org/2000/svg";

function resolveAbsoluteUrl(relPath) {
  const resolvedRel = resolveRootPath(relPath);
  if (typeof window !== "undefined" && window.location?.href) {
    return new URL(resolvedRel, window.location.href).href;
  }
  return new URL(relPath, SITE_ROOT_URL).href;
}

export const PLAQUE_PRESETS = Object.freeze({
  portrait: {
    id: "portrait",
    label: "Garden Stake Plaque (Portrait)",
    dimensionsLabel: "65 × 100 mm",
    svgWidth: 390,
    svgHeight: 600,
    scale: 3,
  },
  compact: {
    id: "compact",
    label: "Herbarium Specimen Label (Compact)",
    dimensionsLabel: "95 × 58 mm",
    svgWidth: 570,
    svgHeight: 348,
    scale: 3,
  },
  landscape: {
    id: "landscape",
    label: "Arboretum Display Board (Landscape)",
    dimensionsLabel: "135 × 82 mm",
    svgWidth: 810,
    svgHeight: 492,
    scale: 3,
  },
});

export const PLAQUE_THEMES = Object.freeze({
  dark: {
    id: "dark",
    label: "Signature Emerald Dark",
  },
  light: {
    id: "light",
    label: "High-Contrast Field White",
  },
});

/**
 * Resolves the exact full URL pointing to the specimen's local monograph or live global dossier.
 * Subpath-safe across both `/` and `/plantipedia/`.
 */
export function buildSpecimenQrUrl(specimen) {
  if (!specimen) return resolveAbsoluteUrl("./species/");
  if (specimen.targetUrl) {
    const raw = String(specimen.targetUrl).trim();
    if (typeof window !== "undefined" && window.location?.href) {
      return new URL(raw, window.location.href).href;
    }
    return raw;
  }
  if (specimen.sourceType === "global") {
    const q = String(specimen.query || specimen.scientificName || specimen.commonName || "").trim();
    const lang = specimen.lang === "bn" ? "bn" : "en";
    const url = new URL(resolveAbsoluteUrl("./plant/live/"));
    url.searchParams.set("q", q);
    url.searchParams.set("lang", lang);
    return url.href;
  }
  const slug = String(specimen.slug || "mango").trim().toLowerCase();
  const url = new URL(resolveAbsoluteUrl("./plant/"));
  url.searchParams.set("id", slug);
  return url.href;
}

export function buildSpecimenShortPath(specimen) {
  if (!specimen) return "plant/?id=mango";
  if (specimen.targetUrl) {
    try {
      const parsed = new URL(specimen.targetUrl);
      const compact = `${parsed.pathname.replace(/^\/+/, "")}${parsed.search}`;
      return compact || "plant/";
    } catch {
      // Fallback to canonical builder below
    }
  }
  if (specimen.sourceType === "global") {
    const q = String(specimen.query || specimen.scientificName || specimen.commonName || "").trim();
    return `plant/live/?q=${q}`;
  }
  return `plant/?id=${String(specimen.slug || "mango").trim().toLowerCase()}`;
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTextLines(text, maxCharsPerLine, maxLines = 2) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxCharsPerLine) return [clean];

  const words = clean.split(" ");
  const lines = [];
  let current = "";

  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        const lastIdx = lines.length - 1;
        lines[lastIdx] = `${lines[lastIdx].slice(0, Math.max(1, maxCharsPerLine - 1))}…`;
        return lines;
      }
      current = w.length > maxCharsPerLine ? `${w.slice(0, maxCharsPerLine - 1)}…` : w;
    }
  }
  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      const lastIdx = lines.length - 1;
      lines[lastIdx] = `${lines[lastIdx].slice(0, Math.max(1, maxCharsPerLine - 1))}…`;
    }
  }
  return lines;
}

function createBrandFlowerSvg(size = 24) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 48 48");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "qr-plaque-brand-svg");

  const g = document.createElementNS(SVG_NS, "g");
  g.setAttribute("transform", "translate(24 26)");

  const paths = [
    { d: "M0 11 C-12 11 -19 2 -17 -6 C-9 -4 -3 2 0 11 Z", fill: "#10b981" },
    { d: "M0 11 C12 11 19 2 17 -6 C9 -4 3 2 0 11 Z", fill: "#34d399" },
    { d: "M0 8 C-11 3 -14 -9 -6 -16 C-2 -11 0 -2 0 8 Z", fill: "#f43f5e" },
    { d: "M0 8 C11 3 14 -9 6 -16 C2 -11 0 -2 0 8 Z", fill: "#fb7185" },
    { d: "M0 8 C-7 -3 -5 -17 0 -20 C5 -17 7 -3 0 8 Z", fill: "#fda4af" },
  ];
  paths.forEach((p) => {
    const el = document.createElementNS(SVG_NS, "path");
    el.setAttribute("d", p.d);
    el.setAttribute("fill", p.fill);
    g.appendChild(el);
  });

  const circle = document.createElementNS(SVG_NS, "circle");
  circle.setAttribute("cx", "0");
  circle.setAttribute("cy", "-4");
  circle.setAttribute("r", "2.8");
  circle.setAttribute("fill", "#fde68a");
  g.appendChild(circle);

  const stamen = document.createElementNS(SVG_NS, "path");
  stamen.setAttribute("d", "M0 -4 L0 -12 M-2.5 -10 L0 -12.5 L2.5 -10");
  stamen.setAttribute("stroke", "#fde68a");
  stamen.setAttribute("stroke-width", "1.5");
  stamen.setAttribute("stroke-linecap", "round");
  stamen.setAttribute("fill", "none");
  g.appendChild(stamen);

  svg.appendChild(g);
  return svg;
}

function getInlineBrandFlowerGroup(x, y, scale = 0.55) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <g transform="translate(24 26)">
      <path d="M0 11 C-12 11 -19 2 -17 -6 C-9 -4 -3 2 0 11 Z" fill="#10b981"/>
      <path d="M0 11 C12 11 19 2 17 -6 C9 -4 3 2 0 11 Z" fill="#34d399"/>
      <path d="M0 8 C-11 3 -14 -9 -6 -16 C-2 -11 0 -2 0 8 Z" fill="#f43f5e"/>
      <path d="M0 8 C11 3 14 -9 6 -16 C2 -11 0 -2 0 8 Z" fill="#fb7185"/>
      <path d="M0 8 C-7 -3 -5 -17 0 -20 C5 -17 7 -3 0 8 Z" fill="#fda4af"/>
      <circle cx="0" cy="-4" r="2.8" fill="#fde68a"/>
      <path d="M0 -4 L0 -12 M-2.5 -10 L0 -12.5 L2.5 -10" stroke="#fde68a" stroke-width="1.5" stroke-linecap="round" fill="none"/>
    </g>
  </g>`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) {
    node.textContent = String(text);
  }
  return node;
}

/**
 * Renders an interactive, print-ready DOM Botanical Plaque element.
 */
export function createPlaqueDomElement(specimen, options, { isPrintBatch = false } = {}) {
  const preset = PLAQUE_PRESETS[options?.preset] ? options.preset : "portrait";
  const theme = options?.theme === "light" ? "light" : "dark";
  const showBengali = options?.showBengali !== false;
  const showFamily = options?.showFamily !== false;
  const showCustomNote = options?.showCustomNote !== false;

  const targetUrl = buildSpecimenQrUrl(specimen);
  const shortPath = buildSpecimenShortPath(specimen);
  const noteText = String(specimen?.customNote ?? options?.customNote ?? "").trim();

  const card = el(
    "article",
    `qr-plaque qr-plaque--${preset} qr-plaque--${theme}${isPrintBatch ? " is-batch-tag" : ""}`,
  );
  card.setAttribute(
    "aria-label",
    `Botanical QR Nameplate for ${specimen?.commonName || "Plant Specimen"}`,
  );

  // Corner mounting / registration detail for Garden Stake & Arboretum Board
  if (preset === "portrait") {
    const rivetBar = el("div", "qr-plaque-eyelet-row");
    const rivet = el("span", "qr-plaque-eyelet");
    rivet.setAttribute("aria-hidden", "true");
    rivetBar.appendChild(rivet);
    card.appendChild(rivetBar);
  }

  // Brand Header
  const header = el("header", "qr-plaque-header");
  const brandCluster = el("div", "qr-plaque-brand");
  brandCluster.appendChild(createBrandFlowerSvg(preset === "compact" ? 20 : 24));
  const brandWord = el("span", "qr-plaque-brand-name");
  const accent = el("span", "qr-plaque-brand-accent", "Plant");
  brandWord.appendChild(accent);
  brandWord.appendChild(document.createTextNode("ipedia"));
  brandCluster.appendChild(brandWord);
  header.appendChild(brandCluster);

  const sourceTag = el(
    "span",
    "qr-plaque-source-pill",
    specimen?.sourceType === "global" ? "GLOBAL FLORA INDEX" : "CURATED ARCHIVE",
  );
  header.appendChild(sourceTag);

  // Main Identity Block
  const identity = el("div", "qr-plaque-identity");

  const biomeLabel =
    specimen?.nativeBiome || specimen?.nativeOrigin || specimen?.category || "Botanical Taxon";
  const biomeBadge = el("span", "qr-plaque-biome-badge", biomeLabel);
  identity.appendChild(biomeBadge);

  const titleEl = el("h2", "qr-plaque-common", specimen?.commonName || "Unknown Taxon");
  identity.appendChild(titleEl);

  if (showBengali && specimen?.commonNameBn) {
    const bnEl = el("p", "qr-plaque-bengali", specimen.commonNameBn);
    bnEl.setAttribute("lang", "bn");
    identity.appendChild(bnEl);
  }

  const sciEl = el("p", "qr-plaque-scientific");
  const sciEm = document.createElement("em");
  sciEm.textContent = specimen?.scientificName || "Plantae sp.";
  sciEl.appendChild(sciEm);
  identity.appendChild(sciEl);

  if (showFamily && specimen?.family) {
    const famRow = el("p", "qr-plaque-family");
    const famKey = el("span", "qr-plaque-meta-key", "FAMILY");
    const famVal = el("span", "qr-plaque-meta-val", specimen.family);
    famRow.appendChild(famKey);
    famRow.appendChild(famVal);
    identity.appendChild(famRow);
  }

  if (showCustomNote && noteText) {
    const noteBox = el("p", "qr-plaque-note", noteText);
    identity.appendChild(noteBox);
  }

  // QR Frame Block (always solid #000000 on #FFFFFF with >=12px quiet zone for 100% camera scan accuracy)
  const qrBlock = el("div", "qr-plaque-qr-zone");
  const qrFrame = el("div", "qr-plaque-qr-frame");
  const { svg: qrSvg } = createQrSvgElement(targetUrl, {
    preferredEcc: "M",
    quietZone: 4,
    fgColor: "#000000",
    bgColor: "#ffffff",
    className: "qr-plaque-qr-svg",
    ariaLabel: `QR code linking to ${specimen?.commonName || "specimen"} botanical monograph`,
  });
  qrFrame.appendChild(qrSvg);
  qrBlock.appendChild(qrFrame);

  // Clean integrated footer bar inside the card (prevents bottom URL overflow)
  const footerBar = el("footer", "qr-plaque-footer");
  const scanPrompt = el(
    "span",
    "qr-plaque-scan-caption",
    preset === "compact" ? "SCAN MONOGRAPH" : "SCAN FOR MONOGRAPH",
  );
  const urlSlugEl = el("span", "qr-plaque-url-hint", shortPath);
  urlSlugEl.title = targetUrl;
  footerBar.appendChild(scanPrompt);
  footerBar.appendChild(urlSlugEl);

  if (preset === "portrait") {
    card.appendChild(header);
    card.appendChild(identity);
    card.appendChild(qrBlock);
    card.appendChild(footerBar);
  } else {
    // Compact & Landscape use balanced 1fr auto 2-column grid + full-width footer bar
    card.appendChild(header);
    const bodyGrid = el("div", "qr-plaque-split-body");
    bodyGrid.appendChild(identity);
    bodyGrid.appendChild(qrBlock);
    card.appendChild(bodyGrid);
    card.appendChild(footerBar);
  }

  return card;
}

/**
 * Generates a standalone, self-contained XML SVG string matching the active preset & theme.
 * Used for both vector .svg download and 3x HTML5 Canvas .png export.
 */
export function buildPlaqueSvgMarkup(specimen, options) {
  const presetKey = PLAQUE_PRESETS[options?.preset] ? options.preset : "portrait";
  const preset = PLAQUE_PRESETS[presetKey];
  const isLight = options?.theme === "light";
  const showBengali = options?.showBengali !== false;
  const showFamily = options?.showFamily !== false;
  const showCustomNote = options?.showCustomNote !== false;

  const targetUrl = buildSpecimenQrUrl(specimen);
  const shortPath = buildSpecimenShortPath(specimen);
  const matrix = encodeQrMatrix(targetUrl, "M");
  const { viewBoxSize, pathData } = buildQrSvgPathData(matrix, 4);

  const W = preset.svgWidth;
  const H = preset.svgHeight;

  const palette = isLight
    ? {
        bg: "#ffffff",
        bgAccent: "#f0fdf4",
        border: "#065f46",
        borderSubtle: "#cbd5e1",
        inkPrimary: "#0f172a",
        inkSecondary: "#334155",
        inkAccent: "#047857",
        inkGold: "#b45309",
        pillBg: "#ecfdf5",
        pillBorder: "#6ee7b7",
        pillInk: "#065f46",
        noteBg: "#f8fafc",
        qrBoxFill: "#ffffff",
        qrBoxStroke: "#065f46",
      }
    : {
        bg: "#04140c",
        bgAccent: "#071f13",
        border: "#34d399",
        borderSubtle: "#14532d",
        inkPrimary: "#f3f7f4",
        inkSecondary: "#b8ccc0",
        inkAccent: "#6ee7b7",
        inkGold: "#fbbf24",
        pillBg: "#0a2e1f",
        pillBorder: "#34d399",
        pillInk: "#6ee7b7",
        noteBg: "#071f13",
        qrBoxFill: "#ffffff",
        qrBoxStroke: "#6ee7b7",
      };

  const commonName = String(specimen?.commonName || "Unknown Taxon");
  const commonNameBn = showBengali ? String(specimen?.commonNameBn || "").trim() : "";
  const scientificName = String(specimen?.scientificName || "Plantae sp.");
  const familyText = showFamily && specimen?.family ? String(specimen.family) : "";
  const biomeText = String(
    specimen?.nativeBiome || specimen?.nativeOrigin || specimen?.category || "Botanical Taxon",
  );
  const noteText = showCustomNote
    ? String(specimen?.customNote ?? options?.customNote ?? "").trim()
    : "";
  const sourceBadge =
    specimen?.sourceType === "global" ? "GLOBAL FLORA INDEX" : "CURATED ARCHIVE";

  const bnFont = "'Noto Sans Bengali', 'Hind Siliguri', 'Plus Jakarta Sans', system-ui, sans-serif";
  const renderTextLines = (lines, x, startY, lineHeight, attrs) =>
    lines
      .map(
        (line, idx) =>
          `<text x="${x}" y="${startY + idx * lineHeight}" ${attrs}>${escapeXml(line)}</text>`,
      )
      .join("");

  let bodySvg = "";

  if (presetKey === "portrait") {
    // 390 x 600 — Balanced vertical stake proportions with compact QR & clean footer
    const titleLines = wrapTextLines(commonName, 20, 2);
    const biomeLines = wrapTextLines(biomeText, 38, 1);
    const noteLines = noteText ? wrapTextLines(noteText, 38, 2) : [];

    let curY = 104;
    const biomeSvg = `<rect x="28" y="${curY - 18}" width="${W - 56}" height="24" rx="6" fill="${palette.pillBg}" stroke="${palette.pillBorder}" stroke-width="1"/>
      <text x="${W / 2}" y="${curY - 2}" text-anchor="middle" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="0.7" fill="${palette.pillInk}">${escapeXml(biomeLines[0] || "")}</text>`;
    curY += 36;

    const titleSvg = renderTextLines(
      titleLines,
      W / 2,
      curY,
      30,
      `text-anchor="middle" font-family="'Playfair Display', Georgia, serif" font-size="26" font-weight="700" fill="${palette.inkPrimary}"`,
    );
    curY += titleLines.length * 30;

    let bnSvg = "";
    if (commonNameBn) {
      bnSvg = `<text x="${W / 2}" y="${curY + 6}" text-anchor="middle" font-family="${bnFont}" font-size="17" font-weight="600" fill="${palette.inkGold}">${escapeXml(commonNameBn)}</text>`;
      curY += 30;
    }

    const sciLines = wrapTextLines(scientificName, 30, 1);
    const sciSvg = `<text x="${W / 2}" y="${curY + 4}" text-anchor="middle" font-family="'Playfair Display', Georgia, serif" font-style="italic" font-size="15.5" font-weight="600" fill="${palette.inkAccent}">${escapeXml(sciLines[0] || "")}</text>`;
    curY += 26;

    let famSvg = "";
    if (familyText) {
      const famLines = wrapTextLines(`FAMILY: ${familyText}`, 40, 1);
      famSvg = `<text x="${W / 2}" y="${curY + 2}" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="10.5" font-weight="600" fill="${palette.inkSecondary}">${escapeXml(famLines[0] || "")}</text>`;
      curY += 22;
    }

    const qrSize = 180;
    const qrPad = 12;
    const qrX = (W - qrSize) / 2;
    const qrY = Math.max(curY + 12, 272);
    const qrScale = (qrSize - qrPad * 2) / viewBoxSize;

    let noteSvg = "";
    if (noteLines.length > 0) {
      const noteY = qrY + qrSize + 24;
      noteSvg = `<rect x="28" y="${noteY - 14}" width="${W - 56}" height="${noteLines.length * 16 + 14}" rx="8" fill="${palette.noteBg}" stroke="${palette.borderSubtle}" stroke-width="1"/>` +
        renderTextLines(
          noteLines,
          W / 2,
          noteY + 2,
          16,
          `text-anchor="middle" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="11" font-weight="500" fill="${palette.inkSecondary}"`,
        );
    }

    const footerY = H - 36;
    bodySvg = `
      <circle cx="${W / 2}" cy="24" r="5.5" fill="none" stroke="${palette.border}" stroke-width="1.8"/>
      ${getInlineBrandFlowerGroup(24, 34, 0.56)}
      <text x="58" y="54" font-family="'Playfair Display', Georgia, serif" font-size="17" font-weight="700" fill="${palette.inkPrimary}"><tspan fill="${palette.inkAccent}">Plant</tspan>ipedia</text>
      <rect x="${W - 148}" y="38" width="120" height="22" rx="5" fill="${palette.pillBg}" stroke="${palette.pillBorder}" stroke-width="1"/>
      <text x="${W - 88}" y="53" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="9.5" font-weight="700" letter-spacing="0.7" fill="${palette.pillInk}">${escapeXml(sourceBadge)}</text>
      <line x1="28" y1="72" x2="${W - 28}" y2="72" stroke="${palette.borderSubtle}" stroke-width="1"/>
      ${biomeSvg}
      ${titleSvg}
      ${bnSvg}
      ${sciSvg}
      ${famSvg}
      <rect x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" rx="12" fill="#ffffff" stroke="${palette.qrBoxStroke}" stroke-width="1.6"/>
      <g transform="translate(${qrX + qrPad} ${qrY + qrPad}) scale(${qrScale})" shape-rendering="crispEdges">
        <rect x="0" y="0" width="${viewBoxSize}" height="${viewBoxSize}" fill="#ffffff"/>
        <path d="${pathData}" fill="#000000"/>
      </g>
      ${noteSvg}
      <line x1="28" y1="${footerY - 12}" x2="${W - 28}" y2="${footerY - 12}" stroke="${palette.borderSubtle}" stroke-width="1"/>
      <text x="28" y="${footerY + 6}" font-family="'JetBrains Mono', monospace" font-size="9" font-weight="700" fill="${palette.inkAccent}">SCAN MONOGRAPH</text>
      <text x="${W - 28}" y="${footerY + 6}" text-anchor="end" font-family="'JetBrains Mono', monospace" font-size="9" fill="${palette.inkSecondary}">${escapeXml(wrapTextLines(shortPath, 26, 1)[0] || "")}</text>
    `;
  } else if (presetKey === "compact") {
    // 570 x 348 — Spacious left identity + proportional compact QR on right + clean footer bar
    const qrSize = 148;
    const qrPad = 12;
    const qrX = W - 26 - qrSize;
    const qrY = 78;
    const qrScale = (qrSize - qrPad * 2) / viewBoxSize;

    const titleLines = wrapTextLines(commonName, 21, 2);
    const biomeLines = wrapTextLines(biomeText, 40, 1);
    const noteLines = noteText ? wrapTextLines(noteText, 42, 2) : [];

    let curY = 100;
    const biomeSvg = `<rect x="26" y="${curY - 16}" width="330" height="22" rx="5" fill="${palette.pillBg}" stroke="${palette.pillBorder}" stroke-width="1"/>
      <text x="36" y="${curY - 1}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="10.5" font-weight="700" fill="${palette.pillInk}">${escapeXml(biomeLines[0] || "")}</text>`;
    curY += 32;

    const titleSvg = renderTextLines(
      titleLines,
      26,
      curY,
      27,
      `font-family="'Playfair Display', Georgia, serif" font-size="23" font-weight="700" fill="${palette.inkPrimary}"`,
    );
    curY += titleLines.length * 27;

    let bnSvg = "";
    if (commonNameBn) {
      bnSvg = `<text x="26" y="${curY + 5}" font-family="${bnFont}" font-size="15.5" font-weight="600" fill="${palette.inkGold}">${escapeXml(commonNameBn)}</text>`;
      curY += 28;
    }

    const sciSvg = `<text x="26" y="${curY + 4}" font-family="'Playfair Display', Georgia, serif" font-style="italic" font-size="14" font-weight="600" fill="${palette.inkAccent}">${escapeXml(wrapTextLines(scientificName, 34, 1)[0] || "")}</text>`;
    curY += 23;

    let famSvg = "";
    if (familyText) {
      famSvg = `<text x="26" y="${curY + 2}" font-family="'JetBrains Mono', monospace" font-size="10" font-weight="600" fill="${palette.inkSecondary}">${escapeXml(wrapTextLines(`FAMILY: ${familyText}`, 42, 1)[0] || "")}</text>`;
      curY += 20;
    }

    let noteSvg = "";
    if (noteLines.length > 0) {
      const noteY = Math.min(curY + 12, H - 56);
      noteSvg = renderTextLines(
        noteLines,
        26,
        noteY,
        15,
        `font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="10.5" font-weight="500" fill="${palette.inkSecondary}"`,
      );
    }

    const footerY = H - 24;
    bodySvg = `
      ${getInlineBrandFlowerGroup(24, 24, 0.5)}
      <text x="54" y="42" font-family="'Playfair Display', Georgia, serif" font-size="15.5" font-weight="700" fill="${palette.inkPrimary}"><tspan fill="${palette.inkAccent}">Plant</tspan>ipedia</text>
      <rect x="${W - 156}" y="26" width="130" height="20" rx="5" fill="${palette.pillBg}" stroke="${palette.pillBorder}" stroke-width="1"/>
      <text x="${W - 91}" y="40" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="9" font-weight="700" letter-spacing="0.6" fill="${palette.pillInk}">${escapeXml(sourceBadge)}</text>
      <line x1="26" y1="60" x2="${W - 26}" y2="60" stroke="${palette.borderSubtle}" stroke-width="1"/>
      ${biomeSvg}
      ${titleSvg}
      ${bnSvg}
      ${sciSvg}
      ${famSvg}
      ${noteSvg}
      <rect x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" rx="10" fill="#ffffff" stroke="${palette.qrBoxStroke}" stroke-width="1.6"/>
      <g transform="translate(${qrX + qrPad} ${qrY + qrPad}) scale(${qrScale})" shape-rendering="crispEdges">
        <rect x="0" y="0" width="${viewBoxSize}" height="${viewBoxSize}" fill="#ffffff"/>
        <path d="${pathData}" fill="#000000"/>
      </g>
      <line x1="26" y1="${footerY - 15}" x2="${W - 26}" y2="${footerY - 15}" stroke="${palette.borderSubtle}" stroke-width="1"/>
      <text x="26" y="${footerY}" font-family="'JetBrains Mono', monospace" font-size="9" font-weight="700" fill="${palette.inkAccent}">SCAN FOR MONOGRAPH</text>
      <text x="${W - 26}" y="${footerY}" text-anchor="end" font-family="'JetBrains Mono', monospace" font-size="9" fill="${palette.inkSecondary}">${escapeXml(wrapTextLines(shortPath, 42, 1)[0] || "")}</text>
    `;
  } else {
    // Landscape Arboretum Board: 810 x 492 — 1fr auto proportion + integrated clean footer
    const leftW = 532;
    const qrSize = 200;
    const qrPad = 14;
    const qrX = leftW + Math.round(((W - 38 - leftW) - qrSize) / 2);
    const qrY = 110;
    const qrScale = (qrSize - qrPad * 2) / viewBoxSize;

    const titleLines = wrapTextLines(commonName, 24, 2);
    const biomeLines = wrapTextLines(biomeText, 50, 1);
    const noteLines = noteText ? wrapTextLines(noteText, 54, 2) : [];

    let curY = 124;
    const biomeSvg = `<rect x="38" y="${curY - 19}" width="460" height="26" rx="6" fill="${palette.pillBg}" stroke="${palette.pillBorder}" stroke-width="1"/>
      <text x="50" y="${curY - 2}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="11.5" font-weight="700" letter-spacing="0.6" fill="${palette.pillInk}">${escapeXml(biomeLines[0] || "")}</text>`;
    curY += 42;

    const titleSvg = renderTextLines(
      titleLines,
      38,
      curY,
      38,
      `font-family="'Playfair Display', Georgia, serif" font-size="33" font-weight="700" fill="${palette.inkPrimary}"`,
    );
    curY += titleLines.length * 38;

    let bnSvg = "";
    if (commonNameBn) {
      bnSvg = `<text x="38" y="${curY + 8}" font-family="${bnFont}" font-size="21" font-weight="600" fill="${palette.inkGold}">${escapeXml(commonNameBn)}</text>`;
      curY += 38;
    }

    const sciSvg = `<text x="38" y="${curY + 8}" font-family="'Playfair Display', Georgia, serif" font-style="italic" font-size="18.5" font-weight="600" fill="${palette.inkAccent}">${escapeXml(wrapTextLines(scientificName, 38, 1)[0] || "")}</text>`;
    curY += 32;

    let famSvg = "";
    if (familyText) {
      famSvg = `<text x="38" y="${curY + 6}" font-family="'JetBrains Mono', monospace" font-size="12" font-weight="600" fill="${palette.inkSecondary}">${escapeXml(wrapTextLines(`FAMILY: ${familyText}`, 50, 1)[0] || "")}</text>`;
      curY += 28;
    }

    let noteSvg = "";
    if (noteLines.length > 0) {
      const noteY = Math.max(curY + 16, H - 118);
      noteSvg = `<rect x="38" y="${noteY - 16}" width="460" height="${noteLines.length * 18 + 18}" rx="9" fill="${palette.noteBg}" stroke="${palette.borderSubtle}" stroke-width="1"/>` +
        renderTextLines(
          noteLines,
          52,
          noteY + 4,
          18,
          `font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="12.5" font-weight="500" fill="${palette.inkSecondary}"`,
        );
    }

    const footerY = H - 30;
    bodySvg = `
      ${getInlineBrandFlowerGroup(36, 26, 0.62)}
      <text x="74" y="48" font-family="'Playfair Display', Georgia, serif" font-size="20" font-weight="700" fill="${palette.inkPrimary}"><tspan fill="${palette.inkAccent}">Plant</tspan>ipedia</text>
      <text x="192" y="47" font-family="'JetBrains Mono', monospace" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${palette.inkSecondary}">ARBORETUM INTERPRETIVE PLAQUE</text>
      <rect x="${W - 178}" y="30" width="140" height="24" rx="6" fill="${palette.pillBg}" stroke="${palette.pillBorder}" stroke-width="1"/>
      <text x="${W - 108}" y="46" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="10" font-weight="700" letter-spacing="0.7" fill="${palette.pillInk}">${escapeXml(sourceBadge)}</text>
      <line x1="38" y1="74" x2="${W - 38}" y2="74" stroke="${palette.borderSubtle}" stroke-width="1"/>
      <line x1="${leftW}" y1="96" x2="${leftW}" y2="${footerY - 26}" stroke="${palette.borderSubtle}" stroke-width="1" stroke-dasharray="4 4"/>
      ${biomeSvg}
      ${titleSvg}
      ${bnSvg}
      ${sciSvg}
      ${famSvg}
      ${noteSvg}
      <rect x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" rx="12" fill="#ffffff" stroke="${palette.qrBoxStroke}" stroke-width="1.8"/>
      <g transform="translate(${qrX + qrPad} ${qrY + qrPad}) scale(${qrScale})" shape-rendering="crispEdges">
        <rect x="0" y="0" width="${viewBoxSize}" height="${viewBoxSize}" fill="#ffffff"/>
        <path d="${pathData}" fill="#000000"/>
      </g>
      <text x="${qrX + qrSize / 2}" y="${qrY + qrSize + 24}" text-anchor="middle" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="11.5" font-weight="700" fill="${palette.inkAccent}">Scan for 15-Chapter Monograph</text>
      <text x="${qrX + qrSize / 2}" y="${qrY + qrSize + 44}" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="10" font-weight="500" fill="${palette.inkSecondary}">Plantipedia Field Taxon Record</text>
      <line x1="38" y1="${footerY - 16}" x2="${W - 38}" y2="${footerY - 16}" stroke="${palette.borderSubtle}" stroke-width="1"/>
      <text x="38" y="${footerY + 2}" font-family="'JetBrains Mono', monospace" font-size="10" font-weight="700" fill="${palette.inkAccent}">PLANTIPEDIA VERIFIED ARCHIVE</text>
      <text x="${W - 38}" y="${footerY + 2}" text-anchor="end" font-family="'JetBrains Mono', monospace" font-size="10" fill="${palette.inkSecondary}">${escapeXml(wrapTextLines(shortPath, 48, 1)[0] || "")}</text>
    `;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="plaqueBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palette.bg}"/>
      <stop offset="100%" stop-color="${palette.bgAccent}"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${W}" height="${H}" rx="18" fill="url(#plaqueBg)"/>
  <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="14" fill="none" stroke="${palette.border}" stroke-width="2"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="10" fill="none" stroke="${palette.borderSubtle}" stroke-width="0.9"/>
  ${bodySvg}
</svg>`;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 500);
}

function buildExportFilename(specimen, options, ext) {
  const base = String(
    specimen?.slug || specimen?.query || specimen?.commonName || "plantipedia-specimen",
  )
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const preset = options?.preset || "portrait";
  const theme = options?.theme || "dark";
  return `plantipedia-qr-${base || "specimen"}-${preset}-${theme}.${ext}`;
}

export function exportPlaqueSvg(specimen, options) {
  const markup = buildPlaqueSvgMarkup(specimen, options);
  const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  triggerBlobDownload(blob, buildExportFilename(specimen, options, "svg"));
}

export async function exportPlaquePng(specimen, options) {
  const preset = PLAQUE_PRESETS[options?.preset] || PLAQUE_PRESETS.portrait;
  const markup = buildPlaqueSvgMarkup(specimen, options);
  const svgBlob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Unable to rasterize SVG plaque."));
      image.src = svgUrl;
    });

    const scale = preset.scale || 3;
    const canvas = document.createElement("canvas");
    canvas.width = preset.svgWidth * scale;
    canvas.height = preset.svgHeight * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable.");
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("PNG encoding failed."))),
        "image/png",
      );
    });
    triggerBlobDownload(pngBlob, buildExportFilename(specimen, options, "png"));
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
