(() => {
  "use strict";

  const API = "https://api.tvmaze.com";

  const grid = document.getElementById("grid");
  const statusEl = document.getElementById("status");
  const resultsCount = document.getElementById("results-count");
  const loadMoreBtn = document.getElementById("load-more");
  const genreRow = document.getElementById("genre-row");
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  const panel = document.getElementById("panel");
  const panelOverlay = document.getElementById("panel-overlay");
  const panelContent = document.getElementById("panel-content");
  const panelClose = document.getElementById("panel-close");

  const DEFAULT_TITLE = document.title;
  let lastFocusedEl = null;

  let mode = "browse"; // "browse" | "search"
  let page = 0;
  let allShows = [];        // shows loaded so far (browse mode)
  let visibleShows = [];    // what's currently rendered (after genre filter)
  let activeGenre = "";
  let loading = false;

  // ---------- helpers ----------

  function stripHtml(html) {
    if (!html) return "";
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  }

  function setStatus(msg, { retry } = {}) {
    statusEl.innerHTML = "";
    if (!msg) {
      statusEl.hidden = true;
      return;
    }
    statusEl.hidden = false;
    const text = document.createElement("div");
    text.textContent = msg;
    statusEl.appendChild(text);
    if (retry) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "status-retry";
      btn.textContent = "Try again";
      btn.addEventListener("click", retry);
      statusEl.appendChild(btn);
    }
  }

  function setResultsCount(n, label) {
    if (n == null) {
      resultsCount.hidden = true;
      return;
    }
    resultsCount.hidden = false;
    resultsCount.textContent = `${n} show${n === 1 ? "" : "s"}${label ? ` ${label}` : ""}`;
  }

  function renderSkeletons(count = 10) {
    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const card = document.createElement("div");
      card.className = "card skeleton-card";
      card.innerHTML = `
        <div class="skeleton-poster"></div>
        <div class="skeleton-line"></div>
        <div class="skeleton-line short"></div>
      `;
      frag.appendChild(card);
    }
    grid.appendChild(frag);
  }

  function showYear(show) {
    return show.premiered ? show.premiered.slice(0, 4) : "—";
  }

  // ---------- rendering ----------

  function renderGrid(shows) {
    grid.innerHTML = "";
    if (!shows.length) {
      setStatus("No shows found. Try a different search or genre.");
      setResultsCount(null);
      return;
    }
    setStatus("");
    const label = mode === "search" ? "found" : activeGenre ? "shown" : "loaded";
    setResultsCount(shows.length, label);
    const frag = document.createDocumentFragment();
    shows.forEach((show) => frag.appendChild(renderCard(show)));
    grid.appendChild(frag);
  }

  function renderCard(show) {
    const card = document.createElement("button");
    card.className = "card";
    card.type = "button";
    card.setAttribute("aria-label", `View details for ${show.name}`);

    const posterWrap = document.createElement("div");
    posterWrap.className = "poster-wrap";

    const img = show.image && (show.image.medium || show.image.original);
    if (img) {
      const imageEl = document.createElement("img");
      imageEl.src = img;
      imageEl.loading = "lazy";
      imageEl.alt = `${show.name} poster`;
      posterWrap.appendChild(imageEl);
    } else {
      const placeholder = document.createElement("div");
      placeholder.className = "poster-placeholder";
      placeholder.textContent = show.name;
      posterWrap.appendChild(placeholder);
    }

    if (show.rating && show.rating.average) {
      const badge = document.createElement("span");
      badge.className = "rating-badge";
      badge.textContent = `★ ${show.rating.average}`;
      posterWrap.appendChild(badge);
    }

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = show.name;

    const meta = document.createElement("div");
    meta.className = "card-meta";
    const network = (show.network && show.network.name) || (show.webChannel && show.webChannel.name) || "";
    meta.textContent = [network, showYear(show)].filter(Boolean).join(" · ");

    card.appendChild(posterWrap);
    card.appendChild(title);
    card.appendChild(meta);

    card.addEventListener("click", () => openPanel(show.id, card));

    return card;
  }

  function applyGenreFilter() {
    if (!activeGenre) {
      visibleShows = allShows;
    } else {
      visibleShows = allShows.filter(
        (s) => Array.isArray(s.genres) && s.genres.includes(activeGenre)
      );
    }
    renderGrid(visibleShows);
  }

  function updateGenrePills() {
    const genres = new Set();
    allShows.forEach((s) => (s.genres || []).forEach((g) => genres.add(g)));
    const sorted = Array.from(genres).sort();

    genreRow.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.className = "genre-pill" + (activeGenre === "" ? " is-active" : "");
    allBtn.textContent = "All genres";
    allBtn.dataset.genre = "";
    allBtn.addEventListener("click", () => selectGenre(""));
    genreRow.appendChild(allBtn);

    sorted.forEach((g) => {
      const btn = document.createElement("button");
      btn.className = "genre-pill" + (activeGenre === g ? " is-active" : "");
      btn.textContent = g;
      btn.dataset.genre = g;
      btn.addEventListener("click", () => selectGenre(g));
      genreRow.appendChild(btn);
    });
  }

  function selectGenre(g) {
    activeGenre = g;
    updateGenrePills();
    applyGenreFilter();
  }

  // ---------- data loading ----------

  async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return res.json();
  }

  async function loadBrowsePage() {
    if (loading) return;
    loading = true;
    loadMoreBtn.disabled = true;
    loadMoreBtn.textContent = "Loading…";
    if (allShows.length === 0) {
      renderSkeletons();
      setResultsCount(null);
    }

    try {
      const shows = await fetchJson(`${API}/shows?page=${page}`);
      allShows = allShows.concat(shows);
      page += 1;
      updateGenrePills();
      applyGenreFilter();

      // TVmaze returns an empty array past the last page
      if (!shows.length) {
        loadMoreBtn.hidden = true;
      }
    } catch (err) {
      setStatus("Couldn't load shows right now. Check your connection and try again.", {
        retry: loadBrowsePage,
      });
      if (allShows.length === 0) grid.innerHTML = "";
      console.error(err);
    } finally {
      loading = false;
      loadMoreBtn.disabled = false;
      loadMoreBtn.textContent = "Show more shows";
    }
  }

  async function runSearch(query) {
    mode = "search";
    loadMoreBtn.hidden = true;
    genreRow.hidden = true;
    setResultsCount(null);
    renderSkeletons(8);
    document.title = `“${query}” — ${DEFAULT_TITLE}`;

    try {
      const results = await fetchJson(`${API}/search/shows?q=${encodeURIComponent(query)}`);
      const shows = results.map((r) => r.show);
      visibleShows = shows;
      renderGrid(shows);
    } catch (err) {
      setStatus("Search failed. Check your connection and try again.", {
        retry: () => runSearch(query),
      });
      grid.innerHTML = "";
      console.error(err);
    }
  }

  function backToBrowse() {
    mode = "browse";
    genreRow.hidden = false;
    loadMoreBtn.hidden = false;
    searchInput.value = "";
    document.title = DEFAULT_TITLE;
    applyGenreFilter();
  }

  // ---------- detail panel ----------

  async function openPanel(id, triggerEl) {
    lastFocusedEl = triggerEl || document.activeElement;
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    panelOverlay.hidden = false;
    requestAnimationFrame(() => panelOverlay.classList.add("is-open"));
    document.body.style.overflow = "hidden";
    panelContent.innerHTML = `<div class="panel-loading">Loading show details…</div>`;
    panelClose.focus();

    try {
      const [show, episodes] = await Promise.all([
        fetchJson(`${API}/shows/${id}`),
        fetchJson(`${API}/shows/${id}/episodes`).catch(() => []),
      ]);
      renderPanel(show, episodes);
      document.title = `${show.name} — ${DEFAULT_TITLE}`;
    } catch (err) {
      panelContent.innerHTML = `<div class="panel-error">Couldn't load this show. Please try again.</div>`;
      console.error(err);
    }
  }

  function closePanel() {
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    panelOverlay.classList.remove("is-open");
    document.body.style.overflow = "";
    document.title = mode === "search" && searchInput.value.trim()
      ? `“${searchInput.value.trim()}” — ${DEFAULT_TITLE}`
      : DEFAULT_TITLE;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
    setTimeout(() => {
      if (!panel.classList.contains("is-open")) panelOverlay.hidden = true;
    }, 260);
  }

  function trapFocus(e) {
    if (e.key !== "Tab" || !panel.classList.contains("is-open")) return;
    const focusables = panel.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function renderPanel(show, episodes) {
    panelContent.innerHTML = "";

    const hero = document.createElement("div");
    hero.className = "panel-hero";

    const posterBox = document.createElement("div");
    posterBox.className = "panel-poster";
    const img = show.image && (show.image.original || show.image.medium);
    if (img) {
      const imageEl = document.createElement("img");
      imageEl.src = img;
      imageEl.alt = `${show.name} poster`;
      posterBox.appendChild(imageEl);
    }

    const heroText = document.createElement("div");
    const title = document.createElement("div");
    title.className = "panel-title";
    title.textContent = show.name;

    const badgeRow = document.createElement("div");
    badgeRow.className = "badge-row";

    const addBadge = (text, gold) => {
      if (!text) return;
      const b = document.createElement("span");
      b.className = "badge" + (gold ? " gold" : "");
      b.textContent = text;
      badgeRow.appendChild(b);
    };

    if (show.rating && show.rating.average) addBadge(`★ ${show.rating.average}`, true);
    addBadge(show.status);
    addBadge(show.premiered ? show.premiered.slice(0, 4) : "");
    addBadge((show.network && show.network.name) || (show.webChannel && show.webChannel.name));
    addBadge(show.runtime ? `${show.runtime} min` : "");
    (show.genres || []).forEach((g) => addBadge(g));

    heroText.appendChild(title);
    heroText.appendChild(badgeRow);
    hero.appendChild(posterBox);
    hero.appendChild(heroText);

    const summary = document.createElement("div");
    summary.className = "panel-summary";
    summary.innerHTML = show.summary || "<p>No summary available.</p>";

    panelContent.appendChild(hero);
    panelContent.appendChild(summary);

    if (show.officialSite || show.url) {
      const link = document.createElement("a");
      link.href = show.officialSite || show.url;
      link.target = "_blank";
      link.rel = "noopener";
      link.className = "external-link";
      link.textContent = show.officialSite ? "Visit official site →" : "View on TVmaze →";
      panelContent.appendChild(link);
    }

    if (episodes && episodes.length) {
      const seasonTitle = document.createElement("div");
      seasonTitle.className = "panel-section-title";
      seasonTitle.textContent = "Episodes";
      panelContent.appendChild(seasonTitle);

      const bySeason = new Map();
      episodes.forEach((ep) => {
        const s = ep.season || 0;
        if (!bySeason.has(s)) bySeason.set(s, []);
        bySeason.get(s).push(ep);
      });

      Array.from(bySeason.keys())
        .sort((a, b) => a - b)
        .forEach((seasonNum, idx) => {
          const eps = bySeason.get(seasonNum);
          const toggle = document.createElement("button");
          toggle.className = "season-toggle";
          toggle.type = "button";
          toggle.innerHTML = `<span>Season ${seasonNum}</span><span>${eps.length} episodes</span>`;

          const list = document.createElement("div");
          list.className = "season-episodes";
          list.hidden = idx !== 0;

          eps.forEach((ep) => {
            const row = document.createElement("div");
            row.className = "episode-row";
            row.innerHTML = `
              <span class="episode-num">E${String(ep.number).padStart(2, "0")}</span>
              <span>
                <div class="episode-name">${ep.name}</div>
                <div class="episode-air">${ep.airdate || ""}</div>
              </span>
            `;
            list.appendChild(row);
          });

          toggle.addEventListener("click", () => {
            list.hidden = !list.hidden;
          });

          panelContent.appendChild(toggle);
          panelContent.appendChild(list);
        });
    }
  }

  // ---------- events ----------

  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (q) {
      runSearch(q);
    } else {
      backToBrowse();
    }
  });

  searchInput.addEventListener("input", () => {
    if (!searchInput.value.trim() && mode === "search") backToBrowse();
  });

  loadMoreBtn.addEventListener("click", loadBrowsePage);
  panelClose.addEventListener("click", closePanel);
  panelOverlay.addEventListener("click", closePanel);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePanel();
    trapFocus(e);
  });
  document.querySelector(".wordmark").addEventListener("click", (e) => {
    e.preventDefault();
    backToBrowse();
  });

  // ---------- init ----------

  loadBrowsePage();
})();
