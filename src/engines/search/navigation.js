/**
 * Shared live species autocomplete interactions for Home Hero search.
 * (Navbar & Mobile search are bound independently by js/components/navbar-compiler.js.)
 */

import { getSpeciesIndex } from "../../core/bootstrap/state.js";
import { resolveRootPath } from "../../core/bootstrap/router.js";
import {
  renderRecentSearchesSection,
  renderSearchSuggestionNodes,
} from "../../modules/utils/templates.js";
import { bindGlobalImageFallbackHandler } from "../../core/compilers/navbar-compiler.js";
import { recordRecentSearch, searchSpeciesFuzzy } from "./fuzzy-matcher.js";

const BENGALI_SCRIPT_RE = /[\u0980-\u09FF]/;

function recordSelectionFromLink(linkEl) {
  if (!linkEl) return;
  const slug = linkEl.dataset.speciesSlug || "";
  const nameEn = linkEl.dataset.nameEn || "";
  const nameBn = linkEl.dataset.nameBn || "";
  const scientificName = linkEl.dataset.sci || "";
  const sourceType = linkEl.dataset.sourceType === "global" ? "global" : "local";
  const url = linkEl.dataset.appUrl || "";
  recordRecentSearch({
    id: slug,
    nameEn,
    nameBn,
    scientificName,
    sourceType,
    url,
  });
}

function bindLiveSpeciesSearch(config) {
  const form = document.getElementById(config.formId);
  const input = document.getElementById(config.inputId);
  const clearBtn = document.getElementById(config.clearId);
  const suggestionsEl = document.getElementById(config.suggestionsId);

  if (!form || !input || !suggestionsEl) return;
  if (form.dataset.searchBound === "true") return;
  form.dataset.searchBound = "true";

  let activeIndex = -1;
  let currentMatches = [];

  function hideSuggestions() {
    suggestionsEl.hidden = true;
    suggestionsEl.replaceChildren();
    activeIndex = -1;
  }

  function renderSuggestions(query) {
    const q = query.trim();
    if (clearBtn) clearBtn.hidden = q.length === 0;

    if (!q) {
      currentMatches = [];
      activeIndex = -1;
      const shown = renderRecentSearchesSection(suggestionsEl, {
        speciesIndex: getSpeciesIndex(),
        itemVariant: config.itemVariant || "home",
        resolveHref: resolveRootPath,
        onClear: hideSuggestions,
        onSelect: (item) => recordRecentSearch(item),
      });
      if (!shown) {
        hideSuggestions();
      }
      return;
    }

    const indexList = getSpeciesIndex();
    currentMatches = searchSpeciesFuzzy(indexList, q, {
      limit: config.maxResults || 7,
    });

    activeIndex = -1;
    renderSearchSuggestionNodes(
      suggestionsEl,
      currentMatches,
      q,
      config.itemVariant || "home",
    );
  }

  function getOptionItems() {
    return Array.from(suggestionsEl.querySelectorAll('a[role="option"]'));
  }

  function syncActiveSuggestion() {
    const items = getOptionItems();
    items.forEach((el, idx) => {
      el.classList.toggle("is-active", idx === activeIndex);
    });
    if (activeIndex >= 0 && items[activeIndex]) {
      items[activeIndex].scrollIntoView({ block: "nearest" });
    }
  }

  function navigateToSpecies(plantOrSlug) {
    const plant =
      typeof plantOrSlug === "object" && plantOrSlug !== null
        ? plantOrSlug
        : { slug: plantOrSlug };
    const slug = String(plant.slug || "").trim();
    const appUrl = `./plant/?species=${encodeURIComponent(slug)}`;
    recordRecentSearch({
      id: slug,
      nameEn: plant.commonName || "",
      nameBn: plant.commonNameBn || plant.bengaliName || "",
      scientificName: plant.scientificName || "",
      sourceType: "local",
      url: appUrl,
    });
    window.location.href = resolveRootPath(appUrl);
  }

  input.addEventListener("input", () => {
    renderSuggestions(input.value);
  });

  input.addEventListener("focus", () => {
    renderSuggestions(input.value);
  });

  suggestionsEl.addEventListener("click", (e) => {
    const optionEl = e.target.closest('a[role="option"]');
    if (optionEl) {
      recordSelectionFromLink(optionEl);
    }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      hideSuggestions();
      input.blur();
      return;
    }
    const optionItems = getOptionItems();
    if (suggestionsEl.hidden || optionItems.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % optionItems.length;
      syncActiveSuggestion();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIndex =
        (activeIndex - 1 + optionItems.length) % optionItems.length;
      syncActiveSuggestion();
    } else if (
      e.key === "Enter" &&
      activeIndex >= 0 &&
      optionItems[activeIndex]
    ) {
      e.preventDefault();
      recordSelectionFromLink(optionItems[activeIndex]);
      window.location.href = optionItems[activeIndex].href;
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      input.value = "";
      clearBtn.hidden = true;
      input.focus();
      renderSuggestions("");
    });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const optionItems = getOptionItems();
    if (activeIndex >= 0 && optionItems[activeIndex]) {
      recordSelectionFromLink(optionItems[activeIndex]);
      window.location.href = optionItems[activeIndex].href;
      return;
    }
    const q = input.value.trim();
    if (!q && config.emptySubmitToDirectory) {
      window.location.href = resolveRootPath("./species/");
      return;
    }
    const matches = searchSpeciesFuzzy(getSpeciesIndex(), q, { limit: 5 });
    if (matches.length === 1) {
      navigateToSpecies(matches[0].item);
      return;
    }
    if (q) {
      const appUrl = `./species/?q=${encodeURIComponent(q)}`;
      recordRecentSearch({
        id: q.toLowerCase(),
        nameEn: BENGALI_SCRIPT_RE.test(q) ? "" : q,
        nameBn: BENGALI_SCRIPT_RE.test(q) ? q : "",
        scientificName: "",
        sourceType: "global",
        url: appUrl,
      });
      window.location.href = resolveRootPath(appUrl);
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(config.wrapSelector)) {
      hideSuggestions();
    }
  });
}

export function initNavigationInteractions() {
  bindGlobalImageFallbackHandler();

  bindLiveSpeciesSearch({
    formId: "homeSearchForm",
    inputId: "homeSearchInput",
    clearId: "homeSearchClear",
    suggestionsId: "homeSuggestions",
    wrapSelector: ".home-search-shell",
    itemVariant: "home",
    maxResults: 7,
    emptySubmitToDirectory: true,
  });
}
