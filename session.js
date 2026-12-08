/* FlexUp – Live Session (AR game "Reach the Orb")
 *
 * Works with the existing app.js: uses its globals ($, EXERCISES, FORM, FEATURES, db, save,
 * todaysPlan, knn, modelReady, layout). It does NOT redeclare any of them.
 *
 * Modes (set by other pages through db.current):
 *   train     – exercises.html  → plays the game, then saves db.pending and goes to checkin.html
 *   calibrate – therapist.html  → one demonstration rep sets the target angle for the exercise
 *   record    – ml.html         → records labelled squat reps (db.reps) for the k-NN form model
 *
 * Game idea: a glowing orb sits where your body part must be when the joint reaches the
 * prescribed target angle. Reach it, HOLD for the prescribed seconds, then return SLOWLY.
 * Points reward correct range, holding and control – never speed.
 */
(() => {
'use strict';

layout('Live Session');

/* ------------------------------------------------------------------ */
/* What the user is doing                                             */
/* ------------------------------------------------------------------ */
const cur = db.current || {};
const params = new URLSearchParams(location.search);
const MODE = ['train', 'calibrate', 'record'].includes(cur.mode) ? cur.mode : 'train';
const KEY_EX = EXERCISES[cur.exercise] ? cur.exercise : (EXERCISES[params.get('ex')] ? params.get('ex') : 'squat');
const ex = EXERCISES[KEY_EX];
const plan = MODE === 'train' ? todaysPlan(KEY_EX) : { ...db.plan[KEY_EX], reps: 10, sets: 1 };

const TARGET = +plan.target || ex.target;
const HOLD_MS = Math.max(0, (+plan.hold || 0) * 1000);
const REPS = +plan.reps || ex.reps;
const SETS = +plan.sets || ex.sets;
const GOAL = MODE === 'record' ? 10 : REPS * SETS;      // reps per side
const SIDE_KEY = 'flexup.sideMode.' + KEY_EX;
const SIDE_LABEL = { L: 'LEFT', R: 'RIGHT' };
const MIN_DUR = 2.0;               // seconds – faster than this = "too fast"

/* Geometry: value (app.js "movement angle") from the joint angle theta measured at B.
   mover = which end of the limb moves (the orb is placed where that end must go). */
const GEO = {
  squat:        { pts: { L: [23, 25, 27], R: [24, 26, 28] }, mover: 'A', toV: t => 180 - t, toT: v => 180 - v, part: 'hips', lean: true },
  sit_to_stand: { pts: { L: [23, 25, 27], R: [24, 26, 28] }, mover: 'A', toV: t => 180 - t, toT: v => 180 - v, part: 'hips', lean: true },
  knee_ext:     { pts: { L: [23, 25, 27], R: [24, 26, 28] }, mover: 'C', toV: t => t,       toT: v => v,       part: 'foot' },
  sciatic_glide:{ pts: { L: [23, 25, 27], R: [24, 26, 28] }, mover: 'C', toV: t => t,       toT: v => v,       part: 'foot' },
  shoulder:     { pts: { L: [23, 11, 13], R: [24, 12, 14] }, mover: 'C', toV: t => t,       toT: v => v,       part: 'arm', lean: true, maxLean: 15 },
  side_bend:    { trunk: true,                               mover: 'C', toV: t => t,       toT: v => v,       part: 'shoulders' },
  cat_cow:      { trunk: true,                               mover: 'C', toV: t => t,       toT: v => v,       part: 'trunk' }
};
const G = GEO[KEY_EX] || GEO.squat;
/* Which side(s) to train: auto | L | R | seq (left then right) | both (together) */
let SIDE_MODE = 'auto';
if (MODE === 'train' && !G.trunk) {
  SIDE_MODE = KEY_EX === 'shoulder' ? 'both' : 'auto';
  try { const saved = localStorage.getItem(SIDE_KEY); if (['auto', 'L', 'R', 'seq', 'both'].includes(saved)) SIDE_MODE = saved; } catch (e) {}
}
const totalGoal = () => MODE === 'record' ? GOAL : GOAL * (SIDE_MODE === 'seq' ? 2 : 1);
const PREV_BEST = Math.max(0, ...db.sessions.filter(x => x.exercise === KEY_EX && x.best != null).map(x => +x.best));
/* Breathing: which breath goes with the effort phase (moving up/in) and with the return phase.
   PLACEHOLDERS until the physiotherapist confirms. Never hold your breath during the hold. */
const BREATH = (KEY_EX === 'squat') ? { move: 'in', ret: 'out' } : { move: 'out', ret: 'in' };
const MAX_LEAN_SQUAT = 40;          // placeholder rule until the ML model has data
/* Spoken and on-screen words for each exercise. */
const CUE = {
  squat:        { go: 'Ready. Breathe in, and squat down slowly.',                    ret: 'Now breathe out, and stand up slowly.',     short: 'Stand up slowly' },
  sit_to_stand: { go: 'Ready. Breathe out, lean a little forward and stand up slowly.', ret: 'Now breathe in, and sit down slowly with control.', short: 'Sit down slowly' },
  knee_ext:     { go: 'Ready. Breathe out, and straighten your knee slowly.',         ret: 'Now breathe in, and lower your foot.',      short: 'Lower your foot slowly' },
  sciatic_glide:{ go: 'Ready. Keep your back tall. Breathe out, straighten the knee and gently point the toes up. Stop if symptoms increase.', ret: 'Now breathe in, and return slowly. Do not force.', short: 'Return slowly – no force' },
  shoulder:     { go: 'Ready. Breathe out, and raise your arms slowly.',              ret: 'Now breathe in, and lower your arms.',      short: 'Lower your arms slowly' },
  side_bend:    { go: 'Ready. Breathe out, and bend to the side slowly.',             ret: 'Now breathe in, and come back up.',         short: 'Come back up slowly' },
  cat_cow:      { go: 'Ready. On all fours. Breathe out and round into Cat – tuck the chin and lift the mid-back.', ret: 'Now breathe in and move toward Cow – gentle chest lift, soft belly. Then return.', short: 'Move toward Cow, then neutral' }
}[KEY_EX] || { go: 'Ready. Begin the movement slowly.', ret: 'Return slowly.', short: 'Return slowly' };

const POSE_LINES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
const WASM_URL   = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const BUNDLE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
const MODEL_URL  = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const SEG_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

/* ------------------------------------------------------------------ */
/* DOM                                                                */
/* ------------------------------------------------------------------ */
const el = {
  task: $('task'), gameHud: $('gameHud'), stats: $('stats'),
  score: $('scoreVal'), combo: $('comboVal'), good: $('goodCount'), goal: $('goalCount'),
  extraLabel: $('extraLabel'), extraVal: $('extraVal'),
  powerBar: $('powerBar'), powerLabel: $('powerLabel'),
  good2: $('goodCount2'), goal2: $('goalCount2'), set2: $('setCount2'), angle: $('angleVal'),
  startCam: $('startCam'), facing: $('facing'), gameMode: $('gameMode'), sideMode: $('sideMode'), nextSide: $('nextSide'),
  msg: $('msg'), status: $('status'), breath: $('breath'),
  voiceStyle: $('voiceStyle'), voiceName: $('voiceName'), showDemo: $('showDemo'),
  demoCard: $('demoCard'), demo: $('demo'), demoSteps: $('demoSteps'), demoBreath: $('demoBreath'), demoStart: $('demoStart'), demoSkip: $('demoSkip'),
  stage: $('stage'), view: $('view'), game: $('game'), floats: $('floatScores'), video: $('video'),
  finish: $('finish'), hurt: $('hurt')
};
const vctx = el.view.getContext('2d');
const gctx = el.game.getContext('2d');
el.game.style.setProperty('background', 'transparent', 'important');

window.addEventListener('error', e => {   // show JS errors on the page instead of failing silently
  el.msg.textContent = 'JS error: ' + e.message; el.msg.className = 'bad';
});

/* ------------------------------------------------------------------ */
/* State                                                              */
/* ------------------------------------------------------------------ */
let stream = null, landmarker = null, segmenter = null, running = false, raf = 0;
let segMask = null, segW = 0, segH = 0, lastSegT = -1;
let lms = null, lastVideoT = -1, mirror = true, W = 640, H = 480;
let ac = null, particles = [], lastMsg = '', lastSay = '', lastSayT = 0;

const S = {
  autoSide: null, seqSide: 'L', waiting: false, goodSide: 0, geos: [], asym: '', val: null,
  phase: 'rest', t0: 0, holdT: 0, hold: 0, reached: false, badForm: false, formNote: '',
  peak: 0, minKnee: 999, minHip: 999, maxLean: 0,
  score: 0, combo: 0, maxCombo: 0, good: 0, total: 0, best: null, calPeak: 0, recorded: 0,
  done: false, breathScale: 0.7, power: 0, p: 0, geo: null, visible: false, startedAt: Date.now(),
  stars: 0, holdMin: 0, holdMax: 0, pbShown: false, toast: '', toastUntil: 0, flashUntil: 0
};

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180;
const ang3 = (a, b, c) => {
  const v1 = { x: a.x - b.x, y: a.y - b.y }, v2 = { x: c.x - b.x, y: c.y - b.y };
  const l = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  return l < 1 ? null : deg(Math.acos(clamp((v1.x * v2.x + v1.y * v2.y) / l, -1, 1)));
};

function setMsg(text, kind) {
  try { if (window.FlexI18n) text = FlexI18n.t(text); } catch (e) {}
  const key = text + '|' + (kind || '');
  if (key === lastMsg) return;
  lastMsg = key; el.msg.textContent = text; el.msg.className = kind || '';
}
const setStatus = t => {
  try { if (window.FlexI18n && t) t = FlexI18n.t(t); } catch (e) {}
  el.status.textContent = t || '';
};

/* ------------------------------------------------------------------ */
/* Voice guidance: varied phrases, adjustable style, not on every rep */
/* ------------------------------------------------------------------ */
const VOICE_KEY = 'flexup.voice';
const VOICE = { style: db.voice ? 'calm' : 'off', name: '' };
try { const v = JSON.parse(localStorage.getItem(VOICE_KEY) || 'null'); if (v) { VOICE.style = v.style || VOICE.style; VOICE.name = v.name || ''; } } catch (e) {}

const PHRASES = {
  go:          [CUE.go],
  hold:        ['Hold it there. Keep breathing.'],
  ret:         [CUE.ret],
  stall:       ['If it does not hurt, go a little further. If not, come back slowly.'],
  good:        ['Good rep', 'Nice one', 'Well done', 'Smooth', 'That’s it', 'Good control'],
  perfect:     ['Perfect', 'Beautiful control', 'Excellent', 'Spot on'],
  miss_far:    ['Try to reach the orb', 'A little further next time', 'Aim for the orb', 'Go just a bit more'],
  miss_fast:   ['Slow it down', 'Take your time', 'Slower is better', 'No rush'],
  miss_form:   ['Keep your body steady', 'Stay tall', 'Keep still through the body', 'Steady posture'],
  set:         ['Set complete. Rest a moment', 'Nice set. Take a breather', 'Set done. Shake it out', 'Great set. Rest up'],
  done:        ['Session complete. Well done', 'All done. Great work', 'Finished. Nicely done'],
  switch_left: ['Left side done. Switch to your right side', 'Left is done. Now turn to the right'],
  switch_right:['Now the right side', 'Right side next', 'Okay, right side']
};
const ALWAYS = ['go', 'hold', 'ret', 'set', 'done', 'switch_left', 'switch_right'];   // never skipped by the time gap
const CUES = { go: 1, hold: 1, ret: 1, stall: 1 };
const ALERTS = { miss_far: 1, miss_fast: 1, miss_form: 1, set: 1, done: 1, switch_left: 1, switch_right: 1 };
const STYLES = {
  off:     { rate: 1,    pitch: 1, freq: {} },
  minimal: { rate: 1,    pitch: 1, freq: { ...ALERTS } },
  calm:    { rate: 0.95, pitch: 1, freq: { ...CUES, ...ALERTS, good: .5, perfect: .7 } },
  coach:   { rate: 1.05, pitch: 1, freq: { ...CUES, ...ALERTS, good: 1,  perfect: 1 } }
};
const lastPhrase = {};
function pickPhrase(kind) {
  const list = PHRASES[kind]; let p;
  do { p = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && p === lastPhrase[kind]);
  return (lastPhrase[kind] = p);
}
const enVoices = () => ('speechSynthesis' in window) ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : [];
/* pick the most natural English voice this device offers */
function bestVoice() {
  const score = v => (/natural|neural|premium|enhanced|siri/i.test(v.name) ? 8 : 0) +
    (/samantha|google (us|uk) english/i.test(v.name) ? 4 : 0) + (/en[-_](US|GB)/i.test(v.lang) ? 1 : 0) -
    (/compact|espeak|eloquence/i.test(v.name) ? 8 : 0);
  return enVoices().sort((a, b) => score(b) - score(a))[0];
}
function speak(text, st) {
  try {
    try { if (window.FlexI18n) text = FlexI18n.t(text); } catch (e) {}
    const u = new SpeechSynthesisUtterance(text);
    u.rate = st.rate; u.pitch = st.pitch; u.volume = 1;
    if (window.FlexI18n) {
      try { u.lang = FlexI18n.speech(); } catch (e) {}
      const re = FlexI18n.voiceRe();
      const all = speechSynthesis.getVoices();
      const prefer = all.filter(v => re.test(v.lang));
      const v = (VOICE.name && all.find(x => x.name === VOICE.name)) || prefer[0] || bestVoice();
      if (v) { u.voice = v; u.lang = v.lang || u.lang; }
    } else {
      const v = enVoices().find(x => x.name === VOICE.name) || bestVoice();
      if (v) { u.voice = v; u.lang = v.lang; }
    }
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) {}
}
function say(kind) {
  const st = STYLES[VOICE.style];
  if (!st || !('speechSynthesis' in window) || !PHRASES[kind]) return;
  let p = st.freq[kind] || 0;
  if (!p) return;
  const now = Date.now();
  if (now - lastSayT < 1800 && !ALWAYS.includes(kind)) return;
  if (Math.random() > p) return;
  lastSayT = now; speak(pickPhrase(kind), st);
}
function initVoiceUI() {
  el.voiceStyle.value = VOICE.style;
  const fill = () => {
    const list = enVoices();
    el.voiceName.innerHTML = '<option value="">Best available voice</option>' + list.map(v => `<option value="${v.name}">${v.name}</option>`).join('');
    el.voiceName.value = VOICE.name;
  };
  fill();
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fill;
  const save = () => { try { localStorage.setItem(VOICE_KEY, JSON.stringify(VOICE)); } catch (e) {} };
  const preview = () => { const st = STYLES[VOICE.style]; if (st && VOICE.style !== 'off') speak(pickPhrase('good'), st); };
  el.voiceStyle.onchange = () => { VOICE.style = el.voiceStyle.value; save(); preview(); };
  el.voiceName.onchange = () => { VOICE.name = el.voiceName.value; save(); preview(); };
}

function beep(freq, dur) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = freq; g.gain.value = 0.07;
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
  } catch (e) {}
}
function floatText(txt, x, y, cls) {
  const d = document.createElement('div');
  d.className = 'float ' + (cls || ''); d.textContent = txt;
  d.style.left = (x / W * 100) + '%'; d.style.top = (y / H * 100) + '%';
  el.floats.appendChild(d); setTimeout(() => d.remove(), 1200);
}
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = 1.5 + Math.random() * 4;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color });
  }
}

function toast(text) { S.toast = text; S.toastUntil = performance.now() + 2200; }
function confetti(n) {
  const cols = ['#ffd34d', '#7CFFB2', '#4dd0ff', '#ff8ad6', '#ffffff'];
  for (let i = 0; i < n; i++) {
    particles.push({ x: Math.random() * W, y: -10, vx: (Math.random() - .5) * 3, vy: 1 + Math.random() * 3,
      life: 1.6, color: cols[i % cols.length] });
  }
}

/* ------------------------------------------------------------------ */
/* UI                                                                 */
/* ------------------------------------------------------------------ */
function initUI() {
  const showSel = MODE === 'train' && !G.trunk;
  el.sideMode.hidden = !showSel;
  if (showSel) el.sideMode.value = SIDE_MODE;
  const head = { train: '', calibrate: 'THERAPIST CALIBRATION – ', record: `RECORDING "${FORM[cur.label] || ''}" – ` }[MODE];
  const modNote = (MODE === 'train' && plan.mod) ? ` · ${plan.mod}` : '';
  el.task.textContent = `${head}${ex.name}${sideTitle()}. ${ex.view}${modNote}`;
  if (MODE === 'calibrate') { el.finish.textContent = 'Save target & go back'; }
  if (MODE === 'record')    { el.finish.textContent = 'Done recording'; }
  el.extraLabel.textContent = 'Best';
  applyModeUI(); updateHud();
}
function applyModeUI() {
  const on = el.gameMode.checked;
  el.game.hidden = !on; el.gameHud.hidden = !on; el.stats.hidden = on;
}
function breathCue() {
  if (S.done) return { dir: 'rest', txt: 'Breathe normally – well done.' };
  switch (S.phase) {
    case 'moving': return { dir: BREATH.move, txt: BREATH.move === 'out' ? 'Breathe OUT slowly' : 'Breathe IN slowly' };
    case 'hold':   return { dir: 'steady', txt: 'Hold – keep breathing steadily (don’t hold your breath)' };
    case 'return': return { dir: BREATH.ret, txt: `Breathe ${BREATH.ret.toUpperCase()} – ${CUE.short.toLowerCase()}` };
    default:       return { dir: 'ready', txt: 'Relax – one calm breath before you start' };
  }
}
function updateHud() {
  const bc = breathCue(); S.breath = bc;
  el.breath.textContent = '🌬 ' + bc.txt;
  const setNo = MODE === 'train' ? Math.min(SETS, Math.floor(S.goodSide / REPS) + 1) : 1;
  const shown = MODE === 'record' ? S.recorded : S.good;
  el.score.textContent = Math.round(S.score);
  el.combo.textContent = S.combo;
  el.good.textContent = el.good2.textContent = shown;
  el.goal.textContent = el.goal2.textContent = MODE === 'calibrate' ? '1' : totalGoal();
  el.set2.textContent = setNo;
  el.extraVal.textContent = (S.best == null ? 0 : Math.round(S.best)) + '°';
  el.angle.textContent = S.val == null ? '–' : Math.round(S.val) + '°';
  el.powerLabel.textContent = S.phase === 'hold' ? 'Hold…' : S.phase === 'return' ? CUE.short : 'Hold power';
  el.powerBar.style.width = Math.round(S.power * 100) + '%';
}

/* ------------------------------------------------------------------ */
/* "How to do it" animated demo (stick figure)                        */
/* ------------------------------------------------------------------ */
const STEPS = {
  squat:        ['Stand side-on to the camera, feet shoulder-width apart.', 'Bend your knees and push your hips back. Keep your chest up.', 'Hold at the target depth (the glowing orb).', 'Push through your heels and stand up slowly.'],
  sit_to_stand: ['Sit on a firm chair, side-on to the camera. Feet flat, about hip-width.', 'Lean slightly forward, push through your feet and stand up slowly. Use armrests only if prescribed.', 'Stand tall and hold briefly.', 'Sit back down slowly with control – don’t drop.'],
  knee_ext:     ['Sit tall on a chair, side-on to the camera.', 'Slowly straighten one knee and lift your foot.', 'Hold with the leg straight (don’t lock it hard).', 'Lower your foot slowly back to the start.'],
  sciatic_glide:['Sit tall on a chair, side-on. Keep your spine long – do not slouch.', 'Slowly straighten the knee AND gently point the toes toward the ceiling (dorsiflex).', 'This is a gentle nerve glide – stop immediately if pain or tingling increases.', 'Return slowly. Never force the movement.'],
  shoulder:     ['Stand facing the camera, arms by your sides.', 'Raise your arms out to the side, shoulders relaxed.', 'Hold at the target height.', 'Lower your arms slowly.'],
  side_bend:    ['Stand facing the camera, feet shoulder-width apart.', 'Slide one hand down your leg and bend sideways. Don’t twist.', 'Hold at the target.', 'Return to upright slowly.'],
  cat_cow:      ['Get on all fours, side-on to the camera. Hands under shoulders, knees under hips.', 'Breathe out: round the spine into Cat (tuck chin, push mid-back toward ceiling).', 'Hold the Cat shape briefly if comfortable.', 'Breathe in: move toward Cow (lift chest, soft belly drop), then return to neutral.']
};
const demoState = { raf: 0, open: false, t0: 0 };
const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

function demoPhase(ms) {
  const rest = 900, move = 2600, hold = Math.max(1200, HOLD_MS), ret = 2800, T = rest + move + hold + ret;
  let t = ms % T;
  if (t < rest) return { k: 0, step: 0 };
  t -= rest; if (t < move) return { k: ease(t / move), step: 1 };
  t -= move; if (t < hold) return { k: 1, step: 2 };
  t -= hold; return { k: 1 - ease(t / ret), step: 3 };
}

/* each pose = { segs: [{pts:[[x,y],...], hot:bool}], head:[x,y], extra:[...] } on a 320x300 canvas */
function demoPose(k) {
  const d = Math.PI / 180, P2 = (o, len, a) => [o[0] + len * Math.sin(a), o[1] - len * Math.cos(a)];
  if (KEY_EX === 'squat') {
    const beta = k * TARGET * d, a = 0.45 * beta, ankle = [150, 262], knee = P2(ankle, 62, a), hip = P2(knee, 62, a - beta);
    const lean = 0.55 * beta, sh = P2(hip, 72, lean), head = P2(sh, 24, lean);
    return { segs: [{ pts: [[ankle[0] - 8, ankle[1]], [ankle[0] + 24, ankle[1]]] }, { pts: [ankle, knee, hip], hot: true },
                    { pts: [hip, sh] }, { pts: [sh, [sh[0] + 44, sh[1] + 6]] }], head, ground: 264 };
  }
  if (KEY_EX === 'sit_to_stand') {
    // From seated (k=0, bent) to standing (k=1, upright)
    const beta = (1 - k) * 75 * d + k * 8 * d, a = 0.42 * beta;
    const ankle = [155, 262], knee = P2(ankle, 60, a), hip = P2(knee, 60, a - beta);
    const lean = 0.35 * beta, sh = P2(hip, 72, lean), head = P2(sh, 24, lean);
    return { segs: [
      { pts: [[100, 205], [180, 205]], chair: true }, { pts: [[100, 205], [100, 135]], chair: true },
      { pts: [ankle, knee, hip], hot: true }, { pts: [hip, sh] }, { pts: [sh, [sh[0] + 38, sh[1] + 5]] }
    ], head, ground: 264 };
  }
  if (KEY_EX === 'knee_ext') {
    const th = (95 + k * (Math.max(TARGET, 100) - 95)) * d, g = Math.PI - th, hip = [105, 190], knee = [175, 190];
    const ankle = [knee[0] + 66 * Math.cos(g), knee[1] + 66 * Math.sin(g)];
    return { segs: [{ pts: [[85, 190], [160, 190]], chair: true }, { pts: [[85, 190], [85, 120]], chair: true },
                    { pts: [hip, knee, ankle], hot: true }, { pts: [[170, 190], [172, 258]], dim: true },
                    { pts: [hip, [105, 120]] }, { pts: [[105, 120], [150, 150]] }], head: [105, 94], ground: 262 };
  }
  if (KEY_EX === 'sciatic_glide') {
    // Similar to knee_ext but emphasize ankle dorsiflexion (toes up) and keep trunk taller
    const th = (100 + k * (Math.max(TARGET, 100) - 100)) * d, g = Math.PI - th, hip = [105, 185], knee = [170, 185];
    const ankle = [knee[0] + 62 * Math.cos(g), knee[1] + 62 * Math.sin(g)];
    // Extra segment for "toes up" cue
    const toe = [ankle[0] + 18 * Math.cos(g - 0.9), ankle[1] + 18 * Math.sin(g - 0.9)];
    return { segs: [{ pts: [[85, 185], [155, 185]], chair: true }, { pts: [[85, 185], [85, 115]], chair: true },
                    { pts: [hip, knee, ankle], hot: true }, { pts: [ankle, toe], hot: true },
                    { pts: [[165, 185], [168, 258]], dim: true },
                    { pts: [hip, [105, 115]] }, { pts: [[105, 115], [145, 145]] }], head: [105, 90], ground: 262 };
  }
  if (KEY_EX === 'shoulder') {
    const phi = (20 + k * (TARGET - 20)) * d, rs = [190, 122], ls = [130, 122];
    const rh = [rs[0] + 70 * Math.sin(phi), rs[1] + 70 * Math.cos(phi)], lh = [ls[0] - 70 * Math.sin(phi), ls[1] + 70 * Math.cos(phi)];
    return { segs: [{ pts: [[160, 200], [140, 286]] }, { pts: [[160, 200], [180, 286]] }, { pts: [ls, [160, 200], rs] }, { pts: [ls, rs] },
                    { pts: [rs, rh], hot: true }, { pts: [ls, lh], hot: true }], head: [160, 92], ground: 288 };
  }
  if (KEY_EX === 'cat_cow') {
    // Quadruped side view: hands + knees on ground, spine rounds up into Cat as k → 1
    const arch = k * 38;                          // pixels of mid-back lift
    const hands = [95, 230], knees = [220, 230];
    const sh = [110, 175 - arch * 0.15], hip = [200, 175 - arch * 0.15];
    const mid = [(sh[0] + hip[0]) / 2, (sh[1] + hip[1]) / 2 - arch];  // rounded spine
    const head = [sh[0] - 22, sh[1] - 8 + arch * 0.4];                 // chin tuck when cat
    return { segs: [
      { pts: [hands, sh], hot: false }, { pts: [knees, hip], hot: false },
      { pts: [sh, mid, hip], hot: true },
      { pts: [[hands[0] - 12, hands[1]], [hands[0] + 14, hands[1]]] },
      { pts: [[knees[0] - 10, knees[1]], [knees[0] + 16, knees[1]]] }
    ], head, ground: 232 };
  }
  // default: side_bend style standing lateral bend
  const t = Math.min(k * TARGET * 1.6, 40) * d, hip = [160, 205], sc = P2(hip, 88, t), c = Math.cos(t), s2 = Math.sin(t);
  const l = [sc[0] - 30 * c, sc[1] - 30 * s2], r = [sc[0] + 30 * c, sc[1] + 30 * s2];
  return { segs: [{ pts: [hip, [140, 286]] }, { pts: [hip, [180, 286]] }, { pts: [hip, sc], hot: true }, { pts: [l, r] },
                  { pts: [l, [l[0] - 4, l[1] + 62]] }, { pts: [r, [r[0] + 8, r[1] + 60]] }], head: P2(sc, 30, t), ground: 288 };
}

function drawFigure(c, fig, alpha, dashed) {
  c.save(); c.globalAlpha = alpha; c.lineCap = 'round'; c.lineJoin = 'round';
  if (dashed) c.setLineDash([2, 10]);
  for (const sg of fig.segs) {
    c.lineWidth = sg.chair ? 7 : 11;
    c.strokeStyle = sg.chair ? '#9db4c8' : sg.hot ? '#22b8a7' : sg.dim ? '#aac1d6' : '#1670b0';
    c.beginPath(); sg.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  }
  c.fillStyle = '#1670b0'; c.beginPath(); c.arc(fig.head[0], fig.head[1], 19, 0, 7); c.fill();
  c.restore();
}

function drawDemo(ms) {
  const c = el.demo.getContext('2d'), w = el.demo.width, h = el.demo.height;
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#f1f8fd'; c.fillRect(0, 0, w, h);
  const ph = demoPhase(ms), ghost = demoPose(1), now = demoPose(ph.k);
  c.strokeStyle = '#c9d9e6'; c.lineWidth = 3; c.beginPath(); c.moveTo(20, now.ground); c.lineTo(w - 20, now.ground); c.stroke();
  drawFigure(c, ghost, 0.28, true);          // dotted ghost = the target position
  drawFigure(c, now, 1, false);
  c.fillStyle = '#5d7087'; c.font = '700 13px system-ui'; c.textAlign = 'left';
  c.fillText(`Target ≈ ${TARGET}°`, 14, 22);
  if (ph.step === 2) { c.fillStyle = '#17a673'; c.font = '800 18px system-ui'; c.textAlign = 'center'; c.fillText('HOLD', w / 2, 30); }
  const lis = el.demoSteps.children;
  for (let i = 0; i < lis.length; i++) lis[i].className = i === ph.step ? 'on' : '';
  const b = [`Relax – one calm breath`, `Breathe ${BREATH.move.toUpperCase()} slowly`, `Keep breathing steadily – never hold your breath`, `Breathe ${BREATH.ret.toUpperCase()} as you return`][ph.step];
  el.demoBreath.textContent = '🌬 ' + b;
}
function demoLoop(t) {
  if (!demoState.open) return;
  drawDemo(t - demoState.t0);
  demoState.raf = requestAnimationFrame(demoLoop);
}
function showDemo(first) {
  demoState.open = true; demoState.t0 = performance.now();
  el.demoCard.hidden = false;
  el.demoSteps.innerHTML = (STEPS[KEY_EX] || []).map(t => `<li>${t}</li>`).join('');
  el.demoStart.textContent = running ? '✔ Close' : '▶ I’m ready – start camera';
  el.demoSkip.hidden = running;
  cancelAnimationFrame(demoState.raf); demoState.raf = requestAnimationFrame(demoLoop);
  if (!first) el.demoCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function hideDemo() { demoState.open = false; cancelAnimationFrame(demoState.raf); el.demoCard.hidden = true; }

/* ------------------------------------------------------------------ */
/* Camera + pose model                                                */
/* ------------------------------------------------------------------ */
async function startCamera() {
  stopCamera(false);
  el.startCam.disabled = true;
  setMsg('Starting camera…', '');
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Camera needs HTTPS.');
    const fm = el.facing.value;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: fm }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    mirror = fm === 'user';
    const v = el.video;
    v.srcObject = stream; v.muted = true; v.setAttribute('playsinline', '');
    await v.play();
    if (!v.videoWidth) await new Promise(res => v.addEventListener('loadedmetadata', res, { once: true }));
    W = v.videoWidth || 640; H = v.videoHeight || 480;
    el.view.width = el.game.width = W; el.view.height = el.game.height = H;
    el.stage.style.aspectRatio = W + ' / ' + H;
    running = true; cancelAnimationFrame(raf); loop();
    el.startCam.textContent = 'Restart camera';
    setMsg('Camera on – loading body tracking…', '');
    loadModel();
  } catch (err) {
    console.error(err);
    let t = 'Camera error: ' + (err.message || err);
    if (err.name === 'NotAllowedError') t = 'Camera permission denied. Allow the camera in the browser address bar (if the page is embedded, open the Space directly).';
    if (err.name === 'NotFoundError') t = 'No camera found on this device.';
    setMsg(t, 'bad');
  } finally { el.startCam.disabled = false; }
}
function stopCamera(clear = true) {
  running = false; cancelAnimationFrame(raf);
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null; el.video.srcObject = null; lms = null;
  if (clear) drawIdle('Camera stopped');
}
async function loadModel() {
  if (landmarker && (KEY_EX !== 'cat_cow' || segmenter)) { setMsg('Move into view.', ''); return; }
  try {
    setStatus('Loading body models (first time may take a moment)…');
    const vision = await import(BUNDLE_URL);
    const fileset = await vision.FilesetResolver.forVisionTasks(WASM_URL);
    if (!landmarker) {
      const make = delegate => vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate }, runningMode: 'VIDEO', numPoses: 1,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
      try { landmarker = await make('GPU'); } catch (e) { landmarker = await make('CPU'); }
    }
    // Cat-cow needs person silhouette to measure real back curvature (sagitta), not just 2 joints
    if (KEY_EX === 'cat_cow' && !segmenter && vision.ImageSegmenter) {
      setStatus('Loading silhouette model for spine curve…');
      const makeSeg = delegate => vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SEG_MODEL_URL, delegate },
        runningMode: 'VIDEO', outputCategoryMask: true, outputConfidenceMasks: false
      });
      try { segmenter = await makeSeg('GPU'); } catch (e) {
        try { segmenter = await makeSeg('CPU'); } catch (e2) { console.warn('Segmenter unavailable', e2); segmenter = null; }
      }
    }
    setStatus(''); setMsg('Move into view – ' + ex.view, '');
  } catch (err) {
    console.error(err); setStatus('');
    setMsg('Could not load the body-tracking model (check internet). Camera still works.', 'bad');
  }
}

/* ------------------------------------------------------------------ */
/* Main loop                                                          */
/* ------------------------------------------------------------------ */
function loop() {
  if (!running) return;
  raf = requestAnimationFrame(loop);
  const now = performance.now(), v = el.video;
  if (v.readyState >= 2) {
    vctx.save();                                   // camera picture always drawn first
    if (mirror) { vctx.translate(W, 0); vctx.scale(-1, 1); }
    vctx.drawImage(v, 0, 0, W, H);
    vctx.restore();
    if (landmarker && v.currentTime !== lastVideoT) {
      lastVideoT = v.currentTime;
      try { const r = landmarker.detectForVideo(v, now); lms = (r.landmarks && r.landmarks[0]) || null; }
      catch (e) { lms = null; }
      // Silhouette for real back-curve (cat-cow only)
      if (segmenter && KEY_EX === 'cat_cow' && now - lastSegT > 40) {
        lastSegT = now;
        try {
          const sr = segmenter.segmentForVideo(v, now);
          const mask = sr.categoryMask;
          if (mask) {
            segW = mask.width; segH = mask.height;
            segMask = mask.getAsUint8Array ? mask.getAsUint8Array() : null;
            if (mask.close) mask.close();
          }
        } catch (e) { /* keep previous mask */ }
      }
    }
  } else drawIdle('Waiting for camera…');
  process(now); render(now); updateHud();
}

/* ------------------------------------------------------------------ */
/* Geometry                                                           */
/* ------------------------------------------------------------------ */
const P = i => { const l = lms[i]; return { x: (mirror ? 1 - l.x : l.x) * W, y: l.y * H, v: l.visibility == null ? 1 : l.visibility }; };
const vis = i => lms[i].visibility == null ? 1 : lms[i].visibility;
const SS = {};   // per-side smoothing state

/* Real spinal curvature proxy for cat-cow:
   Pose only gives shoulder + hip (a straight chord). To see the *curve*, we use the
   person silhouette from ImageSegmenter and measure the sagitta: how far the back
   outline bows away from the shoulder–hip chord. That is actual contour bend. */
function measureBackSagitta(hip, sh) {
  if (!segMask || !segW || !segH) return null;
  const dx = sh.x - hip.x, dy = sh.y - hip.y;
  const chord = Math.hypot(dx, dy);
  if (chord < 20) return null;
  const ux = dx / chord, uy = dy / chord;
  // Two unit normals; for side-view quadruped the back is usually toward image-up
  // (smaller y). We test both normals and keep the side where the body extends
  // less into the belly direction — take max sagitta on the "back" side.
  const n1x = -uy, n1y = ux;
  const n2x = uy, n2y = -ux;

  function maskAt(cx, cy) {
    // canvas coords → mask coords (mask is unmirrored video space)
    let vx = mirror ? (W - cx) / W : cx / W;
    let vy = cy / H;
    const mx = clamp(Math.floor(vx * segW), 0, segW - 1);
    const my = clamp(Math.floor(vy * segH), 0, segH - 1);
    return segMask[my * segW + mx] > 0; // person vs background
  }

  function sagittaFor(nx, ny) {
    let maxD = 0;
    const steps = 14;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const cx = hip.x + dx * t;
      const cy = hip.y + dy * t;
      let last = 0;
      for (let d = 2; d <= 70; d += 2) {
        if (maskAt(cx + nx * d, cy + ny * d)) last = d;
        else break;
      }
      if (last > maxD) maxD = last;
    }
    return maxD;
  }

  const s1 = sagittaFor(n1x, n1y);
  const s2 = sagittaFor(n2x, n2y);
  // Prefer the upward (back) direction when on all fours: smaller average y of samples
  const upIsN1 = (n1y + n2y <= 0) ? (n1y <= n2y) : (s1 >= s2);
  const sag = upIsN1 ? Math.max(s1, s2 * 0.3) : Math.max(s2, s1 * 0.3);
  // Convert sagitta to an approximate bend angle (degrees): 2*atan(2h/c)
  const bend = deg(2 * Math.atan2(2 * sag, chord));
  return { sag, chord, bend: clamp(bend, 0, 40) };
}


/* which side(s) are tracked right now */
function activeSides() {
  if (G.trunk) return [null];
  if (SIDE_MODE === 'L' || SIDE_MODE === 'R') return [SIDE_MODE];
  if (SIDE_MODE === 'seq') return [S.seqSide];
  if (SIDE_MODE === 'both') return ['L', 'R'];
  const sv = s => G.pts[s].reduce((t, i) => t + vis(i), 0) / 3;     // auto: the more visible side
  const l = sv('L'), r = sv('R');
  if (!S.autoSide) S.autoSide = l >= r ? 'L' : 'R';
  else if (S.autoSide === 'L' && r > l + 0.2) S.autoSide = 'R';
  else if (S.autoSide === 'R' && l > r + 0.2) S.autoSide = 'L';
  return [S.autoSide];
}

function sideFrame(side) {
  if (G.trunk) {
    // Slightly looser visibility for quadruped (cat-cow) – hands/knees can hide landmarks
    const minVis = KEY_EX === 'cat_cow' ? 0.25 : 0.4;
    if (Math.min(vis(11), vis(12), vis(23), vis(24)) < minVis) return null;
    const a = P(11), b = P(12), c = P(23), d = P(24);
    const B = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 }; // mid-hip
    const C = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; // mid-shoulder
    const L = Math.hypot(C.x - B.x, C.y - B.y) || 80;

    if (KEY_EX === 'cat_cow') {
      // Side-view on all fours.
      // Real cat-cow keeps shoulder & hip height similar; the curve is in the spine.
      // MediaPipe has no spine joints, so we approximate flexion with:
      //   ear → shoulder → hip  angle (chin-tuck + upper-trunk flexion in Cat)
      // Pick the more visible ear (7 left / 8 right).
      const earL = P(7), earR = P(8);
      const ear = (earL.v >= earR.v ? earL : earR);
      const sh = C, hip = B;
      // Visual guide point for the orb: slightly above the shoulder–hip mid point
      // (display only — not used as a fake spine measurement)
      const spine = { x: (hip.x + sh.x) / 2, y: Math.min(hip.y, sh.y) - 36 };
      // A=ear, B=shoulder, C=hip so ang3 measures ear-shoulder-hip
      return { A: ear, B: sh, C: hip, spine, lean: null, sh, hip, ear };
    }

    // side_bend (standing lateral lean): vertical reference
    return { A: { x: B.x, y: B.y - L }, B, C, lean: null };
  }
  const idx = G.pts[side];
  if (idx.reduce((t, i) => t + vis(i), 0) / 3 < 0.45) return null;
  const A = P(idx[0]), B = P(idx[1]), C = P(idx[2]);
  if (Math.min(A.v, B.v, C.v) < 0.45) return null;
  const out = { A, B, C, lean: null };
  const hipI = side === 'L' ? 23 : 24, shI = side === 'L' ? 11 : 12;
  if (G.lean && vis(hipI) > 0.4 && vis(shI) > 0.4) {
    const h = P(hipI), sh = P(shI);
    out.lean = deg(Math.atan2(Math.abs(sh.x - h.x), Math.abs(sh.y - h.y) + 1e-6));
    if (KEY_EX === 'squat' || KEY_EX === 'sit_to_stand') out.hipAng = ang3(sh, h, P(side === 'L' ? 25 : 26));
  }
  return out;
}

function preferDir(side, B) {   // which side of the screen the orb should be on (null = no preference)
  if (KEY_EX === 'squat' || KEY_EX === 'sit_to_stand') {  // hips move BACKWARD, away from where the toes point
    const foot = P(side === 'L' ? 31 : 32), ank = P(side === 'L' ? 27 : 28);
    const dx = foot.x - ank.x;
    return Math.abs(dx) < 4 ? null : -Math.sign(dx);
  }
  if (KEY_EX === 'shoulder') {         // arm goes OUT to the side
    const other = P(side === 'L' ? 12 : 11);
    return Math.sign(B.x - other.x) || null;
  }
  return null;
}

function buildGeo(side) {
  const f = sideFrame(side);
  if (!f) return null;
  const key = side || 'T', st = SS[key] || (SS[key] = { val: null, len: null, sign: 1 });
  const { A, B, C } = f;

  let raw;
  if (KEY_EX === 'cat_cow') {
    // REAL back curvature: sagitta of the silhouette away from the shoulder–hip chord.
    // Shoulder & hip can stay level; the outline of the back bows in Cat.
    const hip = f.hip || B, sh = f.sh || C;
    const curve = measureBackSagitta(hip, sh);
    if (curve && curve.bend > 0.5) {
      raw = curve.bend; // degrees of geometric bend from a straight trunk line
    } else {
      // Fallback only if silhouette not ready yet: tiny ear–shoulder–hip cue
      const theta = ang3(A, B, C);
      raw = theta == null ? 0 : clamp(Math.abs(160 - theta) * 0.25, 0, 12);
    }
  } else {
    const theta = ang3(A, B, C);
    if (theta == null) return null;
    raw = G.toV(theta);
  }
  st.val = st.val == null ? raw : st.val + 0.35 * (raw - st.val);

  const Fp = G.mover === 'C' ? A : C, Mp = G.mover === 'C' ? C : A;
  const vf = { x: Fp.x - B.x, y: Fp.y - B.y }, vm = { x: Mp.x - B.x, y: Mp.y - B.y };
  const lf = Math.hypot(vf.x, vf.y), lm = Math.hypot(vm.x, vm.y);
  if (lf < 5 || lm < 5) return null;
  st.len = st.len == null ? lm : st.len + 0.1 * (lm - st.len);

  const cross = vf.x * vm.y - vf.y * vm.x, conf = Math.abs(cross) / (lf * lm);
  const a0 = Math.atan2(vf.y, vf.x), thT = rad(G.toT(TARGET));
  const pd = side ? preferDir(side, B) : null;
  if (pd && (KEY_EX === 'squat' || KEY_EX === 'sit_to_stand' || conf < 0.2)) {
    const dxPlus = Math.sign(Math.cos(a0 + thT)), dxMinus = Math.sign(Math.cos(a0 - thT));
    if (dxPlus === pd && dxMinus !== pd) st.sign = 1;
    else if (dxMinus === pd && dxPlus !== pd) st.sign = -1;
    else if (conf > 0.2) st.sign = cross > 0 ? 1 : -1;
  } else if (conf > 0.2) st.sign = cross > 0 ? 1 : -1;

  let T, R = clamp(st.len, 50, W * 0.45), tA = a0 + st.sign * thT;
  if (KEY_EX === 'cat_cow' && f.spine) {
    // Orb sits above the mid-back – user “reaches” it by rounding into Cat
    const lift = 40 + (TARGET - (st.val || 0)) * 1.2;
    T = {
      x: clamp(f.spine.x, 40, W - 40),
      y: clamp(f.spine.y - Math.max(28, lift), 30, H - 30)
    };
    R = Math.hypot(T.x - B.x, T.y - B.y) || R;
  } else {
    T = { x: clamp(B.x + Math.cos(tA) * R, 30, W - 30), y: clamp(B.y + Math.sin(tA) * R, 30, H - 30) };
  }
  return { side, A, B, C, M: Mp, T, a0, R, sign: st.sign, val: st.val, lean: f.lean, hipAng: f.hipAng, spine: f.spine };
}

function process(now) {
  S.geo = null; S.geos = []; S.asym = '';
  if (!lms) {
    S.visible = false; S.power = Math.max(0, S.power - 0.05);
    if (landmarker && running) setMsg('I can’t see you well – ' + ex.view, 'warn');
    return;
  }
  const wanted = activeSides();
  const geos = wanted.map(buildGeo);
  if (geos.some(g => !g)) {
    S.visible = false;
    if (S.geos.length === 0 && geos.some(g => g)) S.geos = geos.filter(Boolean);
    const hidden = wanted.filter((s, i) => !geos[i]).map(s => s === 'L' ? 'left' : s === 'R' ? 'right' : '').join(' and ');
    setMsg(wanted.length > 1 ? `Keep both sides in view (can’t see your ${hidden} side).` : 'I can’t see you well – ' + ex.view, 'warn');
    S.geo = S.geos[0] || null;
    return;
  }
  S.visible = true; S.geos = geos; S.geo = geos[0];
  const vals = geos.map(g => g.val);
  S.val = Math.min(...vals);                         // together: the weaker side decides
  if (geos.length > 1 && Math.abs(vals[0] - vals[1]) > 20 && S.phase !== 'rest') {
    S.asym = (vals[0] < vals[1] ? 'Left' : 'Right') + ' side is lagging – lift both evenly.';
  }

  // Cat-cow: must stay roughly on all fours (wrists + knees low in the frame)
  if (KEY_EX === 'cat_cow' && lms) {
    const grounded = (i) => vis(i) > 0.2 && P(i).y > H * 0.45;
    const handsOk = grounded(15) || grounded(16);
    const kneesOk = grounded(25) || grounded(26);
    if (!handsOk || !kneesOk) {
      S.badForm = true;
      S.formNote = 'Stay on all fours – hands and knees on the floor';
      setMsg(S.formNote, 'warn');
      if (S.waiting || S.done) return;
      // still update so they can recover, but form flag blocks a "good" rep
    } else if (S.formNote === 'Stay on all fours – hands and knees on the floor') {
      S.badForm = false; S.formNote = '';
    }
  }

  if (S.waiting || S.done) return;
  updateRep(now, S.val, { lean: geos[0].lean, hipAng: geos[0].hipAng });
}

/* ------------------------------------------------------------------ */
/* Rep logic                                                          */
/* ------------------------------------------------------------------ */
function updateRep(now, val, f) {
  // Cat-cow: val is already geometric back-curve degrees from silhouette sagitta.
  // Still track neutral so we can require a real increase (not a frozen pose).
  if (KEY_EX === 'cat_cow') {
    if (S.phase === 'rest' || S.neutral == null) {
      if (S.neutral == null) S.neutral = val;
      else S.neutral = S.neutral * 0.9 + val * 0.1;
    }
  }

  // Direction-aware progress: works for both "bend more" (squat) and "stand up" (sit_to_stand)
  const range = TARGET - ex.start;
  const dir = range >= 0 ? 1 : -1;                 // +1 = increase angle to target, -1 = decrease
  const p = clamp((val - ex.start) / (range || 1), 0, 1);
  S.p = p;

  // Cat-cow gets a wider success band so a gentle Cat is enough
  const tol = KEY_EX === 'cat_cow' ? 4 : 2;
  const nearStart = dir > 0 ? val <= ex.start + 6 : val >= ex.start - 6;
  const leftStart = dir > 0 ? val > ex.start + 2 : val < ex.start - 2;
  const hitTarget = dir > 0 ? val >= TARGET - tol : val <= TARGET + tol;
  const lostTarget = dir > 0 ? val < TARGET - 0.12 * Math.abs(range) : val > TARGET + 0.12 * Math.abs(range);
  const backToStart = dir > 0 ? val < (ex.end ?? ex.start + 8) : val > (ex.end ?? ex.start - 8);

  if (S.phase !== 'rest') {
    S.maxLean = Math.max(S.maxLean, f.lean || 0);
    if (KEY_EX === 'squat' || KEY_EX === 'sit_to_stand') {
      S.minKnee = Math.min(S.minKnee, 180 - val);
      if (f.hipAng != null) S.minHip = Math.min(S.minHip, f.hipAng);
    }
    if (MODE === 'train') {
      if (KEY_EX === 'shoulder' && f.lean > G.maxLean) { S.badForm = true; S.formNote = 'Keep your body still'; }
      if ((KEY_EX === 'squat' || KEY_EX === 'sit_to_stand') && !modelReady() && f.lean > MAX_LEAN_SQUAT) {
        S.badForm = true; S.formNote = FORM.lean_forward;
      }
    }
  }

  switch (S.phase) {
    case 'rest':
      S.power = Math.max(0, S.power - 0.06);
      if (nearStart) {
        if (!S.restSince) S.restSince = now;
        // remember a neutral baseline (used to require real movement on cat-cow)
        if (S.neutral == null) S.neutral = val;
        else S.neutral = S.neutral * 0.9 + val * 0.1;
        const talking = 'speechSynthesis' in window && speechSynthesis.speaking;
        if (!S.done && !talking && now - S.restSince > 800 && (!S.prompted || now - S.prompted > 10000)) {
          S.prompted = now; say('go');
        }
      }
      if (leftStart) {
        S.phase = 'moving'; S.restSince = 0; S.prompted = 0; S.peakT = now; S.stalled = false;
        S.t0 = now; S.reached = false; S.badForm = false; S.formNote = '';
        S.peak = val; S.minKnee = 999; S.minHip = 999; S.maxLean = f.lean || 0;
        if (S.neutral == null) S.neutral = val;
      } else {
        setMsg(MODE === 'calibrate' ? 'Do ONE comfortable, correct repetition.' : CUE.go, '');
      }
      break;

    case 'moving':
      // Track peak in the direction of the target
      if (dir > 0) {
        if (val > S.peak + 2) S.peakT = now;
        S.peak = Math.max(S.peak, val);
      } else {
        if (val < S.peak - 2) S.peakT = now;
        S.peak = Math.min(S.peak, val);
      }
      S.power = p * 0.5;

      // Stalled short of target
      if (!S.stalled && p > 0.35 && p < 0.92 && now - S.peakT > 1600) {
        S.stalled = true; say('stall');
      }

      if (hitTarget) {
        if (HOLD_MS === 0) { reach(now); break; }
        S.phase = 'hold'; S.holdT = now; S.holdMin = S.holdMax = val;
        setMsg('Hold it there…', 'good'); say('hold');
      } else if (backToStart && p < 0.15) {
        endRep(now, f);
      } else {
        setMsg(S.formNote || S.asym || 'Keep going – smooth and slow.', (S.formNote || S.asym) ? 'warn' : '');
      }
      break;

    case 'hold':
      if (dir > 0) S.peak = Math.max(S.peak, val);
      else S.peak = Math.min(S.peak, val);

      if (lostTarget) { S.phase = 'moving'; S.hold = 0; break; }
      S.holdMin = Math.min(S.holdMin, val); S.holdMax = Math.max(S.holdMax, val);
      S.hold = now - S.holdT; S.power = clamp(S.hold / HOLD_MS, 0, 1);
      setMsg(S.formNote || 'Hold… ' + Math.max(0, (HOLD_MS - S.hold) / 1000).toFixed(1) + 's', S.formNote ? 'warn' : 'good');
      if (S.hold >= HOLD_MS) reach(now);
      break;

    case 'return':
      S.power = clamp(S.power - 0.004, 0.4, 1);
      if (backToStart) endRep(now, f);
      else setMsg(S.formNote || CUE.short + ', stay in control.', S.formNote ? 'warn' : 'good');
      break;
  }
}

function reach(now) {
  S.reached = true; S.phase = 'return'; S.power = 1;
  beep(660, 0.12);
  if (S.geo) burst(S.geo.T.x, S.geo.T.y, '#7CFFB2', 24);
  setMsg('Great! ' + CUE.short + '.', 'good'); say('ret');
}

function miss(reason) {
  S.combo = 0; S.total++;
  beep(180, 0.15); setMsg(reason, 'warn');
  say(/fast/i.test(reason) ? 'miss_fast' : /orb|further/i.test(reason) ? 'miss_far' : 'miss_form');
  if (S.geo) floatText('✕', S.geo.B.x, S.geo.B.y - 30, 'bad');
}

function endRep(now, f) {
  const dur = (now - S.t0) / 1000;
  S.phase = 'rest'; S.power = 0;

  // For exercises where target < start (e.g. sit-to-stand), "better" = lower angle
  const decreasing = TARGET < ex.start;
  if (S.best == null) S.best = S.peak;
  else S.best = decreasing ? Math.min(S.best, S.peak) : Math.max(S.best, S.peak);

  /* --- therapist calibration: just remember the peak --- */
  if (MODE === 'calibrate') {
    if (S.calPeak <= 0) S.calPeak = S.peak;
    else S.calPeak = decreasing ? Math.min(S.calPeak, S.peak) : Math.max(S.calPeak, S.peak);
    setMsg(`Peak ${Math.round(S.peak)}° captured. Press “Save target & go back”, or repeat to improve it.`, 'good');
    beep(880, 0.15); return;
  }

  /* --- ML recording: store labelled features --- */
  if (MODE === 'record') {
    if (KEY_EX !== 'squat' || S.peak < ex.min * 0.7 || S.minHip > 900) { setMsg('Rep too small – try again.', 'warn'); return; }
    db.reps.push({ person: cur.person, label: cur.label,
      min_knee: +S.minKnee.toFixed(1), min_hip: +S.minHip.toFixed(1), max_trunk_lean: +S.maxLean.toFixed(1) });
    save(); S.recorded++; beep(880, 0.12);
    setMsg(`Recorded rep ${S.recorded} (${FORM[cur.label]}).`, 'good');
    if (S.recorded >= GOAL) { S.done = true; setMsg('Enough reps recorded. Press “Done recording”.', 'good'); }
    return;
  }

  /* --- training --- */
  // For decreasing exercises the "min" check is inverted
  if (decreasing) {
    if (S.peak > ex.max * 0.95) { setMsg('Move a little more to start a rep.', ''); return; }
  } else {
    if (S.peak < ex.min) { setMsg('Move a little more to start a rep.', ''); return; }
  }
  let label = null;
  if ((KEY_EX === 'squat') && modelReady() && S.minHip < 900) {
    label = knn(db.reps, { min_knee: S.minKnee, min_hip: S.minHip, max_trunk_lean: S.maxLean });
  }
  if (!S.reached || label === 'shallow') return miss(FORM.shallow + ' – reach the orb.');
  if (label === 'lean_forward' || S.badForm) return miss((S.formNote || FORM.lean_forward) + '.');
  // Cat-cow: must increase back-curve from the resting silhouette
  if (KEY_EX === 'cat_cow') {
    const base = S.neutral == null ? 0 : S.neutral;
    if (S.peak < base + 3) return miss('Round the mid-back more – the curve must increase from neutral.');
  }
  if (dur < MIN_DUR + HOLD_MS / 1000) return miss('Too fast – slow and controlled is the goal.');

  // GOOD REP  – 1★ reached & held · 2★ + slow, controlled · 3★ + steady hold
  const slow = dur >= (MIN_DUR + HOLD_MS / 1000) * 1.4;
  const steady = HOLD_MS === 0 || (S.holdMax - S.holdMin) < 8;
  const stars = 1 + (slow ? 1 : 0) + (slow && steady ? 1 : 0);
  S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
  S.good++; S.total++; S.stars += stars;
  const pts = 100 + (stars - 1) * 25 + Math.min(100, (S.combo - 1) * 10);
  S.score += pts; beep(880, 0.15);
  const starTxt = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  if (S.geo) {
    floatText(starTxt, S.geo.B.x, S.geo.B.y - 70, 'good');
    floatText('+' + pts, S.geo.B.x, S.geo.B.y - 30, 'good');
    burst(S.geo.B.x, S.geo.B.y, '#ffd34d', 20 + stars * 12);
  }
  setMsg(stars === 3 ? `Perfect! ${starTxt}` : S.combo > 1 ? `Nice rep ${starTxt}  Combo ×${S.combo}` : `Good rep ${starTxt}`, 'good');
  say(stars === 3 ? 'perfect' : 'good');
  if (S.combo === 3) toast('🔥 3 in a row!');
  else if (S.combo === 5) toast('⚡ 5 combo – great control!');
  else if (S.combo === 10) toast('🏅 10 combo – excellent!');
  if (!S.pbShown && PREV_BEST > 0 && S.peak > PREV_BEST + 2) {
    S.pbShown = true; toast('🏆 New personal best range!'); confetti(40);
  }

  S.goodSide++;
  if (SIDE_MODE === 'seq' && S.goodSide >= GOAL) {
    if (S.seqSide === 'L') {
      S.waiting = true; S.phase = 'rest'; S.power = 0; el.nextSide.hidden = false;
      setMsg('Left side done! Switch to your RIGHT side, then press “Continue”.', 'good');
      say('switch_left');
    } else finishAll();
  } else if (SIDE_MODE !== 'seq' && S.good >= GOAL) {
    finishAll();
  } else if (S.goodSide % REPS === 0) {
    setMsg(`Set ${S.goodSide / REPS} done! Rest a moment, then continue.`, 'good'); say('set');
    toast(`⭐ Set ${S.goodSide / REPS} complete!`); confetti(60);
  }
}

function finishAll() {
  S.done = true; S.flashUntil = performance.now() + 2500; confetti(120);
  setMsg('🎉 All sets complete! Tap “Finish session”.', 'good'); say('done');
}

function sideTitle() {
  if (SIDE_MODE === 'seq') return ` – ${SIDE_LABEL[S.seqSide]} side (${S.seqSide === 'L' ? '1' : '2'} of 2)`;
  if (SIDE_MODE === 'both') return ' – BOTH sides together';
  if (SIDE_MODE === 'L' || SIDE_MODE === 'R') return ` – ${SIDE_LABEL[SIDE_MODE]} side`;
  return '';
}
function resetRepState() {
  Object.assign(S, { restSince: 0, prompted: 0, phase: 'rest', hold: 0, reached: false, badForm: false, formNote: '', power: 0, p: 0, peak: 0 });
}
function resetCounters() {
  Object.assign(S, { score: 0, combo: 0, maxCombo: 0, good: 0, goodSide: 0, total: 0, best: null,
    seqSide: 'L', waiting: false, done: false, autoSide: null });
  for (const k in SS) delete SS[k];
  resetRepState(); el.nextSide.hidden = true; initUI();
}

/* ------------------------------------------------------------------ */
/* Rendering                                                          */
/* ------------------------------------------------------------------ */
function drawIdle(text) {
  vctx.fillStyle = '#0b1c2c'; vctx.fillRect(0, 0, el.view.width, el.view.height);
  vctx.fillStyle = '#9fb3d9'; vctx.font = '600 22px system-ui, sans-serif'; vctx.textAlign = 'center';
  vctx.fillText(text, el.view.width / 2, el.view.height / 2);
  gctx.clearRect(0, 0, el.game.width, el.game.height);
}

function render(now) {
  const fancy = el.gameMode.checked, ctx = fancy ? gctx : vctx, u = W / 640;
  if (fancy) gctx.clearRect(0, 0, W, H);           // transparent: camera stays visible underneath
  if (lms) drawSkeleton(ctx, u);
  for (const g of (S.geos || [])) fancy ? drawGame(ctx, u, now, g) : drawPlain(ctx, u, g);
  if (fancy) { drawParticles(ctx); drawBanner(ctx, u); drawBreath(ctx, u, now); drawProgress(ctx, u); drawToast(ctx, u, now); drawFinish(ctx, u, now); }
}

function drawSkeleton(ctx, u) {
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3 * u;
  for (const [a, b] of POSE_LINES) {
    if (vis(a) < 0.4 || vis(b) < 0.4) continue;
    const pa = P(a), pb = P(b);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  for (const g of (S.geos || [])) {
    const { A, B, C } = g;
    ctx.strokeStyle = '#4dd0ff'; ctx.lineWidth = 7 * u;
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.stroke();
    ctx.fillStyle = '#fff';
    for (const q of [A, B, C]) { ctx.beginPath(); ctx.arc(q.x, q.y, 6 * u, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

function sideTag(ctx, u, g) {   // small L / R badge so you know which limb is which
  if (!g.side) return;
  ctx.save();
  ctx.fillStyle = 'rgba(11,18,32,.75)'; ctx.beginPath(); ctx.arc(g.B.x, g.B.y - 34 * u, 15 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `800 ${16 * u}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(g.side, g.B.x, g.B.y - 33 * u);
  ctx.restore();
}

function drawPlain(ctx, u, g) {
  ctx.save(); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 4 * u;
  ctx.font = `700 ${22 * u}px system-ui, sans-serif`; ctx.textAlign = 'left';
  const t = Math.round(g.val) + '°';
  ctx.strokeText(t, g.B.x + 14 * u, g.B.y - 10 * u); ctx.fillText(t, g.B.x + 14 * u, g.B.y - 10 * u);
  ctx.restore();
  sideTag(ctx, u, g);
}

function drawGame(ctx, u, now, g) {
  const { B, M, T, a0, R } = g, s = g.sign;
  const th = v => rad(G.toT(v));
  const aRest = a0 + s * th(ex.start), aTarget = a0 + s * th(TARGET);
  const lo = Math.min(ex.start, TARGET), hi = Math.max(ex.start, TARGET);
  const aCur = a0 + s * th(clamp(g.val, lo, hi));
  const ccw = (s * (th(TARGET) - th(ex.start))) < 0;
  const pSide = clamp((g.val - ex.start) / (TARGET - ex.start), 0, 1);   // this limb's own progress

  ctx.save(); ctx.lineCap = 'round';
  ctx.lineWidth = 16 * u; ctx.strokeStyle = 'rgba(255,255,255,.2)';
  ctx.beginPath(); ctx.arc(B.x, B.y, R, aRest, aTarget, ccw); ctx.stroke();            // track
  const hue = 20 + pSide * 110;
  ctx.strokeStyle = `hsl(${hue} 90% 55%)`;
  ctx.beginPath(); ctx.arc(B.x, B.y, R, aRest, aCur, ccw); ctx.stroke();               // progress

  const pulse = 1 + 0.1 * Math.sin(now / 180), r = 28 * u * pulse, done = S.phase === 'return';
  const gr = ctx.createRadialGradient(T.x, T.y, 2, T.x, T.y, r * 2.2);                  // orb
  gr.addColorStop(0, done ? 'rgba(124,255,178,.95)' : 'rgba(255,230,120,.95)');
  gr.addColorStop(.45, done ? 'rgba(124,255,178,.45)' : 'rgba(255,170,60,.45)');
  gr.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(T.x, T.y, r * 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = done ? '#7CFFB2' : '#ffd34d'; ctx.beginPath(); ctx.arc(T.x, T.y, r * .7, 0, 7); ctx.fill();

  if (S.phase === 'hold' && HOLD_MS > 0) {                                              // hold ring
    ctx.strokeStyle = '#7CFFB2'; ctx.lineWidth = 7 * u;
    ctx.beginPath(); ctx.arc(T.x, T.y, r * 1.35, -1.5708, -1.5708 + clamp(S.hold / HOLD_MS, 0, 1) * 6.283); ctx.stroke();
  }
  if (done) {
    ctx.fillStyle = '#0b3d22'; ctx.font = `800 ${24 * u}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✓', T.x, T.y + 1);
  }
  ctx.strokeStyle = `hsl(${hue} 90% 60%)`; ctx.lineWidth = 5 * u;                       // moving point
  ctx.beginPath(); ctx.arc(M.x, M.y, 14 * u, 0, 7); ctx.stroke();

  ctx.font = `800 ${22 * u}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 5 * u; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.fillStyle = '#fff';
  const lab = `${Math.round(g.val)}° / ${TARGET}°`;
  ctx.strokeText(lab, B.x + 18 * u, B.y - 14 * u); ctx.fillText(lab, B.x + 18 * u, B.y - 14 * u);
  ctx.restore();
  sideTag(ctx, u, g);
}

function drawParticles(ctx) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life -= 0.025;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, p.life); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBreath(ctx, u, now) {   // breathing pacer: circle grows = breathe in, shrinks = breathe out
  const bc = S.breath || breathCue();
  let target = 0.7, col = '#cfd9e8', label = 'READY';
  if (bc.dir === 'in')      { target = 1.0;  col = '#4dd0ff'; label = 'IN'; }
  else if (bc.dir === 'out'){ target = 0.42; col = '#7CFFB2'; label = 'OUT'; }
  else if (bc.dir === 'steady') { target = 0.72 + 0.06 * Math.sin(now / 500); col = '#ffe27a'; label = 'STEADY'; }
  else { target = 0.7 + 0.12 * Math.sin(now / 900); }
  S.breathScale += (target - S.breathScale) * 0.05;
  const r = 40 * u * S.breathScale, cx = W - 58 * u, cy = H - 58 * u;
  ctx.save();
  ctx.fillStyle = 'rgba(11,18,32,.55)'; ctx.beginPath(); ctx.arc(cx, cy, 50 * u, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2 * u;
  ctx.beginPath(); ctx.arc(cx, cy, 40 * u, 0, 7); ctx.stroke();
  ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = '#0b1c2c'; ctx.font = `800 ${13 * u}px system-ui`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, cx, cy + 1);
  ctx.restore();
}

function drawProgress(ctx, u) {      // session progress bar with a star marker per set
  if (MODE !== 'train') return;
  const total = totalGoal(), f = clamp(S.good / total, 0, 1);
  const w = W * 0.6, h = 14 * u, x = (W - w) / 2, y = 62 * u;
  ctx.save();
  ctx.fillStyle = 'rgba(11,18,32,.55)'; ctx.fillRect(x - 3 * u, y - 3 * u, w + 6 * u, h + 6 * u);
  const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#4dd0ff'); g.addColorStop(1, '#7CFFB2');
  ctx.fillStyle = g; ctx.fillRect(x, y, w * f, h);
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2 * u;
  const marks = SIDE_MODE === 'seq' ? SETS * 2 : SETS;
  for (let i = 1; i < marks; i++) { const mx = x + w * i / marks; ctx.beginPath(); ctx.moveTo(mx, y); ctx.lineTo(mx, y + h); ctx.stroke(); }
  ctx.fillStyle = '#fff'; ctx.font = `700 ${12 * u}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${S.good}/${total}  ·  ★ ${S.stars}`, W / 2, y + h / 2 + 1);
  ctx.restore();
}

function drawToast(ctx, u, now) {
  if (!S.toast || now > S.toastUntil) return;
  const k = clamp((S.toastUntil - now) / 2200, 0, 1), pop = 1 + 0.25 * Math.max(0, k - 0.85) * 6;
  ctx.save(); ctx.globalAlpha = Math.min(1, k * 3);
  ctx.translate(W / 2, H * 0.3); ctx.scale(pop, pop);
  ctx.font = `800 ${34 * u}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 7 * u; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.fillStyle = '#ffe27a';
  ctx.strokeText(S.toast, 0, 0); ctx.fillText(S.toast, 0, 0);
  ctx.restore();
}

function drawFinish(ctx, u, now) {   // end-of-session card
  if (!S.done || MODE !== 'train') return;
  const xp = 20 + 5 * Math.min(S.good, totalGoal());
  const w = W * 0.7, h = 150 * u, x = (W - w) / 2, y = H * 0.38;
  ctx.save();
  ctx.fillStyle = 'rgba(11,18,32,.82)'; ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 18 * u); else ctx.rect(x, y, w, h); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.font = `800 ${26 * u}px system-ui`; ctx.fillText('Session complete! 🎉', W / 2, y + 30 * u);
  ctx.font = `700 ${20 * u}px system-ui`; ctx.fillStyle = '#ffe27a';
  ctx.fillText(`★ ${S.stars}   ·   ${Math.round(S.score)} pts   ·   best combo ×${S.maxCombo}`, W / 2, y + 70 * u);
  ctx.fillStyle = '#7CFFB2'; ctx.fillText(`+${xp} XP when you finish`, W / 2, y + 102 * u);
  ctx.fillStyle = '#cfd9e8'; ctx.font = `600 ${14 * u}px system-ui`;
  ctx.fillText('Tap “Finish session” below', W / 2, y + 130 * u);
  ctx.restore();
}

function drawBanner(ctx, u) {
  const hints = { rest: 'Reach the orb', moving: 'Keep going…', hold: 'HOLD!', return: CUE.short };
  const t = S.done ? 'Complete 🎉' : (S.visible ? hints[S.phase] : 'Move into view');
  ctx.save(); ctx.font = `800 ${22 * u}px system-ui, sans-serif`;
  const w = ctx.measureText(t).width + 36 * u, h = 40 * u, x = (W - w) / 2, y = 14 * u;
  ctx.fillStyle = 'rgba(11,18,32,.65)'; ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2); else ctx.rect(x, y, w, h);
  ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(t, W / 2, y + h / 2 + 1); ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Finish / pain stop  (hand over to the rest of the app)             */
/* ------------------------------------------------------------------ */
function pending(stopped) {
  return {
    exercise: KEY_EX, painBefore: +cur.painBefore || 0,
    good: S.good, goal: totalGoal(), total: S.total,
    best: S.best == null ? null : Math.round(S.best),
    score: Math.round(S.score), maxCombo: S.maxCombo, sides: SIDE_MODE, stopped
  };
}

el.finish.addEventListener('click', () => {
  if (MODE === 'calibrate') {
    if (S.calPeak <= 0) return setMsg('No repetition captured yet – do one rep first.', 'warn');
    db.plan[KEY_EX].target = clamp(Math.round(S.calPeak), ex.min, ex.max);
    db.current = null; save(); stopCamera(true);
    setMsg(`Target saved: ${db.plan[KEY_EX].target}°`, 'good');
    return void setTimeout(() => { location.href = 'therapist.html'; }, 900);
  }
  if (MODE === 'record') {
    db.current = null; save(); stopCamera(true);
    return void (location.href = 'ml.html');
  }
  db.pending = pending(false); db.current = null; save();
  stopCamera(true); location.href = 'checkin.html';
});

el.hurt.addEventListener('click', () => {
  stopCamera(true);
  if (MODE !== 'train') { db.current = null; save(); return void (location.href = MODE === 'record' ? 'ml.html' : 'therapist.html'); }
  db.pending = pending(true); db.current = null; save();
  location.href = 'checkin.html';
});

/* ------------------------------------------------------------------ */
/* Wire up                                                            */
/* ------------------------------------------------------------------ */
el.startCam.addEventListener('click', () => { hideDemo(); startCamera(); });
el.demoStart.addEventListener('click', () => { hideDemo(); if (!running) startCamera(); });
el.demoSkip.addEventListener('click', () => { hideDemo(); startCamera(); });
el.showDemo.addEventListener('click', () => showDemo(false));
el.sideMode.addEventListener('change', () => {
  SIDE_MODE = el.sideMode.value;
  try { localStorage.setItem(SIDE_KEY, SIDE_MODE); } catch (e) {}
  resetCounters();
  setMsg('Side setting changed – counters reset.', '');
});
el.nextSide.addEventListener('click', () => {
  S.seqSide = 'R'; S.goodSide = 0; S.waiting = false; el.nextSide.hidden = true;
  resetRepState(); initUI();
  setMsg('Now the RIGHT side – move into the orb.', ''); say('switch_right');
});
el.facing.addEventListener('change', () => { if (running) startCamera(); });
el.gameMode.addEventListener('change', () => {
  applyModeUI(); if (!el.gameMode.checked) gctx.clearRect(0, 0, el.game.width, el.game.height);
});
window.addEventListener('beforeunload', () => stopCamera(false));

initUI();
drawIdle('Press “Start camera”');
initVoiceUI();
showDemo(true);          // teach the movement first; the camera starts when the user is ready
})();
