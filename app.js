/* =====================================================================
   Career Plan — App logic (Fluent 2 redesign)
   Sections: utilities & icons · data indexes · theme · modal layer & toast
   · cards & list views · detail drawer · router · global search · quiz
   · FAQ · init
   ===================================================================== */
"use strict";

// ---------- Utilities ----------
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v === false || v == null) return;
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  });
  children.flat(Infinity).forEach((c) => {
    if (c == null || c === false) return;
    node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  });
  return node;
};

const SVG_NS = "http://www.w3.org/2000/svg";
const BRAND = "Career Plan";
function icon(name, cls) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", cls ? "icon " + cls : "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", "#i-" + name);
  svg.appendChild(use);
  return svg;
}
const setIcon = (svg, name) => svg.querySelector("use").setAttribute("href", "#i-" + name);

// Normalised text for matching: case-insensitive, ignores dots/punctuation ("B.Tech" ~ "btech").
const norm = (s) => String(s == null ? "" : s).toLowerCase().replace(/[.'’]/g, "").replace(/[^\p{L}\p{N}₹]+/gu, " ").trim();
const stripParens = (s) => String(s).replace(/\([^)]*\)/g, " ");
const slugify = (s) => String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
const matchesQuery = (hay, q) => !q || q.split(" ").every((word) => hay.includes(word));
const debounce = (fn, ms) => {
  let timer = 0;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
};
const formatSalary = (s) => (/^\d/.test(String(s)) ? "₹" + s : String(s));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const hasKeys = (params) => !!params && Array.from(params.keys()).length > 0;
const arr = (a) => (Array.isArray(a) ? a : []);
const isVisible = (node) => !!node && node.isConnected && node.getClientRects().length > 0;
const onMediaChange = (mq, fn) => (mq.addEventListener ? mq.addEventListener("change", fn) : mq.addListener(fn));

const mqDesktop = window.matchMedia("(min-width: 768px)");
const mqCoarse = window.matchMedia("(pointer: coarse)");
const mqReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const mqDark = window.matchMedia("(prefers-color-scheme: dark)");

function highlight(text, rawQuery) {
  const q = rawQuery.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return text;
  return [text.slice(0, i), el("mark", {}, text.slice(i, i + q.length)), text.slice(i + q.length)];
}

// ---------- Data indexes & derived relationships ----------
const STREAM_BY_ID = new Map(STREAMS.map((s) => [s.id, s]));
const COURSE_BY_ID = new Map(COURSES.map((c) => [c.id, c]));
const COURSES_BY_STREAM = new Map(STREAMS.map((s) => [s.id, COURSES.filter((c) => c.stream === s.id)]));

function uniqueSlugs(items, key) {
  const used = new Set();
  const map = new Map();
  items.forEach((item) => {
    const base = slugify(item[key]);
    let slug = base;
    for (let n = 2; used.has(slug); n += 1) slug = `${base}-${n}`;
    used.add(slug);
    map.set(item, slug);
  });
  return map;
}
const EXAM_SLUG = uniqueSlugs(EXAMS, "name");
const CAREER_SLUG = uniqueSlugs(CAREERS, "role");
const EXAM_BY_SLUG = new Map(Array.from(EXAM_SLUG, ([exam, slug]) => [slug, exam]));
const CAREER_BY_SLUG = new Map(Array.from(CAREER_SLUG, ([career, slug]) => [slug, career]));

const hrefStream = (s) => "#stream/" + s.id;
const hrefCourse = (c) => "#course/" + c.id;
const hrefExam = (e) => "#exam/" + EXAM_SLUG.get(e);
const hrefCareer = (c) => "#career/" + CAREER_SLUG.get(c);

// Exam categories are built from the values present in EXAMS; unknown future values get a neutral fallback.
const NEUTRAL_HEX = "#616161";
const EXAM_CATEGORY_META = {
  science: { label: "Science", color: "#0078d4" },
  commerce: { label: "Commerce", color: "#eaa300" },
  arts: { label: "Arts / Law", color: "#c239b3" },
  design: { label: "Design", color: "#5c2e91" },
  defence: { label: "Defence", color: "#498205" },
  uni: { label: "Universities", color: "#0099bc" },
  jobs: { label: "Government jobs", color: "#8e562e" },
};
const titleCase = (s) => String(s).replace(/[-_]+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
const knownCategoryOrder = Object.keys(EXAM_CATEGORY_META);
const EXAM_CATEGORIES = Array.from(new Set(EXAMS.map((e) => String(e.category || "").trim()).filter(Boolean)))
  .sort((a, b) => {
    const ia = knownCategoryOrder.indexOf(a);
    const ib = knownCategoryOrder.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  })
  .map((id) => Object.assign({ id }, EXAM_CATEGORY_META[id] || { label: titleCase(id), color: NEUTRAL_HEX }));
const CAT_BY_ID = new Map(EXAM_CATEGORIES.map((c) => [c.id, c]));
const categoryOf = (e) => CAT_BY_ID.get(String(e.category || "").trim()) || { id: "", label: "Exam", color: NEUTRAL_HEX };

// Optional exam level ("After Class 10" | "After Class 12" | "After graduation"); filter offers only values present.
const LEVEL_ORDER = ["after class 10", "after class 12", "after graduation"];
const levelLabel = (e) => (typeof e.level === "string" ? e.level.trim() : "");
const EXAM_LEVELS = Array.from(new Set(EXAMS.map(levelLabel).filter(Boolean)))
  .sort((a, b) => {
    const ia = LEVEL_ORDER.indexOf(a.toLowerCase());
    const ib = LEVEL_ORDER.indexOf(b.toLowerCase());
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  })
  .map((label) => ({ id: slugify(label), label }));
const LEVEL_BY_ID = new Map(EXAM_LEVELS.map((l) => [l.id, l]));
const levelIdOf = (e) => (levelLabel(e) ? slugify(levelLabel(e)) : "");
const isWebUrl = (s) => typeof s === "string" && /^https?:\/\/\S+$/i.test(s.trim());

/* Career stream groups derived from the free-text `stream` field (a career can be in several).
   Handles today's values ("Science PCM", "Arts / Commerce", "Hotel Mgmt", "Any") and the
   normalised vocabulary ("Science (PCM/PCB)", "Hotel management", "Diploma", "Paramedical", "Any stream"). */
const CAREER_GROUPS = [
  { id: "science", label: "Science", test: /science|pcm|pcb/i, color: "#0078d4" },
  { id: "commerce", label: "Commerce", test: /commerce/i, color: "#eaa300" },
  { id: "arts", label: "Arts", test: /\barts\b/i, color: "#c239b3" },
  { id: "design", label: "Design", test: /design/i, color: "#5c2e91" },
  { id: "hotel", label: "Hotel mgmt", test: /hotel/i, color: "#8e562e" },
  { id: "diploma", label: "Diploma", test: /diploma/i, color: "#038387" },
  { id: "iti", label: "ITI / Vocational", test: /\biti\b|vocational/i, color: "#ca5010" },
  { id: "paramedical", label: "Paramedical", test: /paramedical/i, color: "#c50f1f" },
  { id: "any", label: "Any stream", test: /\bany\b/i, color: "#005b70" },
];
const GROUP_BY_ID = new Map(CAREER_GROUPS.map((g) => [g.id, g]));
// Filter chips only for groups that actually have careers.
const CAREER_GROUP_OPTIONS = CAREER_GROUPS.filter((g) => CAREERS.some((c) => g.test.test(c.stream || "")));
// A career's card colour comes from the first group named in its stream text ("Design / Arts" -> Design).
function careerTone(c) {
  let best = GROUP_BY_ID.get("any");
  let bestIndex = Infinity;
  CAREER_GROUPS.forEach((g) => {
    const m = g.test.exec(c.stream || "");
    if (m && m.index < bestIndex) { best = g; bestIndex = m.index; }
  });
  return best.color;
}

/* Exam labels in STREAMS/COURSES are free text ("NEET-UG (15% AIQ via VCI)", "DTE-Maharashtra").
   Match on the normalised name, the name without brackets, a word-boundary prefix, or an
   obvious synonym. Career labels match on name, base name, or slash alternatives. */
const EXAM_ALIASES = {
  cseet: "CS CSEET",
  "symbiosis set": "SET (Symbiosis)",
  "christ univ entrance": "Christ University Entrance",
  "christ entrance": "Christ University Entrance",
};
const examKeys = new Map();
EXAMS.forEach((e) => [norm(e.name), norm(stripParens(e.name))].forEach((k) => { if (k && !examKeys.has(k)) examKeys.set(k, e); }));
Object.entries(EXAM_ALIASES).forEach(([k, name]) => { const e = EXAMS.find((x) => x.name === name); if (e) examKeys.set(k, e); });
function findExam(label) {
  const full = norm(label);
  const base = norm(stripParens(label));
  if (examKeys.has(full)) return examKeys.get(full);
  if (examKeys.has(base)) return examKeys.get(base);
  let best = null;
  let bestLength = 0;
  examKeys.forEach((exam, key) => {
    if (key.length > bestLength && full.startsWith(key + " ")) { best = exam; bestLength = key.length; }
  });
  return best;
}

const CAREER_ALIASES = { "registered nurse": "Nurse" };
const careerLabelKeys = (label) => {
  const base = stripParens(label);
  const keys = [norm(label), norm(base)];
  if (base.includes("/")) base.split("/").forEach((part) => keys.push(norm(part)));
  return keys.filter(Boolean);
};
const careerKeys = new Map();
CAREERS.forEach((c) => careerLabelKeys(c.role).forEach((k) => { if (!careerKeys.has(k)) careerKeys.set(k, c); }));
Object.entries(CAREER_ALIASES).forEach(([k, role]) => { const c = CAREERS.find((x) => x.role === role); if (c) careerKeys.set(k, c); });
function findCareer(label) {
  const key = careerLabelKeys(label).find((k) => careerKeys.has(k));
  return key ? careerKeys.get(key) : null;
}

const EXAM_COURSES = new Map(EXAMS.map((e) => [e, []]));
const EXAM_STREAMS = new Map(EXAMS.map((e) => [e, []]));
const CAREER_COURSES = new Map(CAREERS.map((c) => [c, []]));
const addUnique = (list, item) => { if (!list.includes(item)) list.push(item); };
COURSES.forEach((course) => {
  arr(course.exams).forEach((label) => { const exam = findExam(label); if (exam) addUnique(EXAM_COURSES.get(exam), course); });
  arr(course.careers).forEach((label) => { const career = findCareer(label); if (career) addUnique(CAREER_COURSES.get(career), course); });
});
STREAMS.forEach((stream) => arr(stream.topExams).forEach((label) => {
  const exam = findExam(label);
  if (exam) addUnique(EXAM_STREAMS.get(exam), stream);
}));

// One haystack per item, shared by list views and global search so their counts agree.
const HAY = new Map();
STREAMS.forEach((s) => HAY.set(s, norm([s.name, s.tagline, s.bestFor, ...arr(s.chips), ...arr(s.subjects), ...arr(s.leadsTo), ...arr(s.topExams)].join(" "))));
COURSES.forEach((c) => {
  const s = STREAM_BY_ID.get(c.stream);
  HAY.set(c, norm([c.name, c.desc, c.eligibility, s ? s.name : "", ...arr(c.exams), ...arr(c.careers), ...arr(c.colleges)].join(" ")));
});
EXAMS.forEach((e) => HAY.set(e, norm([e.name, e.body, e.desc, e.for, e.when, e.eligibility, levelLabel(e), categoryOf(e).label].join(" "))));
CAREERS.forEach((c) => HAY.set(c, norm([c.role, c.desc, c.qual, c.stream, c.salary].join(" "))));

// ---------- Tones: pastel category surfaces ----------
// Precomputed so no color-mix() is needed: light = hue mixed into white, dark = hue mixed into
// #292929. --t-ink is the hue darkened/lightened until it passes AA (>= 4.6:1) on --t-strong.
const BRAND_HEX = "#0f6cbd";
const TONE_MIX = {
  light: { base: [255, 255, 255], toward: [0, 0, 0], bg: 0.08, hover: 0.12, border: 0.28, strong: 0.18 },
  dark: { base: [41, 41, 41], toward: [255, 255, 255], bg: 0.12, hover: 0.16, border: 0.38, strong: 0.24 },
};
const rgbOf = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  const n = parseInt(m ? m[1] : "616161", 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixRgb = (a, b, t) => a.map((v, i) => v * t + b[i] * (1 - t));
const toHex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const channel = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const luminance = (c) => 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
const contrastRatio = (a, b) => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
function toneInk(accent, background, toward) {
  for (let step = 0; step <= 20; step += 1) {
    const ink = mixRgb(toward, accent, step / 20);
    if (contrastRatio(ink, background) >= 4.6) return ink;
  }
  return toward;
}
const toneKey = (hex) => String(hex || "#616161").replace("#", "").toLowerCase();
const toneClass = (hex) => "tone-" + toneKey(hex);
function installTones(hexes) {
  const rules = [];
  new Set(hexes.map(toneKey)).forEach((key) => {
    const accent = rgbOf(key);
    Object.entries(TONE_MIX).forEach(([theme, m]) => {
      const tint = (t) => toHex(mixRgb(accent, m.base, t));
      const strong = mixRgb(accent, m.base, m.strong);
      const vars = `--t-accent:#${key};--t-bg:${tint(m.bg)};--t-hover:${tint(m.hover)};--t-border:${tint(m.border)};--t-strong:${toHex(strong)};--t-ink:${toHex(toneInk(accent, strong, m.toward))}`;
      rules.push(`${theme === "dark" ? '[data-theme="dark"] ' : ""}.tone-${key}{${vars}}`);
    });
  });
  document.head.appendChild(el("style", { id: "tones" }, rules.join("\n")));
}
installTones([BRAND_HEX, NEUTRAL_HEX, ...STREAMS.map((s) => s.color), ...EXAM_CATEGORIES.map((c) => c.color), ...CAREER_GROUPS.map((g) => g.color)]);

// ---------- Theme ----------
const THEME_KEY = "careerplan-theme";
const THEME_COLORS = { light: "#0f6cbd", dark: "#115ea3" };
const themeToggle = $("#themeToggle");
const themeMeta = $('meta[name="theme-color"]');
function readStoredTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "dark" || t === "light" ? t : null;
  } catch (e) {
    return null;
  }
}
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  if (themeMeta) themeMeta.setAttribute("content", THEME_COLORS[theme]);
  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  themeToggle.setAttribute("aria-label", label);
  themeToggle.title = label;
}
themeToggle.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* storage unavailable: theme still applies */ }
  applyTheme(next);
});
onMediaChange(mqDark, () => { if (!readStoredTheme()) applyTheme(mqDark.matches ? "dark" : "light"); });
applyTheme(readStoredTheme() || (mqDark.matches ? "dark" : "light"));

// ---------- Modal layer, live region & toast ----------
const appEl = $("#app");
const supportsInert = "inert" in HTMLElement.prototype;
const modalReasons = new Set();
function setModal(reason, on) {
  if (on) modalReasons.add(reason);
  else modalReasons.delete(reason);
  const active = modalReasons.size > 0;
  if (supportsInert) appEl.inert = active;
  else if (active) appEl.setAttribute("aria-hidden", "true");
  else appEl.removeAttribute("aria-hidden");
  document.documentElement.classList.toggle("is-locked", active);
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const focusablesIn = (root) => $$(FOCUSABLE, root).filter(isVisible);

const liveRegion = $("#liveRegion");
const announce = debounce((text) => {
  liveRegion.textContent = "";
  setTimeout(() => { liveRegion.textContent = text; }, 60);
}, 450);

const toastRegion = $("#toastRegion");
function showToast(text, intent = "success") {
  const toast = el("div", { class: `toast toast-${intent}` }, icon(intent === "success" ? "check-circle" : "warning"), el("span", {}, text));
  toastRegion.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}

// ---------- Shared building blocks ----------
function setFieldValue(input, value) {
  if (input.value !== value) input.value = value;
  if (input.syncField) input.syncField();
}
// Wires a SearchBox: has-value state, clear (dismiss) button, change callback.
function bindField(input, onChange) {
  const field = input.closest(".field");
  const clear = field.querySelector(".field-clear");
  input.syncField = () => {
    const has = input.value.length > 0;
    field.classList.toggle("has-value", has);
    if (clear) clear.hidden = !has;
  };
  input.addEventListener("input", () => { input.syncField(); onChange(input.value); });
  if (clear) {
    clear.addEventListener("click", () => {
      input.value = "";
      input.syncField();
      onChange("");
      input.focus();
    });
  }
  input.syncField();
}
function setSelect(select, value) {
  select.value = value;
  select.closest(".dropdown").classList.toggle("is-active", !!value);
}
function renderChips(container, options, onSelect) {
  options.forEach((o) => {
    container.appendChild(el("button", { type: "button", class: "chip", "aria-pressed": "false", "data-value": o.id, onclick: () => onSelect(o.id) },
      o.color ? el("span", { class: `chip-dot ${toneClass(o.color)}`, "aria-hidden": "true" }) : null,
      o.label));
  });
}
function syncChips(container, value) {
  $$(".chip", container).forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.value === value)));
}
function emptyState(title, text, onReset) {
  return el("div", { class: "empty-state" },
    el("span", { class: "empty-icon", "aria-hidden": "true" }, icon("search")),
    el("p", { class: "empty-title" }, title),
    el("p", { class: "empty-text" }, text),
    el("button", { type: "button", class: "btn", onclick: onReset }, "Clear filters"));
}
function countNodes(shown, total, [one, many], filtered) {
  if (!filtered) return ["Showing all ", el("strong", {}, String(total)), ` ${total === 1 ? one : many}`];
  if (!shown) return [`No ${many} found`];
  return ["Showing ", el("strong", {}, String(shown)), ` of ${total} ${total === 1 ? one : many}`];
}
const countText = (...args) => countNodes(...args).map((n) => (typeof n === "string" ? n : n.textContent)).join("");

// ---------- Cards ----------
function renderStreamCard(s) {
  const courses = COURSES_BY_STREAM.get(s.id) || [];
  const sub = [s.duration, courses.length ? plural(courses.length, "course", "courses") : null].filter(Boolean).join(" · ");
  return el("a", { class: `card card-link card-tinted stream-card ${toneClass(s.color)}`, href: hrefStream(s), "aria-labelledby": `st-${s.id}`, "aria-describedby": `sd-${s.id}` },
    el("div", { class: "stream-card-head" },
      el("span", { class: "icon-tile", "aria-hidden": "true" }, s.icon),
      el("div", { class: "stream-card-heading" },
        el("h3", { class: "card-title", id: `st-${s.id}` }, s.name),
        el("p", { class: "card-sub", id: `sd-${s.id}` }, sub))),
    el("p", { class: "card-text clamp-3" }, s.tagline),
    el("ul", { class: "tag-list", "aria-label": "Top pathways" }, s.chips.slice(0, 5).map((chip) => el("li", { class: "tag" }, chip))),
    el("span", { class: "card-cta", "aria-hidden": "true" }, "Explore stream", icon("chevron-right")));
}

function renderCourseCard(c) {
  const s = STREAM_BY_ID.get(c.stream);
  return el("a", { class: `card card-link card-tinted course-card ${toneClass(s ? s.color : null)}`, href: hrefCourse(c), "aria-labelledby": `ct-${c.id}`, "aria-describedby": `cm-${c.id}` },
    s ? el("span", { class: "badge badge-accent" }, s.name) : null,
    el("h2", { class: "card-title", id: `ct-${c.id}` }, c.name),
    el("ul", { class: "card-meta", id: `cm-${c.id}` },
      el("li", {}, icon("clock"), c.duration),
      el("li", {}, icon(c.entrance === "yes" ? "clipboard" : "check-circle"), c.entrance === "yes" ? "Entrance exam" : "Direct admission")),
    el("p", { class: "card-text clamp-3" }, c.desc),
    el("div", { class: "card-careers" },
      el("span", { class: "card-label" }, "Top careers"),
      el("ul", { class: "tag-list" }, c.careers.slice(0, 3).map((x) => el("li", { class: "tag" }, x)))),
    el("span", { class: "card-cta", "aria-hidden": "true" }, "View details", icon("chevron-right")));
}

function renderExamCard(e) {
  const cat = categoryOf(e);
  const level = levelLabel(e);
  const slug = EXAM_SLUG.get(e);
  return el("a", { class: `card card-link card-tinted exam-card ${toneClass(cat.color)}`, href: hrefExam(e), "aria-labelledby": `et-${slug}`, "aria-describedby": `ed-${slug}` },
    el("h2", { class: "card-title", id: `et-${slug}` }, e.name),
    el("div", { class: "card-meta-stack", id: `ed-${slug}` },
      el("div", { class: "badge-row" },
        el("span", { class: "badge badge-accent" }, cat.label),
        level ? el("span", { class: "badge badge-level" }, level) : null),
      el("p", { class: "meta-line" }, icon("building"), e.body),
      el("p", { class: "meta-line" }, icon("calendar"), e.when)));
}

function renderCareerCard(c) {
  const slug = CAREER_SLUG.get(c);
  const desc = typeof c.desc === "string" ? c.desc.trim() : "";
  return el("a", { class: `card card-link card-tinted career-card ${toneClass(careerTone(c))}`, href: hrefCareer(c), "aria-labelledby": `ct-${slug}`, "aria-describedby": `cd-${slug}` },
    el("h2", { class: "card-title", id: `ct-${slug}` }, c.role),
    desc ? el("p", { class: "card-text clamp-2" }, desc) : null,
    desc
      ? el("p", { class: "meta-line" }, icon("hat"), el("span", { class: "clamp-2" }, c.qual))
      : el("p", { class: "card-text clamp-2" }, c.qual),
    el("div", { class: "card-foot", id: `cd-${slug}` },
      el("span", { class: "badge badge-success", title: "Entry salary" }, el("span", { class: "sr-only" }, "Entry salary: "), formatSalary(c.salary)),
      el("span", { class: "card-sub" }, c.stream)));
}

// ---------- Home (streams) ----------
const STATS = [
  { value: STREAMS.length, label: "Streams", href: "#streams", icon: "compass", scroll: "streamSection" },
  { value: COURSES.length, label: "Courses", href: "#courses", icon: "hat" },
  { value: EXAMS.length, label: "Exams", href: "#exams", icon: "clipboard" },
  { value: CAREERS.length, label: "Careers", href: "#careers", icon: "briefcase" },
];
$("#heroStats").append(...STATS.map((s) => el("li", {},
  el("a", { class: "stat", href: s.href, "data-scroll": s.scroll || null },
    icon(s.icon),
    el("span", { class: "stat-value" }, String(s.value)),
    el("span", { class: "stat-label" }, s.label)))));
$("#streamGrid").append(...STREAMS.map(renderStreamCard));

// ---------- List views (courses, exams, careers) ----------
const LISTS = {};
let syncUrlNow = () => {};

function createListView(cfg) {
  const grid = $(cfg.grid);
  const countEl = $(cfg.count);
  const resetBtn = $(cfg.reset);
  const emptySlot = $(cfg.empty);
  const total = cfg.items.length;
  const entries = cfg.items.map((item) => {
    const card = cfg.render(item);
    grid.appendChild(card);
    return { item, card, hay: HAY.get(item) };
  });
  const keys = Object.keys(cfg.defaults);
  const ctl = {
    state: Object.assign({}, cfg.defaults),
    isDefault: () => keys.every((k) => (k === "q" ? !norm(ctl.state.q) : ctl.state[k] === cfg.defaults[k])),
    set(partial, { replace = false, speak = false } = {}) {
      ctl.state = Object.assign({}, replace ? cfg.defaults : ctl.state, partial);
      ctl.apply(speak);
    },
    apply(speak) {
      const q = norm(ctl.state.q);
      let shown = 0;
      entries.forEach((entry) => {
        const ok = matchesQuery(entry.hay, q) && cfg.match(entry.item, ctl.state);
        entry.card.hidden = !ok;
        if (ok) shown += 1;
      });
      const filtered = !ctl.isDefault();
      grid.hidden = shown === 0;
      emptySlot.hidden = shown !== 0;
      resetBtn.hidden = !filtered;
      countEl.textContent = "";
      countEl.append(...countNodes(shown, total, cfg.noun, filtered));
      cfg.sync(ctl.state);
      if (speak) announce(countText(shown, total, cfg.noun, filtered));
    },
    reset() {
      ctl.set({}, { replace: true, speak: true });
      syncUrlNow();
    },
    fromParams(params) {
      const next = {};
      keys.forEach((k) => {
        const v = params.get(k);
        if (v != null && cfg.valid(k, v)) next[k] = v;
      });
      return next;
    },
    hash() {
      const params = new URLSearchParams();
      keys.forEach((k) => {
        const v = k === "q" ? String(ctl.state.q).trim() : ctl.state[k];
        if (v && v !== cfg.defaults[k]) params.set(k, v);
      });
      const qs = params.toString();
      return "#" + cfg.name + (qs ? "?" + qs : "");
    },
  };
  emptySlot.appendChild(emptyState(cfg.emptyTitle, cfg.emptyText, () => { ctl.reset(); cfg.focusFirst(); }));
  resetBtn.addEventListener("click", () => { ctl.reset(); cfg.focusFirst(); });
  LISTS[cfg.name] = ctl;
  return ctl;
}

// Courses
const courseQuery = $("#courseQuery");
const courseStream = $("#courseStream");
const courseDuration = $("#courseDuration");
const courseEntrance = $("#courseEntrance");
STREAMS.forEach((s) => courseStream.appendChild(el("option", { value: s.id }, `${s.name} (${(COURSES_BY_STREAM.get(s.id) || []).length})`)));
const courseList = createListView({
  name: "courses",
  items: COURSES,
  grid: "#courseGrid", count: "#courseCount", reset: "#courseReset", empty: "#courseEmpty",
  noun: ["course", "courses"],
  defaults: { q: "", stream: "", dur: "", entrance: "" },
  valid: (k, v) => k === "q" || (k === "stream" && STREAM_BY_ID.has(v)) || (k === "dur" && ["short", "mid", "long"].includes(v)) || (k === "entrance" && ["yes", "no"].includes(v)),
  match: (c, s) => (!s.stream || c.stream === s.stream) && (!s.dur || c.durBucket === s.dur) && (!s.entrance || c.entrance === s.entrance),
  render: renderCourseCard,
  sync: (s) => {
    setFieldValue(courseQuery, s.q);
    setSelect(courseStream, s.stream);
    setSelect(courseDuration, s.dur);
    setSelect(courseEntrance, s.entrance);
  },
  emptyTitle: "No courses match",
  emptyText: "Try another word, or clear the filters to see every course.",
  focusFirst: () => courseQuery.focus(),
});

// Exams
const examQuery = $("#examQuery");
const examChips = $("#examChips");
const examLevel = $("#examLevel");
const examCatSelect = $("#examCatSelect");
const fillSelect = (select, allLabel, options) => {
  select.textContent = "";
  select.append(el("option", { value: "" }, allLabel), ...options.map((o) => el("option", { value: o.id }, o.label)));
};
fillSelect(examCatSelect, "All categories", EXAM_CATEGORIES);
fillSelect(examLevel, "All levels", EXAM_LEVELS);
$("#examLevelWrap").hidden = EXAM_LEVELS.length === 0; // shown once exams carry a `level`
renderChips(examChips, [{ id: "", label: "All" }, ...EXAM_CATEGORIES], (id) => { examList.set({ cat: id }, { speak: true }); syncUrlNow(); });
const examList = createListView({
  name: "exams",
  items: EXAMS,
  grid: "#examGrid", count: "#examCount", reset: "#examReset", empty: "#examEmpty",
  noun: ["exam", "exams"],
  defaults: { q: "", cat: "", level: "" },
  valid: (k, v) => k === "q" || (k === "cat" && CAT_BY_ID.has(v)) || (k === "level" && LEVEL_BY_ID.has(v)),
  match: (e, s) => (!s.cat || categoryOf(e).id === s.cat) && (!s.level || levelIdOf(e) === s.level),
  render: renderExamCard,
  sync: (s) => {
    setFieldValue(examQuery, s.q);
    syncChips(examChips, s.cat);
    setSelect(examCatSelect, s.cat);
    setSelect(examLevel, s.level);
  },
  emptyTitle: "No exams match",
  emptyText: "Try another exam name or conducting body, or clear the filters.",
  focusFirst: () => examQuery.focus(),
});

// Careers
const careerQuery = $("#careerQuery");
const careerChips = $("#careerChips");
const careerGroupSelect = $("#careerGroupSelect");
fillSelect(careerGroupSelect, "All streams", CAREER_GROUP_OPTIONS);
renderChips(careerChips, [{ id: "", label: "All" }, ...CAREER_GROUP_OPTIONS], (id) => { careerList.set({ group: id }, { speak: true }); syncUrlNow(); });
const careerList = createListView({
  name: "careers",
  items: CAREERS,
  grid: "#careerGrid", count: "#careerCount", reset: "#careerReset", empty: "#careerEmpty",
  noun: ["career", "careers"],
  defaults: { q: "", group: "" },
  valid: (k, v) => k === "q" || (k === "group" && GROUP_BY_ID.has(v)),
  // "Any stream" careers are open to every stream, so they also appear under each specific stream group.
  match: (c, s) => !s.group || GROUP_BY_ID.get(s.group).test.test(c.stream || "") || (s.group !== "any" && GROUP_BY_ID.get("any").test.test(c.stream || "")),
  render: renderCareerCard,
  sync: (s) => {
    setFieldValue(careerQuery, s.q);
    syncChips(careerChips, s.group);
    setSelect(careerGroupSelect, s.group);
  },
  emptyTitle: "No careers match",
  emptyText: "Try another role or qualification, or clear the filters.",
  focusFirst: () => careerQuery.focus(),
});

const syncUrlSoon = debounce(() => syncUrlNow(), 350);
bindField(courseQuery, (v) => { courseList.set({ q: v }, { speak: true }); syncUrlSoon(); });
bindField(examQuery, (v) => { examList.set({ q: v }, { speak: true }); syncUrlSoon(); });
bindField(careerQuery, (v) => { careerList.set({ q: v }, { speak: true }); syncUrlSoon(); });
[
  [courseStream, courseList, "stream"], [courseDuration, courseList, "dur"], [courseEntrance, courseList, "entrance"],
  [examCatSelect, examList, "cat"], [examLevel, examList, "level"], [careerGroupSelect, careerList, "group"],
].forEach(([select, listView, key]) => {
  select.addEventListener("change", () => { listView.set({ [key]: select.value }, { speak: true }); syncUrlNow(); });
});
Object.values(LISTS).forEach((listView) => listView.apply(false));

// Filter chips wrap; on phones, if a chip set would need more than 3 rows, show its dropdown instead.
const CHIP_FILTERS = [
  { view: "exams", row: $("#examChipRow"), dropdown: $("#examCatWrap") },
  { view: "careers", row: $("#careerChipRow"), dropdown: $("#careerGroupWrap") },
];
function fitChipFilters() {
  CHIP_FILTERS.forEach((f) => {
    if (app.view !== f.view) return;
    f.row.hidden = false;
    f.dropdown.hidden = true;
    if (mqDesktop.matches) return;
    const rows = new Set($$(".chip", f.row).map((chip) => chip.offsetTop)).size;
    if (rows > 3) {
      f.row.hidden = true;
      f.dropdown.hidden = false;
    }
  });
}
window.addEventListener("resize", debounce(fitChipFilters, 150));

// ---------- Detail drawer ----------
const drawer = $("#drawer");
const drawerSurface = $("#drawerSurface");
const drawerTitle = $("#drawerTitle");
const drawerKicker = $("#drawerKicker");
const drawerBody = $("#drawerBody");
const drawerBack = $("#drawerBack");
const drawerShare = $("#drawerShare");
let drawerHideTimer = 0;

const DISCLAIMER = "Eligibility, fees, exam dates and salaries change every year. Always verify on the official body's website before applying. Data compiled using AI; AI may introduce errors.";

const section = (title, ...content) => el("section", { class: "detail-section" }, el("h3", {}, title), ...content);
const tagList = (items) => el("ul", { class: "tag-list" }, arr(items).map((t) => el("li", { class: "tag tag-md" }, t)));
function facts(rows) {
  return el("dl", { class: "facts" }, rows.filter((row) => row && row[2]).map(([iconName, label, value]) =>
    el("div", { class: "fact" + (String(value).length > 32 ? " fact-wide" : "") },
      el("dt", {}, icon(iconName), label),
      el("dd", {}, value))));
}
function examTags(labels) {
  return el("ul", { class: "tag-list" }, arr(labels).map((label) => {
    const exam = findExam(label);
    return el("li", {}, exam
      ? el("a", { class: "tag tag-md tag-link", href: hrefExam(exam) }, label, icon("chevron-right"))
      : el("span", { class: "tag tag-md" }, label));
  }));
}
const rowText = (primary, secondary) => el("span", { class: "list-row-text" },
  el("span", { class: "list-row-primary" }, primary),
  secondary ? el("span", { class: "list-row-secondary" }, secondary) : null);
const linkRow = (href, lead, primary, secondary) => el("li", {}, el("a", { class: "list-row", href }, lead, rowText(primary, secondary), icon("chevron-right", "chev")));
const plainRow = (iconName, text) => el("li", {}, el("div", { class: "list-row" }, icon(iconName), rowText(text)));
const plainList = (items, iconName) => el("ul", { class: "list" }, arr(items).map((x) => plainRow(iconName, x)));
const courseRows = (courses) => el("ul", { class: "list" }, courses.map((c) => {
  const s = STREAM_BY_ID.get(c.stream);
  return linkRow(hrefCourse(c), icon("hat"), c.name, `${s ? s.name + " · " : ""}${c.duration}`);
}));
const streamRows = (streams) => el("ul", { class: "list" }, streams.map((s) =>
  linkRow(hrefStream(s), el("span", { class: `icon-tile icon-tile-sm ${toneClass(s.color)}`, "aria-hidden": "true" }, s.icon), s.name, s.duration)));
const careerRows = (labels) => el("ul", { class: "list" }, arr(labels).map((label) => {
  const career = findCareer(label);
  return career
    ? linkRow(hrefCareer(career), icon("briefcase"), label, `${formatSalary(career.salary)} entry salary`)
    : plainRow("briefcase", label);
}));
function prosCons(pros, cons, consTitle) {
  const block = (cls, iconName, title, items) => el("section", { class: `message ${cls}` },
    el("h3", {}, icon(iconName), title),
    el("ul", {}, arr(items).map((x) => el("li", {}, x))));
  return el("div", { class: "pros-cons" },
    block("message-success", "check-circle", "Pros", pros),
    block("message-warning", "warning", consTitle, cons));
}
const detailNote = () => el("p", { class: "detail-note" }, icon("info"), DISCLAIMER);

function detailStream(s) {
  const courses = COURSES_BY_STREAM.get(s.id) || [];
  return {
    kicker: "Stream",
    title: s.name,
    body: el("div", { class: `detail ${toneClass(s.color)}` },
      el("div", { class: "detail-intro" },
        el("span", { class: "icon-tile icon-tile-lg", "aria-hidden": "true" }, s.icon),
        el("p", { class: "detail-lead" }, s.tagline)),
      facts([["clock", "Duration", s.duration], ["money", "Typical salary (entry)", s.avgSalary], ["person", "Best for", s.bestFor]]),
      section("Popular pathways", tagList(s.chips)),
      section("Core subjects (Class 11–12)", tagList(s.subjects)),
      section("Top entrance exams", examTags(s.topExams)),
      section("What comes next", plainList(s.leadsTo, "arrow-right")),
      prosCons(s.pros, s.cons, "Things to consider"),
      courses.length
        ? section(`Courses under ${s.name} (${courses.length})`,
          courseRows(courses),
          el("a", { class: "btn", href: `#courses?stream=${encodeURIComponent(s.id)}` },
            courses.length === 1 ? "Open in Courses" : `See all ${courses.length} courses`, icon("arrow-right")))
        : null,
      detailNote()),
  };
}

function detailCourse(c) {
  const s = STREAM_BY_ID.get(c.stream);
  return {
    kicker: s ? `Course · ${s.name}` : "Course",
    title: c.name,
    body: el("div", { class: `detail ${toneClass(s ? s.color : null)}` },
      s ? el("p", { class: "detail-stream" }, "Stream",
        el("a", { class: "tag tag-md tag-link", href: hrefStream(s) }, el("span", { "aria-hidden": "true" }, s.icon), s.name, icon("chevron-right"))) : null,
      el("p", { class: "detail-lead" }, c.desc),
      facts([
        ["clock", "Duration", c.duration],
        [c.entrance === "yes" ? "clipboard" : "check-circle", "Admission", c.entrance === "yes" ? "Entrance exam required" : "Direct admission"],
        ["money", "Typical salary (entry)", c.salary],
        ["tag", "Typical fees", c.fees],
        ["person", "Eligibility", c.eligibility],
      ]),
      section("Entrance exams", examTags(c.exams)),
      section("Top colleges in India", plainList(c.colleges, "building")),
      section("Career roles", careerRows(c.careers)),
      prosCons(c.pros, c.cons, "Watch-outs"),
      detailNote()),
  };
}

function detailExam(e) {
  const cat = categoryOf(e);
  const level = levelLabel(e);
  const courses = EXAM_COURSES.get(e) || [];
  const streams = EXAM_STREAMS.get(e) || [];
  const eligibility = typeof e.eligibility === "string" ? e.eligibility.trim() : "";
  return {
    kicker: `Entrance exam · ${cat.label}`,
    title: e.name,
    body: el("div", { class: `detail ${toneClass(cat.color)}` },
      el("div", { class: "badge-row" },
        el("span", { class: "badge badge-accent" }, cat.label),
        level ? el("span", { class: "badge badge-level" }, level) : null),
      el("p", { class: "detail-lead" }, e.desc),
      facts([
        ["building", "Conducted by", e.body],
        ["calendar", "When", e.when],
        eligibility ? ["person", "Who can apply", eligibility] : null,
      ]),
      isWebUrl(e.site)
        ? el("a", { class: "btn", href: e.site.trim(), target: "_blank", rel: "noopener" },
          "Official website", icon("open"), el("span", { class: "sr-only" }, " (opens in a new tab)"))
        : null,
      section("What it's for", el("p", { class: "detail-text" }, e.for)),
      section(`Courses that accept ${e.name}`, courses.length
        ? courseRows(courses)
        : el("p", { class: "detail-muted" }, "No course in this guide lists this exam yet. See what it's for above.")),
      streams.length ? section(`Streams that list ${e.name}`, streamRows(streams)) : null,
      detailNote()),
  };
}

function detailCareer(c) {
  const courses = CAREER_COURSES.get(c) || [];
  const related = CAREERS.filter((x) => x !== c && x.stream === c.stream);
  const desc = typeof c.desc === "string" ? c.desc.trim() : "";
  return {
    kicker: "Career",
    title: c.role,
    body: el("div", { class: `detail ${toneClass(careerTone(c))}` },
      desc ? el("p", { class: "detail-lead" }, desc) : null,
      facts([["hat", "Qualification", c.qual], ["compass", "Stream", c.stream], ["money", "Entry salary", formatSalary(c.salary)]]),
      section("Courses that lead here", courses.length
        ? courseRows(courses)
        : el("p", { class: "detail-muted" }, "No course in this guide is mapped to this role yet. Check the qualification above.")),
      related.length
        ? section(`More careers in ${c.stream}`, el("ul", { class: "list" }, related.map((r) =>
          linkRow(hrefCareer(r), icon("briefcase"), r.role, `${formatSalary(r.salary)} · ${r.qual}`))))
        : null,
      detailNote()),
  };
}

const DETAILS = {
  stream: { view: "streams", find: (key) => STREAM_BY_ID.get(key), render: detailStream },
  course: { view: "courses", find: (key) => COURSE_BY_ID.get(key), render: detailCourse },
  exam: { view: "exams", find: (key) => EXAM_BY_SLUG.get(key), render: detailExam },
  career: { view: "careers", find: (key) => CAREER_BY_SLUG.get(key), render: detailCareer },
};

const depthOf = (state) => (state && typeof state.d === "number" ? state.d : 0);

function openDrawer(type, item) {
  const wasOpen = !!app.detail;
  if (!wasOpen) {
    const active = document.activeElement;
    app.invoker = app.pendingInvoker || (active && active !== document.body ? active : null);
  }
  app.pendingInvoker = null;
  app.detail = { type, item };
  const { kicker, title, body } = DETAILS[type].render(item);
  drawerKicker.textContent = kicker;
  drawerTitle.textContent = title;
  drawerBody.textContent = "";
  drawerBody.appendChild(body);
  drawerBack.hidden = depthOf(history.state) < 2;
  document.title = `${title} · ${BRAND}`;
  if (!wasOpen) {
    clearTimeout(drawerHideTimer);
    drawer.hidden = false;
    void drawer.offsetWidth; // commit the closed state so the enter transition runs
    drawer.classList.add("is-open");
    setModal("drawer", true);
  }
  // Reset only once visible: Chrome restores a hidden element's old scroll offset when it reappears.
  drawerBody.scrollTop = 0;
  drawerTitle.focus({ preventScroll: true });
}

function closeDrawer(restoreFocus) {
  if (!app.detail) return;
  app.detail = null;
  drawer.classList.remove("is-open");
  setModal("drawer", false);
  clearTimeout(drawerHideTimer);
  drawerHideTimer = setTimeout(() => {
    drawer.hidden = true;
    drawerBody.textContent = "";
  }, mqReducedMotion.matches ? 0 : 220);
  document.title = VIEW_TITLES[app.view] || HOME_TITLE;
  const target = app.invoker;
  app.invoker = null;
  if (restoreFocus) {
    if (isVisible(target)) target.focus({ preventScroll: true });
    else focusViewHeading();
  }
}

// Close = go back past every detail entry this session pushed (no junk history left behind).
function requestCloseDrawer() {
  if (!app.detail) return;
  const depth = depthOf(history.state);
  if (depth > 0) history.go(-depth);
  else navigate(viewHash(app.view), { replace: true, source: "pop" });
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) { /* fall through to the legacy path */ }
  }
  const previous = document.activeElement;
  const helper = el("textarea", { class: "clipboard-helper", readonly: true, "aria-hidden": "true", tabindex: "-1" });
  helper.value = text;
  drawerSurface.appendChild(helper);
  helper.select();
  helper.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  helper.remove();
  if (previous && previous.focus) previous.focus({ preventScroll: true });
  return ok;
}
const canNativeShare = () => mqCoarse.matches && typeof navigator.share === "function";
function syncShareButton() {
  const label = canNativeShare() ? "Share" : "Copy link";
  drawerShare.setAttribute("aria-label", label);
  drawerShare.title = label;
  setIcon(drawerShare.querySelector(".icon"), canNativeShare() ? "share" : "link");
}
async function shareCurrent() {
  const url = location.href;
  if (canNativeShare()) {
    try {
      await navigator.share({ title: document.title, url });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }
  const ok = await copyText(url);
  showToast(ok ? "Link copied" : "Couldn't copy the link. Copy it from the address bar.", ok ? "success" : "warning");
}

drawer.addEventListener("click", (e) => { if (e.target.closest("[data-drawer-close]")) requestCloseDrawer(); });
drawerBack.addEventListener("click", () => history.back());
drawerShare.addEventListener("click", shareCurrent);
onMediaChange(mqCoarse, syncShareButton);
syncShareButton();

// ---------- Router ----------
const HOME_TITLE = document.title;
const VIEW_TITLES = {
  streams: HOME_TITLE,
  courses: `Courses · ${BRAND}`,
  exams: `Entrance exams · ${BRAND}`,
  careers: `Careers · ${BRAND}`,
  quiz: `Aptitude quiz · ${BRAND}`,
  faq: `FAQ · ${BRAND}`,
};
const VIEW_ALIASES = { "": "streams", top: "streams", home: "streams", streams: "streams", courses: "courses", explorer: "courses", exams: "exams", careers: "careers", quiz: "quiz", faq: "faq" };
const VIEW_EL = new Map($$(".view").map((v) => [v.dataset.view, v]));
const VIEW_HEADING = new Map(Array.from(VIEW_EL, ([name, v]) => [name, $("[tabindex='-1']", v)]));
const NAV_ITEMS = $$(".nav-item");
const app = { view: null, detail: null, lastHash: null, invoker: null, pendingInvoker: null, scroll: {} };

function parseHash(hash) {
  const raw = String(hash || "").replace(/^#/, "");
  const qi = raw.indexOf("?");
  let path = qi >= 0 ? raw.slice(0, qi) : raw;
  const params = new URLSearchParams(qi >= 0 ? raw.slice(qi + 1) : "");
  try { path = decodeURIComponent(path); } catch (e) { /* keep the raw path */ }
  path = path.replace(/\/+$/, "");
  const slash = path.indexOf("/");
  if (slash > 0) {
    const type = path.slice(0, slash).toLowerCase();
    const def = DETAILS[type];
    if (def) {
      const item = def.find(path.slice(slash + 1).toLowerCase());
      return item ? { view: def.view, detail: { type, item }, params } : { view: def.view, notFound: true, params };
    }
  }
  return { view: VIEW_ALIASES[path.toLowerCase()] || "streams", params };
}
const viewHash = (name) => (LISTS[name] ? LISTS[name].hash() : "#" + name);

function writeHistory(hash, state, replace) {
  const url = hash || location.pathname + location.search;
  try {
    history[replace ? "replaceState" : "pushState"](state, "", url);
  } catch (e) {
    if (replace) location.replace(hash || "#");
    else location.hash = hash;
  }
}
function navigate(hash, { replace = false, state = null, source = "push" } = {}) {
  writeHistory(hash, state, replace);
  route(source);
}
syncUrlNow = () => {
  const list = LISTS[app.view];
  if (!list || app.detail || search.sheetOpen) return;
  const hash = list.hash();
  if (location.hash !== hash) {
    writeHistory(hash, history.state, true);
    app.lastHash = location.hash;
  }
};

function focusViewHeading() {
  const heading = VIEW_HEADING.get(app.view);
  if (heading) heading.focus({ preventScroll: true });
}

function showView(name, { source = "pop", params = null, syncUrl = true } = {}) {
  const changed = name !== app.view;
  if (changed) {
    if (app.view) app.scroll[app.view] = window.scrollY;
    VIEW_EL.forEach((v, key) => { v.hidden = key !== name; });
    NAV_ITEMS.forEach((a) => {
      if (a.dataset.nav === name) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    app.view = name;
  }
  if (!app.detail) document.title = VIEW_TITLES[name];
  const list = LISTS[name];
  if (list) {
    if (hasKeys(params)) list.set(list.fromParams(params), { replace: true });
    if (syncUrl) syncUrlNow();
  }
  if (changed) fitChipFilters();
  if (source === "close") return;
  if (changed || source === "push") {
    window.scrollTo(0, source === "pop" && changed ? app.scroll[name] || 0 : 0);
    if (source !== "load") focusViewHeading();
  }
}

function route(source = "pop") {
  const hash = location.hash;
  if (hash === app.lastHash) return;
  app.lastHash = hash;
  const r = parseHash(hash);
  if (r.notFound) {
    showToast("Sorry, that page wasn't found.", "warning");
    writeHistory("#" + r.view, null, true);
    app.lastHash = location.hash;
  }
  if (r.detail) {
    // The list view underneath must not rewrite the URL: it currently points at the detail.
    if (!app.view) showView(r.view, { source: "load", syncUrl: false });
    openDrawer(r.detail.type, r.detail.item);
    return;
  }
  const hadDetail = !!app.detail;
  const sameView = r.view === app.view;
  const mode = hadDetail && sameView && source === "pop" ? "close" : source;
  if (hadDetail) closeDrawer(mode === "close");
  showView(r.view, { source: mode, params: r.params });
}

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const offset = $(".app-header").offsetHeight + 8;
  window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: mqReducedMotion.matches ? "auto" : "smooth" });
  const heading = $("[tabindex='-1']", target);
  if (heading) heading.focus({ preventScroll: true });
}

// All in-app links are hash routes; intercept them so we control history and scroll.
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
  if (!a) return;
  e.preventDefault();
  if (a.hasAttribute("data-skip")) { focusViewHeading(); return; }
  if (a.dataset.scroll && app.view === "streams" && !app.detail) { scrollToSection(a.dataset.scroll); return; }
  const href = a.getAttribute("href");
  const r = parseHash(href);
  if (r.detail) {
    if (!app.detail) app.pendingInvoker = a;
    navigate(href, { state: { d: app.detail ? depthOf(history.state) + 1 : 1 } });
    return;
  }
  if (!app.detail && r.view === app.view && !hasKeys(r.params)) {
    // Re-selecting the current destination scrolls back to its top (mobile tab bar convention).
    window.scrollTo({ top: 0, behavior: mqReducedMotion.matches ? "auto" : "smooth" });
    focusViewHeading();
    return;
  }
  navigate(href);
});

// ---------- Global search (combobox + popover; full-screen sheet on phones) ----------
const search = {
  root: $("#search"),
  input: $("#searchInput"),
  clear: $("#searchClear"),
  popover: $("#searchPopover"),
  listbox: $("#searchListbox"),
  message: $("#searchMessage"),
  status: $("#searchStatus"),
  slot: $("#searchSlot"),
  sheet: $("#searchSheet"),
  openBtn: $("#searchOpen"),
  back: $("#searchBack"),
  options: [],
  active: -1,
  sheetOpen: false,
};
const SEARCH_LIMIT = 5;
const SEARCH_HINTS = ["NEET", "CA", "Animation", "Polytechnic"];
const SEARCH_GROUPS = [
  {
    id: "streams", label: "Streams", items: STREAMS, name: (s) => s.name, sub: (s) => s.tagline, href: hrefStream,
    lead: (s) => el("span", { class: `icon-tile icon-tile-sm ${toneClass(s.color)}`, "aria-hidden": "true" }, s.icon),
  },
  {
    id: "courses", label: "Courses", view: "courses", items: COURSES, name: (c) => c.name, href: hrefCourse, iconName: "hat",
    sub: (c) => { const s = STREAM_BY_ID.get(c.stream); return `${s ? s.name + " · " : ""}${c.duration}`; },
  },
  { id: "exams", label: "Exams", view: "exams", items: EXAMS, name: (e) => e.name, sub: (e) => `${e.body} · ${e.when}`, href: hrefExam, iconName: "clipboard" },
  { id: "careers", label: "Careers", view: "careers", items: CAREERS, name: (c) => c.role, sub: (c) => `${formatSalary(c.salary)} · ${c.qual}`, href: hrefCareer, iconName: "briefcase" },
];
const announceSearch = debounce((text) => { search.status.textContent = text; }, 400);

function rankName(name, q) {
  const n = norm(name);
  if (n.startsWith(q)) return 0;
  if ((" " + n).includes(" " + q)) return 1;
  return n.includes(q) ? 2 : 3;
}
function setPopover(open) {
  search.popover.hidden = !open;
  search.input.setAttribute("aria-expanded", String(open));
}
function setActive(index, keyboard) {
  search.options.forEach((o, i) => {
    o.el.classList.toggle("is-active", i === index);
    o.el.setAttribute("aria-selected", String(i === index));
  });
  search.active = index;
  search.popover.classList.toggle("is-keyboard", !!keyboard);
  if (index >= 0) {
    const option = search.options[index].el;
    search.input.setAttribute("aria-activedescendant", option.id);
    if (keyboard) option.scrollIntoView({ block: "nearest" });
  } else {
    search.input.removeAttribute("aria-activedescendant");
  }
}
function addOption(group, content, action) {
  const index = search.options.length;
  const option = el("div", { class: "search-option" + (action.cls ? " " + action.cls : ""), role: "option", id: `search-option-${index}`, "aria-selected": "false" }, content);
  option.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus in the input
  option.addEventListener("click", () => activateOption(index));
  option.addEventListener("mousemove", () => { if (search.active !== index) setActive(index, false); });
  group.appendChild(option);
  search.options.push(Object.assign({ el: option }, action));
}
function renderHints() {
  search.message.append(
    el("p", { class: "search-hints-title" }, "Try searching for"),
    el("div", { class: "tag-list" }, SEARCH_HINTS.map((hint) => el("button", {
      type: "button",
      class: "chip",
      onclick: () => {
        search.input.value = hint;
        search.input.syncField();
        renderSearch();
        search.input.focus();
      },
    }, hint))));
}
function renderSearch() {
  const raw = search.input.value.trim();
  const q = norm(raw);
  search.options = [];
  search.active = -1;
  search.listbox.textContent = "";
  search.message.textContent = "";
  search.input.removeAttribute("aria-activedescendant");
  search.popover.classList.remove("is-keyboard");
  if (!q) {
    if (search.sheetOpen) renderHints();
    setPopover(search.sheetOpen);
    announceSearch("");
    return;
  }
  let total = 0;
  // Groups with a direct name match come first (e.g. "neet" leads with the NEET-UG exam).
  const groups = SEARCH_GROUPS.map((g, order) => {
    const matches = [];
    g.items.forEach((item, i) => { if (matchesQuery(HAY.get(item), q)) matches.push({ item, i, r: rankName(g.name(item), q) }); });
    matches.sort((a, b) => a.r - b.r || a.i - b.i);
    return { g, order, matches, best: matches.length ? matches[0].r : 99 };
  }).filter((x) => x.matches.length).sort((a, b) => a.best - b.best || a.order - b.order);
  groups.forEach(({ g, matches }) => {
    total += matches.length;
    const labelId = `search-group-${g.id}`;
    const group = el("div", { class: "search-group", role: "group", "aria-labelledby": labelId },
      el("div", { class: "search-group-label", id: labelId }, `${g.label} (${matches.length})`));
    matches.slice(0, SEARCH_LIMIT).forEach(({ item }) => {
      const lead = g.lead ? g.lead(item) : el("span", { class: `icon-tile icon-tile-sm search-option-type ${toneClass(BRAND_HEX)}`, "aria-hidden": "true" }, icon(g.iconName));
      addOption(group, [lead, el("span", { class: "search-option-text" },
        el("span", { class: "search-option-primary" }, highlight(g.name(item), raw)),
        el("span", { class: "search-option-secondary" }, g.sub(item)))], { href: g.href(item), detail: true });
    });
    if (g.view && matches.length > SEARCH_LIMIT) {
      addOption(group, [el("span", { class: "search-option-text" }, `See all ${matches.length} in ${g.label}`), icon("arrow-right")],
        { href: `#${g.view}?q=${encodeURIComponent(raw)}`, detail: false, cls: "search-option-more" });
    }
    search.listbox.appendChild(group);
  });
  if (!total) search.message.textContent = `No results for “${raw}”. Try an exam (NEET), a course (B.Com) or a career (pilot).`;
  announceSearch(total ? `${plural(total, "result", "results")}. Use the up and down arrow keys to browse.` : "No results.");
  setPopover(true);
}
function activateOption(index) {
  const option = search.options[index];
  if (!option) return;
  const fromSheet = search.sheetOpen;
  const replaceSheetEntry = fromSheet && !!(history.state && history.state.sheet);
  if (fromSheet) closeSearchSheet({ viaHistory: false });
  setPopover(false);
  setActive(-1);
  if (option.detail) app.pendingInvoker = fromSheet ? search.openBtn : search.input;
  // From the phone sheet, replace its history entry so Back returns to the page, not the sheet.
  navigate(option.href, { replace: replaceSheetEntry, state: option.detail ? { d: 1 } : null });
}
function openSearchSheet() {
  if (search.sheetOpen) return;
  search.sheetOpen = true;
  search.sheet.appendChild(search.root);
  search.sheet.hidden = false;
  setModal("sheet", true);
  try { history.pushState(Object.assign({}, history.state, { sheet: 1 }), "", location.href); } catch (e) { /* Back still closes via the button */ }
  renderSearch();
  search.input.focus();
}
function closeSearchSheet({ viaHistory = true, restoreFocus = false } = {}) {
  if (!search.sheetOpen) return;
  if (viaHistory && history.state && history.state.sheet) {
    history.back(); // popstate completes the close
    return;
  }
  search.sheetOpen = false;
  search.slot.appendChild(search.root);
  search.sheet.hidden = true;
  setPopover(false);
  setActive(-1);
  setModal("sheet", false);
  if (restoreFocus) search.openBtn.focus({ preventScroll: true });
}

bindField(search.input, () => renderSearch());
search.input.addEventListener("focus", () => { if (search.input.value.trim() && !search.sheetOpen) renderSearch(); });
search.input.addEventListener("keydown", (e) => {
  const count = search.options.length;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (search.popover.hidden) renderSearch();
    if (!search.options.length) return;
    const n = search.options.length;
    const next = e.key === "ArrowDown" ? (search.active + 1) % n : (search.active <= 0 ? n - 1 : search.active - 1);
    setActive(next, true);
  } else if (e.key === "Enter") {
    if (search.active >= 0 || count) {
      e.preventDefault();
      activateOption(search.active >= 0 ? search.active : 0);
    }
  } else if (e.key === "Escape") {
    e.preventDefault();
    if (!search.popover.hidden && !search.sheetOpen) {
      setPopover(false);
      setActive(-1);
    } else if (search.input.value) {
      search.input.value = "";
      search.input.syncField();
      renderSearch();
    } else if (search.sheetOpen) {
      closeSearchSheet({ restoreFocus: true });
    }
  } else if (e.key === "Tab" && !search.sheetOpen) {
    setPopover(false);
    setActive(-1);
  }
});
document.addEventListener("pointerdown", (e) => {
  if (!search.sheetOpen && !search.popover.hidden && !search.root.contains(e.target)) {
    setPopover(false);
    setActive(-1);
  }
});
search.openBtn.addEventListener("click", openSearchSheet);
search.back.addEventListener("click", () => closeSearchSheet({ restoreFocus: true }));
onMediaChange(mqDesktop, () => { if (mqDesktop.matches && search.sheetOpen) closeSearchSheet(); });

// ---------- Keyboard: shortcuts, Escape, focus trap ----------
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented) return;
  if (e.key === "Escape" && app.detail) {
    e.preventDefault();
    requestCloseDrawer();
    return;
  }
  if (e.key === "Tab") {
    const container = app.detail ? drawerSurface : search.sheetOpen ? search.sheet : null;
    if (!container) return;
    const items = focusablesIn(container);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const current = document.activeElement;
    const inside = container.contains(current);
    const beforeFirst = current === drawerTitle && !(drawerTitle.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_PRECEDING);
    if (e.shiftKey && (!inside || current === first || beforeFirst)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (!inside || current === last)) {
      e.preventDefault();
      first.focus();
    }
    return;
  }
  if (app.detail || search.sheetOpen) return;
  const typing = e.target.closest && e.target.closest("input, textarea, select, [contenteditable]");
  const slash = e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
  const ctrlK = (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "k" || e.key === "K");
  if (!slash && !ctrlK) return;
  e.preventDefault();
  if (mqDesktop.matches) {
    search.input.focus();
    search.input.select();
  } else {
    openSearchSheet();
  }
});

// ---------- Quiz (same weights, labels and stream mapping as before) ----------
const QUIZ_LABELS = {
  pcm: "Science (PCM)", pcb: "Science (PCB)", pcmb: "Science (PCMB)",
  commerce: "Commerce", arts: "Arts / Humanities",
  design: "Design", iti: "ITI / Vocational",
  diploma: "Diploma (Polytechnic)", paramedical: "Paramedical",
};
const QUIZ_STREAM = {
  pcm: "science-pcm", pcb: "science-pcb", pcmb: "science-pcmb",
  commerce: "commerce", arts: "arts", design: "arts",
  iti: "iti", diploma: "diploma", paramedical: "paramedical",
};
const quizCard = $("#quizCard");
quizCard.classList.add(toneClass(BRAND_HEX));
$("#h-quiz").textContent = `Find your stream in ${QUIZ.length} questions`;
const quiz = { idx: 0, answers: [], busy: false };

// Scores are recomputed from the current answers so going Back never double-counts.
function quizScores() {
  const scores = {};
  QUIZ.forEach((q, i) => {
    const answer = quiz.answers[i];
    if (answer == null) return;
    Object.entries(q.opts[answer].w).forEach(([k, v]) => { scores[k] = (scores[k] || 0) + v; });
  });
  return scores;
}
function restartQuiz() {
  quiz.idx = 0;
  quiz.answers = [];
  quiz.busy = false;
  renderQuiz(true);
}
function moveRadioFocus(e, options) {
  const i = options.indexOf(document.activeElement);
  if (i < 0) return;
  const last = options.length - 1;
  const next = { ArrowDown: i === last ? 0 : i + 1, ArrowRight: i === last ? 0 : i + 1, ArrowUp: i === 0 ? last : i - 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
  if (next == null) return;
  e.preventDefault();
  options.forEach((o, j) => o.setAttribute("tabindex", j === next ? "0" : "-1"));
  options[next].focus();
}
function chooseAnswer(i) {
  if (quiz.busy) return;
  quiz.answers[quiz.idx] = i;
  $$(".quiz-option", quizCard).forEach((o, j) => {
    o.setAttribute("aria-checked", String(j === i));
    o.setAttribute("tabindex", j === i ? "0" : "-1");
  });
  quiz.busy = true;
  // Brief pause so the selected state is visible before moving on.
  setTimeout(() => {
    quiz.busy = false;
    quiz.idx += 1;
    renderQuiz(true);
  }, mqReducedMotion.matches ? 0 : 260);
}
function renderQuiz(focus) {
  if (quiz.idx >= QUIZ.length) {
    renderQuizResult(focus);
    return;
  }
  const q = QUIZ[quiz.idx];
  const chosen = quiz.answers[quiz.idx];
  const focusIndex = chosen == null ? 0 : chosen;
  const options = q.opts.map((opt, i) => el("button", {
    type: "button",
    class: "quiz-option",
    role: "radio",
    "aria-checked": String(chosen === i),
    tabindex: i === focusIndex ? "0" : "-1",
    onclick: () => chooseAnswer(i),
  }, el("span", { class: "radio-dot", "aria-hidden": "true" }), el("span", {}, opt.text)));
  const group = el("div", { class: "quiz-options", role: "radiogroup", "aria-labelledby": "quizStep quizQuestion" }, options);
  group.addEventListener("keydown", (e) => moveRadioFocus(e, options));
  const isLast = quiz.idx === QUIZ.length - 1;
  quizCard.textContent = "";
  quizCard.append(
    el("div", { class: "quiz-top" },
      el("p", { class: "quiz-step", id: "quizStep" }, `Question ${quiz.idx + 1} of ${QUIZ.length}`),
      quiz.answers.length ? el("button", { type: "button", class: "btn btn-subtle btn-sm", onclick: restartQuiz }, icon("restart"), "Restart") : null),
    el("span", {
      class: "progress", role: "progressbar", "aria-label": "Quiz progress",
      "aria-valuemin": "0", "aria-valuemax": String(QUIZ.length), "aria-valuenow": String(quiz.idx),
      "aria-valuetext": `${quiz.idx} of ${QUIZ.length} answered`,
    }, el("span", { class: "progress-bar", style: `width: ${(quiz.idx / QUIZ.length) * 100}%` })),
    el("h2", { class: "quiz-q", id: "quizQuestion" }, q.q),
    group,
    el("div", { class: "quiz-actions" },
      quiz.idx > 0
        ? el("button", { type: "button", class: "btn", onclick: () => { quiz.idx -= 1; renderQuiz(true); } }, icon("arrow-left"), "Back")
        : el("p", { class: "quiz-hint" }, "Choose the answer that fits you best."),
      chosen != null
        ? el("button", { type: "button", class: "btn btn-primary", onclick: () => { quiz.idx += 1; renderQuiz(true); } }, isLast ? "See result" : "Next", icon("arrow-right"))
        : null));
  if (focus) options[focusIndex].focus({ preventScroll: true });
}
function renderQuizResult(focus) {
  const entries = Object.entries(quizScores()).sort((a, b) => b[1] - a[1]);
  if (!entries.length) {
    quiz.idx = 0;
    renderQuiz(focus);
    return;
  }
  const max = entries[0][1];
  const topKey = entries[0][0];
  const stream = STREAM_BY_ID.get(QUIZ_STREAM[topKey]);
  const streamCourses = stream ? COURSES_BY_STREAM.get(stream.id) || [] : [];
  const title = el("h2", { class: "result-title", tabindex: "-1" }, icon("sparkle"), `Best fit: ${QUIZ_LABELS[topKey] || topKey}`);
  quizCard.textContent = "";
  quizCard.append(el("div", { class: "quiz-result" },
    el("div", { class: "quiz-top" },
      el("p", { class: "quiz-step" }, "Your result"),
      el("button", { type: "button", class: "btn btn-subtle btn-sm", onclick: () => { quiz.idx = QUIZ.length - 1; renderQuiz(true); } }, icon("arrow-left"), "Back")),
    title,
    el("p", { class: "result-text" }, stream ? stream.tagline : "Explore this stream to see if it matches your goals."),
    el("ul", { class: "score-list", "aria-label": "Your scores" }, entries.map(([k, v], i) =>
      el("li", { class: "score-row" + (i === 0 ? " is-top" : "") },
        el("span", { class: "score-name" }, QUIZ_LABELS[k] || k),
        el("span", { class: "progress", "aria-hidden": "true" }, el("span", { class: "progress-bar", style: `width: ${(v / max) * 100}%` })),
        el("span", { class: "score-pct" }, `${Math.round((v / max) * 100)}%`)))),
    el("div", { class: "result-actions" },
      stream ? el("a", { class: "btn btn-primary", href: hrefStream(stream) }, `Explore ${stream.name}`, icon("arrow-right")) : null,
      stream && streamCourses.length
        ? el("a", { class: "btn", href: `#courses?stream=${encodeURIComponent(stream.id)}` }, `See ${stream.name} courses`)
        : el("a", { class: "btn", href: "#courses" }, "Browse all courses"),
      el("button", { type: "button", class: "btn btn-subtle", onclick: restartQuiz }, icon("restart"), "Retake quiz"))));
  if (focus) title.focus({ preventScroll: true });
}
renderQuiz(false);

// ---------- FAQ (Fluent Accordion) ----------
const faqList = $("#faqList");
faqList.classList.add(toneClass(BRAND_HEX));
const faqToggleAll = $("#faqToggleAll");
function setFaq(button, open) {
  button.setAttribute("aria-expanded", String(open));
  document.getElementById(button.getAttribute("aria-controls")).hidden = !open;
}
const faqButtons = FAQ.map((f, i) => {
  const button = el("button", { type: "button", class: "accordion-button", id: `faq-q-${i}`, "aria-expanded": "false", "aria-controls": `faq-a-${i}` },
    icon("chevron-right"), el("span", {}, f.q));
  const panel = el("div", { class: "accordion-panel", id: `faq-a-${i}`, role: "region", "aria-labelledby": `faq-q-${i}`, hidden: true }, el("p", {}, f.a));
  faqList.appendChild(el("div", { class: "accordion-item" }, el("h2", { class: "accordion-heading" }, button), panel));
  return button;
});
function syncFaqToggle() {
  const allOpen = faqButtons.every((b) => b.getAttribute("aria-expanded") === "true");
  faqToggleAll.textContent = allOpen ? "Collapse all" : "Expand all";
}
faqButtons.forEach((button) => button.addEventListener("click", () => {
  setFaq(button, button.getAttribute("aria-expanded") !== "true");
  syncFaqToggle();
}));
faqToggleAll.addEventListener("click", () => {
  const open = faqButtons.some((b) => b.getAttribute("aria-expanded") !== "true");
  faqButtons.forEach((b) => setFaq(b, open));
  syncFaqToggle();
});

// ---------- Init ----------
window.addEventListener("popstate", () => {
  if (search.sheetOpen && !(history.state && history.state.sheet)) closeSearchSheet({ viaHistory: false, restoreFocus: true });
  route("pop");
});
window.addEventListener("hashchange", () => route("pop"));

(function init() {
  try { history.scrollRestoration = "manual"; } catch (e) { /* not supported */ }
  const r = parseHash(location.hash);
  if (r.detail && depthOf(history.state) === 0) {
    // A shared deep link gets a base entry underneath, so Back closes the panel instead of leaving the site.
    const detailHash = location.hash;
    try {
      history.replaceState(null, "", "#" + r.view);
      history.pushState({ d: 1 }, "", detailHash);
    } catch (e) { /* history API unavailable: Close still works */ }
  }
  route("load");
  document.documentElement.classList.remove("is-booting");
})();
