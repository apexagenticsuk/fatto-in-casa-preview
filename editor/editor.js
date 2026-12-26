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

  var editTitle = "Edit your site";
  function setInspectorTitle(tab) {
    var titles = { menu: "Your Menu", photos: "Photos", weekly: "Weekly Status", edit: editTitle };
    $("inspector-title").textContent = titles[tab] || editTitle;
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
    setInspectorTitle(name);
    if (name === "photos") scrollToPhoto();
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
    if (opts.placeholder) input.placeholder = opts.placeholder;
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
    editTitle = titles[target] || "Edit your site";
    $("inspector-title").textContent = editTitle;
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

  $("dock-panel").addEventListener("click", function () {
    $("status-pop").hidden = true;
    $("more-menu").hidden = true;
    openSheet();
  });
  $("dock-page").addEventListener("click", closeSheet);
  $("sheet-close").addEventListener("click", closeSheet);

  $("more-btn").addEventListener("click", function () {
    var menu = $("more-menu");
    var open = menu.hidden;
    menu.hidden = !open;
    $("more-btn").setAttribute("aria-expanded", open ? "true" : "false");
  });

  function scrollToPhoto() {
    var slot = photoSlot || { kind: "hero", id: "" };
    var selector = ".hero-photo";
    if (slot.kind === "story") selector = ".story-photo";
    if (slot.kind === "dish" && slot.id) selector = '.dish[data-dish="' + slot.id + '"]';
    scrollFrame("", selector);
  }

  function layoutDesktopPreview() {
    var frameBox = $("canvas-frame");
    var iframe = frame;
    if (!frameBox || !iframe) return;
    var desktop = frameBox.getAttribute("data-view") === "desktop" && window.innerWidth > 900;
    if (!desktop) {
      frameBox.classList.remove("is-scaled");
      iframe.style.width = "";
      iframe.style.height = "";
      iframe.style.transform = "";
      return;
    }
    var avail = frameBox.clientWidth;
    if (avail >= 1180) {
      frameBox.classList.remove("is-scaled");
      iframe.style.width = "";
      iframe.style.height = "";
      iframe.style.transform = "";
      return;
    }
    var scale = avail / 1280;
    frameBox.classList.add("is-scaled");
    iframe.style.width = "1280px";
    iframe.style.height = (frameBox.clientHeight / scale) + "px";
    iframe.style.transform = "scale(" + scale + ")";
  }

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
    scrollToPhoto: scrollToPhoto,
    layoutDesktopPreview: layoutDesktopPreview,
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

(function () {
  "use strict";
  var api = window.FICEditor;
  if (!api) return;
  var dragId = null;

  function el(id) { return document.getElementById(id); }

  function moveDish(id, dir) {
    var state = api.getState();
    var i = state.dishes.findIndex(function (d) { return d.id === id; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= state.dishes.length) return;
    var tmp = state.dishes[i];
    state.dishes[i] = state.dishes[j];
    state.dishes[j] = tmp;
    api.commitNow();
  }

  function reorderTo(fromId, toId) {
    if (!fromId || fromId === toId) return;
    var state = api.getState();
    var from = state.dishes.findIndex(function (d) { return d.id === fromId; });
    var to = state.dishes.findIndex(function (d) { return d.id === toId; });
    if (from < 0 || to < 0) return;
    var item = state.dishes.splice(from, 1)[0];
    state.dishes.splice(to, 0, item);
    api.commitNow();
  }

  function addDish() {
    var state = api.getState();
    var id = "dish-" + Date.now().toString(36);
    state.dishes.push({
      id: id,
      name: "New dish",
      builderName: "New dish",
      cat: "savoury",
      badge: "",
      description: "Describe this dish in a sentence or two.",
      format: "",
      notes: "Made in my home kitchen — full ingredients and allergens are confirmed directly with me when you order by email or DM.",
      status: "available",
      image: "",
      alt: "",
      focalX: 50,
      focalY: 50,
      zoom: 1,
      featured: false
    });
    api.commitNow();
    api.showTab("edit");
    var dish = state.dishes[state.dishes.length - 1];
    window.postMessage({ type: "fic-select", target: "dish", id: dish.id }, location.origin);
    api.scrollFrame(id);
  }

  function askDelete(dish) {
    el("delete-copy").textContent = "“" + dish.name + "” will be removed from your menu and pre-order list. You can undo this straight away.";
    el("delete-modal").hidden = false;
    el("delete-modal").dataset.id = dish.id;
  }

  function renderMenu() {
    var panel = el("panel-menu");
    if (!panel) return;
    var state = api.getState();
    panel.textContent = "";
    var add = document.createElement("button");
    add.type = "button";
    add.className = "add-dish";
    add.id = "add-dish";
    add.textContent = "+ Add New Dish";
    add.addEventListener("click", addDish);
    panel.appendChild(add);

    var list = document.createElement("div");
    list.className = "menu-list";
    state.dishes.forEach(function (dish, index) {
      var row = document.createElement("article");
      row.className = "menu-row" + (dish.status === "hidden" ? " is-hidden-row" : "");
      row.draggable = true;
      row.dataset.id = dish.id;
      row.addEventListener("dragstart", function () { dragId = dish.id; });
      row.addEventListener("dragover", function (e) { e.preventDefault(); });
      row.addEventListener("drop", function (e) { e.preventDefault(); reorderTo(dragId, dish.id); });

      var grip = document.createElement("span");
      grip.className = "menu-grip";
      grip.setAttribute("aria-hidden", "true");
      grip.title = "Drag to reorder";
      grip.textContent = "⋮⋮";
      row.appendChild(grip);

      var thumb = document.createElement("div");
      thumb.className = "menu-thumb";
      if (dish.image) {
        var img = document.createElement("img");
        img.src = dish.image.indexOf("data:") === 0 ? dish.image : "../" + dish.image;
        img.alt = "";
        img.draggable = false;
        thumb.appendChild(img);
      } else {
        thumb.textContent = "F";
        thumb.classList.add("is-emblem");
      }
      row.appendChild(thumb);

      var info = document.createElement("div");
      info.className = "menu-info";
      var name = document.createElement("strong");
      name.textContent = dish.name;
      var meta = document.createElement("span");
      var cat = { savoury: "Savoury", focaccia: "Focaccia", dolci: "Dolci", celebration: "Celebration" }[dish.cat] || "";
      meta.textContent = cat + (dish.status === "hidden" ? " · Hidden" : dish.status === "soldout" ? " · Sold Out" : "");
      info.appendChild(name);
      info.appendChild(meta);
      row.appendChild(info);

      function iconBtn(label, svg, extra) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "icon-action" + (extra ? " " + extra : "");
        b.setAttribute("aria-label", label);
        b.title = label;
        b.innerHTML = svg;
        return b;
      }
      var actions = document.createElement("div");
      actions.className = "menu-actions";
      var up = iconBtn("Move up", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      up.disabled = index === 0;
      up.addEventListener("click", function () { moveDish(dish.id, -1); });
      var down = iconBtn("Move down", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      down.disabled = index === state.dishes.length - 1;
      down.addEventListener("click", function () { moveDish(dish.id, 1); });
      var edit = iconBtn("Edit", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>');
      edit.addEventListener("click", function () {
        window.postMessage({ type: "fic-select", target: "dish", id: dish.id }, location.origin);
        api.scrollFrame(dish.id);
      });
      var del = iconBtn("Delete", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 12h6l1-12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>', "danger-text");
      del.addEventListener("click", function () { askDelete(dish); });
      actions.appendChild(up);
      actions.appendChild(down);
      actions.appendChild(edit);
      actions.appendChild(del);
      row.appendChild(actions);

      var status = document.createElement("div");
      status.className = "segmented";
      status.setAttribute("role", "group");
      status.setAttribute("aria-label", "This week for " + dish.name);
      [["available", "Available"], ["soldout", "Sold Out"], ["hidden", "Hidden"]].forEach(function (pair) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "choice" + (dish.status === pair[0] ? " is-active" : "");
        b.textContent = pair[1];
        b.addEventListener("click", function () { dish.status = pair[0]; api.commitNow(); });
        status.appendChild(b);
      });
      row.appendChild(status);
      list.appendChild(row);
    });
    panel.appendChild(list);
  }

  var previous = window.FICEditorMore;
  window.FICEditorMore = function (state) {
    if (previous) previous(state);
    renderMenu();
  };

  el("delete-cancel").addEventListener("click", function () { el("delete-modal").hidden = true; });
  el("delete-confirm").addEventListener("click", function () {
    var id = el("delete-modal").dataset.id;
    var state = api.getState();
    state.dishes = state.dishes.filter(function (d) { return d.id !== id; });
    el("delete-modal").hidden = true;
    api.commitNow();
    api.toast("Dish removed.", "Undo", function () { el("undo-btn").click(); });
  });

  renderMenu();
})();

(function () {
  "use strict";
  var api = window.FICEditor;
  if (!api) return;

  function el(id) { return document.getElementById(id); }

  function slotObject() {
    var state = api.getState();
    var slot = api.photoSlot();
    if (slot.kind === "story") return state.story;
    if (slot.kind === "dish") return api.dishById(slot.id) || state.dishes[0];
    return state.hero;
  }

  function slotLabel() {
    var slot = api.photoSlot();
    if (slot.kind === "story") return "Story photo";
    if (slot.kind === "dish") {
      var d = api.dishById(slot.id);
      return d ? d.name : "Dish photo";
    }
    return "Hero photo";
  }

  function renderPhotos() {
    var panel = el("panel-photos");
    if (!panel) return;
    var state = api.getState();
    var item = slotObject();
    panel.textContent = "";

    var pick = document.createElement("div");
    pick.className = "field";
    var lab = document.createElement("label");
    lab.textContent = "Which photo?";
    var sel = document.createElement("select");
    sel.id = "photo-slot";
    function opt(value, text) {
      var o = document.createElement("option");
      o.value = value;
      o.textContent = text;
      sel.appendChild(o);
    }
    opt("hero", "Hero photo");
    opt("story", "Story photo");
    state.dishes.forEach(function (d) { opt("dish:" + d.id, d.name); });
    var slot = api.photoSlot();
    sel.value = slot.kind === "dish" ? "dish:" + slot.id : slot.kind;
    sel.addEventListener("change", function () {
      var v = sel.value;
      if (v.indexOf("dish:") === 0) api.setPhotoSlot({ kind: "dish", id: v.slice(5) });
      else api.setPhotoSlot({ kind: v, id: "" });
      renderPhotos();
      if (api.scrollToPhoto) api.scrollToPhoto();
    });
    pick.appendChild(lab);
    pick.appendChild(sel);
    panel.appendChild(pick);

    var upload = document.createElement("label");
    upload.className = "upload-btn";
    upload.textContent = "Upload from device";
    var file = document.createElement("input");
    file.type = "file";
    file.accept = "image/*";
    file.id = "photo-upload";
    file.hidden = true;
    upload.appendChild(file);
    panel.appendChild(upload);
    file.addEventListener("change", function () {
      if (!file.files || !file.files[0]) return;
      compress(file.files[0], function (dataUrl) {
        var target = slotObject();
        target.image = dataUrl;
        api.commitNow();
        if (api.scrollToPhoto) api.scrollToPhoto();
      });
    });

    var galleryTitle = document.createElement("h2");
    galleryTitle.className = "panel-sub";
    galleryTitle.textContent = "Your Kitchen Gallery";
    panel.appendChild(galleryTitle);
    var grid = document.createElement("div");
    grid.className = "gallery";
    storePhotos().forEach(function (photo) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "gallery-item" + (item.image === photo.src ? " is-active" : "");
      var img = document.createElement("img");
      img.src = "../" + photo.src;
      img.alt = "";
      var cap = document.createElement("span");
      cap.textContent = photo.label;
      b.appendChild(img);
      b.appendChild(cap);
      b.addEventListener("click", function () {
        slotObject().image = photo.src;
        api.commitNow();
        if (api.scrollToPhoto) api.scrollToPhoto();
      });
      grid.appendChild(b);
    });
    var emblem = document.createElement("button");
    emblem.type = "button";
    emblem.className = "gallery-item emblem-choice" + (!item.image ? " is-active" : "");
    emblem.innerHTML = '<span class="emblem-preview" aria-hidden="true"><svg viewBox="0 0 64 64" width="58" height="58"><circle cx="32" cy="32" r="30" fill="#185035" stroke="#FBF6EC" stroke-width="3"/><text x="33" y="44" text-anchor="middle" font-family="Sacramento, cursive" font-size="40" fill="#FFFFFF">F</text></svg></span><span>Emblem Badge</span>';
    emblem.addEventListener("click", function () {
      if (api.photoSlot().kind !== "dish") {
        api.toast("The emblem badge is for dishes. Choose a photo for this spot.");
        return;
      }
      slotObject().image = "";
      api.commitNow();
    });
    grid.appendChild(emblem);
    panel.appendChild(grid);

    var cropTitle = document.createElement("h2");
    cropTitle.className = "panel-sub";
    cropTitle.textContent = "Focal point for " + slotLabel();
    panel.appendChild(cropTitle);
    var stage = document.createElement("div");
    stage.className = "crop-stage";
    stage.id = "crop-stage";
    if (item.image) {
      var preview = document.createElement("img");
      preview.src = item.image.indexOf("data:") === 0 ? item.image : "../" + item.image;
      preview.alt = "";
      preview.draggable = false;
      preview.addEventListener("dragstart", function (e) { e.preventDefault(); });
      preview.style.objectPosition = (item.focalX || 50) + "% " + (item.focalY || 50) + "%";
      preview.style.transform = "scale(" + (item.zoom || 1) + ")";
      stage.appendChild(preview);
    } else {
      stage.textContent = "Emblem Badge";
    }
    var cross = document.createElement("span");
    cross.className = "crosshair";
    cross.style.left = (item.focalX || 50) + "%";
    cross.style.top = (item.focalY || 50) + "%";
    stage.appendChild(cross);
    panel.appendChild(stage);

    function setFocal(clientX, clientY) {
      var r = stage.getBoundingClientRect();
      var x = Math.round(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
      var y = Math.round(Math.max(0, Math.min(100, ((clientY - r.top) / r.height) * 100)));
      var target = slotObject();
      target.focalX = x;
      target.focalY = y;
      api.syncFrame();
      cross.style.left = x + "%";
      cross.style.top = y + "%";
    }
    var dragging = false;
    stage.addEventListener("dragstart", function (e) { e.preventDefault(); });
    stage.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      dragging = true;
      stage.setPointerCapture(e.pointerId);
      setFocal(e.clientX, e.clientY);
    });
    stage.addEventListener("pointermove", function (e) { if (dragging) setFocal(e.clientX, e.clientY); });
    stage.addEventListener("pointerup", function () { if (dragging) { dragging = false; api.commitNow(); } });

    var zoomWrap = document.createElement("div");
    zoomWrap.className = "field";
    var zoomLab = document.createElement("label");
    zoomLab.htmlFor = "zoom-slider";
    zoomLab.textContent = "Zoom";
    var zoom = document.createElement("input");
    zoom.type = "range";
    zoom.id = "zoom-slider";
    zoom.min = "100";
    zoom.max = "180";
    zoom.step = "1";
    zoom.value = String(Math.round((item.zoom || 1) * 100));
    var zoomOut = document.createElement("p");
    zoomOut.className = "hint";
    zoomOut.id = "zoom-value";
    zoomOut.textContent = zoom.value + "%";
    zoom.addEventListener("input", function () {
      slotObject().zoom = Number(zoom.value) / 100;
      zoomOut.textContent = zoom.value + "%";
      api.syncFrame();
    });
    zoom.addEventListener("change", function () { api.commitNow(); });
    zoomWrap.appendChild(zoomLab);
    zoomWrap.appendChild(zoom);
    zoomWrap.appendChild(zoomOut);
    panel.appendChild(zoomWrap);

    var reset = document.createElement("button");
    reset.type = "button";
    reset.className = "menu-action";
    reset.id = "reset-crop";
    reset.textContent = "Reset crop";
    reset.addEventListener("click", function () {
      var target = slotObject();
      target.focalX = 50;
      target.focalY = 50;
      target.zoom = 1;
      api.commitNow();
    });
    panel.appendChild(reset);
  }

  function storePhotos() { return window.FICStore.GALLERY_PHOTOS; }

  function compress(file, done) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1000;
        var scale = Math.min(1, max / img.width);
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        done(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  var previous = window.FICEditorMore;
  window.FICEditorMore = function (state) {
    if (previous) previous(state);
    if (!el("panel-photos").hidden) renderPhotos();
  };
  window.FICRenderPhotos = renderPhotos;
  el("tab-photos").addEventListener("click", renderPhotos);
  renderPhotos();
})();

(function () {
  "use strict";
  var api = window.FICEditor;
  var store = window.FICStore;
  if (!api) return;
  function el(id) { return document.getElementById(id); }

  function setStatus(status) {
    api.getState().weeklyStatus = status;
    api.commitNow();
    el("status-pop").hidden = true;
    el("status-pill").setAttribute("aria-expanded", "false");
  }

  function renderWeekly() {
    var panel = el("panel-weekly");
    if (!panel) return;
    var state = api.getState();
    panel.textContent = "";
    var cards = document.createElement("div");
    cards.className = "status-cards";
    [["open", "Pre-Orders Open"], ["soldout", "Sold Out This Week"], ["holiday", "On Holiday"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "status-card" + (state.weeklyStatus === pair[0] ? " is-active" : "");
      b.dataset.status = pair[0];
      b.textContent = pair[1];
      b.addEventListener("click", function () { setStatus(pair[0]); });
      cards.appendChild(b);
    });
    panel.appendChild(cards);
    panel.appendChild(api.field("Status note", state.statusNote, function (v) { state.statusNote = v; }, { multiline: true, hint: "Optional. Leave blank to use the usual note." }));
    panel.appendChild(api.field("Wednesday cut-off text", state.cutoffOverride, function (v) { state.cutoffOverride = v; }, { hint: "Leave blank for the automatic Wednesday countdown.", placeholder: "e.g. Pre-orders close every Wednesday at 6pm" }));
    panel.appendChild(api.field("Markets heading", state.markets.marketHeading, function (v) { state.markets.marketHeading = v; }));
    panel.appendChild(api.field("Markets text", state.markets.marketBody, function (v) { state.markets.marketBody = v; }, { multiline: true }));
    panel.appendChild(api.field("Story heading", state.story.title, function (v) { state.story.title = v; }));
    panel.appendChild(api.field("Story quote", state.story.quote, function (v) { state.story.quote = v; }, { multiline: true }));
    panel.appendChild(api.field("Ordering email", state.contact.orderEmail, function (v) { state.contact.orderEmail = v; }));
    panel.appendChild(api.field("Instagram name", state.contact.instagramHandle, function (v) {
      state.contact.instagramHandle = v.replace(/^@/, "");
      state.contact.instagramUrl = "https://www.instagram.com/" + state.contact.instagramHandle + "/";
    }));
  }

  var previous = window.FICEditorMore;
  window.FICEditorMore = function (state) {
    if (previous) previous(state);
    renderWeekly();
  };

  el("status-pill").addEventListener("click", function () {
    var pop = el("status-pop");
    pop.hidden = !pop.hidden;
    el("status-pill").setAttribute("aria-expanded", pop.hidden ? "false" : "true");
    if (!pop.hidden && window.innerWidth <= 900) {
      el("inspector").classList.remove("is-open");
    }
    el("more-menu").hidden = true;
  });
  el("status-pop").querySelectorAll("[data-status]").forEach(function (b) {
    b.addEventListener("click", function () { setStatus(b.getAttribute("data-status")); });
  });

  function publish() {
    var result = store.publishDraft(api.getState());
    if (!result.ok) {
      api.toast(result.full ? "There isn't enough room in this browser to save. Try a smaller photo." : "Couldn't save just now. Please try again.");
      return;
    }
    api.setPublishedSnapshot(JSON.stringify(api.getState()));
    api.toast("Demo edits saved! Click View Preview to see your updated site. On your live setup, this publishes straight to your website.");
  }
  el("publish-btn").addEventListener("click", publish);

  function openReset() {
    el("reset-modal").hidden = false;
    el("more-menu").hidden = true;
  }
  el("reset-btn").addEventListener("click", openReset);
  el("reset-btn-more").addEventListener("click", openReset);
  el("reset-cancel").addEventListener("click", function () { el("reset-modal").hidden = true; });
  el("reset-confirm").addEventListener("click", function () {
    store.resetAll();
    el("reset-modal").hidden = true;
    location.reload();
  });

  var tipKey = "fic_editor_tip_seen_v1";
  try {
    if (!localStorage.getItem(tipKey)) el("helper-tip").hidden = false;
  } catch (e) { el("helper-tip").hidden = false; }
  el("helper-dismiss").addEventListener("click", function () {
    el("helper-tip").hidden = true;
    try { localStorage.setItem(tipKey, "1"); } catch (e) {}
  });

  renderWeekly();
})();


(function () {
  "use strict";
  var api = window.FICEditor;
  function el(id) { return document.getElementById(id); }

  function layout() { if (api && api.layoutDesktopPreview) api.layoutDesktopPreview(); }
  window.addEventListener("resize", layout);
  el("view-desktop").addEventListener("click", function () { setTimeout(layout, 300); });
  el("view-phone").addEventListener("click", function () { setTimeout(layout, 300); });
  el("site-frame").addEventListener("load", layout);
  layout();

  var help = el("help-btn");
  if (help) help.addEventListener("click", function () {
    el("helper-tip").hidden = false;
    el("more-menu").hidden = true;
  });

  var handle = el("sheet-handle");
  var startY = null;
  var moved = false;
  function sheetOpen() { return el("inspector").classList.contains("is-open"); }
  function setSheet(open) {
    el("inspector").classList.toggle("is-open", open);
    el("dock-panel").classList.toggle("is-active", open);
    el("dock-page").classList.toggle("is-active", !open);
  }
  if (handle) {
    handle.addEventListener("pointerdown", function (e) {
      startY = e.clientY;
      moved = false;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener("pointermove", function (e) {
      if (startY == null) return;
      if (Math.abs(e.clientY - startY) > 8) moved = true;
    });
    handle.addEventListener("pointerup", function (e) {
      if (startY == null) return;
      var dy = e.clientY - startY;
      startY = null;
      if (!moved) { setSheet(!sheetOpen()); return; }
      if (dy > 24) setSheet(false);
      else if (dy < -24) setSheet(true);
    });
  }
})();
