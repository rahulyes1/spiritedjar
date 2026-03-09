import { useState, useCallback, useMemo, useRef } from "react";

/* ═══ SHARED PALETTE (mirrors SpiritJars) ═══ */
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

/* ═══ BLEND RULES ═══
   ingredients: [idxA, idxB] → result: idxR
   Using fantasy/thematic blending, not strict color theory.        */
const BLEND_RULES = [
  { ingredients: [0, 3], result: 5 },  // Rose + Amber = Coral
  { ingredients: [2, 1], result: 6 },  // Sky + Sage = Teal
  { ingredients: [4, 0], result: 7 },  // Violet + Rose = Plum
  { ingredients: [3, 1], result: 2 },  // Amber + Sage = Sky (alchemical)
  { ingredients: [6, 4], result: 2 },  // Teal + Violet = Sky
  { ingredients: [0, 1], result: 3 },  // Rose + Sage = Amber
  { ingredients: [5, 2], result: 4 },  // Coral + Sky = Violet
  { ingredients: [7, 1], result: 0 },  // Plum + Sage = Rose
  { ingredients: [3, 6], result: 1 },  // Amber + Teal = Sage
  { ingredients: [5, 4], result: 7 },  // Coral + Violet = Plum
  { ingredients: [2, 3], result: 5 },  // Sky + Amber = Coral (alt)
  { ingredients: [7, 6], result: 4 },  // Plum + Teal = Violet (alt)
];

const TOTAL_LEVELS = 15;

/* ═══ PERSISTENCE ═══ */
function loadBlendProgress() {
  try { return JSON.parse(localStorage.getItem("spiritjars_blend_progress") || "{}"); }
  catch { return {}; }
}
function saveBlendProgress(data) {
  try { localStorage.setItem("spiritjars_blend_progress", JSON.stringify(data)); } catch { /* noop */ }
}

/* ═══ AUDIO (minimal — reuse Web Audio API) ═══ */
function getCtx(ref) {
  if (!ref.current) ref.current = new (window.AudioContext || window.webkitAudioContext)();
  if (ref.current.state === "suspended") ref.current.resume();
  return ref.current;
}
function playNote(ctx, freq, type, t, dur, gain = 0.14) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.connect(g); g.connect(ctx.destination);
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.start(t); o.stop(t + dur + 0.01);
}
function playWin(ctx) {
  const n = ctx.currentTime;
  [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36]].forEach(([f, d]) => playNote(ctx, f, "sine", n + d, 0.22, 0.15));
}
function playErr(ctx) {
  const n = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.connect(g); g.connect(ctx.destination);
  o.type = "sawtooth"; o.frequency.setValueAtTime(120, n); o.frequency.linearRampToValueAtTime(80, n + 0.2);
  g.gain.setValueAtTime(0.14, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.2);
  o.start(n); o.stop(n + 0.21);
}
function playClick(ctx) { playNote(ctx, 880, "square", ctx.currentTime, 0.06, 0.07); }

/* ═══ PUZZLE GENERATION ═══ */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generatePuzzle(level) {
  // Pick a random result from rules
  const rule = BLEND_RULES[Math.floor(Math.random() * BLEND_RULES.length)];
  const solutionCount = level >= 11 ? 3 : 2;
  // For 3-ingredient levels: find a chain A+B=X, X+C=target
  let solution, target;
  if (solutionCount === 3) {
    // Build 3-ingredient chain
    const chainRule = BLEND_RULES[Math.floor(Math.random() * BLEND_RULES.length)];
    const thirdIdx = chainRule.ingredients.find(i => !rule.ingredients.includes(i)) ?? chainRule.ingredients[0];
    solution = [...rule.ingredients, thirdIdx];
    target = chainRule.result;
    // Fallback to 2-ingredient if chain broken
    if (solution.length < 3) { solution = rule.ingredients; target = rule.result; }
  } else {
    solution = rule.ingredients;
    target = rule.result;
  }

  // Decoys: palette indices not in solution and not the target
  const used = new Set([...solution, target]);
  const decoyPool = shuffle(PALETTE.map((_, i) => i).filter(i => !used.has(i)));
  const decoyCount = level >= 6 ? (level >= 11 ? 3 : 3) : 2;
  const decoys = decoyPool.slice(0, decoyCount);

  const bottles = shuffle([...solution, ...decoys]);
  return { target, solution: [...solution].sort(), bottles };
}

/* ═══ COMPONENTS ═══ */

function IngredientBottle({ colorIdx, selected, onClick }) {
  const c = PALETTE[colorIdx];
  return (
    <div onClick={onClick} style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      cursor: "pointer", transition: "transform 0.22s cubic-bezier(0.34,1.56,0.64,1)",
      transform: selected ? "translateY(-14px) scale(1.10)" : "scale(1)",
      WebkitTapHighlightColor: "transparent", touchAction: "manipulation",
      userSelect: "none", padding: "4px 2px",
    }}>
      {/* Cork */}
      <div style={{ width: 22, height: 9, background: selected ? "linear-gradient(180deg,#D4A860,#A07840)" : "linear-gradient(180deg,#C4A070,#907050)", borderRadius: "4px 4px 2px 2px", marginBottom: -2, zIndex: 3, boxShadow: selected ? "0 0 10px rgba(232,180,74,0.55)" : "0 2px 4px rgba(0,0,0,0.18)", transition: "all 0.25s" }} />
      {/* Body */}
      <div style={{
        width: 44, height: 70,
        background: selected
          ? `linear-gradient(180deg,${c.light}f0,${c.hex}f8)`
          : `linear-gradient(180deg,${c.light}cc,${c.hex}ee)`,
        borderRadius: "6px 6px 12px 12px",
        border: `2.5px solid ${selected ? "rgba(232,180,74,0.9)" : c.glow.replace("55", "88")}`,
        boxShadow: selected
          ? `0 0 20px ${c.glow.replace("55", "aa")},0 8px 24px rgba(0,0,0,0.10)`
          : `0 4px 12px ${c.glow}`,
        position: "relative", overflow: "hidden", transition: "all 0.3s",
      }}>
        {/* Gloss */}
        <div style={{ position: "absolute", top: 4, left: 4, width: 5, height: "60%", background: "linear-gradient(180deg,rgba(255,255,255,0.60),transparent)", borderRadius: 4, pointerEvents: "none" }} />
        {/* Liquid shimmer */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "65%", background: `linear-gradient(180deg,${c.light}80,${c.hex}cc)`, animation: "blendWave 2s ease-in-out infinite" }} />
      </div>
      {/* Base */}
      <div style={{ width: 50, height: 6, background: "radial-gradient(ellipse at 50% 20%,#DDD0C4,#C0B4A8)", borderRadius: "50%", marginTop: -3, boxShadow: "0 2px 5px rgba(0,0,0,0.07)" }} />
      {/* Label */}
      <div style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.62rem", fontWeight: 700, color: selected ? "#5D3A00" : "#558B52", marginTop: 4, letterSpacing: 0.5 }}>{PALETTE[colorIdx].name}</div>
    </div>
  );
}

function TargetVial({ colorIdx, winAnim, failAnim }) {
  const c = PALETTE[colorIdx];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.65rem", fontWeight: 700, color: "#9AB892", letterSpacing: 1.5, marginBottom: 6 }}>TARGET POTION</div>
      {/* Cork */}
      <div style={{ width: 32, height: 13, background: "linear-gradient(180deg,#C4A070,#907050)", borderRadius: "6px 6px 2px 2px", marginBottom: -2, zIndex: 3, boxShadow: "0 2px 6px rgba(0,0,0,0.18)" }} />
      {/* Vial body */}
      <div style={{
        width: 68, height: 100, borderRadius: "8px 8px 20px 20px",
        border: `3px solid ${winAnim ? "rgba(102,187,106,0.9)" : failAnim ? "rgba(229,57,53,0.7)" : c.glow.replace("55", "99")}`,
        background: "linear-gradient(135deg,rgba(255,255,255,0.30),rgba(255,255,255,0.10))",
        boxShadow: winAnim ? `0 0 30px rgba(102,187,106,0.55)` : failAnim ? `0 0 24px rgba(229,57,53,0.40)` : `0 0 22px ${c.glow}`,
        position: "relative", overflow: "hidden", transition: "border 0.3s, box-shadow 0.3s",
        backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)",
      }}>
        {/* Gloss */}
        <div style={{ position: "absolute", top: 5, left: 6, width: 8, height: "60%", background: "linear-gradient(180deg,rgba(255,255,255,0.55),transparent)", borderRadius: 4, pointerEvents: "none", zIndex: 4 }} />
        {/* Liquid fill */}
        <div style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          background: failAnim
            ? "linear-gradient(180deg,rgba(120,120,120,0.6),rgba(80,80,80,0.8))"
            : `linear-gradient(180deg,${c.light}d0,${c.hex}f0)`,
          animation: winAnim ? "vialFill 0.7s ease-out forwards" : failAnim ? "vialSmoke 0.5s ease forwards" : "blendWave 2s ease-in-out infinite",
          height: winAnim || failAnim ? "100%" : "65%",
          transition: "background 0.4s",
        }} />
        {winAnim && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, animation: "popIn 0.4s ease", zIndex: 10 }}>✨</div>}
        {failAnim && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, animation: "popIn 0.3s ease", zIndex: 10 }}>💨</div>}
      </div>
      <div style={{ width: 80, height: 10, background: "radial-gradient(ellipse at 50% 20%,#DDD0C4,#C0B4A8)", borderRadius: "50%", marginTop: -4, boxShadow: "0 3px 8px rgba(0,0,0,0.08)" }} />
      <div style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.85rem", fontWeight: 700, color: "#3D5A36", marginTop: 8 }}>{c.name}</div>
    </div>
  );
}

function ConfettiMini() {
  const pieces = useMemo(() => Array.from({ length: 20 }, (_, i) => ({
    id: i, x: (i / 20) * 100, color: PALETTE[i % PALETTE.length].hex,
    delay: i * 0.05, dur: 1.0 + (i % 3) * 0.2, rotate: (i * 53) % 360, size: 5 + (i % 3) * 2,
  })), []);
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 600, overflow: "hidden" }}>
      {pieces.map(p => (
        <div key={p.id} style={{ position: "absolute", top: -8, left: `${p.x}%`, width: p.size, height: p.size * 1.5, backgroundColor: p.color, borderRadius: p.id % 3 === 0 ? "50%" : 2, animation: `confettiFall ${p.dur}s ${p.delay}s ease-in both`, transform: `rotate(${p.rotate}deg)` }} />
      ))}
    </div>
  );
}

/* ═══ MAIN COMPONENT ═══ */
export default function PotionBlending({ onBack }) {
  const [level, setLevel]             = useState(1);
  const [puzzle, setPuzzle]           = useState(() => generatePuzzle(1));
  const [selected, setSelected]       = useState([]);  // array of bottle indices
  const [failCount, setFailCount]     = useState(0);
  const [result, setResult]           = useState(null); // null | "win" | "fail"
  const [winAnim, setWinAnim]         = useState(false);
  const [failAnim, setFailAnim]       = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [progress, setProgress]       = useState(() => loadBlendProgress());
  const audioCtxRef                   = useRef(null);

  const snd = useCallback((fn) => {
    try { fn(getCtx(audioCtxRef)); } catch { /* noop */ }
  }, []);

  const solutionSize = level >= 11 ? 3 : 2;

  const loadLevel = useCallback((lvl) => {
    setLevel(lvl);
    setPuzzle(generatePuzzle(lvl));
    setSelected([]);
    setFailCount(0);
    setResult(null);
    setWinAnim(false);
    setFailAnim(false);
    setShowConfetti(false);
  }, []);

  const toggleBottle = useCallback((bottleIdx) => {
    if (result) return;
    snd(playClick);
    setSelected(prev => {
      if (prev.includes(bottleIdx)) return prev.filter(i => i !== bottleIdx);
      if (prev.length >= solutionSize) return prev; // max selection reached
      return [...prev, bottleIdx];
    });
  }, [result, snd, solutionSize]);

  // Check brew when selection is full
  const brew = useCallback(() => {
    if (selected.length !== solutionSize || result) return;
    snd(playClick);
    const chosenColors = selected.map(bi => puzzle.bottles[bi]).sort((a, b) => a - b);
    const correct = [...puzzle.solution].sort((a, b) => a - b);
    const isCorrect = chosenColors.length === correct.length && chosenColors.every((v, i) => v === correct[i]);

    if (isCorrect) {
      snd(playWin);
      setWinAnim(true);
      setShowConfetti(true);
      setTimeout(() => {
        const stars = failCount === 0 ? 3 : failCount === 1 ? 2 : 1;
        const newProgress = { ...progress, [level]: Math.max(progress[level] || 0, stars) };
        setProgress(newProgress);
        saveBlendProgress(newProgress);
        setResult("win");
        setShowConfetti(false);
      }, 900);
    } else {
      snd(playErr);
      setFailAnim(true);
      setFailCount(n => n + 1);
      setTimeout(() => {
        setFailAnim(false);
        setSelected([]);
      }, 700);
    }
  }, [selected, solutionSize, puzzle, result, failCount, progress, level, snd]);

  const totalCleared = Object.keys(progress).length;

  return (
    <div style={{
      minHeight: "100dvh",
      background: "linear-gradient(160deg,#EDE7F6,#F3E5F5 60%,#D1C4E930)",
      fontFamily: "'Nunito',sans-serif",
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "env(safe-area-inset-top,16px) 12px env(safe-area-inset-bottom,20px)",
      position: "relative", overflow: "hidden",
      userSelect: "none", WebkitUserSelect: "none",
    }}>
      {/* Particles */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} style={{ position: "absolute", left: `${i * 13}%`, top: -24, fontSize: 12 + (i % 3) * 4, opacity: 0.4, animation: `pFall ${9 + i * 1.3}s ${i * 1.1}s linear infinite` }}>
            {["🔮", "✨", "🌿", "⭐", "💜", "🧿"][i % 6]}
          </div>
        ))}
      </div>

      {showConfetti && <ConfettiMini />}

      {/* Top bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", maxWidth: 440, marginBottom: 10, position: "relative", zIndex: 10 }}>
        <button onClick={() => { snd(playClick); onBack(); }} style={{ background: "none", border: "none", color: "#7B5EA7", fontSize: "0.9rem", cursor: "pointer", fontFamily: "'Comfortaa',cursive", fontWeight: 600, padding: "8px 6px", minHeight: 44, minWidth: 44, touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>← Back</button>
        <div style={{ fontFamily: "'Comfortaa',cursive", color: "#4A148C", fontSize: "1rem", fontWeight: 700, letterSpacing: 2 }}>🧪 The Cauldron</div>
        <div style={{ fontFamily: "'Comfortaa',cursive", color: "#7B5EA7", fontSize: "0.75rem", fontWeight: 700, padding: "6px 12px", background: "rgba(255,255,255,0.55)", borderRadius: 18, border: "1.5px solid rgba(255,255,255,0.72)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}>
          {totalCleared}/{TOTAL_LEVELS}
        </div>
      </div>

      {/* Level + fail count */}
      <div style={{ display: "flex", gap: 20, marginBottom: 14, padding: "8px 28px", background: "rgba(255,255,255,0.55)", borderRadius: 26, backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", border: "1.5px solid rgba(255,255,255,0.72)", position: "relative", zIndex: 10, boxShadow: "0 4px 16px rgba(0,0,0,0.06)" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#9AB892", fontSize: "0.52rem", fontWeight: 700, letterSpacing: 1.2 }}>LEVEL</div>
          <div style={{ color: "#4A148C", fontSize: "1.3rem", fontWeight: 800, fontFamily: "'Comfortaa',cursive", lineHeight: "1.5rem" }}>{level}/{TOTAL_LEVELS}</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#9AB892", fontSize: "0.52rem", fontWeight: 700, letterSpacing: 1.2 }}>FAILS</div>
          <div style={{ color: failCount > 0 ? "#E53935" : "#558B52", fontSize: "1.3rem", fontWeight: 800, fontFamily: "'Comfortaa',cursive", lineHeight: "1.5rem" }}>{failCount}</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#9AB892", fontSize: "0.52rem", fontWeight: 700, letterSpacing: 1.2 }}>STARS</div>
          <div style={{ fontSize: "0.88rem", lineHeight: "1.5rem" }}>
            {[1, 2, 3].map(st => {
              const cur = failCount === 0 ? 3 : failCount === 1 ? 2 : 1;
              return <span key={st} style={{ color: st <= cur ? "#FFA726" : "#DDD" }}>★</span>;
            })}
          </div>
        </div>
      </div>

      {/* Target vial */}
      <div style={{ position: "relative", zIndex: 10, marginBottom: 22 }}>
        <TargetVial colorIdx={puzzle.target} winAnim={winAnim} failAnim={failAnim} />
      </div>

      {/* Instruction */}
      <div style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.78rem", fontWeight: 700, color: "#7B5EA7", marginBottom: 14, position: "relative", zIndex: 10, textAlign: "center", opacity: 0.85 }}>
        Select {solutionSize} ingredients to blend
        {selected.length > 0 && <span style={{ color: "#4A148C" }}> ({selected.length}/{solutionSize} selected)</span>}
      </div>

      {/* Ingredient bottles */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", position: "relative", zIndex: 10, padding: "16px 14px", background: "rgba(255,255,255,0.25)", borderRadius: 22, border: "1.5px solid rgba(255,255,255,0.45)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", boxShadow: "0 8px 28px rgba(0,0,0,0.06)", marginBottom: 18, maxWidth: 440 }}>
        {puzzle.bottles.map((colorIdx, i) => (
          <IngredientBottle key={i} colorIdx={colorIdx} selected={selected.includes(i)} onClick={() => toggleBottle(i)} />
        ))}
      </div>

      {/* Brew button */}
      <button
        onClick={brew}
        disabled={selected.length !== solutionSize || !!result}
        style={{
          fontFamily: "'Comfortaa',cursive", fontSize: "1.05rem", fontWeight: 700,
          padding: "14px 52px",
          background: selected.length === solutionSize && !result
            ? "linear-gradient(135deg,#AB47BC,#7B1FA2)"
            : "rgba(200,200,200,0.4)",
          color: selected.length === solutionSize && !result ? "#fff" : "#BDBDBD",
          border: "2px solid rgba(255,255,255,0.45)", borderRadius: 50,
          cursor: selected.length === solutionSize && !result ? "pointer" : "not-allowed",
          boxShadow: selected.length === solutionSize && !result ? "0 6px 24px rgba(171,71,188,0.42)" : "none",
          transition: "all 0.25s cubic-bezier(0.34,1.56,0.64,1)",
          transform: selected.length === solutionSize && !result ? "scale(1.04)" : "scale(1)",
          touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 54,
          position: "relative", zIndex: 10,
        }}>
        🧪 Brew!
      </button>

      {/* WIN OVERLAY */}
      {result === "win" && (() => {
        const winStars = failCount === 0 ? 3 : failCount === 1 ? 2 : 1;
        return (
          <div style={{ position: "fixed", inset: 0, background: "linear-gradient(160deg,#EDE7F6f2,#F3E5F5f5)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 500, animation: "fadeUp 0.45s ease", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", userSelect: "none" }}>
            <div style={{ fontSize: "4rem", animation: "popIn 0.5s cubic-bezier(0.34,1.56,0.64,1)" }}>🔮</div>
            <h2 style={{ fontFamily: "'Comfortaa',cursive", color: "#4A148C", fontSize: "2.2rem", fontWeight: 700, letterSpacing: 3, margin: "12px 0 4px" }}>Brewed!</h2>
            <p style={{ color: "#7B5EA7", fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 600, marginBottom: 16 }}>The {PALETTE[puzzle.target].name} potion is ready ✨</p>
            <div style={{ fontSize: "2.6rem", marginBottom: 30 }}>
              {[1, 2, 3].map((st, i) => <span key={st} style={{ display: "inline-block", color: st <= winStars ? "#FFA726" : "#DDD", textShadow: st <= winStars ? "0 0 14px rgba(255,167,38,0.65)" : "none", margin: "0 4px", animation: st <= winStars ? `starPop 0.5s ${i * 0.18}s both` : "none" }}>★</span>)}
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", padding: "0 20px" }}>
              <button onClick={() => loadLevel(level)} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 700, padding: "13px 28px", background: "linear-gradient(135deg,#AB47BCee,#AB47BC)", color: "#fff", border: "2px solid rgba(171,71,188,0.5)", borderRadius: 50, cursor: "pointer", boxShadow: "0 5px 18px rgba(171,71,188,0.38)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 50 }}>Retry</button>
              {level < TOTAL_LEVELS && <button onClick={() => loadLevel(level + 1)} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 700, padding: "13px 28px", background: "linear-gradient(135deg,#66BB6Aee,#43A047)", color: "#fff", border: "2px solid rgba(102,187,106,0.5)", borderRadius: 50, cursor: "pointer", boxShadow: "0 5px 18px rgba(102,187,106,0.38)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 50 }}>Next →</button>}
              {level >= TOTAL_LEVELS && <div style={{ fontFamily: "'Comfortaa',cursive", color: "#4A148C", fontSize: "1rem", fontWeight: 700, padding: "10px 0" }}>🎉 All brews complete!</div>}
              <button onClick={onBack} style={{ fontFamily: "'Comfortaa',cursive", fontSize: "0.95rem", fontWeight: 700, padding: "13px 28px", background: "rgba(255,255,255,0.55)", color: "#7B5EA7", border: "1.5px solid rgba(171,71,188,0.3)", borderRadius: 50, cursor: "pointer", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", minHeight: 50 }}>Home</button>
            </div>
          </div>
        );
      })()}

      {/* Level select grid (shown when all levels done or as progress view) */}
      <div style={{ marginTop: 18, display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", maxWidth: 440, position: "relative", zIndex: 10 }}>
        {Array.from({ length: TOTAL_LEVELS }, (_, i) => {
          const lvl = i + 1;
          const stars = progress[lvl] || 0;
          const isCur = lvl === level;
          return (
            <button key={lvl} onClick={() => { snd(playClick); loadLevel(lvl); }} style={{ width: 42, height: 42, borderRadius: 10, background: isCur ? "linear-gradient(135deg,#AB47BC,#7B1FA2)" : stars > 0 ? "rgba(255,255,255,0.70)" : "rgba(255,255,255,0.28)", border: `1.5px solid ${isCur ? "rgba(171,71,188,0.7)" : stars > 0 ? "rgba(171,71,188,0.35)" : "rgba(255,255,255,0.45)"}`, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)", transition: "all 0.2s" }}>
              <div style={{ fontSize: "0.72rem", fontWeight: 700, color: isCur ? "#fff" : stars > 0 ? "#4A148C" : "#B0A0C0", fontFamily: "'Comfortaa',cursive" }}>{lvl}</div>
              <div style={{ fontSize: "0.52rem" }}>{stars > 0 ? "⭐".repeat(Math.min(stars, 3)) : ""}</div>
            </button>
          );
        })}
      </div>

      {/* Global CSS for this component */}
      <style>{`
        @keyframes blendWave {
          0%, 100% { transform: scaleX(1); }
          50%       { transform: scaleX(0.95); }
        }
        @keyframes vialFill {
          from { height: 65%; }
          to   { height: 100%; }
        }
        @keyframes vialSmoke {
          0%   { opacity: 1; }
          50%  { opacity: 0.6; transform: scaleX(1.05); }
          100% { opacity: 0.3; }
        }
        @keyframes pFall {
          0%   { transform: translateY(-30px) rotate(0deg); opacity: 0; }
          8%   { opacity: 0.5; }
          92%  { opacity: 0.2; }
          100% { transform: translateY(100vh) rotate(390deg); opacity: 0; }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes popIn {
          from { transform: scale(0.4); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
        @keyframes starPop {
          0%   { transform: scale(0) rotate(-28deg); opacity: 0; }
          60%  { transform: scale(1.38) rotate(6deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes confettiFall {
          0%   { transform: translateY(0) rotate(0deg) scaleX(1); opacity: 1; }
          60%  { opacity: 1; }
          100% { transform: translateY(105vh) rotate(720deg) scaleX(0.5); opacity: 0; }
        }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  );
}
