/* Fatto in Casa shared content store.
   Defaults match the published site. Nothing on the page changes until an edit is saved. */
(function (global) {
  "use strict";

  var DRAFT_KEY = "fic_editor_draft_v1";
  var PUBLISHED_KEY = "fic_site_published_v1";

  var DEFAULT_CONTENT = {
    version: 1,
    weeklyStatus: "open",
    statusNote: "",
    announceStrip: "Weekly small-batch Italian food · Pre-orders close every Wednesday · Collection only, Sittingbourne (ME10)",
    cutoffOverride: "",
    hero: {
      title: "A little taste of Italy.",
      lead: "I'm Annette, the cook behind Fatto in Casa. I make homemade lasagne, focaccia, tiramisù and Italian dolci in my kitchen in Sittingbourne, ready for you to enjoy at home.",
      image: "images/ig-hero-lasagne-slice.jpg",
      focalX: 50,
      focalY: 72,
      zoom: 1
    },
    menuSection: {
      title: "From my oven to your table!",
      intro: "Everything is made at home in small batches. The weekly menu and prices come by email or Instagram DM, so message @fattoincasa.uk to see what's on this week."
    },
    dishes: [
      {
        id: "lasagne",
        name: "Homemade Italian Lasagne",
        builderName: "Homemade Italian Lasagne",
        cat: "savoury",
        badge: "Sunday dinner favourite",
        description: "Layers of slow-cooked ragù and creamy béchamel, baked until the top is golden and bubbling. Made fresh and ready for the table.",
        format: "Made fresh · Ready for your table",
        notes: "Made fresh and ready for your table. Made in my home kitchen — full ingredients and allergens are confirmed directly with me when you order by email or DM.",
        status: "available",
        image: "images/ig-lasagne-oven.jpg",
        alt: "Golden, bubbling homemade lasagne in a glass dish on the oven rack",
        focalX: 50,
        focalY: 50,
        zoom: 1,
        featured: false
      },
      {
        id: "barese",
        name: "Focaccia Barese",
        builderName: "Focaccia Barese",
        cat: "focaccia",
        badge: "Simple Italian flavours",
        description: "Topped with juicy tomatoes, olives, olive oil and herbs.",
        format: "Freshly baked · Small batches",
        notes: "Freshly baked and packed up fresh for your order. Made in my home kitchen — full ingredients and allergens are confirmed directly with me when you order by email or DM.",
        status: "available",
        image: "images/ig-focaccia-barese.jpg",
        alt: "Freshly baked Focaccia Barese with tomatoes and olives from Fatto in Casa",
        focalX: 50,
        focalY: 50,
        zoom: 1,
        featured: false
      },
      {
        id: "rosemary",
        name: "Olive, Rosemary & Sun-Dried Tomato Focaccia",
        builderName: "Olive, Rosemary & Sun-Dried Tomato Focaccia",
        cat: "focaccia",
        badge: "One slice? Good luck with that!",
        description: "Golden and fluffy, loaded with olives, rosemary and sun-dried tomatoes.",
        format: "Freshly baked · Small batches",
        notes: "Freshly baked and packed up fresh for your order. Made in my home kitchen — full ingredients and allergens are confirmed directly with me when you order by email or DM.",
        status: "available",
        image: "images/ig-focaccia-olive.jpg",
        alt: "Close-up of focaccia topped with green and black olives, rosemary sprigs and caramelised toppings",
        focalX: 50,
        focalY: 35,
        zoom: 1,
        featured: false
      },
      {
        id: "tiramisu",
        name: "Authentic Italian Tiramisù",
        builderName: "Authentic Italian Tiramisù",
        cat: "dolci",
        badge: "Happiness comes in layers!",
        description: "Savoiardi soaked in espresso and layered with rich mascarpone cream, dusted with cocoa and made fresh in small batches.",
        format: "Small batches · Made to order",
        notes: "Made fresh in small batches. Serving format and allergens are confirmed directly with me when you order by email or DM.",
        status: "available",
        image: "images/ig-tiramisu-cup.jpg",
        alt: "Authentic Italian tiramisù dusted with cocoa from Fatto in Casa",
        focalX: 50,
        focalY: 45,
        zoom: 1,
        featured: false
      },
      {
        id: "maritozzi",
        name: "Maritozzi",
        builderName: "Maritozzi",
        cat: "dolci",
        badge: "Too good to eat neatly!",
        description: "Soft, fluffy Italian brioche buns filled with generous clouds of fresh cream and juicy raspberries.",
        format: "Small batches · Fresh cream",
        notes: "Filled with generous clouds of fresh cream and juicy raspberries. Made in my home kitchen — full ingredients and allergens are confirmed directly with me when you order by email or DM.",
        status: "available",
        image: "",
        alt: "",
        focalX: 50,
        focalY: 50,
        zoom: 1,
        featured: false
      },
      {
        id: "eclairs",
        name: "Eclairs & Chocolate Dolci",
        builderName: "Eclairs & Chocolate Dolci",
        cat: "dolci",
        badge: "From my first local market",
        description: "Eclairs and chocolate mousse and gelato-style desserts, as seen at my first local market. Ask by DM or email what's available this week.",
        format: "Small batches",
        notes: "Made for selected weekly batches and local markets. Made in my home kitchen — full ingredients and allergens are confirmed directly with me when you order by email or DM.",
        status: "available",
        image: "",
        alt: "",
        focalX: 50,
        focalY: 50,
        zoom: 1,
        featured: false
      },
      {
        id: "celebration",
        name: "Celebration & Seasonal Tiramisù Cakes",
        builderName: "Celebration & Seasonal Tiramisù Cake",
        cat: "celebration",
        badge: "Tied with a ribbon",
        description: "Tiramisù made for special occasions, including a Christmas tiramisù ringed with savoiardi biscuits, dusted with cocoa and tied with a ribbon. Planning a celebration? Message me to talk it through.",
        format: "Made to order",
        notes: "Made for special occasions. Message me with your date and what you have in mind. Made in my home kitchen — full ingredients and allergens are confirmed directly with me when you order by email or DM.",
        status: "available",
        image: "images/ig-cake-lower.jpg",
        alt: "Christmas tiramisù cake ringed with savoiardi biscuits and tied with a gold ribbon and bow",
        focalX: 50,
        focalY: 45,
        zoom: 1,
        featured: true
      }
    ],
    story: {
      title: "Meet Annette",
      quote: "Once upon a time, I delivered Waitrose orders. Today, I'm delivering something of my own.",
      body1: "A little dream, a lot of hard work, and plenty of Italian flavour.",
      body2: "Behind every homemade lasagne, every focaccia and every tiramisù, there's me. I cook from my home kitchen in Sittingbourne, and I make food I'd be happy to put on my own family's table.",
      body3: "Made with love, inspired by Italy and brought to your table in Kent.",
      image: "images/ig-annette.jpg",
      focalX: 50,
      focalY: 15,
      zoom: 1
    },
    markets: {
      title: "Markets & celebrations",
      marketHeading: "Local Kent markets",
      marketBody: "I took Fatto in Casa to my first local market on 23 November 2026, with tiramisù, eclairs and more. Follow @fattoincasa.uk for upcoming market dates.",
      cakesHeading: "Celebration & seasonal tiramisù cakes",
      cakesBody: "Have a birthday, a family get-together or a festive table coming up? I make celebration and seasonal tiramisù cakes, like the Christmas tiramisù tied with a ribbon. Send me a DM with your date and what you have in mind, and I'll let you know what I can make."
    },
    contact: {
      orderEmail: "orders.fattoincaso@gmail.com",
      instagramHandle: "fattoincasa.uk",
      instagramUrl: "https://www.instagram.com/fattoincasa.uk/",
      collectionArea: "Sittingbourne (ME10)"
    }
  };

  var GALLERY_PHOTOS = [
    { src: "images/ig-lasagne-slice.jpg", label: "Lasagne Slice" },
    { src: "images/ig-lasagne-oven.jpg", label: "Lasagne in Oven" },
    { src: "images/ig-hero-lasagne-slice.jpg", label: "Lasagne Plate" },
    { src: "images/ig-focaccia-barese.jpg", label: "Focaccia Barese" },
    { src: "images/ig-focaccia-olive.jpg", label: "Olive & Rosemary Focaccia" },
    { src: "images/ig-focaccia-rosemary.jpg", label: "Rosemary Focaccia" },
    { src: "images/ig-focaccia-crumb.jpg", label: "Focaccia Crumb" },
    { src: "images/ig-tiramisu-cup.jpg", label: "Tiramisù Cup" },
    { src: "images/ig-cake-lower.jpg", label: "Celebration Tiramisù Cake" },
    { src: "images/ig-cake-bow.jpg", label: "Tiramisù Cake Bow" },
    { src: "images/ig-packed-boxes.jpg", label: "Packed Order Boxes" },
    { src: "images/ig-annette.jpg", label: "Annette in Kitchen" }
  ];

  var STATUS_NOTES = {
    soldout: "We're sold out for this week's batch — message me to join next week's list.",
    holiday: "Kitchen's on a short break — back soon!"
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isObject(v) {
    return v && typeof v === "object" && !Array.isArray(v);
  }

  function merge(base, extra) {
    if (!isObject(extra)) return clone(base);
    var out = clone(base);
    Object.keys(extra).forEach(function (key) {
      if (key === "dishes" && Array.isArray(extra.dishes)) {
        out.dishes = extra.dishes.map(function (d) { return clone(d); });
      } else if (isObject(extra[key]) && isObject(out[key])) {
        out[key] = merge(out[key], extra[key]);
      } else if (extra[key] !== undefined) {
        out[key] = extra[key];
      }
    });
    return out;
  }

  function readKey(key) {
    try {
      var raw = global.localStorage.getItem(key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!isObject(parsed)) return null;
      return merge(DEFAULT_CONTENT, parsed);
    } catch (e) {
      return null;
    }
  }

  function writeKey(key, content) {
    try {
      global.localStorage.setItem(key, JSON.stringify(content));
      return { ok: true, full: false };
    } catch (e) {
      var full = !!(e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014));
      return { ok: false, full: full };
    }
  }

  function loadDraft() {
    return readKey(DRAFT_KEY) || clone(DEFAULT_CONTENT);
  }

  function saveDraft(content) {
    return writeKey(DRAFT_KEY, content);
  }

  function loadPublished() {
    return readKey(PUBLISHED_KEY);
  }

  function publishDraft(content) {
    var data = content || loadDraft();
    var saved = writeKey(PUBLISHED_KEY, data);
    if (saved.ok) writeKey(DRAFT_KEY, data);
    return saved;
  }

  function resetAll() {
    try {
      global.localStorage.removeItem(DRAFT_KEY);
      global.localStorage.removeItem(PUBLISHED_KEY);
      return { ok: true };
    } catch (e) {
      return { ok: false };
    }
  }

  function sameContent(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  global.FICStore = {
    DRAFT_KEY: DRAFT_KEY,
    PUBLISHED_KEY: PUBLISHED_KEY,
    DEFAULT_CONTENT: DEFAULT_CONTENT,
    GALLERY_PHOTOS: GALLERY_PHOTOS,
    STATUS_NOTES: STATUS_NOTES,
    clone: clone,
    merge: merge,
    loadDraft: loadDraft,
    saveDraft: saveDraft,
    loadPublished: loadPublished,
    publishDraft: publishDraft,
    resetAll: resetAll,
    sameContent: sameContent
  };
})(typeof window !== "undefined" ? window : globalThis);
