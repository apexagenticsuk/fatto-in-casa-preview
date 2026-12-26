(function () {
  "use strict";
  var store = window.FICStore;
  var state = store.loadDraft();
  var publishedSnapshot = JSON.stringify(store.loadPublished() || store.DEFAULT_CONTENT);
  var history = [JSON.stringify(state)];
  var historyIndex = 0;
  var selected = { target: "hero-text", id: "" };
  var photoSlot = { kind: "hero", id: "" };
  var typingTimer = null;
  var typingOpen = false;
  var frame = document.getElementById("site-frame");
  var pendingDelete = null;

  function $(id) { return document.getElementById(id); }
  function clone(v) { return store.clone(v); }

  function toast(message, actionLabel, action) {
    var el = $("toast");
    el.hidden = false;
    el.textContent = "";
    var span = document.createElement("span");
    span.textContent = message;
    el.appendChild(span);
    if (actionLabel) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = actionLabel;
      btn.addEventListener("click", function () { el.hidden = true; action(); });
      el.appendChild(btn);
    }
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.hidden = true; }, actionLabel ? 6000 : 4200);
  }

  function dirty() {
    return JSON.stringify(state) !== publishedSnapshot;
  }

  function refreshChrome() {
    $("dirty-dot").hidden = !dirty();
    $("undo-btn").disabled = historyIndex <= 0;
    $("redo-btn").disabled = historyIndex >= history.length - 1;
    var status = state.weeklyStatus || "open";
    var labels = { open: "Open", soldout: "Sold Out", holiday: "On Holiday" };
    $("status-pill-label").textContent = labels[status] || "Open";
    var dot = $("status-dot");
    dot.className = "status-dot" + (status === "soldout" ? " is-soldout" : status === "holiday" ? " is-holiday" : "");
  }

  function pushHistory() {
    var snap = JSON.stringify(state);
    if (history[historyIndex] === snap) return;
    history = history.slice(0, historyIndex + 1);
    history.push(snap);
    if (history.length > 41) history.shift();
    historyIndex = history.length - 1;
    store.saveDraft(state);
    refreshChrome();
  }

  function commitSoon() {
    store.saveDraft(state);
    refreshChrome();
    if (!typingOpen) {
      typingOpen = true;
    }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(function () {
      typingOpen = false;
      pushHistory();
    }, 500);
  }

  function commitNow() {
    clearTimeout(typingTimer);
    typingOpen = false;
    pushHistory();
    syncFrame();
    renderPanels();
  }

  function restore(index) {
    historyIndex = index;
    state = JSON.parse(history[historyIndex]);
    store.saveDraft(state);
    syncFrame();
    renderPanels();
    refreshChrome();
  }

  function undo() {
    if (typingOpen) { clearTimeout(typingTimer); typingOpen = false; pushHistory(); }
    if (historyIndex <= 0) return;
    restore(historyIndex - 1);
  }
  function redo() {
    if (historyIndex >= history.length - 1) return;
    restore(historyIndex + 1);
  }

  function syncFrame() {
    if (!frame.contentWindow) return;
    frame.contentWindow.postMessage({ type: "fic-apply", content: state }, location.origin);
  }

  function scrollFrame(id, selector) {
    if (!frame.contentWindow) return;
    frame.contentWindow.postMessage({ type: "fic-scroll", id: id || "", selector: selector || "" }, location.origin);
  }

  function openSheet() {
    $("inspector").classList.add("is-open");
    $("dock-panel").classList.add("is-active");
    $("dock-page").classList.remove("is-active");
  }
  function closeSheet() {
    $("inspector").classList.remove("is-open");
    $("dock-page").classList.add("is-active");
    $("dock-panel").classList.remove("is-active");
  }

  function showTab(name) {
    ["edit", "menu", "photos", "weekly"].forEach(function (tab) {
      var btn = $("tab-" + tab);
      var panel = $("panel-" + tab);
      var on = tab === name;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      panel.hidden = !on;
    });
  }

  function field(label, value, onInput, opts) {
    opts = opts || {};
    var wrap = document.createElement("div");
    wrap.className = "field";
    var lab = document.createElement("label");
    lab.textContent = label;
    var input = document.createElement(opts.multiline ? "textarea" : "input");
    if (!opts.multiline) input.type = opts.type || "text";
    input.value = value == null ? "" : value;
    var id = "f-" + Math.random().toString(36).slice(2, 8);
    input.id = id;
    lab.htmlFor = id;
    input.addEventListener("input", function () {
      onInput(input.value);
      syncFrame();
      commitSoon();
      if (count) count.textContent = input.value.length + " characters";
    });
    wrap.appendChild(lab);
    wrap.appendChild(input);
    var count = null;
    if (opts.count) {
      count = document.createElement("p");
      count.className = "hint";
      count.textContent = String(value || "").length + " characters";
      wrap.appendChild(count);
    }
    if (opts.hint) {
      var hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = opts.hint;
      wrap.appendChild(hint);
    }
    return wrap;
  }

  function dishById(id) {
    return state.dishes.filter(function (d) { return d.id === id; })[0];
  }

  function statusControl(dish) {
    var wrap = document.createElement("div");
    wrap.className = "field";
    var lab = document.createElement("p");
    lab.className = "field-label";
    lab.textContent = "This week";
    wrap.appendChild(lab);
    var row = document.createElement("div");
    row.className = "choice-row";
    [["available", "Available"], ["soldout", "Sold Out"], ["hidden", "Hidden"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "choice" + (dish.status === pair[0] ? " is-active" : "");
      b.textContent = pair[1];
      b.addEventListener("click", function () {
        dish.status = pair[0];
        commitNow();
      });
      row.appendChild(b);
    });
    wrap.appendChild(row);
    return wrap;
  }

  function categoryControl(dish) {
    var wrap = document.createElement("div");
    wrap.className = "field";
    var lab = document.createElement("p");
    lab.textContent = "Category";
    lab.style.fontWeight = "700";
    lab.style.color = "#185035";
    wrap.appendChild(lab);
    var row = document.createElement("div");
    row.className = "choice-row";
    [["savoury", "Savoury"], ["focaccia", "Focaccia"], ["dolci", "Dolci"], ["celebration", "Celebration"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "choice" + (dish.cat === pair[0] ? " is-active" : "");
      b.textContent = pair[1];
      b.addEventListener("click", function () {
        dish.cat = pair[0];
        dish.featured = pair[0] === "celebration";
        commitNow();
      });
      row.appendChild(b);
    });
    wrap.appendChild(row);
    return wrap;
  }

  function photoCard(kind, id) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "photo-card-btn";
    btn.textContent = "Change Photo & Crop";
    btn.addEventListener("click", function () {
      photoSlot = { kind: kind, id: id || "" };
      showTab("photos");
      renderPhotos();
      openSheet();
    });
    return btn;
  }

  function renderEdit() {
    var panel = $("panel-edit");
    panel.textContent = "";
    var t = selected.target;
    if (t === "announce") {
      panel.appendChild(field("Top banner", state.announceStrip, function (v) { state.announceStrip = v; }, { multiline: true, count: true }));
    } else if (t === "hero-text") {
      panel.appendChild(field("Headline", state.hero.title, function (v) { state.hero.title = v; }, { count: true }));
      panel.appendChild(field("Introduction", state.hero.lead, function (v) { state.hero.lead = v; }, { multiline: true, count: true }));
    } else if (t === "hero-photo") {
      var p = document.createElement("p");
      p.textContent = "Hero photo";
      panel.appendChild(p);
      panel.appendChild(photoCard("hero"));
    } else if (t === "menu-heading") {
      panel.appendChild(field("Menu heading", state.menuSection.title, function (v) { state.menuSection.title = v; }));
      panel.appendChild(field("Menu introduction", state.menuSection.intro, function (v) { state.menuSection.intro = v; }, { multiline: true }));
    } else if (t === "dish") {
      var dish = dishById(selected.id) || state.dishes[0];
      if (!dish) return;
      selected.id = dish.id;
      panel.appendChild(field("Dish name", dish.name, function (v) { dish.name = v; dish.builderName = v; }));
      panel.appendChild(categoryControl(dish));
      panel.appendChild(field("Short badge", dish.badge, function (v) { dish.badge = v; }, { hint: "A short line under the dish name, such as Sunday dinner favourite." }));
      panel.appendChild(field("Description", dish.description, function (v) { dish.description = v; }, { multiline: true, count: true }));
      panel.appendChild(statusControl(dish));
      panel.appendChild(photoCard("dish", dish.id));
    } else if (t === "story-text") {
      panel.appendChild(field("Story heading", state.story.title, function (v) { state.story.title = v; }));
      panel.appendChild(field("Quote", state.story.quote, function (v) { state.story.quote = v; }, { multiline: true }));
      panel.appendChild(field("First paragraph", state.story.body1, function (v) { state.story.body1 = v; }, { multiline: true }));
      panel.appendChild(field("Second paragraph", state.story.body2, function (v) { state.story.body2 = v; }, { multiline: true }));
    } else if (t === "story-photo") {
      var sp = document.createElement("p");
      sp.textContent = "Story photo";
      panel.appendChild(sp);
      panel.appendChild(photoCard("story"));
    } else if (t === "markets") {
      panel.appendChild(field("Section heading", state.markets.title, function (v) { state.markets.title = v; }));
      panel.appendChild(field("Markets heading", state.markets.marketHeading, function (v) { state.markets.marketHeading = v; }));
      panel.appendChild(field("Markets text", state.markets.marketBody, function (v) { state.markets.marketBody = v; }, { multiline: true }));
    } else if (t === "celebrations") {
      panel.appendChild(field("Celebration heading", state.markets.cakesHeading, function (v) { state.markets.cakesHeading = v; }));
      panel.appendChild(field("Celebration text", state.markets.cakesBody, function (v) { state.markets.cakesBody = v; }, { multiline: true }));
    } else if (t === "contact") {
      panel.appendChild(field("Ordering email", state.contact.orderEmail, function (v) { state.contact.orderEmail = v; }, { type: "email" }));
      panel.appendChild(field("Instagram name", state.contact.instagramHandle, function (v) {
        state.contact.instagramHandle = v.replace(/^@/, "");
        state.contact.instagramUrl = "https://www.instagram.com/" + state.contact.instagramHandle + "/";
      }, { hint: "Without the @ sign." }));
      panel.appendChild(field("Collection area", state.contact.collectionArea, function (v) { state.contact.collectionArea = v; }));
    } else {
      var empty = document.createElement("p");
      empty.textContent = "Tap anything on your page to edit it.";
      panel.appendChild(empty);
    }
  }

  function renderPanels() {
    renderEdit();
    if (window.FICEditorMore) window.FICEditorMore(state);
  }

  function selectTarget(target, id) {
    selected = { target: target, id: id || "" };
    if (target === "hero-photo") photoSlot = { kind: "hero", id: "" };
    if (target === "story-photo") photoSlot = { kind: "story", id: "" };
    if (target === "dish") photoSlot = { kind: "dish", id: id || "" };
    showTab("edit");
    renderEdit();
    openSheet();
    var titles = {
      announce: "Top banner",
      "hero-text": "Hero text",
      "hero-photo": "Hero photo",
      "menu-heading": "Menu heading",
      dish: "Dish",
      "story-text": "Story",
      "story-photo": "Story photo",
      markets: "Markets",
      celebrations: "Celebration cakes",
      contact: "Ordering details"
    };
    $("inspector-title").textContent = titles[target] || "Edit your site";
  }

  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin) return;
    var data = e.data || {};
    if (data.type === "fic-ready") syncFrame();
    if (data.type === "fic-select") selectTarget(data.target, data.id);
  });

  frame.addEventListener("load", function () { syncFrame(); });

  $("undo-btn").addEventListener("click", undo);
  $("redo-btn").addEventListener("click", redo);
  document.addEventListener("keydown", function (e) {
    var mod = e.ctrlKey || e.metaKey;
    if (!mod || e.key.toLowerCase() !== "z") return;
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
  });

  document.querySelectorAll(".tab").forEach(function (btn) {
    btn.addEventListener("click", function () {
      showTab(btn.getAttribute("data-tab"));
      renderPanels();
    });
  });

  $("view-desktop").addEventListener("click", function () {
    $("canvas-frame").setAttribute("data-view", "desktop");
    $("view-desktop").classList.add("is-active");
    $("view-phone").classList.remove("is-active");
    $("view-desktop").setAttribute("aria-pressed", "true");
    $("view-phone").setAttribute("aria-pressed", "false");
  });
  $("view-phone").addEventListener("click", function () {
    $("canvas-frame").setAttribute("data-view", "phone");
    $("view-phone").classList.add("is-active");
    $("view-desktop").classList.remove("is-active");
    $("view-phone").setAttribute("aria-pressed", "true");
    $("view-desktop").setAttribute("aria-pressed", "false");
  });

  $("dock-panel").addEventListener("click", openSheet);
  $("dock-page").addEventListener("click", closeSheet);
  $("sheet-close").addEventListener("click", closeSheet);

  $("more-btn").addEventListener("click", function () {
    var menu = $("more-menu");
    var open = menu.hidden;
    menu.hidden = !open;
    $("more-btn").setAttribute("aria-expanded", open ? "true" : "false");
  });

  window.FICEditor = {
    getState: function () { return state; },
    setState: function (next) { state = next; },
    commitNow: commitNow,
    syncFrame: syncFrame,
    renderPanels: renderPanels,
    toast: toast,
    showTab: showTab,
    openSheet: openSheet,
    scrollFrame: scrollFrame,
    selected: function () { return selected; },
    photoSlot: function () { return photoSlot; },
    setPhotoSlot: function (slot) { photoSlot = slot; },
    refreshChrome: refreshChrome,
    setPublishedSnapshot: function (snap) { publishedSnapshot = snap; refreshChrome(); },
    dishById: dishById,
    field: field,
    statusControl: statusControl
  };

  renderEdit();
  refreshChrome();
})();
