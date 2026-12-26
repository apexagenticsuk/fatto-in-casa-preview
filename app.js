(function () {
  "use strict";

  var ORDER_EMAIL = "orders.fattoincaso@gmail.com";
  var IG_HANDLE = "fattoincasa.uk";
  var DISHES = [
    { id: "lasagne", name: "Homemade Italian Lasagne" },
    { id: "barese", name: "Focaccia Barese" },
    { id: "rosemary", name: "Olive, Rosemary & Sun-Dried Tomato Focaccia" },
    { id: "tiramisu", name: "Authentic Italian Tiramisù" },
    { id: "maritozzi", name: "Maritozzi" },
    { id: "eclairs", name: "Eclairs & Chocolate Dolci" },
    { id: "celebration", name: "Celebration & Seasonal Tiramisù Cake" }
  ];
  var MAX_QTY = 10;
  var qty = {};
  var generalEnquiry = false;
  DISHES.forEach(function (d) { qty[d.id] = 0; });

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- Mobile nav ---------- */
  var toggle = $(".nav-toggle");
  var nav = $("#site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    $all("a", nav).forEach(function (a) {
      a.addEventListener("click", function () {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Open menu");
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* ---------- Wednesday cut-off countdown (Europe/London) ---------- */
  var londonFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
    weekday: "short", hourCycle: "h23"
  });
  var WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  function londonNow(date) {
    var p = {};
    londonFmt.formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
    return {
      y: +p.year, m: +p.month, d: +p.day,
      h: +p.hour, mi: +p.minute, s: +p.second,
      wd: WEEKDAYS[p.weekday]
    };
  }

  // Offset of Europe/London from UTC at a given instant, in ms.
  function londonOffset(utcMs) {
    var l = londonNow(new Date(utcMs));
    var asUtc = Date.UTC(l.y, l.m - 1, l.d, l.h, l.mi, l.s);
    return asUtc - Math.floor(utcMs / 1000) * 1000;
  }

  // Convert a London wall-clock time to a UTC timestamp.
  function londonWallToUtc(y, m, d, h, mi, s) {
    var guess = Date.UTC(y, m - 1, d, h, mi, s);
    var off = londonOffset(guess);
    var utc = guess - off;
    var off2 = londonOffset(utc);
    if (off2 !== off) utc = guess - off2;
    return utc;
  }

  function nextCutoff(now) {
    var l = londonNow(now);
    var daysAhead = (3 - l.wd + 7) % 7; // Wednesday = 3
    var target = new Date(Date.UTC(l.y, l.m - 1, l.d + daysAhead));
    var utc = londonWallToUtc(target.getUTCFullYear(), target.getUTCMonth() + 1, target.getUTCDate(), 23, 59, 59);
    if (utc <= now.getTime()) {
      target = new Date(Date.UTC(l.y, l.m - 1, l.d + daysAhead + 7));
      utc = londonWallToUtc(target.getUTCFullYear(), target.getUTCMonth() + 1, target.getUTCDate(), 23, 59, 59);
      daysAhead += 7;
    }
    return { utc: utc, isToday: daysAhead === 0, date: target };
  }

  var dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long" });

  function renderCountdown() {
    var now = new Date();
    var c = nextCutoff(now);
    // Whole calendar days in UK time until Wednesday (no hours or minutes).
    var ln = londonNow(now);
    var today = Date.UTC(ln.y, ln.m - 1, ln.d);
    var wed = Date.UTC(c.date.getUTCFullYear(), c.date.getUTCMonth(), c.date.getUTCDate());
    var days = Math.round((wed - today) / 86400000);
    var value, label;
    if (c.isToday) {
      label = "Wednesday pre-order cut-off";
      value = "Pre-orders close today, Wednesday";
    } else {
      label = "Next Wednesday pre-order cut-off";
      value = "Closes Wednesday " + dateFmt.format(new Date(c.utc)).replace(/^Wednesday,?\s*/, "") + " · " + days + (days === 1 ? " day left" : " days left");
    }
    var dateText = "";
    $all("[data-countdown]").forEach(function (box) {
      var lab = $(".countdown-label", box);
      var val = $("[data-countdown-value]", box);
      var dt = $("[data-countdown-date]", box);
      if (lab) lab.textContent = label;
      if (val) val.textContent = value;
      if (dt) dt.textContent = dateText;
    });
  }
  renderCountdown();
  setInterval(renderCountdown, 30000);

  /* ---------- Menu filters ---------- */
  var filters = $all(".filter");
  filters.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var f = btn.getAttribute("data-filter");
      filters.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      $all(".dish").forEach(function (card) {
        card.hidden = !(f === "all" || card.getAttribute("data-cat") === f);
      });
    });
  });

  /* ---------- Pre-order builder ---------- */
  var fields = {
    name: $("#cust-name"),
    contact: $("#cust-contact"),
    collection: $("#cust-collection"),
    allergies: $("#cust-allergies"),
    note: $("#cust-note")
  };
  var summaryEl = $("#order-summary");
  var emptyHint = $("#empty-hint");
  var emailLink = $("#send-email");
  var copyBtn = $("#copy-summary");
  var copyStatus = $("#copy-status");

  function val(el) { return el ? el.value.trim() : ""; }

  function buildSummary() {
    var chosen = DISHES.filter(function (d) { return qty[d.id] > 0; });
    var lines = [];
    if (chosen.length === 0 && generalEnquiry) {
      lines.push("Hi Annette! Could you send me this week's Fatto in Casa menu and prices?");
    } else {
      lines.push("Hi Annette! I'd like to pre-order from Fatto in Casa.");
    }
    lines.push("");
    if (chosen.length) {
      lines.push("My order:");
      chosen.forEach(function (d) { lines.push("- " + d.name + " x " + qty[d.id]); });
      lines.push("");
    } else if (!generalEnquiry) {
      lines.push("My order:");
      lines.push("");
    }
    if (val(fields.contact)) lines.push("Contact: " + val(fields.contact));
    if (val(fields.collection)) lines.push("Preferred collection day: " + val(fields.collection));
    if (val(fields.allergies)) lines.push("Allergies or dietary needs: " + val(fields.allergies));
    if (val(fields.note)) lines.push("Anything else: " + val(fields.note));
    lines.push("");
    if (chosen.length === 0 && generalEnquiry) {
      lines.push("Could you also let me know the next collection dates in Sittingbourne (ME10)?");
    } else {
      lines.push("Could you let me know this week's availability, prices and Sittingbourne (ME10) collection details?");
    }
    lines.push("");
    lines.push(val(fields.name) ? "Thanks, " + val(fields.name) : "Thanks!");
    return { text: lines.join("\n"), count: chosen.reduce(function (n, d) { return n + qty[d.id]; }, 0), dishes: chosen.length };
  }

  function subjectFor(s) {
    var who = val(fields.name);
    var base = s.dishes ? "Pre-order for Fatto in Casa" : "Weekly menu enquiry for Fatto in Casa";
    return who ? base + " from " + who : base;
  }

  function render() {
    DISHES.forEach(function (d) {
      $all('[data-qty="' + d.id + '"]').forEach(function (o) { o.textContent = String(qty[d.id]); });
      $all('[data-add="' + d.id + '"]').forEach(function (b) {
        b.textContent = qty[d.id] > 0 ? "Added · " + qty[d.id] + " in pre-order" : "+ Add to Pre-Order";
        b.classList.toggle("is-added", qty[d.id] > 0);
      });
    });
    var s = buildSummary();
    if (summaryEl) summaryEl.textContent = s.text;
    if (emptyHint) emptyHint.hidden = s.dishes > 0 || generalEnquiry;
    if (emailLink) {
      emailLink.href = "mailto:" + ORDER_EMAIL +
        "?subject=" + encodeURIComponent(subjectFor(s)) +
        "&body=" + encodeURIComponent(s.text);
    }
    var bar = $("#mobile-bar-count");
    if (bar) {
      bar.textContent = s.count > 0
        ? s.count + (s.count === 1 ? " item" : " items") + " · View pre-order"
        : "Pre-orders close Wednesday";
    }
  }

  function updateMaxNote() {
    var note = $("#max-note");
    if (!note) return;
    note.hidden = !DISHES.some(function (d) { return qty[d.id] >= MAX_QTY; });
  }

  function change(id, delta) {
    if (!(id in qty)) return;
    qty[id] = Math.max(0, Math.min(MAX_QTY, qty[id] + delta));
    if (qty[id] > 0) generalEnquiry = false;
    render();
    updateMaxNote();
  }

  document.addEventListener("click", function (e) {
    var add = e.target.closest("[data-add]");
    if (add && !add.disabled) { change(add.getAttribute("data-add"), 1); return; }
    var step = e.target.closest(".step");
    if (step && !step.disabled) change(step.getAttribute("data-dish"), +step.getAttribute("data-step"));
  });
  Object.keys(fields).forEach(function (k) {
    if (fields[k]) fields[k].addEventListener("input", render);
  });
  var enquiryBtn = $("#general-enquiry");
  if (enquiryBtn) enquiryBtn.addEventListener("click", function () { generalEnquiry = true; render(); });

  var resetBtn = $("#reset-order");
  if (resetBtn) resetBtn.addEventListener("click", function () {
    DISHES.forEach(function (d) { qty[d.id] = 0; });
    generalEnquiry = false;
    Object.keys(fields).forEach(function (k) { if (fields[k]) fields[k].value = ""; });
    if (copyStatus) { copyStatus.textContent = ""; copyStatus.classList.remove("is-error"); }
    render();
    updateMaxNote();
  });

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function showCopied(ok) {
    if (!copyStatus) return;
    copyStatus.classList.toggle("is-error", !ok);
    copyStatus.textContent = ok
      ? "Copied! Paste it into an email, or into a DM to @fattoincasa.uk."
      : "Couldn't copy automatically. Select the message above and copy it, then paste it into a DM to @fattoincasa.uk.";
  }

  if (copyBtn) copyBtn.addEventListener("click", function () {
    var text = buildSummary().text;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showCopied(true); }, function () { showCopied(fallbackCopy(text)); });
    } else {
      showCopied(fallbackCopy(text));
    }
  });

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  }

  var igDm = $("#ig-dm");
  if (igDm) igDm.addEventListener("click", function () {
    // Copy synchronously where possible so the text is on the clipboard before Instagram opens.
    var text = buildSummary().text;
    var ok = fallbackCopy(text);
    if (!ok && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showCopied(true); }, function () { showCopied(false); });
    } else {
      showCopied(ok);
    }
  });

  var celeb = $("#celebration-enquiry");
  if (celeb) celeb.addEventListener("click", function () {
    if (qty.celebration === 0) change("celebration", 1); else render();
    var target = $("#pre-order");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ---------- Mobile bottom bar: hidden at the top, over the pre-order section and over the footer ---------- */
  var mobileBar = $("#mobile-bar");
  var preorder = $("#pre-order");
  var heroCtas = $(".hero-ctas");
  var footer = $(".site-footer");
  if (mobileBar && preorder && heroCtas && footer) {
    var preorderVisible = false;
    var footerVisible = false;
    var updateBar = function () {
      var pastHero = heroCtas.getBoundingClientRect().bottom < 0;
      mobileBar.classList.toggle("is-hidden", !pastHero || preorderVisible || footerVisible);
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.target === preorder) preorderVisible = en.isIntersecting;
          if (en.target === footer) footerVisible = en.isIntersecting;
        });
        updateBar();
      }, { threshold: 0 }).observe(preorder);
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { footerVisible = en.isIntersecting; });
        updateBar();
      }, { threshold: 0 }).observe(footer);
    }
    window.addEventListener("scroll", updateBar, { passive: true });
    window.addEventListener("resize", updateBar);
    updateBar();
  }

  render();

  window.FICSite = {
    getDishes: function () { return DISHES; },
    setDishes: function (list) {
      DISHES = list;
      DISHES.forEach(function (d) { if (!(d.id in qty)) qty[d.id] = 0; });
    },
    setEmail: function (email) { ORDER_EMAIL = email || ORDER_EMAIL; },
    getEmail: function () { return ORDER_EMAIL; },
    setHandle: function (handle) { IG_HANDLE = handle || IG_HANDLE; },
    clearQty: function (id) { if (id in qty) qty[id] = 0; },
    render: render,
    renderCountdown: renderCountdown,
    updateMaxNote: updateMaxNote
  };
})();

/* ---------- Saved demo edits and the editor preview ---------- */
(function () {
  "use strict";
  if (!window.FICStore || !window.FICSite) return;

  var store = window.FICStore;
  var site = window.FICSite;
  var defaults = store.DEFAULT_CONTENT;
  var editorMode = /(?:^|[?&])editor=1(?:&|$)/.test(location.search);
  var panelTemplates = {};
  var countdownOverride = "";

  ["maritozzi", "eclairs"].forEach(function (id) {
    var panel = document.querySelector('.dish[data-dish="' + id + '"] .dish-panel');
    if (panel) panelTemplates[id] = panel.cloneNode(true);
  });

  var CAT_LABEL = {
    savoury: "Savoury",
    focaccia: "Focaccia",
    dolci: "Tiramisù & Dolci",
    celebration: "Celebration & Seasonal"
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function textOf(el) { return el ? el.textContent : ""; }

  function setText(el, value) {
    if (el && typeof value === "string" && el.textContent !== value) el.textContent = value;
  }

  function dishesDiffer(dishes) {
    return JSON.stringify(dishes) !== JSON.stringify(defaults.dishes);
  }

  function applyPhoto(img, item, fallbackX, fallbackY) {
    if (!img || !item) return;
    if (item.image && img.getAttribute("src") !== item.image) img.setAttribute("src", item.image);
    var fx = item.focalX == null ? fallbackX : item.focalX;
    var fy = item.focalY == null ? fallbackY : item.focalY;
    var zoom = item.zoom == null ? 1 : item.zoom;
    var focalChanged = Number(fx) !== Number(fallbackX) || Number(fy) !== Number(fallbackY);
    var zoomChanged = Number(zoom) !== 1;
    if (focalChanged) img.style.objectPosition = fx + "% " + fy + "%";
    if (zoomChanged) {
      img.style.transform = "scale(" + zoom + ")";
      img.style.transformOrigin = fx + "% " + fy + "%";
      if (img.parentElement) img.parentElement.style.overflow = "hidden";
    } else {
      img.style.transform = "";
      img.style.transformOrigin = "";
    }
  }

  function emblemPanel(dish) {
    var source = panelTemplates[dish.id] || panelTemplates.maritozzi || panelTemplates.eclairs;
    var panel;
    if (source) {
      panel = source.cloneNode(true);
    } else {
      panel = document.createElement("div");
      panel.className = "dish-photo dish-panel";
      panel.innerHTML = '<p class="panel-script"></p>';
    }
    panel.className = "dish-photo dish-panel";
    var script = panel.querySelector(".panel-script");
    if (script) script.textContent = dish.name;
    return panel;
  }

  function buildDishCard(dish) {
    var article = document.createElement("article");
    article.className = "dish" + (dish.featured ? " dish-featured" : "");
    article.setAttribute("data-cat", dish.cat || "savoury");
    article.setAttribute("data-dish", dish.id);
    article.setAttribute("data-edit-target", "dish");
    article.setAttribute("data-edit-label", dish.name || "Dish");

    var photo = document.createElement("div");
    if (dish.image) {
      photo.className = "dish-photo";
      var img = document.createElement("img");
      img.src = dish.image;
      img.alt = dish.alt || dish.name || "";
      img.loading = "lazy";
      img.decoding = "async";
      photo.appendChild(img);
      applyPhoto(img, dish, dish.focalX, dish.focalY);
      if (dish.focalX != null) img.style.objectPosition = dish.focalX + "% " + dish.focalY + "%";
    } else {
      photo = emblemPanel(dish);
    }
    article.appendChild(photo);

    var body = document.createElement("div");
    body.className = "dish-body";
    var eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow dish-eyebrow";
    eyebrow.textContent = CAT_LABEL[dish.cat] || "Savoury";
    body.appendChild(eyebrow);

    var h3 = document.createElement("h3");
    h3.textContent = dish.name || "New dish";
    body.appendChild(h3);

    if (dish.badge) {
      var badge = document.createElement("p");
      badge.className = "dish-line";
      badge.textContent = dish.badge;
      body.appendChild(badge);
    }

    var desc = document.createElement("p");
    desc.className = "dish-desc";
    desc.textContent = dish.description || "";
    body.appendChild(desc);

    if (dish.format) {
      var format = document.createElement("p");
      format.className = "dish-price dish-format";
      format.textContent = dish.format;
      body.appendChild(format);
    }

    if (dish.notes) {
      var details = document.createElement("details");
      details.className = "dish-notes";
      var summary = document.createElement("summary");
      summary.textContent = "Good to know";
      var note = document.createElement("p");
      note.textContent = dish.notes;
      details.appendChild(summary);
      details.appendChild(note);
      body.appendChild(details);
    }

    var add = document.createElement("button");
    add.className = "btn btn-add";
    add.type = "button";
    add.setAttribute("data-add", dish.id);
    add.textContent = "+ Add to Pre-Order";
    body.appendChild(add);
    article.appendChild(body);
    return article;
  }

  function markSoldOut(card, sold) {
    card.classList.toggle("is-soldout", sold);
    var existing = card.querySelector(".soldout-badge");
    if (sold && !existing) {
      var badge = document.createElement("p");
      badge.className = "soldout-badge";
      badge.textContent = "Sold out this week";
      var body = card.querySelector(".dish-body");
      var title = body && body.querySelector("h3");
      if (title && title.nextSibling) body.insertBefore(badge, title.nextSibling);
      else if (body) body.appendChild(badge);
    } else if (!sold && existing) {
      existing.remove();
    }
    var btn = card.querySelector("[data-add]");
    if (btn) {
      btn.disabled = sold;
      if (sold) btn.textContent = "Sold out this week";
    }
  }

  function renderDishes(content) {
    var grid = $("#dish-grid");
    if (!grid) return;
    var dishes = content.dishes || [];
    if (!dishesDiffer(dishes) && !editorMode) return;

    var originals = {};
    $all(".dish", grid).forEach(function (card) {
      originals[card.getAttribute("data-dish")] = card;
    });

    var frag = document.createDocumentFragment();
    dishes.forEach(function (dish) {
      if (dish.status === "hidden") return;
      var card = originals[dish.id];
      var def = defaults.dishes.filter(function (d) { return d.id === dish.id; })[0];
      var unchanged = def && JSON.stringify(def) === JSON.stringify(dish);
      if (card && unchanged) {
        card = card;
      } else if (card && def && dish.image === def.image && !dish.image === !def.image) {
        card.querySelector("h3").textContent = dish.name;
        var line = card.querySelector(".dish-line");
        if (line) line.textContent = dish.badge || "";
        var desc = card.querySelector(".dish-desc");
        if (desc) desc.textContent = dish.description || "";
        var format = card.querySelector(".dish-format");
        if (format && dish.format) format.textContent = dish.format;
        var notes = card.querySelector(".dish-notes p");
        if (notes && dish.notes) notes.textContent = dish.notes;
        card.setAttribute("data-cat", dish.cat || "savoury");
        var eye = card.querySelector(".dish-eyebrow");
        if (eye) eye.textContent = CAT_LABEL[dish.cat] || "";
        card.classList.toggle("dish-featured", !!dish.featured);
        card.setAttribute("data-edit-label", dish.name || "Dish");
        var img = card.querySelector("img");
        if (img) applyPhoto(img, dish, def.focalX, def.focalY);
      } else {
        card = buildDishCard(dish);
      }
      if (dish.status === "hidden" && editorMode) card.classList.add("is-hidden-dish");
      else card.classList.remove("is-hidden-dish");
      markSoldOut(card, dish.status === "soldout");
      if (dish.status !== "soldout") {
        var btn = card.querySelector("[data-add]");
        if (btn && btn.disabled) {
          btn.disabled = false;
          btn.textContent = "+ Add to Pre-Order";
        }
      }
      frag.appendChild(card);
    });
    grid.textContent = "";
    grid.appendChild(frag);

    var active = document.querySelector(".filter.is-active");
    var f = active ? active.getAttribute("data-filter") : "all";
    $all(".dish", grid).forEach(function (card) {
      card.hidden = !(f === "all" || card.getAttribute("data-cat") === f);
    });
  }

  function spoken(name) {
    return String(name || "").replace(/&/g, "and");
  }

  function renderBuilder(content) {
    var list = $(".builder-list");
    if (!list) return;
    var dishes = (content.dishes || []).filter(function (d) { return d.status !== "hidden"; });
    var same = !dishesDiffer(content.dishes || []);
    if (same && !editorMode) return;

    var next = dishes.map(function (d) {
      return { id: d.id, name: d.builderName || d.name, status: d.status || "available" };
    });
    site.setDishes(next.map(function (d) { return { id: d.id, name: d.name }; }));

    list.textContent = "";
    next.forEach(function (d) {
      var li = document.createElement("li");
      li.className = "builder-row" + (d.status === "soldout" ? " is-soldout" : "");
      li.setAttribute("data-dish", d.id);
      var name = document.createElement("span");
      name.className = "builder-name";
      name.id = "bn-" + d.id;
      name.textContent = d.name;
      li.appendChild(name);
      if (d.status === "soldout") {
        var sold = document.createElement("span");
        sold.className = "builder-soldout";
        sold.textContent = "Sold out";
        li.appendChild(sold);
        site.clearQty(d.id);
      }
      var stepper = document.createElement("div");
      stepper.className = "stepper";
      var minus = document.createElement("button");
      minus.type = "button";
      minus.className = "step";
      minus.setAttribute("data-step", "-1");
      minus.setAttribute("data-dish", d.id);
      minus.setAttribute("aria-label", "Reduce quantity of " + spoken(d.name));
      minus.textContent = "−";
      var out = document.createElement("output");
      out.className = "qty";
      out.setAttribute("data-qty", d.id);
      out.setAttribute("aria-live", "polite");
      out.textContent = "0";
      var plus = document.createElement("button");
      plus.type = "button";
      plus.className = "step";
      plus.setAttribute("data-step", "1");
      plus.setAttribute("data-dish", d.id);
      plus.setAttribute("aria-label", "Increase quantity of " + spoken(d.name));
      plus.textContent = "+";
      if (d.status === "soldout") {
        minus.disabled = true;
        plus.disabled = true;
      }
      stepper.appendChild(minus);
      stepper.appendChild(out);
      stepper.appendChild(plus);
      li.appendChild(stepper);
      list.appendChild(li);
    });
    site.render();
    site.updateMaxNote();
    dishes.forEach(function (d) {
      if (d.status !== "soldout") return;
      $all('[data-add="' + d.id + '"]').forEach(function (b) {
        b.disabled = true;
        b.textContent = "Sold out this week";
      });
    });
  }

  function applyCountdownOverride(text) {
    countdownOverride = text || "";
    if (!countdownOverride) {
      site.renderCountdown();
      return;
    }
    $all("[data-countdown-value]").forEach(function (el) { el.textContent = countdownOverride; });
  }

  var nativeCountdown = site.renderCountdown;
  site.renderCountdown = function () {
    nativeCountdown();
    if (countdownOverride) {
      $all("[data-countdown-value]").forEach(function (el) { el.textContent = countdownOverride; });
    }
  };

  function applyStatus(content) {
    var status = content.weeklyStatus || "open";
    var strip = $(".announce-strip");
    document.body.classList.toggle("status-soldout", status === "soldout");
    document.body.classList.toggle("status-holiday", status === "holiday");
    var note = (content.statusNote || "").trim();
    if (status === "soldout" || status === "holiday") {
      var message = note || store.STATUS_NOTES[status] || "";
      if (strip) strip.textContent = message;
      var header = $("#pre-order .section-intro");
      if (header) {
        var banner = $("#weekly-status-note");
        if (!banner) {
          banner = document.createElement("p");
          banner.id = "weekly-status-note";
          banner.className = "weekly-status-note";
          header.parentNode.insertBefore(banner, header.nextSibling);
        }
        banner.textContent = message;
      }
    } else {
      if (strip) strip.textContent = content.announceStrip || defaults.announceStrip;
      var old = $("#weekly-status-note");
      if (old) old.remove();
    }
  }

  function applyContact(content) {
    var c = content.contact || defaults.contact;
    var email = c.orderEmail || defaults.contact.orderEmail;
    var handle = (c.instagramHandle || defaults.contact.instagramHandle).replace(/^@/, "");
    var url = c.instagramUrl || ("https://www.instagram.com/" + handle + "/");
    site.setEmail(email);
    site.setHandle(handle);
    var mail = $("#send-email");
    if (mail && email !== defaults.contact.orderEmail) {
      site.render();
    } else if (mail && !mail.getAttribute("href")) {
      mail.href = "mailto:" + email;
    }
    if (email !== defaults.contact.orderEmail) site.render();

    if (handle !== defaults.contact.instagramHandle || url !== defaults.contact.instagramUrl) {
      $all("a[href*='instagram.com'], a[href*='ig.me']").forEach(function (a) {
        var href = a.getAttribute("href") || "";
        if (href.indexOf("ig.me") !== -1) a.setAttribute("href", "https://ig.me/m/" + handle);
        else a.setAttribute("href", url);
      });
      $all("a").forEach(function (a) {
        if (a.childNodes) {
          Array.prototype.forEach.call(a.childNodes, function (node) {
            if (node.nodeType === 3 && node.nodeValue.indexOf("@fattoincasa.uk") !== -1) {
              node.nodeValue = node.nodeValue.replace(/@fattoincasa\.uk/g, "@" + handle);
            }
          });
        }
      });
    }
  }

  function applyContent(content, opts) {
    opts = opts || {};
    if (!content) return;
    var strip = $(".announce-strip");
    if ((content.weeklyStatus || "open") === "open") {
      setText(strip, content.announceStrip || defaults.announceStrip);
    }

    setText($("#hero-title"), content.hero && content.hero.title);
    setText($(".hero-copy .lead"), content.hero && content.hero.lead);
    var heroImg = $(".hero-photo img");
    if (content.hero && heroImg) {
      if (content.hero.image && content.hero.image !== defaults.hero.image) heroImg.src = content.hero.image;
      else if (content.hero.image === defaults.hero.image && heroImg.getAttribute("src") !== defaults.hero.image) heroImg.src = defaults.hero.image;
      applyPhoto(heroImg, content.hero, defaults.hero.focalX, defaults.hero.focalY);
    }

    setText($("#menu-title"), content.menuSection && content.menuSection.title);
    var intro = $("#menu .section-intro");
    if (intro && content.menuSection && content.menuSection.intro && content.menuSection.intro !== defaults.menuSection.intro) {
      intro.textContent = content.menuSection.intro;
    }

    renderDishes(content);
    renderBuilder(content);

    setText($("#story-title"), content.story && content.story.title);
    var quote = $(".story-quote p");
    setText(quote, content.story && content.story.quote);
    var storyPs = $all(".story-copy > p").filter(function (p) { return !p.classList.contains("eyebrow") && !p.classList.contains("script-line"); });
    if (content.story) {
      if (storyPs[0] && content.story.body1 !== defaults.story.body1) storyPs[0].textContent = content.story.body1;
      if (storyPs[1] && content.story.body2 !== defaults.story.body2) storyPs[1].textContent = content.story.body2;
      if (storyPs[2] && content.story.body3 && content.story.body3 !== defaults.story.body3) storyPs[2].textContent = content.story.body3;
    }
    var storyImg = $(".story-photo img");
    if (storyImg && content.story) {
      if (content.story.image) storyImg.src = content.story.image;
      applyPhoto(storyImg, content.story, defaults.story.focalX, defaults.story.focalY);
    }

    if (content.markets) {
      setText($("#markets-title"), content.markets.title);
      var cards = $all("#markets .info-card");
      if (cards[0]) {
        setText(cards[0].querySelector("h3"), content.markets.marketHeading);
        if (content.markets.marketBody !== defaults.markets.marketBody) setText(cards[0].querySelector("p"), content.markets.marketBody);
      }
      if (cards[1]) {
        setText(cards[1].querySelector("h3"), content.markets.cakesHeading);
        if (content.markets.cakesBody !== defaults.markets.cakesBody) setText(cards[1].querySelector("p"), content.markets.cakesBody);
      }
    }

    applyStatus(content);
    applyCountdownOverride(content.cutoffOverride || "");
    applyContact(content);
    if (opts.pill) showPill();
  }

  function showPill() {
    if (editorMode || $("#demo-pill")) return;
    var pill = document.createElement("div");
    pill.id = "demo-pill";
    pill.className = "demo-pill";
    pill.setAttribute("role", "status");
    pill.innerHTML = '<span>Viewing demo edits</span> <a href="editor/">Open Editor</a> <button type="button" id="demo-pill-reset">Reset</button>';
    document.body.appendChild(pill);
    $("#demo-pill-reset").addEventListener("click", function () {
      if (!window.confirm("Reset all edits back to the original Fatto in Casa site?")) return;
      store.resetAll();
      location.reload();
    });
  }

  function setupEditorBridge() {
    document.documentElement.classList.add("fic-editor-mode");
    var tag = document.createElement("div");
    tag.className = "edit-hover-tag";
    tag.hidden = true;
    document.body.appendChild(tag);

    function targetFrom(node) {
      return node && node.closest ? node.closest("[data-edit-target]") : null;
    }

    document.addEventListener("mouseover", function (e) {
      var t = targetFrom(e.target);
      $all(".is-edit-hover").forEach(function (el) { if (el !== t) el.classList.remove("is-edit-hover"); });
      if (!t) { tag.hidden = true; return; }
      t.classList.add("is-edit-hover");
      var label = t.getAttribute("data-edit-label") || "this section";
      tag.textContent = "Tap to edit · " + label;
      var r = t.getBoundingClientRect();
      tag.hidden = false;
      var tagH = tag.offsetHeight || 24;
      var above = r.top + window.scrollY - tagH - 6;
      tag.style.top = (above >= 4 ? above : r.top + window.scrollY + 8) + "px";
      tag.style.left = Math.max(8, r.right + window.scrollX - tag.offsetWidth - 8) + "px";
    });

    document.addEventListener("click", function (e) {
      var t = targetFrom(e.target);
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      $all(".is-edit-selected").forEach(function (el) { el.classList.remove("is-edit-selected"); });
      t.classList.add("is-edit-selected");
      var payload = {
        type: "fic-select",
        target: t.getAttribute("data-edit-target"),
        id: t.getAttribute("data-dish") || "",
        label: t.getAttribute("data-edit-label") || ""
      };
      if (window.parent && window.parent !== window) window.parent.postMessage(payload, location.origin);
    }, true);

    window.addEventListener("message", function (e) {
      if (e.origin !== location.origin) return;
      var data = e.data || {};
      if (data.type === "fic-apply" && data.content) {
        applyContent(data.content, { pill: false });
      }
      if (data.type === "fic-scroll" && (data.id || data.selector)) {
        var el = data.id === "menu" ? $("#menu") : document.querySelector('[data-dish="' + data.id + '"]');
        if (data.selector) el = $(data.selector);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });

    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "fic-ready" }, location.origin);
    }
  }

  if (editorMode) {
    $all("img").forEach(function (img) {
      img.loading = "eager";
      img.addEventListener("error", function () {
        if (img.dataset.retried) return;
        img.dataset.retried = "1";
        var src = img.getAttribute("src") || "";
        if (src.indexOf("images/") !== -1) {
          img.src = src.slice(src.indexOf("images/"));
        }
      });
    });
    setupEditorBridge();
    var draft = null;
    try { draft = store.loadDraft(); } catch (e) { draft = null; }
    applyContent(draft || store.clone(defaults));
  } else {
    var published = store.loadPublished();
    if (published) applyContent(published, { pill: true });
  }
})();

