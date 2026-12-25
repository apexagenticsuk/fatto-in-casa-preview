(function () {
  "use strict";

  var ORDER_EMAIL = "orders.fattoincaso@gmail.com";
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

  $all("[data-add]").forEach(function (b) {
    b.addEventListener("click", function () { change(b.getAttribute("data-add"), 1); });
  });
  $all(".step").forEach(function (b) {
    b.addEventListener("click", function () { change(b.getAttribute("data-dish"), +b.getAttribute("data-step")); });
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
})();
