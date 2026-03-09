import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import PotionBlending from "./PotionBlending";

/**
 * SpiritJars — Potion Sorting Puzzle Game  v2.0
 *
 * ──────────── ANDROID DEPLOYMENT (Capacitor) ────────────
 * 1. npm create vite@latest spirit-jars -- --template react
 * 2. Copy this file to src/SpiritJars.jsx
 * 3. In src/main.jsx: import SpiritJars from './SpiritJars'
 *    ReactDOM.createRoot(document.getElementById('root')).render(<SpiritJars/>)
 * 4. Add to index.html <head>:
 *      <meta name="viewport" content="width=device-width,initial-scale=1,
 *        maximum-scale=1,user-scalable=no,viewport-fit=cover"/>
 *      <meta name="mobile-web-app-capable" content="yes"/>
 *      <meta name="apple-mobile-web-app-capable" content="yes"/>
 *      <meta name="theme-color" content="#FCE4EC"/>
 * 5. npm install @capacitor/core @capacitor/cli @capacitor/android
 * 6. npx cap init "Spirit Jars" "com.spiritjars.app" --web-dir=dist
 * 7. npm run build && npx cap add android && npx cap sync
 * 8. npx cap open android → Build → Generate Signed APK
 * ─────────────────────────────────────────────────────────
 */

/* ═══════════════════ GAME CONFIG ═══════════════════ */
const JAR_CAPACITY = 4;

const PALETTE = [
  { name: "Rose",   hex: "#F06292", light: "#F8BBD9", glow: "#F0629255" },
  { name: "Sage",   hex: "#66BB6A", light: "#A5D6A7", glow: "#66BB6A55" },
  { name: "Sky",    hex: "#42A5F5", light: "#90CAF9", glow: "#42A5F555" },
  { name: "Amber",  hex: "#FFA726", light: "#FFE082", glow: "#FFA72655" },
  { name: "Violet", hex: "#AB47BC", light: "#CE93D8", glow: "#AB47BC55" },
  { name: "Coral",  hex: "#FF7043", light: "#FFAB91", glow: "#FF704355" },
  { name: "Teal",   hex: "#26C6DA", light: "#80DEEA", glow: "#26C6DA55" },
  { name: "Plum",   hex: "#EC407A", light: "#F48FB1", glow: "#EC407A55" },
];

const LEVELS = [
  // ── Levels 1–10 (original) ────────────────────────────────────────────────
  { id: 1,  name: "First Brew",          colors: 2, jars: 4,  empty: 2 },
  { id: 2,  name: "Mossy Shelf",         colors: 3, jars: 5,  empty: 2 },
  { id: 3,  name: "Sunlit Pantry",       colors: 3, jars: 5,  empty: 2 },
  { id: 4,  name: "Forest Apothecary",   colors: 4, jars: 6,  empty: 2 },
  { id: 5,  name: "Moonlit Cellar",      colors: 4, jars: 6,  empty: 1 },
  { id: 6,  name: "Crystal Grotto",      colors: 5, jars: 7,  empty: 2 },
  { id: 7,  name: "Ancient Library",     colors: 5, jars: 7,  empty: 1 },
  { id: 8,  name: "Spirit Sanctum",      colors: 6, jars: 8,  empty: 2 },
  { id: 9,  name: "Elder's Workshop",    colors: 6, jars: 8,  empty: 1 },
  { id: 10, name: "Heart of the Forest", colors: 7, jars: 9,  empty: 2 },
  // ── Levels 11–20 (new harder levels) ─────────────────────────────────────
  { id: 11, name: "Witch's Hollow",      colors: 7, jars: 9,  empty: 1 },
  { id: 12, name: "Ember Vaults",        colors: 8, jars: 10, empty: 2 },
  { id: 13, name: "Twilight Atrium",     colors: 8, jars: 10, empty: 2 },
  { id: 14, name: "Frostbound Cellar",   colors: 8, jars: 10, empty: 1 },
  { id: 15, name: "Stormweave Tower",    colors: 7, jars: 9,  empty: 1 },
  { id: 16, name: "Obsidian Gallery",    colors: 8, jars: 10, empty: 2 },
  { id: 17, name: "Dawnbreaker Keep",    colors: 8, jars: 10, empty: 1 },
  { id: 18, name: "The Hollow Crown",    colors: 8, jars: 10, empty: 2 },
  { id: 19, name: "Veil of Sorrows",     colors: 8, jars: 10, empty: 1 },
  { id: 20, name: "Apex of Eternity",    colors: 8, jars: 10, empty: 1 },
];

const SEASONS = [
  { name: "Spring", sky1: "#FCE4EC", sky2: "#F3E5F5", ground: "#C8E6C9", accent: "#E91E63", particle: "🌸" },
  { name: "Summer", sky1: "#E3F2FD", sky2: "#E8F5E9", ground: "#A5D6A7", accent: "#FF9800", particle: "✨" },
  { name: "Autumn", sky1: "#FFF3E0", sky2: "#FBE9E7", ground: "#D7CCC8", accent: "#F4511E", particle: "🍂" },
  { name: "Winter", sky1: "#E8EAF6", sky2: "#E3F2FD", ground: "#CFD8DC", accent: "#42A5F5", particle: "❄️" },
];

// Daily challenge difficulty — Mon(0)=easy … Sun(6)=hard
const DAILY_DIFFICULTY = [
  { colors: 3, jars: 5,  empty: 2 }, // Mon
  { colors: 4, jars: 6,  empty: 2 }, // Tue
  { colors: 5, jars: 7,  empty: 2 }, // Wed
  { colors: 5, jars: 7,  empty: 1 }, // Thu
  { colors: 6, jars: 8,  empty: 2 }, // Fri
  { colors: 7, jars: 9,  empty: 2 }, // Sat
  { colors: 8, jars: 10, empty: 2 }, // Sun
];

/* ═══════════════════ PUZZLE LOGIC ═══════════════════ */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generatePuzzle(numColors, totalJars, emptyJars) {
  const filledJars = totalJars - emptyJars;
  let allLayers = [];
  for (let c = 0; c < numColors; c++)
    for (let k = 0; k < JAR_CAPACITY; k++) allLayers.push(c);

  let jars, attempts = 0;
  do {
    allLayers = shuffle(allLayers);
    jars = [];
    for (let i = 0; i < filledJars; i++)
      jars.push(allLayers.slice(i * JAR_CAPACITY, (i + 1) * JAR_CAPACITY));
    for (let i = 0; i < emptyJars; i++) jars.push([]);
    attempts++;
    if (attempts > 200) break;
  } while (checkWin(jars) || !hasValidMove(jars) || hasTooEasyJar(jars));
  return jars;
}

function hasTooEasyJar(jars) {
  for (const jar of jars) {
    if (jar.length < JAR_CAPACITY) continue;
    const counts = {};
    for (const l of jar) counts[l] = (counts[l] || 0) + 1;
    if (Math.max(...Object.values(counts)) >= 3) return true;
  }
  return false;
}

function checkWin(jars) {
  return jars.every(jar =>
    jar.length === 0 || (jar.length === JAR_CAPACITY && jar.every(l => l === jar[0]))
  );
}

function hasValidMove(jars) {
  for (let i = 0; i < jars.length; i++) {
    if (jars[i].length === 0) continue;
    const topColor = jars[i][jars[i].length - 1];
    for (let j = 0; j < jars.length; j++) {
      if (i === j || jars[j].length >= JAR_CAPACITY) continue;
      if (jars[j].length === 0 || jars[j][jars[j].length - 1] === topColor) return true;
    }
  }
  return false;
}

function getValidTargets(jars, srcIdx) {
  if (srcIdx < 0 || jars[srcIdx]?.length === 0) return new Set();
  const topColor = jars[srcIdx][jars[srcIdx].length - 1];
  const valid = new Set();
  for (let j = 0; j < jars.length; j++) {
    if (j === srcIdx || jars[j].length >= JAR_CAPACITY) continue;
    if (jars[j].length === 0 || jars[j][jars[j].length - 1] === topColor) valid.add(j);
  }
  return valid;
}

function computeHint(jars) {
  // Priority 1: moves that complete the destination jar
  for (let from = 0; from < jars.length; from++) {
    if (jars[from].length === 0) continue;
    const topColor = jars[from][jars[from].length - 1];
    for (let to = 0; to < jars.length; to++) {
      if (from === to || jars[to].length >= JAR_CAPACITY) continue;
      if (jars[to].length > 0 && jars[to][jars[to].length - 1] !== topColor) continue;
      const toAfter = [...jars[to]];
      const fromCopy = [...jars[from]];
      while (fromCopy.length > 0 && toAfter.length < JAR_CAPACITY && fromCopy[fromCopy.length - 1] === topColor)
        toAfter.push(fromCopy.pop());
      if (toAfter.length === JAR_CAPACITY && toAfter.every(l => l === toAfter[0])) return { from, to };
    }
  }
  // Priority 2: any valid move
  for (let from = 0; from < jars.length; from++) {
    if (jars[from].length === 0) continue;
    const topColor = jars[from][jars[from].length - 1];
    for (let to = 0; to < jars.length; to++) {
      if (from === to || jars[to].length >= JAR_CAPACITY) continue;
      if (jars[to].length === 0 || jars[to][jars[to].length - 1] === topColor) return { from, to };
    }
  }
  return null;
}

// ── Seeded PRNG (mulberry32) ──────────────────────────────────────────────
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, prng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(prng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generatePuzzleSeeded(numColors, totalJars, emptyJars, seed) {
  const filledJars = totalJars - emptyJars;
  let allLayers = [];
  for (let c = 0; c < numColors; c++)
    for (let k = 0; k < JAR_CAPACITY; k++) allLayers.push(c);

  let jars, attempts = 0;
  do {
    const prng = mulberry32(seed + attempts * 997);
    allLayers = seededShuffle(allLayers, prng);
    jars = [];
    for (let i = 0; i < filledJars; i++)
      jars.push(allLayers.slice(i * JAR_CAPACITY, (i + 1) * JAR_CAPACITY));
    for (let i = 0; i < emptyJars; i++) jars.push([]);
    attempts++;
    if (attempts > 200) break;
  } while (checkWin(jars) || !hasValidMove(jars) || hasTooEasyJar(jars));
  return jars;
}

function getDailyConfig() {
  const now = new Date();
  const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const dow = now.getDay(); // 0=Sun…6=Sat → remap Mon=0
  const diffIdx = dow === 0 ? 6 : dow - 1;
  const cfg = DAILY_DIFFICULTY[diffIdx];
  const dayN = Math.floor(now.getTime() / 86400000);
  return { ...cfg, seed, dayN, id: dayN, name: "Daily Challenge" };
}

/* ═══════════════════ PERSISTENCE ═══════════════════ */
function loadProgress() {
  try { return JSON.parse(localStorage.getItem("spiritjars_v2") || "{}"); }
  catch { return {}; }
}
function saveProgress(data) {
  try { localStorage.setItem("spiritjars_v2", JSON.stringify(data)); } catch { /* noop */ }
}

function loadSettings() {
  const defaults = { sound: true, haptics: true, colorBlind: false, timerMode: false };
  try { return { ...defaults, ...JSON.parse(localStorage.getItem("spiritjars_settings") || "{}") }; }
  catch { return defaults; }
}
function saveSettings(s) {
  try { localStorage.setItem("spiritjars_settings", JSON.stringify(s)); } catch { /* noop */ }
}

function todayKey() {
  const d = new Date();
  return `spiritjars_daily_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function loadDailyRecord() {
  try { return JSON.parse(localStorage.getItem(todayKey()) || "{}"); }
  catch { return {}; }
}
function saveDailyRecord(data) {
  try { localStorage.setItem(todayKey(), JSON.stringify(data)); } catch { /* noop */ }
}
function loadDailyMeta() {
  const defaults = { streak: 0, lastDate: "" };
  try { return { ...defaults, ...JSON.parse(localStorage.getItem("spiritjars_daily_meta") || "{}") }; }
  catch { return defaults; }
}
function saveDailyMeta(data) {
  try { localStorage.setItem("spiritjars_daily_meta", JSON.stringify(data)); } catch { /* noop */ }
}

/* ═══════════════════ SOUND SYSTEM (Web Audio API) ═══════════════════ */
function getAudioCtx(ref) {
  if (!ref.current) ref.current = new (window.AudioContext || window.webkitAudioContext)();
  if (ref.current.state === "suspended") ref.current.resume();
  return ref.current;
}

function playNote(ctx, freq, type, startTime, duration, gain = 0.16) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.connect(g); g.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  g.gain.setValueAtTime(gain, startTime);
  g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.start(startTime); osc.stop(startTime + duration + 0.01);
}

function playPourSound(ctx) {
  const now = ctx.currentTime;
  const bufSize = Math.floor(ctx.sampleRate * 0.18);
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = 800; filter.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.20, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  src.connect(filter); filter.connect(g); g.connect(ctx.destination); src.start(now);
}

function playJarCompleteSound(ctx) {
  const now = ctx.currentTime;
  [261.63, 329.63, 392.00, 523.25].forEach((freq, i) =>
    playNote(ctx, freq, "sine", now + i * 0.10, 0.32, 0.13));
}

function playWinFanfare(ctx) {
  const now = ctx.currentTime;
  [[523.25, 0.00], [659.25, 0.12], [783.99, 0.24], [1046.5, 0.36], [783.99, 0.56], [1046.5, 0.66]].forEach(([freq, delay]) =>
    playNote(ctx, freq, "sine", now + delay, 0.22, 0.15));
}

function playErrorSound(ctx) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator(); const g = ctx.createGain();
  osc.connect(g); g.connect(ctx.destination);
  osc.type = "sawtooth"; osc.frequency.setValueAtTime(110, now); osc.frequency.linearRampToValueAtTime(80, now + 0.18);
  g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  osc.start(now); osc.stop(now + 0.19);
}

function playClickSound(ctx) {
  playNote(ctx, 880, "square", ctx.currentTime, 0.06, 0.07);
}

/* ═══════════════════ HAPTICS ═══════════════════ */
function vibrate(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

/* ═══════════════════ HELPER COMPONENTS ═══════════════════ */
function GoogleFonts() {
  return <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&family=Comfortaa:wght@400;600;700&display=swap" rel="stylesheet" />;
}

function GroundGradient({ color }) {
  return <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 52, background: `linear-gradient(transparent,${color}70)`, borderRadius: "50% 50% 0 0 / 18px", zIndex: 1, pointerEvents: "none" }} />;
}

const backBtnStyle = {
  background: "none", border: "none", color: "#78A070",
  fontSize: "0.9rem", cursor: "pointer",
  fontFamily: "'Comfortaa',cursive", fontWeight: 600,
  padding: "8px 6px", minHeight: 44, minWidth: 44,
  touchAction: "manipulation", WebkitTapHighlightColor: "transparent",
};

/* ═══════════════════ PARTICLES ═══════════════════ */
function Particles({ season, count = 8 }) {
  const s = SEASONS[season];
  const items = useMemo(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i, left: (i / count) * 100 + (i * 7.3) % (100 / count),
      delay: (i * 12) / count, dur: 8 + (i % 4) * 2, size: 10 + (i % 3) * 4,
    })), [season, count]);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
      {items.map(p => (
        <div key={p.id} style={{ position: "absolute", left: `${p.left}%`, top: -30, fontSize: p.size, opacity: 0.5, animation: `pFall ${p.dur}s ${p.delay}s linear infinite`, willChange: "transform" }}>
          {s.particle}
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════ COMPANION ═══════════════════ */
function Companion({ mood }) {
  const faces = { idle: "◕‿◕", happy: "◕ᴗ◕", wow: "⊙ᴥ⊙", sad: "◕︵◕", think: "◔‿◔" };
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", animation: "cBounce 2.5s ease-in-out infinite", willChange: "transform" }}>
      <div style={{ width: 50, height: 56, borderRadius: "48% 48% 44% 44%", background: "radial-gradient(ellipse at 38% 28%,#FFF8F0,#EDE0D4)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative", border: "2px solid #E0D4C8", boxShadow: "0 4px 16px rgba(0,0,0,0.10),inset 0 1px 3px rgba(255,255,255,0.8)" }}>
        <div style={{ position: "absolute", top: -10, left: 4, width: 15, height: 20, background: "#EDE0D4", borderRadius: "50% 50% 30% 30%", transform: "rotate(-14deg)", border: "2px solid #E0D4C8" }} />
        <div style={{ position: "absolute", top: -10, right: 4, width: 15, height: 20, background: "#EDE0D4", borderRadius: "50% 50% 30% 30%", transform: "rotate(14deg)", border: "2px solid #E0D4C8" }} />
        <div style={{ fontSize: 13, marginTop: 7, fontFamily: "monospace", color: "#5A4030", letterSpacing: 1.5 }}>{faces[mood] || faces.idle}</div>
        <div style={{ width: 18, height: 9, background: "rgba(0,0,0,0.04)", borderRadius: "50%", marginTop: 2 }} />
      </div>
      <div style={{ width: 32, height: 7, background: "rgba(0,0,0,0.06)", borderRadius: "50%", marginTop: -2 }} />
    </div>
  );
}

/* ═══════════════════ JAR ═══════════════════ */
function Jar({ layers, selected, completed, hintTarget, hintSource, shake, onClick, index, colorBlind }) {
  const isSorted = layers.length === JAR_CAPACITY && layers.every(l => l === layers[0]);
  const bubbles = useMemo(() =>
    Array.from({ length: JAR_CAPACITY }, (_, i) => ({
      show: (index * 3 + i * 7) % 5 !== 0,
      x: 5 + (index * 4 + i * 11) % 24,
      size: 3 + (i % 2),
    })), [index]);

  let borderColor = "rgba(255,255,255,0.4)";
  if (selected) borderColor = "rgba(232,180,74,0.9)";
  else if (hintSource) borderColor = "rgba(255,210,50,0.95)";
  else if (hintTarget) borderColor = "rgba(100,220,100,0.8)";
  else if (isSorted) borderColor = "rgba(102,187,106,0.8)";

  let bodyBg = "linear-gradient(135deg,rgba(255,255,255,0.28),rgba(255,255,255,0.10))";
  if (selected) bodyBg = "linear-gradient(135deg,rgba(255,255,255,0.50),rgba(255,255,255,0.28))";
  else if (hintSource) bodyBg = "linear-gradient(135deg,rgba(255,255,255,0.48),rgba(255,240,180,0.22))";
  else if (hintTarget) bodyBg = "linear-gradient(135deg,rgba(255,255,255,0.40),rgba(200,255,200,0.20))";

  let shadow = "0 4px 16px rgba(0,0,0,0.06),inset 0 0 10px rgba(255,255,255,0.10)";
  if (selected) shadow = "0 0 22px rgba(232,180,74,0.40),inset 0 0 18px rgba(255,255,255,0.18),0 8px 28px rgba(0,0,0,0.10)";
  else if (hintSource) shadow = "0 0 24px rgba(255,210,50,0.55),inset 0 0 16px rgba(255,255,255,0.15)";
  else if (hintTarget) shadow = "0 0 20px rgba(100,220,100,0.40),inset 0 0 12px rgba(255,255,255,0.12)";
  else if (isSorted) shadow = "0 0 26px rgba(102,187,106,0.45),inset 0 0 16px rgba(255,255,255,0.15)";

  return (
    <div onClick={onClick} style={{ display: "flex", flexDirection: "column", alignItems: "center", cursor: "pointer", transition: "transform 0.22s cubic-bezier(0.34,1.56,0.64,1)", transform: selected ? "translateY(-16px) scale(1.09)" : hintSource ? "translateY(-8px) scale(1.05)" : "scale(1)", animation: shake ? "jarShake 0.42s ease" : isSorted && completed ? "jarComplete 0.7s ease" : hintSource ? "hintSourcePulse 0.7s ease-in-out infinite" : `jarAppear 0.4s ${index * 0.05}s both`, WebkitTapHighlightColor: "transparent", touchAction: "manipulation", userSelect: "none", WebkitUserSelect: "none", padding: "4px 3px", minWidth: 64 }}>
      {/* Cork */}
      <div style={{ width: 30, height: 12, background: selected ? "linear-gradient(180deg,#D4A860,#A07840)" : "linear-gradient(180deg,#C4A070,#907050)", borderRadius: "5px 5px 2px 2px", marginBottom: -2, zIndex: 3, boxShadow: selected ? "0 0 12px rgba(232,180,74,0.55)" : "0 2px 5px rgba(0,0,0,0.18)", transition: "all 0.25s", border: "1px solid rgba(255,255,255,0.25)" }} />
      {/* Body */}
      <div style={{ width: 56, minHeight: 108, background: bodyBg, borderRadius: "8px 8px 16px 16px", border: `2.5px solid ${borderColor}`, display: "flex", flexDirection: "column-reverse", padding: "4px 3px 3px", gap: 2, position: "relative", overflow: "hidden", boxShadow: shadow, transition: "all 0.3s ease", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)" }}>
        <div style={{ position: "absolute", top: 4, left: 5, width: 7, height: "65%", background: "linear-gradient(180deg,rgba(255,255,255,0.55),transparent)", borderRadius: 4, zIndex: 4, pointerEvents: "none" }} />
        <div style={{ position: "absolute", top: 10, right: 8, width: 3, height: "38%", background: "linear-gradient(180deg,rgba(255,255,255,0.30),transparent)", borderRadius: 4, zIndex: 4, pointerEvents: "none" }} />
        {layers.map((colorIdx, i) => {
          const c = PALETTE[colorIdx];
          const isTop = i === layers.length - 1;
          const b = bubbles[i];
          return (
            <div key={i} style={{ width: "100%", height: 23, borderRadius: i === 0 ? "0 0 12px 12px" : isTop ? "4px 4px 1px 1px" : 1, background: `linear-gradient(180deg,${c.light}e0,${c.hex}f0)`, boxShadow: `inset 0 -3px 6px ${c.hex}50,inset 0 2px 4px rgba(255,255,255,0.35)`, position: "relative", transition: "all 0.22s ease", animation: isTop && selected ? "layerGlow 1.3s ease-in-out infinite" : "none" }}>
              {isTop && <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, background: `linear-gradient(90deg,${c.light}80,${c.hex}50,${c.light}80)`, borderRadius: "4px 4px 0 0", animation: "liquidWave 2.2s ease-in-out infinite" }} />}
              {b.show && <div style={{ position: "absolute", width: b.size, height: b.size, borderRadius: "50%", background: "rgba(255,255,255,0.55)", top: 5, left: b.x, boxShadow: "inset 0 1px 2px rgba(255,255,255,0.8)" }} />}
              {colorBlind && (
                <div style={{ position: "absolute", right: 3, top: "50%", transform: "translateY(-50%)", fontSize: 9, fontWeight: 800, color: "rgba(0,0,0,0.55)", fontFamily: "monospace", lineHeight: 1, pointerEvents: "none" }}>
                  {String.fromCharCode(65 + colorIdx)}
                </div>
              )}
            </div>
          );
        })}
        {Array.from({ length: JAR_CAPACITY - layers.length }, (_, i) => (
          <div key={`e-${i}`} style={{ width: "100%", height: 23, borderRadius: 2, border: "1px dashed rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.03)" }} />
        ))}
        {isSorted && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, zIndex: 10, animation: "sparkleFloat 2s ease-in-out infinite", pointerEvents: "none" }}>✨</div>}
      </div>
      {/* Base */}
      <div style={{ width: 64, height: 9, background: "radial-gradient(ellipse at 50% 20%,#DDD0C4,#C0B4A8)", borderRadius: "50%", marginTop: -3, boxShadow: "0 3px 8px rgba(0,0,0,0.08)" }} />
    </div>
  );
}

/* ═══════════════════ POUR DROPLETS ═══════════════════ */
function PourDroplets({ anim }) {
  if (!anim) return null;
  const c = PALETTE[anim.color];
  return (
    <div style={{ position: "fixed", top: "38%", left: "50%", transform: "translate(-50%,-50%)", pointerEvents: "none", zIndex: 50 }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{ position: "absolute", width: 10, height: 10, borderRadius: "50%", background: c.hex, boxShadow: `0 0 10px ${c.glow}`, left: (i - 1) * 14, animation: `dropFall 0.42s ${i * 0.06}s ease-in both` }} />
      ))}
    </div>
  );
}

/* ═══════════════════ CONFETTI BURST ═══════════════════ */
function ConfettiBurst({ active }) {
  if (!active) return null;
  const pieces = Array.from({ length: 28 }, (_, i) => ({
    id: i, x: (i / 28) * 100,
    color: PALETTE[i % PALETTE.length].hex,
    delay: i * 0.04, dur: 1.2 + (i % 4) * 0.25,
    rotate: (i * 47) % 360, size: 6 + (i % 4) * 2,
  }));
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 600, overflow: "hidden" }}>
      {pieces.map(p => (
        <div key={p.id} style={{ position: "absolute", top: -10, left: `${p.x}%`, width: p.size, height: p.size * 1.6, backgroundColor: p.color, borderRadius: p.id % 3 === 0 ? "50%" : 2, animation: `confettiFall ${p.dur}s ${p.delay}s ease-in both`, transform: `rotate(${p.rotate}deg)` }} />
      ))}
    </div>
  );
}

/* ═══════════════════ TUTORIAL OVERLAY ═══════════════════ */
function TutorialOverlay({ step, onNext, onSkip }) {
  const steps = [
    { text: "Tap a jar to pick it up", arrow: true },
    { text: "Tap another jar to pour the potion", arrow: true },
    { text: "Fill each jar with one colour to complete it!", arrow: false },
  ];
  const cur = steps[step];
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 700, background: "rgba(0,0,0,0.55)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", paddingBottom: "28%" }}>
      {cur.arrow && <div style={{ fontSize: "2rem", animation: "arrowBounce 0.9s ease-in-out infinite", marginBottom: 8, color: "#FFF" }}>↓</div>}
      <div style={{ background: "rgba(255,255,255,0.97)", borderRadius: 20, padding: "18px 28px", maxWidth: 290, textAlign: "center", boxShadow: "0 8px 32px rgba(0,0,0,0.18)", fontFamily: "'Comfortaa',cursive", fontSize: "1rem", color: "#3D5A36", fontWeight: 700, border: "2px solid rgba(102,187,106,0.4)", animation: "fadeUp 0.3s ease" }}>
        {cur.text}
        <div style={{ display: "flex", gap: 10, marginTop: 16, justifyContent: "center" }}>
          <button onClick={onSkip} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.8rem", background: "none", border: "1px solid #CCC", borderRadius: 20, padding: "8px 16px", cursor: "pointer", color: "#999", minHeight: 36, touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>Skip</button>
          <button onClick={onNext} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.85rem", fontWeight: 700, background: "linear-gradient(135deg,#66BB6A,#43A047)", border: "none", borderRadius: 20, color: "#fff", padding: "8px 22px", cursor: "pointer", minHeight: 36, touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>
            {step < 2 ? "Next →" : "Got it! ✓"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════ SETTINGS OVERLAY ═══════════════════ */
function SettingsOverlay({ settings, setSettings, onClose }) {
  const rows = [
    { key: "sound",      label: "Sound",             icon: settings.sound ? "🔊" : "🔇" },
    { key: "haptics",    label: "Haptics",            icon: "📳" },
    { key: "colorBlind", label: "Colour-Blind Mode",  icon: "👁" },
  ];
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 800, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", display: "flex", alignItems: "center", justifyContent: "center", animation: "overlayIn 0.22s ease" }}>
      <div style={{ background: "rgba(255,255,255,0.95)", borderRadius: 28, padding: "36px 40px", minWidth: 300, maxWidth: 380, boxShadow: "0 12px 48px rgba(0,0,0,0.18)" }}>
        <div style={{ fontFamily: "'Comfortaa',cursive", color: "#3D5A36", fontSize: "1.35rem", fontWeight: 700, marginBottom: 24, textAlign: "center" }}>⚙ Settings</div>
        {rows.map(({ key, label, icon }) => (
          <div key={key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid rgba(0,0,0,0.07)" }}>
            <span style={{ fontFamily: "'Nunito',sans-serif", color: "#3D5A36", fontWeight: 700, fontSize: "1rem" }}>{icon} {label}</span>
            <div onClick={() => setSettings(prev => { const u = { ...prev, [key]: !prev[key] }; saveSettings(u); return u; })} style={{ width: 50, height: 28, borderRadius: 14, background: settings[key] ? "#66BB6A" : "#CCC", position: "relative", cursor: "pointer", transition: "background 0.2s", touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>
              <div style={{ position: "absolute", top: 4, left: settings[key] ? 26 : 4, width: 20, height: 20, borderRadius: "50%", background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.18)", transition: "left 0.2s" }} />
            </div>
          </div>
        ))}
        <button onClick={onClose} style={{ display: "block", margin: "24px auto 0", fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 700, padding: "12px 40px", borderRadius: 50, background: "linear-gradient(135deg,#66BB6A,#43A047)", color: "#fff", border: "none", cursor: "pointer", minHeight: 46, touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>Done</button>
      </div>
    </div>
  );
}

/* ═══════════════════ MAIN GAME ═══════════════════ */
export default function SpiritJars() {
  const [screen, setScreen]               = useState("title");
  const [levelIdx, setLevelIdx]           = useState(0);
  const [jars, setJars]                   = useState([]);
  const [selected, setSelected]           = useState(-1);
  const [moves, setMoves]                 = useState(0);
  const [result, setResult]               = useState(null);
  const [completed, setCompleted]         = useState(() => loadProgress());
  const [completedJars, setCompletedJars] = useState(new Set());
  const [companionMood, setCompanionMood] = useState("idle");
  const [history, setHistory]             = useState([]);
  const [pourAnim, setPourAnim]           = useState(null);
  const [shakeJar, setShakeJar]           = useState(-1);

  // ── Phase 1: new state ────────────────────────────────────────────────────
  const audioCtxRef                       = useRef(null);
  const [settings, setSettings]           = useState(() => loadSettings());
  const [showSettings, setShowSettings]   = useState(false);
  const [paused, setPaused]               = useState(false);
  const [showTutorial, setShowTutorial]   = useState(false);
  const [tutorialStep, setTutorialStep]   = useState(0);
  const [isDaily, setIsDaily]             = useState(false);

  // ── Hint system ────────────────────────────────────────────────────────────
  const [hintFrom, setHintFrom]           = useState(-1);
  const [hintTo, setHintTo]               = useState(-1);
  const [hintsUsed, setHintsUsed]         = useState(0);
  const hintTimerRef                      = useRef(null);

  // ── Win exit animation ─────────────────────────────────────────────────────
  const [winExiting, setWinExiting]       = useState(false);

  // ── Speed Brew timer ───────────────────────────────────────────────────────
  const [timerMode, setTimerMode]         = useState(() => loadSettings().timerMode);
  const [timeLeft, setTimeLeft]           = useState(0);
  const [totalTime, setTotalTime]         = useState(0);
  const timerRef                          = useRef(null);
  const [dailyStreak, setDailyStreak]     = useState(0);
  const [dailyDone, setDailyDone]         = useState(false);
  const [showConfetti, setShowConfetti]   = useState(false);

  const moodTimers = useRef([]);

  // Persist settings on change
  useEffect(() => { saveSettings(settings); }, [settings]);

  // Sync daily meta on mount
  useEffect(() => {
    const meta = loadDailyMeta();
    setDailyStreak(meta.streak || 0);
    const record = loadDailyRecord();
    if (record.completed) setDailyDone(true);
  }, []);

  const lv = useMemo(() => isDaily ? getDailyConfig() : (LEVELS[levelIdx] ?? LEVELS[0]), [isDaily, levelIdx]);
  const seasonIdx = lv ? Math.floor((isDaily ? 1 : levelIdx) / 3) % 4 : 0;
  const s = SEASONS[seasonIdx];

  const validTargets = useMemo(() => getValidTargets(jars, selected), [jars, selected]);

  const clearMoodTimers = useCallback(() => { moodTimers.current.forEach(clearTimeout); moodTimers.current = []; }, []);

  const triggerShake = useCallback((idx) => {
    setShakeJar(idx);
    setTimeout(() => setShakeJar(-1), 450);
  }, []);

  const snd = useCallback((fn) => {
    if (settings.sound) {
      try { fn(getAudioCtx(audioCtxRef)); } catch { /* noop */ }
    }
  }, [settings.sound]);

  const hap = useCallback((pattern) => {
    if (settings.haptics) vibrate(pattern);
  }, [settings.haptics]);

  const doneTutorial = useCallback(() => {
    setShowTutorial(false);
    localStorage.setItem("spiritjars_tutorialDone", "1");
  }, []);

  const startLevel = useCallback((idx) => {
    const l = LEVELS[idx];
    clearMoodTimers();
    clearInterval(timerRef.current);
    clearTimeout(hintTimerRef.current);
    setLevelIdx(idx);
    setIsDaily(false);
    setJars(generatePuzzle(l.colors, l.jars, l.empty));
    setSelected(-1); setMoves(0); setResult(null);
    setCompletedJars(new Set()); setCompanionMood("idle");
    setHistory([]); setPourAnim(null); setShakeJar(-1);
    setPaused(false); setShowConfetti(false);
    setHintFrom(-1); setHintTo(-1); setHintsUsed(0);
    setWinExiting(false);
    const totalT = l.colors * 30;
    setTotalTime(totalT); setTimeLeft(totalT);
    setScreen("game");
    if (!localStorage.getItem("spiritjars_tutorialDone")) {
      setShowTutorial(true); setTutorialStep(0);
    }
  }, [clearMoodTimers]);

  const startDailyChallenge = useCallback(() => {
    const cfg = getDailyConfig();
    clearMoodTimers();
    clearInterval(timerRef.current);
    clearTimeout(hintTimerRef.current);
    setLevelIdx(-1);
    setIsDaily(true);
    setJars(generatePuzzleSeeded(cfg.colors, cfg.jars, cfg.empty, cfg.seed));
    setSelected(-1); setMoves(0); setResult(null);
    setCompletedJars(new Set()); setCompanionMood("idle");
    setHistory([]); setPourAnim(null); setShakeJar(-1);
    setPaused(false); setShowConfetti(false);
    setHintFrom(-1); setHintTo(-1); setHintsUsed(0);
    setWinExiting(false);
    const totalT = cfg.colors * 30;
    setTotalTime(totalT); setTimeLeft(totalT);
    setScreen("game");
    if (!localStorage.getItem("spiritjars_tutorialDone")) {
      setShowTutorial(true); setTutorialStep(0);
    }
  }, [clearMoodTimers]);

  const handleJarClick = useCallback((idx) => {
    if (result || paused) return;

    if (selected === -1) {
      if (jars[idx].length > 0) { setSelected(idx); snd(playClickSound); }
      else { triggerShake(idx); snd(playErrorSound); hap(50); }
      return;
    }
    if (selected === idx) { setSelected(-1); return; }

    const fromJar = [...jars[selected]];
    const toJar   = [...jars[idx]];

    if (toJar.length >= JAR_CAPACITY) {
      triggerShake(idx); snd(playErrorSound); hap(50);
      setSelected(jars[idx].length > 0 ? idx : -1); return;
    }

    const topColor = fromJar[fromJar.length - 1];
    if (toJar.length > 0 && toJar[toJar.length - 1] !== topColor) {
      triggerShake(idx); snd(playErrorSound); hap(50);
      setSelected(idx); return;
    }

    const prevJars = jars.map(j => [...j]);
    let poured = 0;
    while (fromJar.length > 0 && toJar.length < JAR_CAPACITY && fromJar[fromJar.length - 1] === topColor) {
      toJar.push(fromJar.pop()); poured++;
    }
    if (poured === 0) { setSelected(-1); return; }

    const newJars = jars.map(j => [...j]);
    newJars[selected] = fromJar; newJars[idx] = toJar;

    const newCompletedJars = new Set(completedJars);
    let justCompleted = false;
    newJars.forEach((jar, i) => {
      if (jar.length === JAR_CAPACITY && jar.every(l => l === jar[0]) && !newCompletedJars.has(i)) {
        newCompletedJars.add(i); justCompleted = true;
      }
    });

    if (justCompleted) {
      clearMoodTimers(); setCompanionMood("wow");
      moodTimers.current.push(setTimeout(() => setCompanionMood("happy"), 1000));
      moodTimers.current.push(setTimeout(() => setCompanionMood("idle"), 2400));
      snd(playJarCompleteSound); hap([60, 80, 60]);
    }

    setPourAnim({ from: selected, to: idx, color: topColor });
    snd(playPourSound);
    setTimeout(() => setPourAnim(null), 460);

    const nextMoves = moves + 1;
    setJars(newJars); setSelected(-1); setMoves(nextMoves);
    setCompletedJars(newCompletedJars);
    setHistory(h => [...h, prevJars]);

    setTimeout(() => {
      if (checkWin(newJars)) {
        setResult("win");
        clearMoodTimers(); setCompanionMood("happy");
        snd(playWinFanfare); hap([100, 50, 100, 50, 200]);
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 3200);

        const stars = timerMode
          ? (timeLeft > totalTime * 0.6 ? 3 : timeLeft > 0 ? 2 : 1)
          : (hintsUsed === 0 && nextMoves <= lv.colors * 2 ? 3 : nextMoves <= lv.colors * 4 ? 2 : 1);

        if (isDaily) {
          saveDailyRecord({ completed: true, stars, moves: nextMoves });
          const meta = loadDailyMeta();
          const todayStr = todayKey().replace("spiritjars_daily_", "");
          const yesterday = (() => {
            const d = new Date(); d.setDate(d.getDate() - 1);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          })();
          const newStreak = meta.lastDate === yesterday ? meta.streak + 1 : 1;
          saveDailyMeta({ streak: newStreak, lastDate: todayStr });
          setDailyStreak(newStreak); setDailyDone(true);
        } else {
          setCompleted(prev => {
            const updated = { ...prev, [levelIdx]: Math.max(prev[levelIdx] || 0, stars) };
            saveProgress(updated); return updated;
          });
        }
      }
    }, 350);
  }, [jars, selected, result, paused, moves, levelIdx, lv, isDaily, completedJars, triggerShake, clearMoodTimers, snd, hap, timerMode, timeLeft, totalTime, hintsUsed]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setJars(prev); setHistory(h => h.slice(0, -1)); setMoves(m => m - 1); setSelected(-1);
    const nc = new Set();
    prev.forEach((jar, i) => { if (jar.length === JAR_CAPACITY && jar.every(l => l === jar[0])) nc.add(i); });
    setCompletedJars(nc);
  }, [history]);

  const restart = useCallback(() => {
    if (isDaily) startDailyChallenge();
    else startLevel(levelIdx);
  }, [isDaily, levelIdx, startLevel, startDailyChallenge]);

  const handleHint = useCallback(() => {
    if (result || !jars.length) return;
    clearTimeout(hintTimerRef.current);
    snd(playClickSound);
    const h = computeHint(jars);
    if (!h) return;
    setHintFrom(h.from);
    setHintTo(h.to);
    setSelected(-1);
    setHintsUsed(n => n + 1);
    hintTimerRef.current = setTimeout(() => { setHintFrom(-1); setHintTo(-1); }, 2200);
  }, [jars, result, snd]);

  // Timer countdown effect
  useEffect(() => {
    if (screen !== "game" || !timerMode || paused || result) {
      clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timerRef.current); setResult("timeout"); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [screen, timerMode, paused, result]);

  // Persist timerMode in settings
  useEffect(() => {
    setSettings(prev => { const u = { ...prev, timerMode }; saveSettings(u); return u; });
  }, [timerMode]);

  const liveStars = timerMode
    ? (timeLeft > totalTime * 0.6 ? 3 : timeLeft > 0 ? 2 : 1)
    : (moves <= (lv?.colors ?? 2) * 2 ? 3 : moves <= (lv?.colors ?? 2) * 4 ? 2 : 1);

  /* ────────── CAULDRON ────────── */
  if (screen === "cauldron") return <PotionBlending onBack={() => setScreen("title")} />;

  /* ────────── TITLE ────────── */
  if (screen === "title") {
    return (
      <div style={{ minHeight: "100dvh", background: `linear-gradient(160deg,${SEASONS[0].sky1},${SEASONS[0].sky2} 60%,${SEASONS[0].ground}25)`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "'Nunito',sans-serif", position: "relative", overflow: "hidden", userSelect: "none", WebkitUserSelect: "none" }}>
        <GoogleFonts />
        <Particles season={0} count={10} />

        {/* Settings gear */}
        <button onClick={() => setShowSettings(true)} style={{ position: "absolute", top: "env(safe-area-inset-top,16px)", right: 16, background: "rgba(255,255,255,0.55)", border: "1.5px solid rgba(255,255,255,0.72)", borderRadius: "50%", width: 44, height: 44, fontSize: "1.3rem", cursor: "pointer", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10, touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>⚙</button>

        <div style={{ position: "relative", zIndex: 2, textAlign: "center", padding: "0 28px" }}>
          <Companion mood="happy" />
          <div style={{ display: "flex", gap: 12, justifyContent: "center", margin: "22px 0 14px" }}>
            {[0, 1, 2].map(i => (
              <div key={i} style={{ width: 38, height: 62, background: "linear-gradient(135deg,rgba(255,255,255,0.42),rgba(255,255,255,0.15))", borderRadius: "6px 6px 14px 14px", border: "2px solid rgba(255,255,255,0.55)", overflow: "hidden", display: "flex", flexDirection: "column-reverse", padding: 3, gap: 1, animation: `jarAppear 0.5s ${i * 0.15}s both`, backdropFilter: "blur(4px)", boxShadow: `0 6px 20px ${PALETTE[i].glow}` }}>
                {[0, 1, 2, 3].map(j => (<div key={j} style={{ width: "100%", height: 12, borderRadius: j === 0 ? "0 0 9px 9px" : 1, background: `linear-gradient(180deg,${PALETTE[i].light}cc,${PALETTE[i].hex}ee)` }} />))}
              </div>
            ))}
          </div>
          <h1 style={{ fontFamily: "'Comfortaa',cursive", fontSize: "clamp(2.2rem,9vw,3.4rem)", color: "#3D5A36", textShadow: "0 2px 14px rgba(0,0,0,0.07)", letterSpacing: 4, margin: "8px 0 4px", fontWeight: 700 }}>Spirit Jars</h1>
          <p style={{ color: "#78A070", fontFamily: "'Comfortaa',cursive", fontSize: "clamp(0.78rem,2.5vw,1rem)", fontWeight: 600, letterSpacing: 2.5, marginBottom: 32 }}>Sort the potions · awaken the forest</p>

          <button onClick={() => { snd(playClickSound); setScreen("levels"); }} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "1.15rem", fontWeight: 700, padding: "16px 54px", background: "linear-gradient(135deg,#66BB6A,#43A047)", color: "#fff", border: "3px solid rgba(255,255,255,0.45)", borderRadius: 50, cursor: "pointer", letterSpacing: 2.5, boxShadow: "0 6px 26px rgba(102,187,106,0.45)", transition: "transform 0.2s cubic-bezier(0.34,1.56,0.64,1)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 56, display: "block", margin: "0 auto" }}
            onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.07)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; }}>
            PLAY
          </button>

          {/* Daily Challenge button */}
          <button onClick={() => { snd(playClickSound); setScreen("daily"); }} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 700, padding: "13px 40px", background: "linear-gradient(135deg,#FFD54F,#FFA726)", color: "#5D4037", border: "3px solid rgba(255,255,255,0.45)", borderRadius: 50, cursor: "pointer", letterSpacing: 2, boxShadow: "0 4px 18px rgba(255,167,38,0.35)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 50, display: "block", margin: "12px auto 0" }}>
            ☀ Daily Challenge {dailyDone ? "✓" : ""}
          </button>

          {/* Cauldron button */}
          <button onClick={() => { snd(playClickSound); setScreen("cauldron"); }} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 700, padding: "13px 40px", background: "linear-gradient(135deg,#AB47BC,#7B1FA2)", color: "#fff", border: "3px solid rgba(255,255,255,0.45)", borderRadius: 50, cursor: "pointer", letterSpacing: 2, boxShadow: "0 4px 18px rgba(171,71,188,0.38)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 50, display: "block", margin: "10px auto 0" }}>
            🧪 The Cauldron
          </button>

          <p style={{ color: "#A0C8A0", fontSize: "0.6rem", marginTop: 24, letterSpacing: 1 }}>
            {Object.keys(completed).length > 0 ? `${Object.keys(completed).length}/${LEVELS.length} levels cleared` : "Begin your journey"}
          </p>
        </div>

        <GroundGradient color={SEASONS[0].ground} />
        {showSettings && <SettingsOverlay settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />}
        <style>{globalCSS}</style>
      </div>
    );
  }

  /* ────────── DAILY ────────── */
  if (screen === "daily") {
    const cfg = getDailyConfig();
    const record = loadDailyRecord();
    return (
      <div style={{ minHeight: "100dvh", background: "linear-gradient(160deg,#FFF8E1,#FFF3CD 60%,#FFF9C4 20%)", display: "flex", flexDirection: "column", alignItems: "center", padding: "env(safe-area-inset-top,16px) 16px 28px", fontFamily: "'Nunito',sans-serif", position: "relative", overflow: "hidden", userSelect: "none", WebkitUserSelect: "none" }}>
        <GoogleFonts />
        <Particles season={1} count={8} />
        <div style={{ position: "relative", zIndex: 2, width: "100%", maxWidth: 440 }}>
          <button onClick={() => setScreen("title")} style={backBtnStyle}>← Back</button>
          <Companion mood={record.completed ? "happy" : "idle"} />

          {/* Gold banner */}
          <div style={{ margin: "16px auto", padding: "22px 24px", background: "linear-gradient(135deg,#FFD54F,#FFA726)", borderRadius: 22, border: "3px solid rgba(255,255,255,0.55)", boxShadow: "0 6px 28px rgba(255,167,38,0.35)", textAlign: "center" }}>
            <div style={{ fontFamily: "'Comfortaa',cursive", color: "#5D4037", fontSize: "0.75rem", fontWeight: 700, letterSpacing: 2.5 }}>DAILY #{cfg.dayN}</div>
            <div style={{ fontFamily: "'Comfortaa',cursive", color: "#3E2723", fontSize: "1.9rem", fontWeight: 700, margin: "6px 0" }}>Daily Challenge</div>
            <div style={{ color: "#6D4C41", fontSize: "0.8rem", fontWeight: 600 }}>{cfg.colors} colors · {cfg.jars} jars</div>
            {dailyStreak > 1 && <div style={{ marginTop: 10, color: "#E65100", fontWeight: 700, fontSize: "0.85rem", animation: "streakPulse 2s ease-in-out infinite" }}>🔥 {dailyStreak} day streak!</div>}
          </div>

          {record.completed ? (
            <div style={{ textAlign: "center", marginTop: 20 }}>
              <div style={{ fontSize: "2.5rem" }}>{[1, 2, 3].map(st => <span key={st} style={{ color: st <= record.stars ? "#FFA726" : "#DDD" }}>★</span>)}</div>
              <p style={{ color: "#78A070", fontFamily: "'Comfortaa',cursive", fontSize: "0.9rem", marginTop: 8, fontWeight: 600 }}>Solved in {record.moves} moves · come back tomorrow!</p>
            </div>
          ) : (
            <button onClick={startDailyChallenge} style={{ display: "block", margin: "24px auto 0", fontFamily: "'Comfortaa',cursive", fontSize: "1.1rem", fontWeight: 700, padding: "16px 52px", background: "linear-gradient(135deg,#FFB300,#FF8F00)", color: "#fff", border: "3px solid rgba(255,255,255,0.45)", borderRadius: 50, cursor: "pointer", letterSpacing: 2, boxShadow: "0 6px 26px rgba(255,143,0,0.45)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 56 }}>
              BREW TODAY
            </button>
          )}
        </div>
        <GroundGradient color={SEASONS[1].ground} />
        {showSettings && <SettingsOverlay settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />}
        <style>{globalCSS}</style>
      </div>
    );
  }

  /* ────────── LEVELS ────────── */
  if (screen === "levels") {
    return (
      <div style={{ minHeight: "100dvh", background: `linear-gradient(160deg,${s.sky1},${s.sky2} 60%,${s.ground}20)`, padding: "env(safe-area-inset-top,16px) 16px 28px", fontFamily: "'Nunito',sans-serif", position: "relative", overflow: "hidden", userSelect: "none", WebkitUserSelect: "none" }}>
        <GoogleFonts />
        <Particles season={seasonIdx} count={6} />
        <div style={{ position: "relative", zIndex: 2 }}>
          <button onClick={() => setScreen("title")} style={backBtnStyle}>← Back</button>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, margin: "8px 0 20px" }}>
            <h2 style={{ textAlign: "center", fontFamily: "'Comfortaa',cursive", color: "#3D5A36", fontSize: "1.5rem", letterSpacing: 2.5, margin: 0, fontWeight: 700 }}>Choose a Shelf</h2>
            <button onClick={() => setTimerMode(m => !m)} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.72rem", fontWeight: 700, padding: "6px 14px", background: timerMode ? "linear-gradient(135deg,#FF7043,#E64A19)" : "rgba(255,255,255,0.55)", color: timerMode ? "#fff" : "#78A070", border: `1.5px solid ${timerMode ? "rgba(255,112,67,0.5)" : "rgba(255,255,255,0.72)"}`, borderRadius: 20, cursor: "pointer", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", boxShadow: timerMode ? "0 3px 12px rgba(255,112,67,0.40)" : "none", letterSpacing: 1, transition: "all 0.2s" }}>
              ⚡ {timerMode ? "Speed ON" : "Speed"}
            </button>
          </div>

          {/* Daily card in level grid */}
          <div style={{ maxWidth: 560, margin: "0 auto 12px" }}>
            <button onClick={() => setScreen("daily")} style={{ width: "100%", background: "linear-gradient(145deg,#FFF8E1,#FFF3CD)", border: `2px solid ${dailyDone ? "#FFA726" : "#FFD54F"}`, borderRadius: 16, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", boxShadow: "0 4px 16px rgba(255,167,38,0.22)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>
              <div style={{ textAlign: "left" }}>
                <div style={{ fontFamily: "'Comfortaa',cursive", fontWeight: 700, color: "#5D4037", fontSize: "1rem" }}>☀ Daily Challenge</div>
                <div style={{ fontSize: "0.65rem", color: "#9AB892", fontWeight: 600, marginTop: 2 }}>{getDailyConfig().colors} colors · {getDailyConfig().jars} jars · Daily #{getDailyConfig().dayN}</div>
              </div>
              <div style={{ fontSize: "1.3rem" }}>
                {dailyDone ? [1, 2, 3].map(st => <span key={st} style={{ color: st <= (loadDailyRecord().stars || 0) ? "#FFA726" : "#DDD" }}>★</span>) : <span style={{ color: "#FFA726" }}>→</span>}
              </div>
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 12, maxWidth: 560, margin: "0 auto" }}>
            {LEVELS.map((l, idx) => {
              const unlocked = idx === 0 || completed[idx - 1];
              const lvStars = completed[idx] || 0;
              const ls = SEASONS[Math.floor(idx / 3) % 4];
              return (
                <button key={idx} onClick={() => unlocked && startLevel(idx)} style={{ background: unlocked ? `linear-gradient(145deg,${ls.sky1}ee,${ls.sky2}ee)` : "#EEEEEE", border: `2px solid ${unlocked ? ls.accent + "45" : "#DDD"}`, borderRadius: 16, padding: "16px 10px", cursor: unlocked ? "pointer" : "not-allowed", opacity: unlocked ? 1 : 0.5, transition: "all 0.2s cubic-bezier(0.34,1.56,0.64,1)", animation: `fadeUp 0.4s ${idx * 0.04}s both`, boxShadow: unlocked ? `0 4px 16px ${ls.accent}22` : "none", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 90 }}
                  onMouseEnter={e => { if (unlocked) e.currentTarget.style.transform = "translateY(-3px) scale(1.03)"; }}
                  onMouseLeave={e => { if (unlocked) e.currentTarget.style.transform = "none"; }}>
                  <div style={{ fontFamily: "'Comfortaa',cursive", fontWeight: 700, fontSize: "1.4rem", color: unlocked ? "#3D5A36" : "#9E9E9E", marginBottom: 2 }}>{unlocked ? l.id : "🔒"}</div>
                  <div style={{ fontFamily: "'Nunito',sans-serif", fontWeight: 700, fontSize: "0.7rem", color: unlocked ? "#558B52" : "#BDBDBD", marginBottom: 6 }}>{l.name}</div>
                  <div style={{ fontSize: "1rem", marginBottom: 4 }}>{[1, 2, 3].map(st => <span key={st} style={{ color: st <= lvStars ? "#FFA726" : "#DDD", textShadow: st <= lvStars ? "0 0 6px rgba(255,167,38,0.6)" : "none" }}>★</span>)}</div>
                  <div style={{ fontSize: "0.6rem", color: "#9AB892", fontWeight: 600 }}>{l.colors} colors · {l.jars} jars</div>
                </button>
              );
            })}
          </div>
        </div>
        <GroundGradient color={s.ground} />
        {showSettings && <SettingsOverlay settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />}
        <style>{globalCSS}</style>
      </div>
    );
  }

  /* ────────── GAME ────────── */
  const jarsPerRow = jars.length <= 5 ? jars.length : Math.ceil(jars.length / 2);

  return (
    <div onClick={(e) => { if (e.target === e.currentTarget && selected >= 0) setSelected(-1); }} style={{ minHeight: "100dvh", background: `linear-gradient(160deg,${s.sky1},${s.sky2} 60%,${s.ground}40)`, fontFamily: "'Nunito',sans-serif", display: "flex", flexDirection: "column", alignItems: "center", padding: "env(safe-area-inset-top,12px) 8px env(safe-area-inset-bottom,16px)", position: "relative", overflow: "hidden", userSelect: "none", WebkitUserSelect: "none" }}>
      <GoogleFonts />
      <Particles season={seasonIdx} count={6} />
      <PourDroplets anim={pourAnim} />
      <ConfettiBurst active={showConfetti} />

      {/* Top bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", maxWidth: 440, marginBottom: 8, position: "relative", zIndex: 10, padding: "0 4px" }}>
        <button onClick={() => { snd(playClickSound); setScreen(isDaily ? "daily" : "levels"); }} style={backBtnStyle}>← {isDaily ? "Daily" : "Shelves"}</button>
        <div style={{ fontFamily: "'Comfortaa',cursive", color: "#3D5A36", fontSize: "0.9rem", fontWeight: 700, letterSpacing: 1.5 }}>{lv.name}</div>
        {/* Pause button */}
        <button onClick={() => { snd(playClickSound); setPaused(true); }} style={{ background: "rgba(255,255,255,0.55)", border: "1.5px solid rgba(255,255,255,0.72)", borderRadius: "50%", width: 40, height: 40, fontSize: "1.1rem", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}>⏸</button>
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: 22, marginBottom: 10, padding: "8px 28px", background: "rgba(255,255,255,0.55)", borderRadius: 26, backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", border: "1.5px solid rgba(255,255,255,0.72)", position: "relative", zIndex: 10, boxShadow: "0 4px 16px rgba(0,0,0,0.06)" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#9AB892", fontSize: "0.52rem", fontWeight: 700, letterSpacing: 1.2 }}>MOVES</div>
          <div style={{ color: "#3D5A36", fontSize: "1.3rem", fontWeight: 800, fontFamily: "'Comfortaa',cursive", lineHeight: "1.5rem" }}>{moves}</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#9AB892", fontSize: "0.52rem", fontWeight: 700, letterSpacing: 1.2 }}>SORTED</div>
          <div style={{ color: s.accent, fontSize: "1.3rem", fontWeight: 800, fontFamily: "'Comfortaa',cursive", lineHeight: "1.5rem" }}>{completedJars.size}/{lv.colors}</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#9AB892", fontSize: "0.52rem", fontWeight: 700, letterSpacing: 1.2 }}>STARS</div>
          <div style={{ fontSize: "0.9rem", lineHeight: "1.5rem" }}>{[1, 2, 3].map(st => <span key={st} style={{ color: st <= liveStars ? "#FFA726" : "#DDD", fontSize: "0.88rem" }}>★</span>)}</div>
        </div>
        {timerMode && (() => {
          const pct = totalTime > 0 ? timeLeft / totalTime : 1;
          const tColor = pct > 0.6 ? "#43A047" : pct > 0.3 ? "#FFA726" : "#E53935";
          const mins = String(Math.floor(timeLeft / 60)).padStart(2, "0");
          const secs = String(timeLeft % 60).padStart(2, "0");
          return (
            <div style={{ textAlign: "center" }}>
              <div style={{ color: "#9AB892", fontSize: "0.52rem", fontWeight: 700, letterSpacing: 1.2 }}>TIME</div>
              <div style={{ color: tColor, fontSize: "1.15rem", fontWeight: 800, fontFamily: "'Comfortaa',cursive", lineHeight: "1.5rem", animation: timeLeft <= 15 ? "timerPulse 0.6s ease-in-out infinite" : "none" }}>{mins}:{secs}</div>
            </div>
          );
        })()}
      </div>

      {/* Companion */}
      <div style={{ position: "relative", zIndex: 10, marginBottom: 10 }}>
        <Companion mood={companionMood} />
        {selected >= 0 && <div style={{ position: "absolute", top: -6, right: -56, background: "rgba(255,255,255,0.94)", borderRadius: 12, padding: "4px 10px", fontSize: "0.6rem", color: "#558B52", fontWeight: 700, boxShadow: "0 2px 8px rgba(0,0,0,0.08)", whiteSpace: "nowrap", animation: "fadeUp 0.25s ease", border: "1.5px solid rgba(102,187,106,0.3)" }}>Tap a jar to pour!</div>}
      </div>

      {/* Jars */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, position: "relative", zIndex: 10, padding: "18px 16px 14px", background: "rgba(255,255,255,0.22)", borderRadius: 26, border: "1.5px solid rgba(255,255,255,0.42)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", boxShadow: "0 8px 32px rgba(0,0,0,0.06)", maxWidth: "100%" }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
          {jars.slice(0, jarsPerRow).map((jar, i) => (
            <Jar key={i} layers={jar} selected={selected === i} completed={completedJars.has(i)} hintTarget={(selected >= 0 && selected !== i && validTargets.has(i)) || hintTo === i} hintSource={hintFrom === i} shake={shakeJar === i} onClick={() => handleJarClick(i)} index={i} colorBlind={settings.colorBlind} />
          ))}
        </div>
        {jars.length > jarsPerRow && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            {jars.slice(jarsPerRow).map((jar, i) => {
              const ri = jarsPerRow + i;
              return <Jar key={ri} layers={jar} selected={selected === ri} completed={completedJars.has(ri)} hintTarget={(selected >= 0 && selected !== ri && validTargets.has(ri)) || hintTo === ri} hintSource={hintFrom === ri} shake={shakeJar === ri} onClick={() => handleJarClick(ri)} index={ri} colorBlind={settings.colorBlind} />;
            })}
          </div>
        )}
      </div>

      {/* Buttons */}
      <div style={{ display: "flex", gap: 10, marginTop: 16, position: "relative", zIndex: 10, flexWrap: "wrap", justifyContent: "center" }}>
        {[{ label: "↩ Undo", action: undo, disabled: history.length === 0 }, { label: "↻ Restart", action: restart, disabled: false }].map(({ label, action, disabled }) => (
          <button key={label} onClick={action} disabled={disabled} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.85rem", fontWeight: 700, padding: "12px 22px", background: disabled ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.60)", color: disabled ? "#BDBDBD" : "#558B52", border: "1.5px solid rgba(255,255,255,0.52)", borderRadius: 28, cursor: disabled ? "not-allowed" : "pointer", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", transition: "all 0.2s", boxShadow: disabled ? "none" : "0 4px 14px rgba(0,0,0,0.07)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minWidth: 88, minHeight: 44 }}>{label}</button>
        ))}
        <button onClick={handleHint} disabled={!!result} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.85rem", fontWeight: 700, padding: "12px 22px", background: result ? "rgba(255,255,255,0.18)" : "linear-gradient(135deg,rgba(255,210,50,0.85),rgba(255,160,30,0.80))", color: result ? "#BDBDBD" : "#5D3A00", border: "1.5px solid rgba(255,210,50,0.50)", borderRadius: 28, cursor: result ? "not-allowed" : "pointer", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", transition: "all 0.2s", boxShadow: result ? "none" : "0 4px 14px rgba(255,180,30,0.28)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minWidth: 88, minHeight: 44 }}>💡 Hint</button>
      </div>

      <p style={{ color: `${s.accent}80`, fontFamily: "'Comfortaa',cursive", fontSize: "0.65rem", fontWeight: 600, letterSpacing: 1.5, marginTop: 12, position: "relative", zIndex: 5, textAlign: "center" }}>
        {completedJars.size > 0 ? `${completedJars.size} potion${completedJars.size > 1 ? "s" : ""} purified… the forest stirs` : "Sort the potions to awaken the spirits"}
      </p>

      {/* Ground flowers */}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 46, background: `linear-gradient(transparent,${s.ground}55)`, borderRadius: "50% 50% 0 0 / 16px", zIndex: 1, pointerEvents: "none" }}>
        {Array.from({ length: completedJars.size * 2 }, (_, i) => (
          <span key={i} style={{ position: "absolute", bottom: 7 + Math.sin(i * 1.7) * 5, left: `${4 + i * 9}%`, fontSize: 11 + (i % 3) * 2, opacity: 0.68, animation: `leafSway ${1.8 + i * 0.25}s ease-in-out infinite` }}>
            {["🌸", "🌿", "🌼", "🍃", "💮"][i % 5]}
          </span>
        ))}
      </div>

      {/* PAUSE OVERLAY */}
      {paused && (
        <div style={{ position: "fixed", inset: 0, zIndex: 490, background: "rgba(0,0,0,0.48)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", animation: "overlayIn 0.2s ease" }}>
          <div style={{ background: "rgba(255,255,255,0.93)", borderRadius: 28, padding: "36px 48px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, boxShadow: "0 12px 48px rgba(0,0,0,0.18)", border: "2px solid rgba(255,255,255,0.72)" }}>
            <div style={{ fontFamily: "'Comfortaa',cursive", color: "#3D5A36", fontSize: "1.4rem", fontWeight: 700, marginBottom: 4 }}>Paused</div>
            {[
              { label: "▶  Resume",        action: () => setPaused(false), primary: true },
              { label: "↻  Restart",       action: () => { setPaused(false); restart(); }, primary: false },
              { label: "⇤  Back",          action: () => { setPaused(false); setScreen(isDaily ? "daily" : "levels"); }, primary: false },
              { label: "⚙  Settings",      action: () => { setPaused(false); setShowSettings(true); }, primary: false },
            ].map(({ label, action, primary }) => (
              <button key={label} onClick={action} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "1rem", fontWeight: 700, padding: "13px 36px", borderRadius: 50, background: primary ? "linear-gradient(135deg,#66BB6A,#43A047)" : "rgba(255,255,255,0.72)", color: primary ? "#fff" : "#558B52", border: primary ? "2px solid rgba(102,187,106,0.35)" : "1.5px solid rgba(102,187,106,0.3)", cursor: "pointer", minWidth: 200, minHeight: 50, touchAction: "manipulation", WebkitTapHighlightColor: "transparent", boxShadow: primary ? "0 4px 16px rgba(102,187,106,0.38)" : "none" }}>{label}</button>
            ))}
          </div>
        </div>
      )}

      {/* WIN OVERLAY */}
      {result === "win" && (() => {
        const winStars = timerMode
          ? (timeLeft > totalTime * 0.6 ? 3 : timeLeft > 0 ? 2 : 1)
          : (hintsUsed === 0 && moves <= lv.colors * 2 ? 3 : moves <= lv.colors * 4 ? 2 : 1);
        const goNext = (fn) => { setWinExiting(true); setTimeout(() => { setWinExiting(false); fn(); }, 300); };
        return (
          <div style={{ position: "fixed", inset: 0, background: `linear-gradient(160deg,${s.sky1}f2,${s.sky2}f5)`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 500, animation: winExiting ? "winFadeOut 0.3s ease forwards" : "fadeUp 0.45s ease", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", userSelect: "none" }}>
            <div style={{ animation: "popIn 0.5s cubic-bezier(0.34,1.56,0.64,1)" }}><Companion mood="happy" /></div>
            <h2 style={{ fontFamily: "'Comfortaa',cursive", color: "#3D5A36", fontSize: "2.3rem", fontWeight: 700, letterSpacing: 4, margin: "14px 0 4px", textShadow: `0 3px 14px ${s.accent}28` }}>Purified!</h2>
            <p style={{ color: "#78A070", fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 600, marginBottom: 18 }}>The spirits dance with joy ✨</p>
            <div style={{ fontSize: "2.8rem", marginBottom: 8 }}>
              {[1, 2, 3].map((st, i) => <span key={st} style={{ display: "inline-block", color: st <= winStars ? "#FFA726" : "#DDD", textShadow: st <= winStars ? "0 0 14px rgba(255,167,38,0.65)" : "none", margin: "0 5px", animation: st <= winStars ? `starPop 0.5s ${i * 0.18}s both` : "none" }}>★</span>)}
            </div>
            <div style={{ fontFamily: "'Comfortaa',cursive", color: "#558B52", fontSize: "1rem", fontWeight: 700, marginBottom: timerMode ? 8 : 34 }}>Solved in {moves} moves</div>
            {timerMode && <div style={{ fontFamily: "'Comfortaa',cursive", color: "#43A047", fontSize: "0.85rem", fontWeight: 700, marginBottom: 26 }}>⚡ {String(Math.floor(timeLeft / 60)).padStart(2, "0")}:{String(timeLeft % 60).padStart(2, "0")} remaining</div>}
            {isDaily && dailyStreak > 1 && <div style={{ color: "#E65100", fontWeight: 700, fontSize: "0.9rem", marginBottom: 18, animation: "streakPulse 2s ease-in-out infinite" }}>🔥 {dailyStreak} day streak!</div>}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", padding: "0 20px" }}>
              <button onClick={() => goNext(restart)} style={winBtnStyle(s.accent, true)}>Replay</button>
              {!isDaily && levelIdx < LEVELS.length - 1 && <button onClick={() => goNext(() => startLevel(levelIdx + 1))} style={winBtnStyle("#66BB6A", true)}>Next →</button>}
              {isDaily ? <button onClick={() => goNext(() => setScreen("daily"))} style={winBtnStyle("#FFB300", true)}>Daily Home</button> : <button onClick={() => goNext(() => setScreen("levels"))} style={winBtnStyle(null, false)}>Shelves</button>}
            </div>
          </div>
        );
      })()}

      {/* TIMEOUT OVERLAY */}
      {result === "timeout" && (
        <div style={{ position: "fixed", inset: 0, background: "linear-gradient(160deg,#FCE4ECf2,#E8EAF6f5)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 500, animation: "fadeUp 0.45s ease", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", userSelect: "none" }}>
          <div style={{ animation: "popIn 0.5s cubic-bezier(0.34,1.56,0.64,1)" }}><Companion mood="sad" /></div>
          <h2 style={{ fontFamily: "'Comfortaa',cursive", color: "#B71C1C", fontSize: "2.2rem", fontWeight: 700, letterSpacing: 3, margin: "14px 0 4px" }}>Time's Up! ⏰</h2>
          <p style={{ color: "#78A070", fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 600, marginBottom: 34 }}>The spirits faded into the mist…</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", padding: "0 20px" }}>
            <button onClick={restart} style={winBtnStyle("#E53935", true)}>Try Again</button>
            <button onClick={() => setScreen("levels")} style={winBtnStyle(null, false)}>Shelves</button>
          </div>
        </div>
      )}

      {/* Tutorial */}
      {showTutorial && <TutorialOverlay step={tutorialStep} onNext={() => { if (tutorialStep < 2) setTutorialStep(t => t + 1); else doneTutorial(); }} onSkip={doneTutorial} />}

      {showSettings && <SettingsOverlay settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />}
      <style>{globalCSS}</style>
    </div>
  );
}

function winBtnStyle(color, primary) {
  return {
    fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 700,
    padding: "13px 30px",
    background: primary && color ? `linear-gradient(135deg,${color}ee,${color})` : "rgba(255,255,255,0.52)",
    color: primary && color ? "#fff" : "#558B52",
    border: primary && color ? `2px solid ${color}55` : "1.5px solid rgba(102,187,106,0.3)",
    borderRadius: 50, cursor: "pointer", letterSpacing: 1.5,
    boxShadow: primary && color ? `0 5px 20px ${color}38` : "none",
    touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 50,
  };
}

/* ═══════════════════ GLOBAL CSS ═══════════════════ */
const globalCSS = `
  * { box-sizing: border-box; }

  @keyframes cBounce {
    0%, 100% { transform: translateY(0); }
    50%       { transform: translateY(-5px); }
  }
  @keyframes pFall {
    0%   { transform: translateY(-30px) rotate(0deg); opacity: 0; }
    8%   { opacity: 0.5; }
    92%  { opacity: 0.2; }
    100% { transform: translateY(100vh) rotate(390deg); opacity: 0; }
  }
  @keyframes jarAppear {
    from { opacity: 0; transform: translateY(20px) scale(0.90); }
    to   { opacity: 1; transform: translateY(0)    scale(1);    }
  }
  @keyframes jarComplete {
    0%   { transform: scale(1); }
    25%  { transform: scale(1.11) rotate(2deg); }
    50%  { transform: scale(1.07) rotate(-2deg); }
    75%  { transform: scale(1.04) rotate(1deg); }
    100% { transform: scale(1)    rotate(0deg); }
  }
  @keyframes jarShake {
    0%, 100% { transform: translateX(0); }
    18%      { transform: translateX(-6px) rotate(-2deg); }
    36%      { transform: translateX(6px)  rotate(2deg);  }
    54%      { transform: translateX(-4px) rotate(-1deg); }
    72%      { transform: translateX(4px)  rotate(1deg);  }
  }
  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(20px); }
    to   { opacity: 1; transform: translateY(0);    }
  }
  @keyframes popIn {
    from { transform: scale(0.4); opacity: 0; }
    to   { transform: scale(1);   opacity: 1; }
  }
  @keyframes starPop {
    0%   { transform: scale(0)    rotate(-28deg); opacity: 0; }
    60%  { transform: scale(1.38) rotate(6deg);   opacity: 1; }
    100% { transform: scale(1)    rotate(0deg);   opacity: 1; }
  }
  @keyframes sparkleFloat {
    0%, 100% { transform: translateY(0)    scale(1);    opacity: 0.85; }
    50%       { transform: translateY(-9px) scale(1.22); opacity: 1;    }
  }
  @keyframes layerGlow {
    0%, 100% { filter: brightness(1);    }
    50%       { filter: brightness(1.18); }
  }
  @keyframes leafSway {
    0%, 100% { transform: translateX(0)   rotate(0deg); }
    50%       { transform: translateX(4px) rotate(4deg); }
  }
  @keyframes liquidWave {
    0%, 100% { transform: scaleX(1);    }
    50%       { transform: scaleX(0.94); }
  }
  @keyframes dropFall {
    from { transform: translateY(0)    scale(1);   opacity: 1; }
    to   { transform: translateY(65px) scale(0.2); opacity: 0; }
  }
  @keyframes confettiFall {
    0%   { transform: translateY(0) rotate(0deg) scaleX(1);      opacity: 1; }
    60%  { opacity: 1; }
    100% { transform: translateY(105vh) rotate(720deg) scaleX(0.5); opacity: 0; }
  }
  @keyframes arrowBounce {
    0%, 100% { transform: translateY(0);     }
    50%       { transform: translateY(10px); }
  }
  @keyframes overlayIn {
    from { opacity: 0; transform: scale(0.92); }
    to   { opacity: 1; transform: scale(1);    }
  }
  @keyframes streakPulse {
    0%, 100% { text-shadow: 0 0 8px rgba(255,100,0,0.5);  }
    50%       { text-shadow: 0 0 22px rgba(255,100,0,0.9); }
  }
  @keyframes winFadeOut {
    from { opacity: 1; transform: scale(1); }
    to   { opacity: 0; transform: scale(1.05); }
  }
  @keyframes hintSourcePulse {
    0%, 100% { transform: translateY(-8px) scale(1.05); }
    50%       { transform: translateY(-12px) scale(1.08); }
  }
  @keyframes timerPulse {
    0%, 100% { transform: scale(1); }
    50%       { transform: scale(1.12); }
  }
`;
