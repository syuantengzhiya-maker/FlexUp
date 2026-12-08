/* Shows a red bar at the top of the page if any script crashes, so problems are visible instead of silent. */
window.addEventListener("error", e => {
  const b = document.createElement("div");
  b.style.cssText = "background:#d23b32;color:#fff;padding:8px 12px;font:14px system-ui;position:sticky;top:0;z-index:99";
  b.textContent = "JS error: " + e.message + " (" + String(e.filename || "").split("/").pop() + ":" + e.lineno + ")";
  (document.body || document.documentElement).prepend(b);
});
/* Shared logic for every page. Prototype only, not a medical device. */
const $ = id => document.getElementById(id);

/* Targets are PLACEHOLDERS until a physiotherapist confirms them for the individual patient.
   "value" is a movement angle in degrees: bigger = more movement.
   Exercises can be adapted per condition (stroke/hemiplegia, fracture, sciatica, general). */
const EXERCISES = {
  squat:        {name: "Squat", view: "Stand SIDEWAYS to the camera, whole body visible.", start: 30, end: 20, target: 80, min: 40, max: 120, reps: 10, sets: 2, hold: 1, metric: "Knee bend", breath: "Breathe IN as you bend down, OUT as you stand up. Keep breathing during the hold – never hold your breath.", tags: ["strength", "lower"]},
  sit_to_stand: {name: "Sit-to-Stand", view: "Sit on a firm chair SIDEWAYS to the camera, whole body visible. Feet flat on the floor. Use armrests only if prescribed.", start: 100, end: 90, target: 40, min: 25, max: 120, reps: 8, sets: 2, hold: 1, metric: "Stand angle (lower = more upright)", breath: "Breathe OUT as you stand up, breathe steadily at the top, breathe IN as you sit down slowly.", tags: ["functional", "stroke", "elderly"]},
  knee_ext:     {name: "Seated knee extension", view: "Sit SIDEWAYS to the camera, hip to ankle visible. Focus on straightening the knee.", start: 120, end: 110, target: 165, min: 130, max: 178, reps: 10, sets: 2, hold: 2, metric: "Knee straightness", breath: "Breathe OUT as you straighten your knee, breathe steadily during the hold, breathe IN as you lower.", tags: ["rom", "lower", "stroke"]},
  sciatic_glide:{name: "Seated sciatic nerve glide", view: "Sit SIDEWAYS, hip to ankle visible. Keep spine tall. Point toes UP (dorsiflex) while straightening the knee. Move slowly – stop immediately if sharp pain or tingling increases.", start: 115, end: 108, target: 148, min: 125, max: 160, reps: 6, sets: 2, hold: 0, metric: "Gentle knee + ankle glide", breath: "Breathe OUT as you straighten and point the toes up, breathe IN as you return. Never force or push into symptoms.", tags: ["sciatica", "nerve", "rom"]},
  shoulder:     {name: "Shoulder raise", view: "FACE the camera, hips to hands visible.", start: 40, end: 30, target: 90, min: 50, max: 170, reps: 10, sets: 2, hold: 1, metric: "Arm lift", breath: "Breathe OUT as you raise your arm, breathe steadily during the hold, breathe IN as you lower.", tags: ["rom", "upper"]},
  side_bend:    {name: "Side bend", view: "FACE the camera, shoulders and hips visible.", start: 10, end: 6, target: 20, min: 12, max: 45, reps: 8, sets: 2, hold: 2, metric: "Trunk bend", breath: "Breathe OUT as you bend to the side, breathe steadily during the hold, breathe IN as you come back up.", tags: ["mobility", "core"]},
  cat_cow:      {name: "Cat-Cow", view: "On all fours, SIDEWAYS to the camera so your whole side is visible. Hands under shoulders, knees under hips.", start: 2, end: 1, target: 10, min: 4, max: 35, reps: 8, sets: 2, hold: 1, metric: "Back curve (silhouette)", breath: "Breathe OUT as you round into Cat (tuck chin, push mid-back up). Breathe IN as you move toward Cow (lift chest, soft belly). Never force the end range.", tags: ["mobility", "lower back", "spine"]}
};
const ICON = {squat: "🏋️", sit_to_stand: "🪑", knee_ext: "🦵", sciatic_glide: "🧘", shoulder: "💪", side_bend: "🤸", cat_cow: "🐱"};
const FORM = {good: "Good form", shallow: "Not deep enough", lean_forward: "Leaning too far forward"};
const FEATURES = ["min_knee", "min_hip", "max_trunk_lean"];
const CONDITIONS = {
  general: {
    label: "General / other",
    tip: "Keep exercises the therapist confirmed. Use side mode for one-sided weakness.",
    on: ["sit_to_stand", "knee_ext", "shoulder", "cat_cow"]
  },
  stroke: {
    label: "Stroke / hemiplegia",
    tip: "Prefer Left or Right only (or sequence). Sit-to-Stand and seated knee extension are often safer early. Add support notes.",
    on: ["sit_to_stand", "knee_ext", "shoulder"]
  },
  fracture: {
    label: "Bone fracture / post-op",
    tip: "Stay in the pain-free range set by the therapist. Partial ROM only. Avoid loading the healing site.",
    on: ["knee_ext", "shoulder", "side_bend"]
  },
  sciatica: {
    label: "Sciatica / nerve pain",
    tip: "Sciatic glide and gentle mobility. Stop if symptoms shoot down the leg. Prefer seated options.",
    on: ["sciatic_glide", "cat_cow", "knee_ext"]
  },
  elderly: {
    label: "Older adult / deconditioned",
    tip: "Fewer reps, seated or supported options first. Sit-to-Stand and gentle mobility. Large on-screen text recommended.",
    on: ["sit_to_stand", "knee_ext", "shoulder", "cat_cow"]
  }
};

/** Turn exercises on/off from a condition preset (therapist can still edit). */
function applyConditionPreset(condKey) {
  const c = CONDITIONS[condKey] || CONDITIONS.general;
  const allow = new Set(c.on || []);
  for (const k of Object.keys(EXERCISES)) {
    if (!db.plan[k]) continue;
    db.plan[k].on = allow.has(k);
  }
  db.condition = condKey;
  if (condKey === "elderly" || condKey === "stroke") {
    db.days = Math.min(db.days, 4);
    db.big = true;
    db.voice = true;
  }
  save();
}

/* ---------- storage ---------- */
const KEY = "physioCompanion.v2";
function freshDb() {
  const plan = {};
  // Primary fully-supported exercises start ON; others OFF so the prototype stays focused
  const primary = new Set(["sit_to_stand", "knee_ext", "shoulder", "cat_cow"]);
  for (const [k, e] of Object.entries(EXERCISES)) {
    plan[k] = {on: primary.has(k), reps: e.reps, sets: e.sets, hold: e.hold, target: e.target, mod: ""};
  }
  return {
    plan, days: 5, painStop: 7, painRise: 2, big: false, voice: true,
    condition: "general", notes: "",
    role: null,
    patientName: "", patientIC: "", patientCode: "",
    therapistId: "", therapistName: "",
    sessions: [], reps: [], current: null, pending: null, reviewedAt: 0, todayDone: {}
  };
}
let db = freshDb();
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old) {
    db = {...db, ...old, plan: {...db.plan, ...old.plan}, todayDone: old.todayDone || {}};
    for (const [k, e] of Object.entries(EXERCISES)) {
      if (!db.plan[k]) db.plan[k] = {on: false, reps: e.reps, sets: e.sets, hold: e.hold, target: e.target, mod: ""};
      if (db.plan[k].mod === undefined) db.plan[k].mod = "";
    }
    if (db.role !== "patient" && db.role !== "therapist") db.role = null;
    if (db.patientName == null) db.patientName = "";
    if (db.patientIC == null) db.patientIC = "";
    if (db.patientCode == null) db.patientCode = localStorage.getItem("flexup.patientCode") || "";
    if (db.therapistId == null) db.therapistId = "";
    if (db.therapistName == null) db.therapistName = "";
  }
} catch {}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { alert("This browser cannot save data. Your records will be lost between pages."); }
}
function setRole(role) {
  db.role = role;
  save();
}

/* Reset todayDone if date changed */
(function resetTodayIfNeeded() {
  const today = new Date().toDateString();
  if (db.todayDone._date !== today) {
    db.todayDone = {_date: today};
    save();
  }
})();

/* ---------- layout (role-aware) ---------- */
const PATIENT_PAGES = [
  ["index.html", "🏠 Home"],
  ["exercises.html", "💪 Exercises"],
  ["progress.html", "📈 Results"],
  ["rewards.html", "🏆 Stars"]
];
const THERAPIST_PAGES = [
  ["therapist.html", "🩺 Prescription"],
  ["timeline.html", "🗓 Timeline"],
  ["ml.html", "🧪 Form data"],
  ["progress.html", "📈 Patient results"]
];

function layout(title) {
  const here = location.pathname.split("/").pop() || "index.html";
  document.body.classList.toggle("big", db.big);
  const hd = document.querySelector("header");
  if (!hd) return;

  // No role yet → minimal header + redirect to chooser (except index itself)
  if (!db.role) {
    hd.innerHTML = `
      <h1>${title}</h1>
      <p class="disclaimer">Prototype companion tool. It does not diagnose and does not replace your physiotherapist.</p>`;
    if (here !== "index.html" && here !== "") {
      location.href = "index.html";
    }
    return;
  }

  const pages = db.role === "therapist" ? THERAPIST_PAGES : PATIENT_PAGES;
  const primary = pages.map(([h, n]) =>
    `<a href="${h}"${h === here ? ' class="on"' : ""}>${n}</a>`).join("");
  const roleLabel = db.role === "therapist" ? "🩺 Therapist mode" : "👤 Patient mode";
  const switchBtn = `<button type="button" id="switchRole" class="ghost" style="margin-left:auto;font-size:.78em;padding:4px 10px;background:rgba(255,255,255,.15);color:#fff;border-color:rgba(255,255,255,.4)">Switch role</button>`;

  hd.innerHTML = `
    <h1>${title}</h1>
    <p class="disclaimer">Prototype companion tool. It does not diagnose and does not replace your physiotherapist. · ${roleLabel}</p>
    <div style="margin:8px 0 4px" data-no-i18n><span style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);font-size:.78em;font-weight:700">🤖 AI Pose · on-device</span></div>
    <nav class="primary" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">${primary}${switchBtn}</nav>`;

  const btn = document.getElementById("switchRole");
  if (btn) btn.onclick = () => {
    if (confirm("Switch role? You can change back any time.")) {
      setRole(null);
      location.href = "index.html";
    }
  };
}

/* ---------- adherence, safety, rewards ---------- */
const dayNo = t => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const trainDays = () => [...new Set(db.sessions.filter(s => s.total > 0).map(s => dayNo(s.time)))].sort((a, b) => b - a);
function streak() {
  let n = 0, prev = dayNo(Date.now());
  for (const d of trainDays()) { if (prev - d > 2) break; n++; prev = d; }
  return n;
}
const daysThisWeek = () => trainDays().filter(d => dayNo(Date.now()) - d < 7).length;
const daysSinceLast = () => trainDays().length ? dayNo(Date.now()) - trainDays()[0] : null;
const xp = () => db.sessions.reduce((s, x) => s + 20 + 5 * Math.min(x.good || 0, x.goal || 0) + Math.min(30, Math.round((x.score || 0) / 50)), 0);
function badgesEarned() {
  const n = db.sessions.length, st = streak(), pts = xp();
  const bestAngle = Math.max(0, ...db.sessions.map(s => +s.best || 0));
  return [
    { id: "first", name: "First step", how: "Complete 1 session", ic: "🌱", got: n >= 1 },
    { id: "streak3", name: "3-day habit", how: "3-day streak", ic: "🔥", got: st >= 3 },
    { id: "streak7", name: "Week warrior", how: "7-day streak", ic: "💪", got: st >= 7 },
    { id: "sessions10", name: "Steady", how: "10 sessions", ic: "⭐", got: n >= 10 },
    { id: "sessions25", name: "Committed", how: "25 sessions", ic: "🏅", got: n >= 25 },
    { id: "xp500", name: "Point collector", how: "500 XP", ic: "✨", got: pts >= 500 },
    { id: "range", name: "Range builder", how: "Best angle ≥ 100°", ic: "📐", got: bestAngle >= 100 }
  ];
}
const openAlerts = () => db.sessions.filter(s => s.alert && Date.parse(s.time) > db.reviewedAt);

/* Today's prescribed exercises (enabled ones) */
function todayExercises() {
  return Object.keys(EXERCISES).filter(k => db.plan[k].on);
}

/* Mark an exercise done today after a successful session */
function markDoneToday(ex) {
  db.todayDone[ex] = true;
  db.todayDone._date = new Date().toDateString();
  save();
}

/* Today's reps: simple safety RULES (not ML). Never above the therapist's prescription. */
function todaysPlan(ex) {
  const p = db.plan[ex], last = db.sessions.filter(s => s.exercise === ex).at(-1);
  let reps = p.reps, why = "As prescribed by your therapist.";
  if (last && (last.alert || last.painAfter - last.painBefore > 0 || last.difficulty >= 8)) {
    reps = Math.max(1, Math.round(p.reps * 0.7));
    why = "Reduced because last time was painful or very hard.";
  }
  return {...p, reps, why};
}

/* ---------- ML: k-nearest neighbours for squat form (trained on your own recordings) ---------- */
function knn(train, x, k = 5) {
  const sd = FEATURES.map(f => {
    const v = train.map(r => r[f]), m = v.reduce((a, b) => a + b, 0) / v.length;
    return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1;
  });
  const votes = {};
  train.map(r => ({label: r.label, d: Math.hypot(...FEATURES.map((f, i) => (r[f] - x[f]) / sd[i]))}))
    .sort((a, b) => a.d - b.d).slice(0, k)
    .forEach(n => votes[n.label] = (votes[n.label] || 0) + 1 / (n.d + 0.1));
  return Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
}
function modelReady() {
  const c = {};
  db.reps.forEach(r => c[r.label] = (c[r.label] || 0) + 1);
  return Object.values(c).filter(n => n >= 5).length >= 2;
}

/* ---------- ML on SIMULATED data (demo only) ---------- */
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
const timelineX = (gap, perWeek, pain) => [1, gap / 10, perWeek, pain, gap / 10 / Math.max(1, perWeek)];
function trainTimeline() {
  const r = rng(7), data = [];
  for (let i = 0; i < 600; i++) {
    const gap = 5 + r() * 50, perWeek = 1 + r() * 6, pain = r() * 7;
    const gain = Math.max(0.6, 0.8 * perWeek - 0.25 * pain + 1);
    data.push({x: timelineX(gap, perWeek, pain), y: gap / gain * (0.8 + r() * 0.4)});
  }
  const n = 5, A = Array.from({length: n}, (_, i) => Array.from({length: n}, (_, j) => data.reduce((s, d) => s + d.x[i] * d.x[j], 0) + (i === j && i ? 1 : 0)));
  const w = solve(A, Array.from({length: n}, (_, i) => data.reduce((s, d) => s + d.x[i] * d.y, 0)));
  const predict = x => x.reduce((s, v, i) => s + v * w[i], 0);
  const error = data.reduce((s, d) => s + Math.abs(predict(d.x) - d.y), 0) / data.length;
  return {predict, error};
}
function trainRisk() {
  const r = rng(11), data = [];
  for (let i = 0; i < 500; i++) {
    const x = [1, r(), r(), r(), r(), r() < 0.3 ? 1 : 0];
    const z = -3 + 2.5 * x[1] + 1.5 * x[2] + 1 * x[3] + 2 * x[4] + 1.2 * x[5];
    data.push({x, y: r() < 1 / (1 + Math.exp(-z)) ? 1 : 0});
  }
  const w = [0, 0, 0, 0, 0, 0], p = x => 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * w[i], 0)));
  for (let it = 0; it < 600; it++) {
    const g = [0, 0, 0, 0, 0, 0];
    data.forEach(d => { const e = p(d.x) - d.y; d.x.forEach((v, i) => g[i] += e * v); });
    g.forEach((v, i) => w[i] -= 0.8 * v / data.length);
  }
  return p;
}
function dropoutRisk() {
  const last = db.sessions.at(-1);
  if (!last) return null;
  const clamp = v => Math.max(0, Math.min(1, v));
  const p = trainRisk()([1, clamp((daysSinceLast() ?? 7) / 7), clamp(1 - daysThisWeek() / db.days), last.difficulty / 10, 1 - last.motivation / 10, last.tags.includes("nochange") ? 1 : 0]);
  return p > 0.6 ? "high" : p > 0.35 ? "medium" : "low";
}

/* ---------- charts and files ---------- */
function chart(title, values, lo, hi) {
  const x = i => values.length > 1 ? 40 + i * 540 / (values.length - 1) : 310;
  const y = v => 130 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * 110;
  return `<p>${title}</p><svg viewBox="0 0 600 150" role="img" aria-label="${title}"><text x="4" y="24" font-size="12">${hi}</text><text x="4" y="134" font-size="12">${lo}</text>
    <polyline fill="none" stroke="#1670b0" stroke-width="3" points="${values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>
    ${values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#1670b0"><title>${v}</title></circle>`).join("")}</svg>`;
}
function download(name, rows) {
  const keys = Object.keys(rows[0]), cell = v => `"${String(Array.isArray(v) ? v.join(" ") : v ?? "").replace(/"/g, '""')}"`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([[keys.join(","), ...rows.map(r => keys.map(k => cell(r[k])).join(","))].join("\n")], {type: "text/csv"}));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ========== Backend API + AI exercise generation ==========
   Set window.FLEXUP_API = "http://localhost:8787" (or your server)
   before loading app.js, or edit DEFAULT_API below.
   Without a server, generatePlanAI still works offline (rule engine).
*/
const DEFAULT_API = (typeof window !== "undefined" && window.FLEXUP_API) || localStorage.getItem("flexup.api") || "https://flexup-backend.onrender.com";
function apiBase() {
  try { return (localStorage.getItem("flexup.api") || DEFAULT_API || "").replace(/\/$/, ""); }
  catch (e) { return DEFAULT_API.replace(/\/$/, ""); }
}
function patientCode() {
  try { return (localStorage.getItem("flexup.patientCode") || "").replace(/\D/g, "").slice(0, 8); }
  catch (e) { return ""; }
}
function setPatientCode(c) {
  c = String(c || "").replace(/\D/g, "").slice(0, 8);
  try { localStorage.setItem("flexup.patientCode", c); } catch (e) {}
  return c;
}
function setApiBase(url) {
  try { localStorage.setItem("flexup.api", (url || "").replace(/\/$/, "")); } catch (e) {}
}

async function api(path, opts = {}) {
  const base = apiBase();
  if (!base) throw new Error("NO_API");
  const r = await fetch(base + path, {
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
    ...opts
  });
  if (!r.ok) {
    const err = new Error("API_" + r.status);
    err.status = r.status;
    throw err;
  }
  return r.json();
}

/** Offline rule-engine (same logic as backend) — always available */
function generatePlanLocal(notes, condition) {
  const t = `${notes || ""} ${condition || ""}`.toLowerCase();
  const plan = {};
  for (const [k, e] of Object.entries(EXERCISES)) {
    plan[k] = { on: false, reps: e.reps, sets: e.sets, hold: e.hold, target: e.target, mod: "" };
  }
  let inferred = condition || "general";
  let sideHint = "auto";
  const rationale = [];

  if (/stroke|hemipleg|cva|半身|中风|strok/.test(t)) {
    inferred = "stroke";
    Object.assign(plan.sit_to_stand, { on: true, target: 55, reps: 6, mod: "Supported sit-to-stand; use armrest if needed; one side focus." });
    Object.assign(plan.knee_ext, { on: true, target: 150, reps: 8, mod: "Seated; only as far as comfortable on the affected side." });
    Object.assign(plan.shoulder, { on: true, target: 70, reps: 8, mod: "Active-assisted if needed; stop before pain." });
    sideHint = /left|kiri|左/.test(t) ? "L" : /right|kanan|右/.test(t) ? "R" : "seq";
    rationale.push("Stroke/hemiplegia: functional sit-to-stand + seated ROM, reduced range.");
  } else if (/sciatic|nerve|saraf|坐骨|tingle|numb/.test(t)) {
    inferred = "sciatica";
    Object.assign(plan.sciatic_glide, { on: true, reps: 6, hold: 0, mod: "Slow nerve glide; stop if symptoms shoot down the leg." });
    Object.assign(plan.cat_cow, { on: true, reps: 8, mod: "Gentle spinal mobility; no forced end-range." });
    Object.assign(plan.knee_ext, { on: true, target: 155, reps: 8, mod: "Pain-free range only." });
    rationale.push("Sciatica: nerve glide + gentle mobility; avoid aggressive loading.");
  } else if (/fracture|patah|骨折|post-?op|surgery|bedah/.test(t)) {
    inferred = "fracture";
    Object.assign(plan.knee_ext, { on: true, target: 140, reps: 8, hold: 1, mod: "Partial ROM only within surgeon/physio limits." });
    Object.assign(plan.shoulder, { on: true, target: 60, reps: 8, mod: "Only if upper limb is cleared; stay pain-free." });
    Object.assign(plan.side_bend, { on: true, target: 12, reps: 6, mod: "Very small range if trunk cleared." });
    rationale.push("Fracture/post-op: partial ROM, no aggressive load.");
  } else if (/elder|old|warga|长者|decondition|weak|fall/.test(t)) {
    inferred = "elderly";
    Object.assign(plan.sit_to_stand, { on: true, reps: 6, target: 55, mod: "Chair with armrests; go slow; supervise if fall risk." });
    Object.assign(plan.knee_ext, { on: true, reps: 8 });
    Object.assign(plan.shoulder, { on: true, reps: 8, target: 80 });
    Object.assign(plan.cat_cow, { on: true, reps: 6, mod: "On bed or mat; stop if dizzy." });
    rationale.push("Older adult: functional + seated options, modest volume.");
  } else if (/shoulder|bahu|肩|arm|tangan/.test(t)) {
    Object.assign(plan.shoulder, { on: true, target: 100, reps: 12, mod: "Controlled elevation; no shrug compensation." });
    plan.side_bend.on = true;
    rationale.push("Upper-limb focus from notes.");
  } else if (/back|belakang|腰|spine|lumbar|cat.?cow/.test(t)) {
    Object.assign(plan.cat_cow, { on: true, reps: 10, mod: "Move with breath; stop if sharp pain." });
    plan.side_bend.on = true;
    rationale.push("Spine mobility focus from notes.");
  } else if (/knee|lutut|膝/.test(t)) {
    Object.assign(plan.knee_ext, { on: true, reps: 12 });
    Object.assign(plan.sit_to_stand, { on: true, reps: 8 });
    rationale.push("Knee-focused functional + ROM.");
  } else {
    plan.sit_to_stand.on = true;
    plan.knee_ext.on = true;
    plan.shoulder.on = true;
    plan.cat_cow.on = true;
    rationale.push("General balanced starter — refine before patient trains.");
  }

  if (/left|kiri|左/.test(t)) { sideHint = "L"; rationale.push("Notes mention left side."); }
  if (/right|kanan|右/.test(t)) { sideHint = "R"; rationale.push("Notes mention right side."); }
  if (/gentle|perlahan|轻|easy|mudah/.test(t)) {
    for (const k of Object.keys(plan)) {
      if (plan[k].on) { plan[k].reps = Math.max(5, plan[k].reps - 2); plan[k].sets = Math.min(plan[k].sets, 2); }
    }
    rationale.push("Volume reduced for gentle program.");
  }

  return {
    condition: inferred,
    sideHint,
    plan,
    rationale,
    source: "on-device-rules",
    disclaimer: "AI suggestion only. A physiotherapist must confirm every exercise and target before the patient trains."
  };
}

/** Prefer backend AI; fall back to on-device rules */
async function generatePlanAI(notes, condition) {
  try {
    if (apiBase()) {
      const r = await api("/api/ai/generate-plan", {
        method: "POST",
        body: JSON.stringify({ notes: notes || "", condition: condition || "general" })
      });
      return r;
    }
  } catch (e) { /* fall through */ }
  return generatePlanLocal(notes, condition);
}

/** Apply AI result into db.plan (therapist still saves) */
function applyGeneratedPlan(gen) {
  if (!gen || !gen.plan) return;
  for (const [k, p] of Object.entries(gen.plan)) {
    if (!db.plan[k]) continue;
    db.plan[k].on = !!p.on;
    if (p.reps != null) db.plan[k].reps = +p.reps;
    if (p.sets != null) db.plan[k].sets = +p.sets;
    if (p.hold != null) db.plan[k].hold = +p.hold;
    if (p.target != null) db.plan[k].target = +p.target;
    if (p.mod != null) db.plan[k].mod = String(p.mod);
  }
  if (gen.condition) db.condition = gen.condition;
  if (gen.sideHint) db.sideHint = gen.sideHint;
  save();
}

async function pushPatientToCloud() {
  const code = patientCode();
  if (!code || !apiBase()) throw new Error("Need patient code and API URL");
  const payload = {
    plan: db.plan,
    condition: db.condition,
    notes: db.notes,
    days: db.days,
    painStop: db.painStop,
    painRise: db.painRise,
    sideHint: db.sideHint || "auto",
    sessions: db.sessions
  };
  return api("/api/patients/" + code, { method: "PUT", body: JSON.stringify(payload) });
}

async function pullPatientFromCloud() {
  const code = patientCode();
  if (!code || !apiBase()) throw new Error("Need patient code and API URL");
  const data = await api("/api/patients/" + code);
  if (data.plan) {
    for (const [k, p] of Object.entries(data.plan)) {
      if (!db.plan[k]) continue;
      db.plan[k] = { ...db.plan[k], ...p };
    }
  }
  if (data.condition) db.condition = data.condition;
  if (data.notes != null) db.notes = data.notes;
  if (data.days != null) db.days = data.days;
  if (data.painStop != null) db.painStop = data.painStop;
  if (data.painRise != null) db.painRise = data.painRise;
  if (data.sideHint) db.sideHint = data.sideHint;
  if (Array.isArray(data.sessions) && data.sessions.length) {
    // merge by time
    const map = new Map(db.sessions.map(s => [s.time + ":" + s.exercise, s]));
    data.sessions.forEach(s => map.set(s.time + ":" + s.exercise, s));
    db.sessions = [...map.values()].sort((a, b) => a.time - b.time).slice(-500);
  }
  save();
  return data;
}

async function pushSessionToCloud(session) {
  const code = patientCode();
  if (!code || !apiBase()) return;
  try {
    await api("/api/patients/" + code + "/sessions", { method: "POST", body: JSON.stringify(session) });
  } catch (e) { /* offline ok */ }
}


/* ---- Patient identity (name + IC → code) ---- */
function normIC(ic) { return String(ic || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase(); }

async function registerPatient(name, ic) {
  name = String(name || "").trim().slice(0, 80);
  ic = normIC(ic);
  if (!name || ic.length < 6) throw new Error("Need full name and IC (at least 6 characters)");
  const base = apiBase();
  if (base) {
    const r = await api("/api/patients/register", { method: "POST", body: JSON.stringify({ name, ic }) });
    db.patientName = r.name; db.patientIC = r.ic; db.patientCode = r.code;
    setPatientCode(r.code);
    // merge plan if server has one
    if (r.plan && Object.keys(r.plan).length) {
      for (const [k, p] of Object.entries(r.plan)) {
        if (db.plan[k]) db.plan[k] = { ...db.plan[k], ...p };
      }
    }
    if (r.condition) db.condition = r.condition;
    if (r.notes) db.notes = r.notes;
    save();
    return r;
  }
  // offline fallback
  let code = db.patientCode || patientCode();
  if (!code) {
    code = String(Math.floor(100000 + Math.random() * 900000));
  }
  db.patientName = name; db.patientIC = ic; db.patientCode = code;
  setPatientCode(code);
  save();
  return { code, name, ic, existing: false, offline: true };
}

async function therapistLogin(name, pin) {
  const base = apiBase();
  if (!base) {
    // offline therapist
    const id = "local-" + name;
    db.therapistId = id; db.therapistName = name; save();
    return { id, name, starred: JSON.parse(localStorage.getItem("flexup.starred") || "[]"), offline: true };
  }
  try {
    return await api("/api/therapists/login", { method: "POST", body: JSON.stringify({ name, pin }) });
  } catch (e) {
    if (e.status === 401) {
      return await api("/api/therapists/register", { method: "POST", body: JSON.stringify({ name, pin }) });
    }
    throw e;
  }
}

async function searchPatientByIC(ic) {
  ic = normIC(ic);
  const base = apiBase();
  if (base) return api("/api/patients/by-ic/" + encodeURIComponent(ic));
  // offline: only current device patient
  if (normIC(db.patientIC) === ic) {
    return { code: db.patientCode, name: db.patientName, ic: db.patientIC, sessions: db.sessions, plan: db.plan, condition: db.condition, notes: db.notes };
  }
  throw Object.assign(new Error("not_found"), { status: 404 });
}

async function starPatient(code) {
  code = String(code).replace(/\D/g, "");
  if (apiBase() && db.therapistId && !String(db.therapistId).startsWith("local")) {
    return api("/api/therapists/" + db.therapistId + "/star", { method: "POST", body: JSON.stringify({ code }) });
  }
  const list = JSON.parse(localStorage.getItem("flexup.starred") || "[]");
  if (!list.includes(code)) list.unshift(code);
  localStorage.setItem("flexup.starred", JSON.stringify(list.slice(0, 50)));
  // cache patient snapshot
  try {
    const snap = JSON.parse(localStorage.getItem("flexup.starCache") || "{}");
    snap[code] = { code, name: window.__lastFoundPatient?.name, ic: window.__lastFoundPatient?.ic, sessions: window.__lastFoundPatient?.sessions || [] };
    localStorage.setItem("flexup.starCache", JSON.stringify(snap));
  } catch (e) {}
  return { starred: list };
}

async function loadStarredPatients() {
  if (apiBase() && db.therapistId && !String(db.therapistId).startsWith("local")) {
    return api("/api/therapists/" + db.therapistId + "/starred");
  }
  const list = JSON.parse(localStorage.getItem("flexup.starred") || "[]");
  const snap = JSON.parse(localStorage.getItem("flexup.starCache") || "{}");
  return list.map(c => snap[c] || { code: c, name: "Patient " + c, ic: "—" });
}
