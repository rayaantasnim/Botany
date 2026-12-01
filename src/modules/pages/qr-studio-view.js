/**
 * Garden QR Tag Studio Controller (/qr-studio/)
 * - Dual-Source Specimen Selector: 50 curated local monographs + 6-Source Global Botanical Server
 * - Live Waterproof Nameplate Previewer (Portrait Stake, Compact Herbarium, Landscape Arboretum)
 * - Theme Switcher ("Signature Emerald Dark" / "High-Contrast Field White") + field visibility toggles
 * - Batch Queue (up to 12 specimens) + Standalone SVG / 3x High-Res PNG Export + A4 Cut-Line Batch Print Engine
 */

import { buildImageElement, createEl, createSearchIconSvg } from "../utils/templates.js";
import { resolveRootPath } from "../../core/bootstrap/router.js";
import { applyPageSeo } from "../utils/seo.js";
import { fetchDataset, fetchSpeciesMonograph } from "../../engines/global-server/api.js";
import {
  fetchFromGlobalBotanicalServer,
  getCachedGlobalMonograph,
  normalizeGlobalQuery,
  runGlobalServerTelemetry,
} from "../../engines/global-server/global-botanical-server.js";
import {
  searchSpeciesFuzzy,
  setHighlightedContent,
} from "../../engines/search/fuzzy-matcher.js";
import { fetchGlobalFuzzySuggestions } from "../../engines/search/global-fuzzy.js";
import { detectLanguage, normalizeLangCode } from "../utils/translator.js";
import { getSavedSlugs } from "../utils/herbarium.js";
import {
  PLAQUE_PRESETS,
  PLAQUE_THEMES,
  buildSpecimenQrUrl,
  createPlaqueDomElement,
  exportPlaquePng,
  exportPlaqueSvg,
} from "../../engines/qr/plaque-renderer.js";

const MAX_BATCH_QUEUE = 12;

function buildLocalSpecimenRecord(sp, monograph = null) {
  const nativeOrigin = monograph?.overview?.nativeOrigin || "";
  const growthForm = monograph?.overview?.growthForm || "";
  const category = sp.category || monograph?.category || "Botanical Taxon";
  const nativeBiome = nativeOrigin || sp.taxonomicDomain || category;
  return {
    key: `local:${sp.slug.toLowerCase()}`,
    sourceType: "local",
    slug: sp.slug.toLowerCase(),
    query: "",
    lang: "en",
    commonName: sp.commonName,
    commonNameBn: sp.commonNameBn || "",
    scientificName: sp.scientificName,
    family: sp.family || monograph?.overview?.family || "",
    familyBn: sp.familyBn || "",
    category,
    nativeOrigin,
    growthForm,
    nativeBiome,
    thumbnailUrl: sp.thumbnailUrl || monograph?.heroImage?.url || "",
  };
}

function buildGlobalSpecimenRecord(monograph, query, lang = "en") {
  const cleanQuery = normalizeGlobalQuery(query || monograph.query || monograph.scientificName || monograph.commonName);
  const nativeOrigin = monograph?.overview?.nativeOrigin || "";
  const biomeGuild = monograph?.overview?.biomeGuild || "";
  return {
    key: `global:${cleanQuery.toLowerCase()}:${lang}`,
    sourceType: "global",
    slug: "",
    query: cleanQuery,
    lang: normalizeLangCode(lang, cleanQuery),
    commonName: monograph.commonName || cleanQuery,
    commonNameBn: monograph.commonNameBn || "",
    scientificName: monograph.scientificName || cleanQuery,
    family: monograph?.overview?.family || "",
    familyBn: monograph?.familyBn || "",
    category: monograph.category || "Global Flora",
    nativeOrigin,
    nativeBiome: nativeOrigin || biomeGuild || monograph.category || "Global Flora Index",
    thumbnailUrl: monograph?.heroImage?.url || "",
  };
}

export function renderQrStudio(mountEl, { speciesIndex = [] } = {}) {
  if (!mountEl) return;

  try {
    applyPageSeo({
      title: "Garden QR Tag Studio — Waterproof Botanical Nameplates | Plantipedia v3.2",
      description:
        "Design and print waterproof SVG/PNG botanical QR plaques and A4 batch sheets for Plantipedia's 50 curated 15-chapter monographs and 1,600,000+ Global Botanical Server taxa.",
      canonicalFile: "qr-studio/",
      ogImage: "https://inaturalist-open-data.s3.amazonaws.com/photos/605472344/original.jpg",
      twitterImage: "https://static.inaturalist.org/photos/64585749/large.jpeg",
    });
  } catch {
    // Non-blocking SEO update
  }

  let list = [];
  let speciesBySlug = new Map();

  const studioState = {
    activeSpecimen: null,
    preset: "portrait",
    theme: "dark",
    showBengali: true,
    showFamily: true,
    showCustomNote: true,
    customNote: "Block A · Conservatory Specimen",
    batchQueue: [],
    statusToast: "",
    isExportingPng: false,
  };

  let statusTimer = null;
  let globalFuzzyTimer = null;
  let globalFuzzyController = null;
  let globalFuzzySeq = 0;
  let isInlineFetching = false;
  let activeOptionIdx = -1;

  // Root Layout
  const shell = createEl("div", "qr-studio-shell");
  const container = createEl("div", "section-container qr-studio-container");

  // Breadcrumb
  const breadcrumbNav = createEl("nav", "breadcrumb-bar qr-studio-chrome");
  breadcrumbNav.setAttribute("aria-label", "Breadcrumb");
  const breadcrumbOl = createEl("ol", "breadcrumb-list");
  const liHome = createEl("li", "breadcrumb-item");
  const homeA = createEl("a", "breadcrumb-link", "Home");
  homeA.href = resolveRootPath("./");
  liHome.appendChild(homeA);
  const liSep = createEl("li", "breadcrumb-sep", "/");
  liSep.setAttribute("aria-hidden", "true");
  const liCurr = createEl("li", "breadcrumb-item");
  liCurr.appendChild(createEl("span", "breadcrumb-current", "Garden QR Tag Studio"));
  breadcrumbOl.appendChild(liHome);
  breadcrumbOl.appendChild(liSep);
  breadcrumbOl.appendChild(liCurr);
  breadcrumbNav.appendChild(breadcrumbOl);
  container.appendChild(breadcrumbNav);

  // Studio Hero Banner
  const heroHeader = createEl("header", "qr-studio-hero glass-panel qr-studio-chrome");
  const heroText = createEl("div", "qr-studio-hero-copy");
  heroText.appendChild(
    createEl("span", "section-eyebrow", "ARBORETUM & HERBARIUM LABELING WORKSPACE"),
  );
  const heroTitle = createEl("h1", "qr-studio-title", "Garden QR Tag Studio");
  heroText.appendChild(heroTitle);
  heroText.appendChild(
    createEl(
      "p",
      "qr-studio-subtitle",
      "Compose waterproof botanical nameplates linked directly to Plantipedia's 50 curated 15-chapter monographs or 1,600,000+ Global Botanical Server taxa. Export crisp vector SVG, 3× high-resolution PNG, or print cut-line-guided A4 batch sheets.",
    ),
  );
  heroHeader.appendChild(heroText);

  const heroMetaBadges = createEl("div", "qr-studio-hero-badges");
  heroMetaBadges.appendChild(createEl("span", "qr-hero-pill", "QR ECC Level M · UTF-8"));
  heroMetaBadges.appendChild(createEl("span", "qr-hero-pill", "3 Plaque Presets · SVG & 3× PNG"));
  heroMetaBadges.appendChild(createEl("span", "qr-hero-pill", "A4 Batch Cut-Line Grid (Max 12)"));
  heroHeader.appendChild(heroMetaBadges);
  container.appendChild(heroHeader);

  // Main Two-Column Workbench
  const workbench = createEl("div", "qr-studio-workbench qr-studio-chrome");

  // LEFT COLUMN: Specimen Selector, Customization & Batch Queue
  const controlsCol = createEl("div", "qr-studio-controls-col");

  // 1. Dual-Source Specimen Selector Card
  const selectorCard = createEl("section", "qr-studio-panel qr-studio-panel--selector glass-panel");
  selectorCard.setAttribute("aria-label", "Dual-Source Specimen Selector");

  const selectorHead = createEl("div", "qr-panel-header");
  selectorHead.appendChild(createEl("span", "qr-panel-step", "01 · SPECIMEN SOURCE"));
  selectorHead.appendChild(createEl("h2", "qr-panel-title", "Dual-Source Specimen Selector"));
  selectorCard.appendChild(selectorHead);

  const searchWrap = createEl("div", "qr-search-wrap");
  const searchRow = createEl("div", "qr-search-row");
  const inputBox = createEl("div", "qr-search-input-box");
  inputBox.appendChild(createSearchIconSvg(17, "qr-search-icon"));

  const searchInput = document.createElement("input");
  searchInput.type = "text";
  searchInput.id = "qr-specimen-search";
  searchInput.className = "qr-search-input";
  searchInput.placeholder = "Search 50 curated or 1.6M+ global taxa (Common or Latin binomial)...";
  searchInput.autocomplete = "off";
  searchInput.spellcheck = false;
  searchInput.setAttribute("role", "combobox");
  searchInput.setAttribute("aria-autocomplete", "list");
  searchInput.setAttribute("aria-expanded", "false");
  searchInput.setAttribute("aria-controls", "qr-autocomplete-menu");
  searchInput.setAttribute("aria-label", "Search plant specimen for QR plaque");

  const clearBtn = createEl("button", "qr-search-clear-btn", "×");
  clearBtn.type = "button";
  clearBtn.setAttribute("aria-label", "Clear specimen search");
  clearBtn.hidden = true;

  inputBox.appendChild(searchInput);
  inputBox.appendChild(clearBtn);

  const globalQueryBtn = createEl("button", "qr-global-query-btn", "Query Global Server");
  globalQueryBtn.type = "button";
  globalQueryBtn.id = "qr-global-search-submit";
  globalQueryBtn.setAttribute(
    "aria-label",
    "Search worldwide taxa from the Global Botanical Server",
  );
  globalQueryBtn.addEventListener("click", () => {
    triggerGlobalSpecimenFetch(searchInput.value);
  });

  searchRow.appendChild(inputBox);
  searchRow.appendChild(globalQueryBtn);
  searchWrap.appendChild(searchRow);

  const menu = createEl("div", "qr-autocomplete-menu");
  menu.id = "qr-autocomplete-menu";
  menu.hidden = true;
  menu.setAttribute("role", "listbox");

  const listBox = createEl("div", "qr-autocomplete-list");
  const globalFooter = createEl("div", "qr-autocomplete-global-footer");
  globalFooter.hidden = true;
  const globalFetchBtn = createEl("button", "qr-dropdown-global-btn", "");
  globalFetchBtn.type = "button";
  globalFetchBtn.setAttribute("role", "option");
  globalFooter.appendChild(globalFetchBtn);

  menu.appendChild(listBox);
  menu.appendChild(globalFooter);
  searchWrap.appendChild(menu);
  selectorCard.appendChild(searchWrap);

  const telemetrySlot = createEl("div", "qr-global-telemetry-slot");
  telemetrySlot.hidden = true;
  selectorCard.appendChild(telemetrySlot);

  const selectorNotice = createEl("div", "qr-selector-notice");
  selectorNotice.hidden = true;
  selectorNotice.setAttribute("role", "status");
  selectorCard.appendChild(selectorNotice);

  // Optional My Herbarium Batch Loader (only shown when user has saved specimens)
  const herbariumRow = createEl("div", "qr-herbarium-row");
  herbariumRow.hidden = true;
  const herbariumBtnSlot = createEl("div", "qr-herbarium-slot");
  herbariumRow.appendChild(herbariumBtnSlot);
  selectorCard.appendChild(herbariumRow);

  // Active Selection Summary + Add to Batch Queue Action
  const activeSummary = createEl("div", "qr-active-summary");
  activeSummary.hidden = true;
  selectorCard.appendChild(activeSummary);

  controlsCol.appendChild(selectorCard);

  // 2. Customization Controls Card
  const customCard = createEl("section", "qr-studio-panel qr-studio-panel--design glass-panel");
  customCard.setAttribute("aria-label", "Plaque Customization Controls");
  const customHead = createEl("div", "qr-panel-header");
  customHead.appendChild(createEl("span", "qr-panel-step", "02 · PLAQUE DESIGN"));
  customHead.appendChild(createEl("h2", "qr-panel-title", "Size, Theme & Field Controls"));
  customCard.appendChild(customHead);

  // Format Preset Selector
  const presetGroup = createEl("div", "qr-control-group");
  presetGroup.appendChild(createEl("span", "qr-control-label", "Tag Size / Format Preset"));
  const presetGrid = createEl("div", "qr-preset-grid");
  const presetButtons = new Map();

  Object.values(PLAQUE_PRESETS).forEach((p) => {
    const btn = createEl("button", "qr-preset-btn");
    btn.type = "button";
    btn.dataset.preset = p.id;
    btn.appendChild(createEl("span", "qr-preset-name", p.label));
    btn.appendChild(createEl("span", "qr-preset-dims", p.dimensionsLabel));
    btn.addEventListener("click", () => {
      studioState.preset = p.id;
      syncControlStates();
      renderActivePreview();
      renderPrintSheet();
    });
    presetButtons.set(p.id, btn);
    presetGrid.appendChild(btn);
  });
  presetGroup.appendChild(presetGrid);
  customCard.appendChild(presetGroup);

  // Theme Toggle
  const themeGroup = createEl("div", "qr-control-group");
  themeGroup.appendChild(createEl("span", "qr-control-label", "Surface Theme"));
  const themeGrid = createEl("div", "qr-theme-grid");
  const themeButtons = new Map();

  Object.values(PLAQUE_THEMES).forEach((t) => {
    const btn = createEl("button", "qr-theme-btn");
    btn.type = "button";
    btn.dataset.theme = t.id;
    const swatch = createEl("span", `qr-theme-swatch is-${t.id}`);
    swatch.setAttribute("aria-hidden", "true");
    const textWrap = createEl("span", "qr-theme-text");
    textWrap.appendChild(createEl("span", "qr-theme-name", t.label));
    textWrap.appendChild(
      createEl(
        "span",
        "qr-theme-sub",
        t.id === "dark" ? "Screen & Acrylic Print" : "Ink-Saving Paper / Aluminum Etch",
      ),
    );
    btn.appendChild(swatch);
    btn.appendChild(textWrap);
    btn.addEventListener("click", () => {
      studioState.theme = t.id;
      syncControlStates();
      renderActivePreview();
      renderPrintSheet();
    });
    themeButtons.set(t.id, btn);
    themeGrid.appendChild(btn);
  });
  themeGroup.appendChild(themeGrid);
  customCard.appendChild(themeGroup);

  // Field Visibility Switches
  const toggleGroup = createEl("div", "qr-control-group");
  toggleGroup.appendChild(createEl("span", "qr-control-label", "Visible Plaque Fields"));
  const switchesList = createEl("div", "qr-switches-list");

  function buildToggleSwitch(id, labelText, checked, onChange) {
    const row = createEl("label", "qr-switch-row");
    row.setAttribute("for", id);
    const labelSpan = createEl("span", "qr-switch-label", labelText);
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = id;
    input.className = "qr-switch-input";
    input.checked = checked;
    input.addEventListener("change", () => onChange(input.checked));
    const track = createEl("span", "qr-switch-track");
    track.setAttribute("aria-hidden", "true");
    row.appendChild(labelSpan);
    row.appendChild(input);
    row.appendChild(track);
    return { row, input };
  }

  const bnSwitch = buildToggleSwitch(
    "qr-toggle-bengali",
    "Show Bengali Name",
    studioState.showBengali,
    (val) => {
      studioState.showBengali = val;
      renderActivePreview();
      renderPrintSheet();
    },
  );
  const famSwitch = buildToggleSwitch(
    "qr-toggle-family",
    "Show Family Clade",
    studioState.showFamily,
    (val) => {
      studioState.showFamily = val;
      renderActivePreview();
      renderPrintSheet();
    },
  );
  const noteSwitch = buildToggleSwitch(
    "qr-toggle-note",
    "Show Custom Garden / Accession Note",
    studioState.showCustomNote,
    (val) => {
      studioState.showCustomNote = val;
      noteInput.disabled = !val;
      renderActivePreview();
      renderPrintSheet();
    },
  );

  switchesList.appendChild(bnSwitch.row);
  switchesList.appendChild(famSwitch.row);
  switchesList.appendChild(noteSwitch.row);
  toggleGroup.appendChild(switchesList);
  customCard.appendChild(toggleGroup);

  // Custom Garden Note Input
  const noteGroup = createEl("div", "qr-control-group");
  const noteLabel = createEl("label", "qr-control-label", "Garden / Accession Note Text");
  noteLabel.setAttribute("for", "qr-custom-note-input");
  const noteInput = document.createElement("input");
  noteInput.type = "text";
  noteInput.id = "qr-custom-note-input";
  noteInput.className = "qr-note-input";
  noteInput.maxLength = 76;
  noteInput.value = studioState.customNote;
  noteInput.placeholder = "e.g., Block B · Arboretum Row 04 · Acc. #2026";
  noteInput.addEventListener("input", () => {
    studioState.customNote = noteInput.value;
    if (studioState.activeSpecimen) {
      studioState.activeSpecimen.customNote = noteInput.value;
    }
    renderActivePreview();
  });
  noteGroup.appendChild(noteLabel);
  noteGroup.appendChild(noteInput);
  customCard.appendChild(noteGroup);

  controlsCol.appendChild(customCard);

  // 3. Batch Print Queue Card (up to 12)
  const queueCard = createEl("section", "qr-studio-panel qr-studio-panel--queue glass-panel");
  queueCard.setAttribute("aria-label", "A4 Batch Print Queue");
  const queueHead = createEl("div", "qr-panel-header qr-queue-header-row");
  const queueHeadLeft = createEl("div");
  queueHeadLeft.appendChild(createEl("span", "qr-panel-step", "03 · A4 PRINT SHEET"));
  const queueTitle = createEl("h2", "qr-panel-title", "Batch Queue (0 / 12)");
  queueHeadLeft.appendChild(queueTitle);
  queueHead.appendChild(queueHeadLeft);

  const clearQueueBtn = createEl("button", "qr-queue-clear-btn", "Clear All");
  clearQueueBtn.type = "button";
  clearQueueBtn.hidden = true;
  clearQueueBtn.addEventListener("click", () => {
    studioState.batchQueue = [];
    renderBatchQueue();
    renderPrintSheet();
    showStatus("Batch print queue cleared.");
  });
  queueHead.appendChild(clearQueueBtn);
  queueCard.appendChild(queueHead);

  const queueListEl = createEl("div", "qr-queue-list");
  queueCard.appendChild(queueListEl);

  const batchPrintBtn = createEl(
    "button",
    "qr-action-btn qr-action-btn--primary qr-batch-print-btn",
    "Print A4 Batch Sheet",
  );
  batchPrintBtn.type = "button";
  batchPrintBtn.addEventListener("click", () => {
    renderPrintSheet();
    requestAnimationFrame(() => {
      window.print();
    });
  });
  queueCard.appendChild(batchPrintBtn);

  controlsCol.appendChild(queueCard);
  workbench.appendChild(controlsCol);

  // RIGHT COLUMN: Live Waterproof Nameplate Previewer & Export Actions
  const previewCol = createEl("div", "qr-studio-preview-col");
  const previewCard = createEl("section", "qr-studio-panel glass-panel qr-preview-stage-card");
  previewCard.setAttribute("aria-label", "Live Waterproof Nameplate Previewer");

  const previewTopBar = createEl("div", "qr-preview-topbar");
  const previewTitleWrap = createEl("div");
  previewTitleWrap.appendChild(createEl("span", "qr-panel-step", "LIVE WATERPROOF PREVIEW"));
  const previewPresetReadout = createEl("h2", "qr-panel-title", PLAQUE_PRESETS.portrait.label);
  previewTitleWrap.appendChild(previewPresetReadout);
  previewTopBar.appendChild(previewTitleWrap);

  const previewMetaPills = createEl("div", "qr-preview-meta-pills");
  const dimPill = createEl("span", "qr-meta-pill", PLAQUE_PRESETS.portrait.dimensionsLabel);
  const eccPill = createEl("span", "qr-meta-pill", "QR ECC Level M");
  previewMetaPills.appendChild(dimPill);
  previewMetaPills.appendChild(eccPill);
  previewTopBar.appendChild(previewMetaPills);
  previewCard.appendChild(previewTopBar);

  const previewCanvasStage = createEl("div", "qr-preview-canvas-stage");
  const previewMount = createEl("div", "qr-preview-plaque-mount");
  previewCanvasStage.appendChild(previewMount);
  previewCard.appendChild(previewCanvasStage);

  // Target URL verification bar
  const urlBar = createEl("div", "qr-url-verify-bar");
  urlBar.hidden = true;
  const urlLabel = createEl("span", "qr-url-verify-label", "Encoded Destination URL");
  const urlValueRow = createEl("div", "qr-url-verify-row");
  const urlCode = createEl("code", "qr-url-verify-code", "");
  const openTargetLink = createEl("a", "qr-url-open-link", "Open Monograph ↗");
  openTargetLink.target = "_blank";
  openTargetLink.rel = "noopener noreferrer";
  urlValueRow.appendChild(urlCode);
  urlValueRow.appendChild(openTargetLink);
  urlBar.appendChild(urlLabel);
  urlBar.appendChild(urlValueRow);
  previewCard.appendChild(urlBar);

  // Export Buttons Bar
  const exportActions = createEl("div", "qr-export-actions");

  const downloadSvgBtn = createEl(
    "button",
    "qr-action-btn qr-action-btn--emerald",
    "Download SVG",
  );
  downloadSvgBtn.type = "button";
  downloadSvgBtn.disabled = true;
  downloadSvgBtn.addEventListener("click", () => {
    if (!studioState.activeSpecimen) return;
    try {
      exportPlaqueSvg(studioState.activeSpecimen, getPlaqueOptions());
      showStatus("Vector SVG nameplate downloaded.");
    } catch (err) {
      showStatus(err?.message || "Failed to generate SVG export.", true);
    }
  });

  const downloadPngBtn = createEl(
    "button",
    "qr-action-btn qr-action-btn--secondary",
    "Download PNG",
  );
  downloadPngBtn.type = "button";
  downloadPngBtn.disabled = true;
  downloadPngBtn.addEventListener("click", async () => {
    if (!studioState.activeSpecimen || studioState.isExportingPng) return;
    studioState.isExportingPng = true;
    downloadPngBtn.classList.add("is-busy");
    downloadPngBtn.disabled = true;
    downloadPngBtn.textContent = "Rendering PNG…";
    try {
      await exportPlaquePng(studioState.activeSpecimen, getPlaqueOptions());
      showStatus("High-resolution 3× PNG nameplate downloaded.");
    } catch (err) {
      showStatus(err?.message || "Failed to render high-res PNG.", true);
    } finally {
      studioState.isExportingPng = false;
      downloadPngBtn.classList.remove("is-busy");
      downloadPngBtn.textContent = "Download PNG";
      syncActionButtonsState();
    }
  });

  const printSingleOrBatchBtn = createEl(
    "button",
    "qr-action-btn qr-action-btn--gold",
    "Print A4 Sheet",
  );
  printSingleOrBatchBtn.type = "button";
  printSingleOrBatchBtn.disabled = true;
  printSingleOrBatchBtn.addEventListener("click", () => {
    if (!studioState.activeSpecimen && studioState.batchQueue.length === 0) return;
    renderPrintSheet();
    requestAnimationFrame(() => {
      window.print();
    });
  });

  exportActions.appendChild(downloadSvgBtn);
  exportActions.appendChild(downloadPngBtn);
  exportActions.appendChild(printSingleOrBatchBtn);
  previewCard.appendChild(exportActions);

  const toastBar = createEl("div", "qr-status-toast");
  toastBar.hidden = true;
  toastBar.setAttribute("role", "status");
  previewCard.appendChild(toastBar);

  previewCol.appendChild(previewCard);
  workbench.appendChild(previewCol);
  container.appendChild(workbench);

  // PRINT-ONLY A4 BATCH SHEET CONTAINER (hidden on screen; formatted exclusively for @media print)
  const printSheetWrap = createEl("section", "qr-print-sheet-section");
  printSheetWrap.id = "qrBatchPrintSheet";
  printSheetWrap.setAttribute("aria-hidden", "true");

  const printDocHeader = createEl("div", "qr-a4-print-header");
  printDocHeader.appendChild(
    createEl("span", "qr-a4-print-title", "Plantipedia Garden QR Tag Studio — A4 Botanical Plaque Sheet"),
  );
  const printDocMeta = createEl("span", "qr-a4-print-meta", "");
  printDocHeader.appendChild(printDocMeta);
  printSheetWrap.appendChild(printDocHeader);

  const printGrid = createEl("div", "qr-a4-grid");
  printSheetWrap.appendChild(printGrid);
  container.appendChild(printSheetWrap);

  shell.appendChild(container);
  mountEl.replaceChildren(shell);

  window.addEventListener("beforeprint", () => {
    renderPrintSheet();
  });

  // ---------------- Helper Functions ----------------

  function getPlaqueOptions() {
    return {
      preset: studioState.preset,
      theme: studioState.theme,
      showBengali: studioState.showBengali,
      showFamily: studioState.showFamily,
      showCustomNote: studioState.showCustomNote,
      customNote: studioState.customNote,
    };
  }

  function showStatus(msg, isError = false) {
    if (statusTimer) clearTimeout(statusTimer);
    toastBar.textContent = msg;
    toastBar.className = isError ? "qr-status-toast is-error" : "qr-status-toast";
    toastBar.hidden = false;
    statusTimer = setTimeout(() => {
      toastBar.hidden = true;
    }, 3800);
  }

  function refreshHerbariumLoader() {
    herbariumBtnSlot.replaceChildren();
    const savedSlugs = getSavedSlugs().filter((s) => speciesBySlug.has(s));
    herbariumRow.hidden = savedSlugs.length === 0;
    if (savedSlugs.length > 0) {
      const loadHerbBtn = createEl(
        "button",
        "qr-quick-chip is-herbarium-chip",
        `Load My Herbarium (${savedSlugs.length}) to Queue`,
      );
      loadHerbBtn.type = "button";
      loadHerbBtn.addEventListener("click", () => {
        let added = 0;
        for (const slug of savedSlugs) {
          if (studioState.batchQueue.length >= MAX_BATCH_QUEUE) break;
          const sp = speciesBySlug.get(slug);
          if (!sp) continue;
          const rec = buildLocalSpecimenRecord(sp);
          if (!studioState.batchQueue.some((q) => q.key === rec.key)) {
            studioState.batchQueue.push({
              ...rec,
              customNote: studioState.customNote,
            });
            added += 1;
            enrichLocalSpecimen(rec);
          }
        }
        if (added > 0) {
          showStatus(`Added ${added} specimen(s) from My Herbarium to Batch Queue.`);
          renderBatchQueue();
          renderPrintSheet();
        } else {
          showStatus("Herbarium specimens are already in the Batch Queue (or queue is full).");
        }
      });
      herbariumBtnSlot.appendChild(loadHerbBtn);
    }
  }

  function hydrateSpeciesCatalog(rawSpecies) {
    list = Array.isArray(rawSpecies) ? rawSpecies.slice() : [];
    list.sort((a, b) => a.commonName.localeCompare(b.commonName));
    speciesBySlug = new Map(list.map((s) => [s.slug.toLowerCase(), s]));
    refreshHerbariumLoader();
  }

  function syncActionButtonsState() {
    const hasSpecimen = Boolean(studioState.activeSpecimen);
    const hasPrintable = hasSpecimen || studioState.batchQueue.length > 0;
    downloadSvgBtn.disabled = !hasSpecimen;
    downloadPngBtn.disabled = !hasSpecimen || studioState.isExportingPng;
    printSingleOrBatchBtn.disabled = !hasPrintable;
    batchPrintBtn.disabled = !hasPrintable;
  }

  function syncControlStates() {
    presetButtons.forEach((btn, key) => {
      const active = key === studioState.preset;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    themeButtons.forEach((btn, key) => {
      const active = key === studioState.theme;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    const presetMeta = PLAQUE_PRESETS[studioState.preset] || PLAQUE_PRESETS.portrait;
    previewPresetReadout.textContent = presetMeta.label;
    dimPill.textContent = presetMeta.dimensionsLabel;
    syncActionButtonsState();
  }

  function renderActiveSummary() {
    activeSummary.replaceChildren();
    const sp = studioState.activeSpecimen;
    if (!sp) {
      activeSummary.hidden = true;
      return;
    }
    activeSummary.hidden = false;

    const info = createEl("div", "qr-active-info");
    if (sp.thumbnailUrl) {
      const thumb = buildImageElement(sp.thumbnailUrl, sp.commonName, sp.commonName);
      thumb.className = "qr-active-thumb";
      info.appendChild(thumb);
    }

    const text = createEl("div", "qr-active-text");
    const badgeRow = createEl("div", "qr-active-badges");
    badgeRow.appendChild(
      createEl(
        "span",
        sp.sourceType === "global" ? "compare-badge compare-badge--global" : "compare-badge compare-badge--curated",
        sp.sourceType === "global" ? "GLOBAL BOTANICAL SERVER" : "CURATED MONOGRAPH",
      ),
    );
    text.appendChild(badgeRow);

    const titleLine = createEl(
      "div",
      "qr-active-name",
      sp.commonName,
    );
    text.appendChild(titleLine);

    const sciLine = createEl("div", "qr-active-sci");
    const em = document.createElement("em");
    em.textContent = sp.scientificName;
    sciLine.appendChild(em);
    if (sp.family) {
      sciLine.appendChild(document.createTextNode(` · ${sp.family}`));
    }
    text.appendChild(sciLine);
    info.appendChild(text);
    activeSummary.appendChild(info);

    const alreadyQueued = studioState.batchQueue.some((item) => item.key === sp.key);
    const queueFull = studioState.batchQueue.length >= MAX_BATCH_QUEUE;

    const addBtn = createEl(
      "button",
      "qr-add-queue-btn",
      alreadyQueued
        ? "✓ In Batch Queue"
        : queueFull
          ? `Queue Full (${MAX_BATCH_QUEUE}/${MAX_BATCH_QUEUE})`
          : `+ Add to Batch Queue (${studioState.batchQueue.length}/${MAX_BATCH_QUEUE})`,
    );
    addBtn.type = "button";
    addBtn.disabled = alreadyQueued || queueFull;
    addBtn.addEventListener("click", () => {
      addSpecimenToQueue(sp);
    });
    activeSummary.appendChild(addBtn);
  }

  function createPreviewEmptyState() {
    const emptyWrap = createEl("div", "qr-preview-empty-state");
    const emblemBox = createEl("div", "qr-preview-empty-emblem");
    emblemBox.setAttribute("aria-hidden", "true");

    const SVG_NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    svg.setAttribute("width", "54");
    svg.setAttribute("height", "54");
    svg.setAttribute("fill", "none");

    const ring = document.createElementNS(SVG_NS, "circle");
    ring.setAttribute("cx", "32");
    ring.setAttribute("cy", "32");
    ring.setAttribute("r", "28");
    ring.setAttribute("stroke", "currentColor");
    ring.setAttribute("stroke-width", "1.3");
    ring.setAttribute("stroke-dasharray", "3 3");
    ring.setAttribute("opacity", "0.45");
    svg.appendChild(ring);

    const leafLeft = document.createElementNS(SVG_NS, "path");
    leafLeft.setAttribute("d", "M32 45 C20 44 13 33 16 23 C24 25 30 33 32 45 Z");
    leafLeft.setAttribute("stroke", "currentColor");
    leafLeft.setAttribute("stroke-width", "1.6");
    leafLeft.setAttribute("fill", "rgba(16, 185, 129, 0.14)");
    svg.appendChild(leafLeft);

    const leafRight = document.createElementNS(SVG_NS, "path");
    leafRight.setAttribute("d", "M32 45 C44 44 51 33 48 23 C40 25 34 33 32 45 Z");
    leafRight.setAttribute("stroke", "currentColor");
    leafRight.setAttribute("stroke-width", "1.6");
    leafRight.setAttribute("fill", "rgba(52, 211, 153, 0.18)");
    svg.appendChild(leafRight);

    const crownPetal = document.createElementNS(SVG_NS, "path");
    crownPetal.setAttribute("d", "M32 39 C25 28 26 16 32 12 C38 16 39 28 32 39 Z");
    crownPetal.setAttribute("stroke", "currentColor");
    crownPetal.setAttribute("stroke-width", "1.6");
    crownPetal.setAttribute("fill", "rgba(110, 231, 183, 0.18)");
    svg.appendChild(crownPetal);

    const stem = document.createElementNS(SVG_NS, "path");
    stem.setAttribute("d", "M32 23 L32 49");
    stem.setAttribute("stroke", "currentColor");
    stem.setAttribute("stroke-width", "1.5");
    stem.setAttribute("stroke-linecap", "round");
    svg.appendChild(stem);

    emblemBox.appendChild(svg);
    emptyWrap.appendChild(emblemBox);

    emptyWrap.appendChild(createEl("span", "qr-preview-empty-eyebrow", "READY TO COMPOSE"));
    emptyWrap.appendChild(createEl("h3", "qr-preview-empty-title", "No Specimen Selected"));
    emptyWrap.appendChild(
      createEl(
        "p",
        "qr-preview-empty-copy",
        "Search and select any local or global specimen on the left to generate its waterproof QR plaque.",
      ),
    );
    return emptyWrap;
  }

  function renderActivePreview() {
    previewMount.replaceChildren();
    const sp = studioState.activeSpecimen;
    if (!sp) {
      previewMount.appendChild(createPreviewEmptyState());
      urlBar.hidden = true;
      urlCode.textContent = "";
      openTargetLink.removeAttribute("href");
      syncActionButtonsState();
      return;
    }

    urlBar.hidden = false;
    const plaqueNode = createPlaqueDomElement(sp, getPlaqueOptions());
    previewMount.appendChild(plaqueNode);

    const fullUrl = buildSpecimenQrUrl(sp);
    urlCode.textContent = fullUrl;
    openTargetLink.href = fullUrl;
    syncActionButtonsState();
  }

  function renderBatchQueue() {
    const count = studioState.batchQueue.length;
    queueTitle.textContent = `Batch Queue (${count} / ${MAX_BATCH_QUEUE})`;
    clearQueueBtn.hidden = count === 0;
    queueListEl.replaceChildren();

    if (count === 0) {
      queueListEl.appendChild(
        createEl(
          "p",
          "qr-queue-empty",
          "No tags queued yet. Select any local or global specimen and click “+ Add to Batch Queue” (up to 12 tags per A4 print job). Printing with an empty queue outputs the active preview tag.",
        ),
      );
      batchPrintBtn.textContent = "Print Active Tag on A4";
      renderActiveSummary();
      syncActionButtonsState();
      return;
    }

    batchPrintBtn.textContent = `Print A4 Batch Sheet (${count} Tag${count > 1 ? "s" : ""})`;

    studioState.batchQueue.forEach((item, idx) => {
      const row = createEl("div", "qr-queue-item");
      const num = createEl("span", "qr-queue-idx", String(idx + 1).padStart(2, "0"));
      row.appendChild(num);

      const meta = createEl("div", "qr-queue-item-meta");
      const name = createEl(
        "span",
        "qr-queue-item-name",
        item.commonName,
      );
      const sub = createEl(
        "span",
        "qr-queue-item-sci",
        `${item.scientificName}${item.sourceType === "global" ? " · Global Server" : ""}`,
      );
      meta.appendChild(name);
      meta.appendChild(sub);
      row.appendChild(meta);

      const focusBtn = createEl("button", "qr-queue-focus-btn", "Preview");
      focusBtn.type = "button";
      focusBtn.addEventListener("click", () => {
        studioState.activeSpecimen = { ...item };
        syncControlStates();
        renderActiveSummary();
        renderActivePreview();
      });

      const removeBtn = createEl("button", "qr-queue-remove-btn", "✕");
      removeBtn.type = "button";
      removeBtn.setAttribute("aria-label", `Remove ${item.commonName} from batch queue`);
      removeBtn.addEventListener("click", () => {
        studioState.batchQueue.splice(idx, 1);
        renderBatchQueue();
        renderPrintSheet();
      });

      row.appendChild(focusBtn);
      row.appendChild(removeBtn);
      queueListEl.appendChild(row);
    });

    renderActiveSummary();
    syncActionButtonsState();
  }

  function renderPrintSheet() {
    const items =
      studioState.batchQueue.length > 0
        ? studioState.batchQueue
        : studioState.activeSpecimen
          ? [studioState.activeSpecimen]
          : [];

    const opts = getPlaqueOptions();
    const presetMeta = PLAQUE_PRESETS[opts.preset] || PLAQUE_PRESETS.portrait;
    printGrid.className = `qr-a4-grid is-preset-${opts.preset} is-theme-${opts.theme}`;
    printDocMeta.textContent = `${items.length} Tag${items.length === 1 ? "" : "s"} · ${presetMeta.label} (${presetMeta.dimensionsLabel})`;

    printGrid.replaceChildren();
    items.forEach((item) => {
      const cell = createEl("div", "qr-a4-cut-cell");
      const plaque = createPlaqueDomElement(item, opts, { isPrintBatch: true });
      cell.appendChild(plaque);
      printGrid.appendChild(cell);
    });
  }

  async function enrichLocalSpecimen(record) {
    if (!record || record.sourceType !== "local" || !record.slug) return;
    try {
      const monograph = await fetchSpeciesMonograph(record.slug);
      const nativeOrigin = monograph?.overview?.nativeOrigin || "";
      if (!nativeOrigin) return;
      record.nativeOrigin = nativeOrigin;
      record.nativeBiome = nativeOrigin;

      if (studioState.activeSpecimen?.key === record.key) {
        studioState.activeSpecimen.nativeOrigin = nativeOrigin;
        studioState.activeSpecimen.nativeBiome = nativeOrigin;
        renderActivePreview();
      }
      const queued = studioState.batchQueue.find((q) => q.key === record.key);
      if (queued) {
        queued.nativeOrigin = nativeOrigin;
        queued.nativeBiome = nativeOrigin;
        renderPrintSheet();
      }
    } catch {
      // Non-blocking enrichment; species-index metadata remains visible
    }
  }

  function selectLocalSpecimen(sp) {
    if (!sp) return;
    closeMenu();
    selectorNotice.hidden = true;
    const record = buildLocalSpecimenRecord(sp);
    record.customNote = studioState.customNote;
    studioState.activeSpecimen = record;
    searchInput.value = sp.commonName;
    clearBtn.hidden = false;
    syncControlStates();
    renderActiveSummary();
    renderActivePreview();
    if (studioState.batchQueue.length === 0) {
      renderPrintSheet();
    }
    enrichLocalSpecimen(record);
  }

  function addSpecimenToQueue(sp) {
    if (!sp) return;
    if (studioState.batchQueue.length >= MAX_BATCH_QUEUE) {
      showStatus(`Maximum of ${MAX_BATCH_QUEUE} tags allowed per A4 batch sheet.`, true);
      return;
    }
    if (studioState.batchQueue.some((item) => item.key === sp.key)) {
      showStatus(`${sp.commonName} is already in your Batch Queue.`);
      return;
    }
    studioState.batchQueue.push({
      ...sp,
      customNote: studioState.customNote,
    });
    renderBatchQueue();
    renderPrintSheet();
    showStatus(`Added ${sp.commonName} to A4 Batch Queue (${studioState.batchQueue.length}/${MAX_BATCH_QUEUE}).`);
  }

  // ---------------- Dual-Source Search & Global Server Fetch ----------------

  function cancelGlobalFuzzy() {
    if (globalFuzzyTimer) {
      clearTimeout(globalFuzzyTimer);
      globalFuzzyTimer = null;
    }
    if (globalFuzzyController) {
      globalFuzzyController.abort();
      globalFuzzyController = null;
    }
  }

  function closeMenu() {
    cancelGlobalFuzzy();
    globalFuzzySeq += 1;
    activeOptionIdx = -1;
    menu.hidden = true;
    searchInput.setAttribute("aria-expanded", "false");
  }

  function setKeyboardOptionFocus(nextIndex) {
    const options = Array.from(menu.querySelectorAll('[role="option"]'));
    if (options.length === 0) {
      activeOptionIdx = -1;
      return;
    }
    options.forEach((el) => el.classList.remove("is-keyboard-active"));
    if (nextIndex < 0) {
      activeOptionIdx = options.length - 1;
    } else if (nextIndex >= options.length) {
      activeOptionIdx = 0;
    } else {
      activeOptionIdx = nextIndex;
    }
    const target = options[activeOptionIdx];
    if (target) {
      target.classList.add("is-keyboard-active");
      target.scrollIntoView({ block: "nearest" });
    }
  }

  async function triggerGlobalSpecimenFetch(rawQuery) {
    if (isInlineFetching) return;
    const query = normalizeGlobalQuery(rawQuery ?? searchInput.value);
    if (query.length < 2) {
      selectorNotice.textContent =
        "Please enter at least 2 characters (Common name or Latin binomial) to query the Global Botanical Server.";
      selectorNotice.hidden = false;
      return;
    }

    const targetLang = detectLanguage(query);
    closeMenu();
    selectorNotice.hidden = true;

    const cached = getCachedGlobalMonograph(query, targetLang);
    if (cached) {
      const rec = buildGlobalSpecimenRecord(cached, query, targetLang);
      rec.customNote = studioState.customNote;
      studioState.activeSpecimen = rec;
      searchInput.value = rec.commonName;
      clearBtn.hidden = false;
      syncControlStates();
      renderActiveSummary();
      renderActivePreview();
      if (studioState.batchQueue.length === 0) renderPrintSheet();
      return;
    }

    isInlineFetching = true;
    telemetrySlot.hidden = false;
    telemetrySlot.replaceChildren();

    const outcome = await runGlobalServerTelemetry({
      container: telemetrySlot,
      queryLabel: query,
      compact: true,
      work: ({ signal, onRetry }) =>
        fetchFromGlobalBotanicalServer(query, { signal, onRetry, targetLang }),
      onAbort: () => {
        telemetrySlot.replaceChildren();
        telemetrySlot.hidden = true;
      },
    });

    isInlineFetching = false;
    telemetrySlot.replaceChildren();
    telemetrySlot.hidden = true;

    if (outcome.aborted) return;

    const res = outcome.result;
    if (res?.ok && res.monograph) {
      const rec = buildGlobalSpecimenRecord(res.monograph, query, targetLang);
      rec.customNote = studioState.customNote;
      studioState.activeSpecimen = rec;
      searchInput.value = rec.commonName;
      clearBtn.hidden = false;
      syncControlStates();
      renderActiveSummary();
      renderActivePreview();
      if (studioState.batchQueue.length === 0) renderPrintSheet();
      showStatus(`Loaded "${rec.commonName}" from Global Botanical Server.`);
      return;
    }

    const reason = res?.reason || "invalid";
    selectorNotice.textContent =
      reason === "network"
        ? `Unable to reach the Global Botanical Server for "${query}". Please check connectivity and try again.`
        : `"${query}" did not match a verified botanical taxon in the Global Flora Index. Try a Latin binomial or pick from the ${list.length} curated species.`;
    selectorNotice.hidden = false;
  }

  let currentMatches = [];

  function populateAutocomplete(trimmed, globalSuggestions = [], isCheckingGlobal = false) {
    listBox.replaceChildren();
    activeOptionIdx = -1;
    const hasGlobal = Array.isArray(globalSuggestions) && globalSuggestions.length > 0;

    if (!trimmed && currentMatches.length > 0) {
      listBox.appendChild(
        createEl(
          "div",
          "qr-autocomplete-catalog-header",
          `All ${currentMatches.length} Curated Species`,
        ),
      );
    }

    if (currentMatches.length === 0 && !hasGlobal) {
      listBox.appendChild(
        createEl("div", "qr-autocomplete-empty", `No curated archive species matched "${trimmed}".`),
      );
    } else {
      currentMatches.forEach((entry) => {
        const sp = entry?.item || entry;
        const isFuzzy = Boolean(entry?.isFuzzy);
        const btn = createEl(
          "button",
          isFuzzy ? "qr-autocomplete-option is-fuzzy-match" : "qr-autocomplete-option",
        );
        btn.type = "button";
        btn.setAttribute("role", "option");

        const thumb = buildImageElement(
          sp.thumbnailUrl,
          sp.imageAlt || sp.commonName,
          sp.commonName,
        );
        thumb.className = "qr-autocomplete-thumb";
        btn.appendChild(thumb);

        const textCol = createEl("div", "qr-autocomplete-text");
        const titleRow = createEl("div", "qr-option-title-row");
        const displayLabel = sp.commonName;
        const commonEl = createEl("span", "qr-option-common");
        setHighlightedContent(commonEl, displayLabel, trimmed);
        titleRow.appendChild(commonEl);
        if (isFuzzy) {
          titleRow.appendChild(createEl("span", "fuzzy-match-badge", "Fuzzy Match"));
        }
        textCol.appendChild(titleRow);

        const sciSub = sp.family ? `${sp.scientificName} · ${sp.family}` : sp.scientificName;
        const sciEl = createEl("span", "qr-option-sci");
        setHighlightedContent(sciEl, sciSub, trimmed);
        textCol.appendChild(sciEl);
        btn.appendChild(textCol);

        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          selectLocalSpecimen(sp);
        });

        listBox.appendChild(btn);
      });
    }

    if (trimmed.length >= 3 && currentMatches.length < 3) {
      if (hasGlobal) {
        listBox.appendChild(
          createEl("div", "nav-suggestion-global-header", "Global Flora Index · Worldwide Matches"),
        );
        globalSuggestions.slice(0, 3).forEach((item) => {
          const targetQuery = item.scientificName || item.commonName;
          const gBtn = createEl("button", "qr-autocomplete-option is-global-fuzzy-option");
          gBtn.type = "button";
          gBtn.setAttribute("role", "option");

          const gIcon = createEl("span", "nav-suggestion-global-icon", "G");
          gIcon.setAttribute("aria-hidden", "true");
          gBtn.appendChild(gIcon);

          const textCol = createEl("div", "qr-autocomplete-text");
          const titleRow = createEl("div", "qr-option-title-row");
          const commonEl = createEl("span", "qr-option-common");
          setHighlightedContent(commonEl, item.commonName || targetQuery, trimmed);
          titleRow.appendChild(commonEl);
          titleRow.appendChild(createEl("span", "global-fuzzy-badge", "GLOBAL FLORA"));
          textCol.appendChild(titleRow);

          const sciSub =
            item.family && item.family !== "Plantae"
              ? `${item.scientificName} · ${item.family}`
              : item.scientificName;
          const sciEl = createEl("span", "qr-option-sci");
          setHighlightedContent(sciEl, sciSub, trimmed);
          textCol.appendChild(sciEl);
          gBtn.appendChild(textCol);

          gBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerGlobalSpecimenFetch(targetQuery);
          });
          listBox.appendChild(gBtn);
        });
      } else if (isCheckingGlobal) {
        listBox.appendChild(
          createEl("div", "nav-suggestion-global-loading", "Querying Global Flora Index fuzzy taxa..."),
        );
      }
    }
  }

  function renderAutocomplete(rawQuery, { openAllWhenEmpty = false } = {}) {
    const trimmed = String(rawQuery || "").trim().replace(/\s+/g, " ");
    clearBtn.hidden = searchInput.value.length === 0;
    cancelGlobalFuzzy();
    globalFuzzySeq += 1;
    const seq = globalFuzzySeq;

    if (trimmed.length < 1) {
      if (!openAllWhenEmpty || list.length === 0) {
        currentMatches = [];
        closeMenu();
        return;
      }
      currentMatches = list.map((item) => ({ item, isFuzzy: false }));
      globalFooter.hidden = true;
      populateAutocomplete("", [], false);
      menu.hidden = false;
      searchInput.setAttribute("aria-expanded", "true");
      return;
    }

    currentMatches = searchSpeciesFuzzy(list, trimmed, { limit: list.length });
    const shouldFetchGlobal = trimmed.length >= 3 && currentMatches.length < 3;
    populateAutocomplete(trimmed, [], shouldFetchGlobal);

    if (trimmed.length >= 2) {
      globalFetchBtn.textContent = `Query Global Botanical Server · "${trimmed}"`;
      globalFooter.hidden = false;
    } else {
      globalFooter.hidden = true;
    }

    menu.hidden = false;
    searchInput.setAttribute("aria-expanded", "true");

    if (shouldFetchGlobal) {
      globalFuzzyTimer = setTimeout(async () => {
        if (seq !== globalFuzzySeq || menu.hidden) return;
        const controller = new AbortController();
        globalFuzzyController = controller;
        try {
          const res = await fetchGlobalFuzzySuggestions(trimmed, {
            signal: controller.signal,
            limit: 3,
          });
          if (controller.signal.aborted || seq !== globalFuzzySeq || menu.hidden) return;
          const items = Array.isArray(res?.suggestions) ? res.suggestions : [];
          populateAutocomplete(trimmed, items, false);
        } catch {
          if (seq === globalFuzzySeq && !menu.hidden) {
            populateAutocomplete(trimmed, [], false);
          }
        }
      }, 320);
    }
  }

  searchInput.addEventListener("focus", () => {
    const trimmed = searchInput.value.trim();
    if (trimmed.length === 0) {
      renderAutocomplete("", { openAllWhenEmpty: true });
    } else if (menu.hidden) {
      renderAutocomplete(trimmed);
    }
  });

  searchInput.addEventListener("input", () => {
    selectorNotice.hidden = true;
    renderAutocomplete(searchInput.value, { openAllWhenEmpty: true });
  });

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeMenu();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (menu.hidden) {
        renderAutocomplete(searchInput.value, { openAllWhenEmpty: true });
      }
      setKeyboardOptionFocus(activeOptionIdx + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!menu.hidden) {
        setKeyboardOptionFocus(activeOptionIdx - 1);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const options = Array.from(menu.querySelectorAll('[role="option"]'));
      if (!menu.hidden && activeOptionIdx >= 0 && options[activeOptionIdx]) {
        options[activeOptionIdx].click();
        return;
      }
      const trimmed = searchInput.value.trim().replace(/\s+/g, " ");
      if (currentMatches.length >= 1) {
        selectLocalSpecimen(currentMatches[0]?.item || currentMatches[0]);
      } else if (trimmed.length >= 2) {
        triggerGlobalSpecimenFetch(trimmed);
      }
    }
  });

  globalFetchBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    triggerGlobalSpecimenFetch(searchInput.value);
  });

  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearBtn.hidden = true;
    selectorNotice.hidden = true;
    searchInput.focus();
    renderAutocomplete("", { openAllWhenEmpty: true });
  });

  document.addEventListener("click", (e) => {
    if (!searchWrap.contains(e.target)) {
      closeMenu();
    }
  });

  // ---------------- Initial Hydration & URL Pre-Selection ----------------
  hydrateSpeciesCatalog(speciesIndex);

  const params = new URLSearchParams(window.location.search);
  const paramSlug = String(params.get("species") || params.get("id") || "").trim().toLowerCase();
  const paramGlobalQ = normalizeGlobalQuery(params.get("q") || params.get("taxon") || "");

  syncControlStates();
  renderActiveSummary();
  renderActivePreview();
  renderBatchQueue();
  renderPrintSheet();

  if (paramSlug && speciesBySlug.has(paramSlug)) {
    selectLocalSpecimen(speciesBySlug.get(paramSlug));
  } else if (paramGlobalQ) {
    searchInput.value = paramGlobalQ;
    triggerGlobalSpecimenFetch(paramGlobalQ);
  } else if (list.length === 0) {
    // Defensive fallback if router bootstrapped without speciesIndex
    fetchDataset("speciesIndex")
      .then((payload) => {
        if (Array.isArray(payload?.species) && payload.species.length > 0) {
          hydrateSpeciesCatalog(payload.species);
          if (paramSlug && speciesBySlug.has(paramSlug) && !studioState.activeSpecimen) {
            selectLocalSpecimen(speciesBySlug.get(paramSlug));
          } else {
            syncControlStates();
          }
        }
      })
      .catch(() => {
        // Non-blocking fallback
      });
  }
}
