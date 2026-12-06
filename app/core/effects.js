// app/core/effects.js — v1.0.0 Stardust Particle Hourglass, Topbar & Global Background Particles, Fullscreen Countdown Overlays

const START_MS = new Date("2026-11-23T00:00:00").getTime();
const TARGET_MS = new Date("2027-12-18T08:30:00").getTime();
const TOP_CD_PREF_KEY = "kaoyan28_top_cd_v122";
const PARTICLES_KEY = "kaoyan28_particles_off";

export const CD_MODES = ["dhms", "hms", "seconds"];
export const CD_MODE_LABELS = { dhms: "天:时:分:秒", hms: "时:分:秒", seconds: "纯总秒数" };

const PALETTES = {
  blue: {
    stroke: "rgba(56, 189, 248, 0.50)",
    fill: "rgba(14, 165, 233, 0.035)",
    glow1: "rgba(14, 165, 233, ",
    glow2: "rgba(29, 78, 216, ",
    waist1: "rgba(56, 189, 248, ",
    waist2: "rgba(14, 165, 233, ",
    color(d) {
      if (d < 0.25) { const t = d / 0.25; return `rgb(${Math.round(72 - t * 42)},${Math.round(185 - t * 50)},${Math.round(235 - t * 20)})`; }
      if (d < 0.65) { const t2 = (d - 0.25) / 0.4; return `rgb(${Math.round(30 - t2 * 14)},${Math.round(135 - t2 * 65)},${Math.round(215 - t2 * 35)})`; }
      const t3 = Math.min(1, (d - 0.65) / 0.35);
      return `rgb(${Math.round(16 + t3 * 6)},${Math.round(70 - t3 * 36)},${Math.round(180 - t3 * 65)})`;
    }
  },
  amber: {
    stroke: "rgba(245, 158, 11, 0.52)",
    fill: "rgba(217, 119, 6, 0.035)",
    glow1: "rgba(245, 158, 11, ",
    glow2: "rgba(180, 83, 9, ",
    waist1: "rgba(251, 191, 36, ",
    waist2: "rgba(217, 119, 6, ",
    color(d) {
      if (d < 0.25) { const t = d / 0.25; return `rgb(${Math.round(238 - t * 18)},${Math.round(182 - t * 42)},${Math.round(78 - t * 44)})`; }
      if (d < 0.65) { const t2 = (d - 0.25) / 0.4; return `rgb(${Math.round(220 - t2 * 45)},${Math.round(140 - t2 * 62)},${Math.round(34 - t2 * 16)})`; }
      const t3 = Math.min(1, (d - 0.65) / 0.35);
      return `rgb(${Math.round(175 - t3 * 65)},${Math.round(78 - t3 * 42)},${Math.round(18 - t3 * 8)})`;
    }
  }
};

let particlesOff = false;
try { particlesOff = localStorage.getItem(PARTICLES_KEY) === "1"; } catch {}

const activeInstances = [];
const fsBgEngines = [];
let topbarEng = null;
let globalSkyEng = null;
let animStarted = false;
let lastAnimMs = 0;

const hgObserver = typeof IntersectionObserver === "function"
  ? new IntersectionObserver((entries) => {
      for (const ent of entries) {
        const hit = activeInstances.find((x) => x.wrap === ent.target);
        if (hit) hit.inView = ent.isIntersecting;
      }
    }, { rootMargin: "80px 0px" })
  : null;

function isDarkMode() {
  return document.documentElement.classList.contains("dark") || document.documentElement.classList.contains("dark-mode");
}

function pad2(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

class StardustHourglassEngine {
  constructor(canvas, w, h, tier = "med") {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = w;
    this.h = h;
    this.tier = tier;
    const dpr = tier === "mini" ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    this.ctx.scale(dpr, dpr);

    this.cx = w * 0.5;
    this.topY = h * 0.06;
    this.midY = h * 0.5;
    this.botY = h * 0.94;
    this.halfW = w * 0.45;
    this.isMini = tier === "mini";
    this.isHero = tier === "hero";

    const topN = this.isHero ? 110 : (this.isMini ? 14 : 30);
    const botN = this.isHero ? 260 : (this.isMini ? 24 : 66);
    const floatN = this.isHero ? 55 : (this.isMini ? 8 : 18);

    this.topPts = Array.from({ length: topN }, () => ({
      u: Math.random(), v: Math.random(), ang: Math.random() * Math.PI * 2,
      drift: (Math.random() - 0.5) * 0.45,
      r: (this.isMini ? 0.34 : (this.isHero ? 0.44 : 0.38)) + Math.random() * (this.isHero ? 0.56 : 0.38),
      ph: Math.random() * Math.PI * 2, twkSpd: 1.8 + Math.random() * 2.5
    }));
    this.botPts = Array.from({ length: botN }, () => ({
      u: Math.random(), v: Math.random(), ang: Math.random() * Math.PI * 2,
      drift: (Math.random() - 0.5) * 0.3,
      r: (this.isMini ? 0.34 : (this.isHero ? 0.44 : 0.38)) + Math.random() * (this.isHero ? 0.58 : 0.4),
      ph: Math.random() * Math.PI * 2, twkSpd: 1.6 + Math.random() * 2.3
    }));
    this.floaters = Array.from({ length: floatN }, () => this._resetFloater({}, true));

    this.prog = 0.28;
    this.flowing = true;
    this.theme = "blue";
  }

  _resetFloater(p, rnd) {
    p.t = rnd ? Math.random() : 0;
    p.targetXNorm = (Math.random() * 2 - 1) * (0.2 + Math.random() * 0.78);
    p.swayAmp = (this.isMini ? 1.4 : (this.isHero ? 7 : 2.8)) * (0.4 + Math.random() * 0.9);
    p.swayFreq = 1.5 + Math.random() * 2.4;
    p.swayPhase = Math.random() * Math.PI * 2;
    p.spd = 0.14 + Math.random() * 0.22;
    p.r = (this.isMini ? 0.32 : (this.isHero ? 0.42 : 0.36)) + Math.random() * (this.isHero ? 0.52 : 0.36);
    p.twkPh = Math.random() * Math.PI * 2;
    return p;
  }

  _glassHalfW(y) {
    const minW = this.isMini ? 1.4 : (this.isHero ? 4 : 2.1);
    if (y <= this.midY) {
      const t = Math.max(0, Math.min(1, (this.midY - y) / (this.midY - this.topY)));
      return Math.max(minW, this.halfW * Math.pow(t, 0.72));
    }
    const t2 = Math.max(0, Math.min(1, (y - this.midY) / (this.botY - this.midY)));
    return Math.max(minW, this.halfW * Math.pow(t2, 0.72));
  }

  _traceGlassPath() {
    const { ctx, cx, topY, midY, botY, halfW, isMini, isHero } = this;
    const rC = isMini ? 2 : (isHero ? 6 : 3.2);
    const neck = isMini ? 1.5 : (isHero ? 3.8 : 2.1);
    ctx.beginPath();
    ctx.moveTo(cx - halfW, topY + rC);
    ctx.quadraticCurveTo(cx - halfW, topY, cx - halfW + rC, topY);
    ctx.lineTo(cx + halfW - rC, topY);
    ctx.quadraticCurveTo(cx + halfW, topY, cx + halfW, topY + rC);
    ctx.bezierCurveTo(cx + halfW, midY - (midY - topY) * 0.25, cx + neck + 1, midY - 3, cx + neck, midY);
    ctx.bezierCurveTo(cx + neck + 1, midY + 3, cx + halfW, midY + (botY - midY) * 0.25, cx + halfW, botY - rC);
    ctx.quadraticCurveTo(cx + halfW, botY, cx + halfW - rC, botY);
    ctx.lineTo(cx - halfW + rC, botY);
    ctx.quadraticCurveTo(cx - halfW, botY, cx - halfW, botY - rC);
    ctx.bezierCurveTo(cx - halfW, midY + (botY - midY) * 0.25, cx - neck - 1, midY + 3, cx - neck, midY);
    ctx.bezierCurveTo(cx - neck - 1, midY - 3, cx - halfW, midY - (midY - topY) * 0.25, cx - halfW, topY + rC);
    ctx.closePath();
  }

  draw(tSec) {
    const { ctx, w, h, cx, topY, midY, botY, halfW, isMini, isHero } = this;
    const prog = this.prog;
    const remain = Math.max(0, Math.min(1, 1 - prog));
    const flowing = this.flowing;
    const pal = this.theme === "amber" ? PALETTES.amber : PALETTES.blue;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    this._traceGlassPath();
    ctx.fillStyle = pal.fill;
    ctx.fill();
    ctx.lineWidth = isMini ? 0.85 : (isHero ? 1.35 : 1.05);
    ctx.strokeStyle = pal.stroke;
    ctx.stroke();

    ctx.clip();
    ctx.globalCompositeOperation = "source-over";

    // Top chamber
    const activeTopCount = Math.floor(this.topPts.length * Math.pow(remain, 1.35));
    const topSurfaceY = topY + (midY - topY - 2) * prog;
    if (activeTopCount > 0) {
      const topDim = Math.min(1, remain * 2.2);
      for (let i = 0; i < activeTopCount; i++) {
        const tp = this.topPts[i];
        const py = topSurfaceY + (midY - 1.5 - topSurfaceY) * Math.pow(tp.v, 0.78);
        const hw = Math.max(1, this._glassHalfW(py) - 1.5);
        const px = cx + Math.cos(tp.ang + (flowing ? tSec * tp.drift : 0)) * hw * Math.sqrt(tp.u);
        const dn = Math.min(1, (midY - py) / Math.max(1, midY - topY));
        const twk = 0.35 + 0.65 * Math.sin(tSec * tp.twkSpd + tp.ph);
        ctx.globalAlpha = Math.max(0.05, (0.68 - dn * 0.26) * twk * topDim);
        ctx.fillStyle = pal.color(Math.min(1, dn + (1 - remain) * 0.35));
        const d1 = tp.r * 2;
        ctx.fillRect(px - tp.r, py - tp.r, d1, d1);
      }
    }

    // Bottom chamber
    const activeBotCount = Math.floor(this.botPts.length * Math.pow(prog, 0.82));
    const botSurfaceY = botY - (botY - midY - 3) * prog;
    if (activeBotCount > 0) {
      const gCenterY = (botSurfaceY + botY) * 0.54;
      const gRad = Math.max(8, (botY - botSurfaceY) * 0.85 + halfW * 0.45);
      const gBot = ctx.createRadialGradient(cx, gCenterY, 1, cx, gCenterY, gRad);
      gBot.addColorStop(0, `${pal.glow1}${(0.09 * Math.min(1, prog * 1.4)).toFixed(3)})`);
      gBot.addColorStop(0.55, `${pal.glow2}${(0.07 * Math.min(1, prog * 1.4)).toFixed(3)})`);
      gBot.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = gBot;
      ctx.fillRect(cx - halfW, botSurfaceY - 10, halfW * 2, botY - botSurfaceY + 12);

      for (let j = 0; j < activeBotCount; j++) {
        const bp = this.botPts[j];
        const xNorm = Math.cos(bp.ang + (flowing ? tSec * bp.drift : 0)) * Math.sqrt(bp.u);
        const moundLift = (1 - Math.abs(xNorm)) * (isMini ? 2 : (isHero ? 12 : 4)) * Math.min(1, prog * 1.6);
        const topOfPile = botSurfaceY - moundLift;
        let py2 = topOfPile + (botY - 1 - topOfPile) * Math.pow(bp.v, 0.65);
        if (py2 < midY + 2.5) py2 = midY + 2.5;
        const hw2 = Math.max(1, this._glassHalfW(py2) - 1.2);
        const px2 = cx + xNorm * hw2;
        const depthInPile = Math.max(0, Math.min(1, (py2 - topOfPile) / Math.max(6, botY - topOfPile)));
        const twk2 = 0.45 + 0.55 * Math.sin(tSec * bp.twkSpd + bp.ph);
        ctx.globalAlpha = Math.max(0.1, (0.64 - depthInPile * 0.26) * twk2);
        ctx.fillStyle = pal.color(0.16 + depthInPile * 0.78);
        const d2 = bp.r * 2;
        ctx.fillRect(px2 - bp.r, py2 - bp.r, d2, d2);
      }
    }

    // Falling floating stardust stream
    const activeFloatCount = (!flowing || remain <= 0.005) ? 0 : Math.max(2, Math.floor(this.floaters.length * Math.pow(remain, 0.95)));
    const landY = Math.max(midY + 4, botSurfaceY - (isMini ? 1.5 : (isHero ? 7 : 3)) * Math.min(1, prog * 1.6));
    if (activeFloatCount > 0) {
      const floatDim = Math.min(1, 0.25 + remain * 1.6);
      for (let k = 0; k < activeFloatCount; k++) {
        const fl = this.floaters[k];
        fl.t += fl.spd * 0.026;
        if (fl.t >= 1) this._resetFloater(fl, false);
        const fy = midY + fl.t * (landY - midY);
        const availW = Math.max(1.2, this._glassHalfW(fy) - 1.5);
        const spreadFactor = Math.pow(fl.t, 0.48);
        const sway = Math.sin(tSec * fl.swayFreq + fl.swayPhase) * fl.swayAmp * spreadFactor;
        let fx = cx + fl.targetXNorm * availW * spreadFactor + sway;
        const maxX = this._glassHalfW(fy) - 1.2;
        if (fx < cx - maxX) fx = cx - maxX;
        if (fx > cx + maxX) fx = cx + maxX;
        const twkF = 0.42 + 0.58 * Math.sin(tSec * 4.2 + fl.twkPh);
        const fade = Math.min(1, fl.t * 4.5) * Math.min(1, (1 - fl.t) * 3.5);
        ctx.globalAlpha = Math.max(0.05, fade * twkF * 0.68 * floatDim);
        ctx.fillStyle = pal.color(Math.min(1, fl.t * 0.92 + (1 - remain) * 0.25));
        const d3 = fl.r * 2;
        ctx.fillRect(fx - fl.r, fy - fl.r, d3, d3);
      }
    }

    // Waist glow
    const waistStrength = flowing ? Math.pow(remain, 1.4) : 0;
    if (waistStrength > 0.02) {
      const pulse = 1 + 0.08 * Math.sin(tSec * 2.8);
      const coreR = (isMini ? 2 : (isHero ? 5 : 3)) * pulse * (0.4 + 0.6 * waistStrength);
      const cg = ctx.createRadialGradient(cx, midY, 0, cx, midY, coreR);
      cg.addColorStop(0, `${pal.waist1}${(0.26 * waistStrength).toFixed(3)})`);
      cg.addColorStop(0.5, `${pal.waist2}${(0.12 * waistStrength).toFixed(3)})`);
      cg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, midY, coreR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function startAnimLoop() {
  if (animStarted) return;
  animStarted = true;
  function step(ms) {
    requestAnimationFrame(step);
    if (document.hidden || particlesOff) return;
    if (ms - lastAnimMs < 42) return; // ~24fps silky & battery friendly
    lastAnimMs = ms;
    const tSec = ms / 1000;
    if (topbarEng) topbarEng.draw(tSec);
    if (globalSkyEng) globalSkyEng.draw(tSec);
    for (const bg of fsBgEngines) bg.draw(tSec);
    for (let i = activeInstances.length - 1; i >= 0; i--) {
      const item = activeInstances[i];
      if (!item.wrap || !item.wrap.isConnected) {
        if (hgObserver && item.wrap) hgObserver.unobserve(item.wrap);
        activeInstances.splice(i, 1);
        continue;
      }
      if (!item.inView) continue;
      item.eng.draw(tSec);
    }
  }
  requestAnimationFrame(step);
}

export function createHourglass(pxW, pxH, tier = "med") {
  startAnimLoop();
  const wrap = document.createElement("span");
  wrap.className = `hg-wrap${tier === "mini" ? " hg-mini" : (tier === "hero" ? " hg-hero" : "")}`;
  wrap.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  wrap.appendChild(canvas);
  const eng = new StardustHourglassEngine(canvas, pxW, pxH, tier);
  wrap._hgEngine = eng;
  activeInstances.push({ wrap, eng, inView: true });
  if (hgObserver) hgObserver.observe(wrap);
  eng.draw(performance.now() / 1000);
  return wrap;
}

export function setHourglassState(wrap, progress, flowing, theme = "blue") {
  if (!wrap || !wrap._hgEngine) return;
  wrap._hgEngine.prog = Math.max(0, Math.min(1, Number(progress) || 0));
  wrap._hgEngine.flowing = Boolean(flowing);
  const th = theme === "amber" ? "amber" : "blue";
  wrap._hgEngine.theme = th;
  wrap.classList.toggle("is-amber", th === "amber");
  if (particlesOff) wrap._hgEngine.draw(performance.now() / 1000);
}

export function mountTopbarParticles(headerEl) {
  startAnimLoop();
  if (!headerEl || document.getElementById("topbarParticlesCanvas")) return;
  const canvas = document.createElement("canvas");
  canvas.id = "topbarParticlesCanvas";
  canvas.className = "topbar-particles-canvas";
  canvas.setAttribute("aria-hidden", "true");
  headerEl.insertBefore(canvas, headerEl.firstChild);
  const ctx = canvas.getContext("2d");
  let W = 1000, H = 56;
  const pts = [];

  function resize() {
    const r = headerEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = Math.max(300, Math.round(r.width));
    H = Math.max(44, Math.round(r.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = W < 640 ? 48 : 80;
    while (pts.length < want) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.08 + Math.random() * 0.24;
      pts.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd * 0.55,
        r: 0.5 + Math.random() * 1.05, ph: Math.random() * Math.PI * 2,
        twk: 1.2 + Math.random() * 2.4, sway: 0.4 + Math.random() * 1.1, tone: Math.random()
      });
    }
    if (pts.length > want) pts.length = want;
  }

  resize();
  window.addEventListener("resize", resize);
  topbarEng = {
    draw(t) {
      if (headerEl.offsetParent === null) return;
      const dark = isDarkMode();
      ctx.clearRect(0, 0, W, H);
      for (const p of pts) {
        p.x += (p.vx + Math.sin(t * p.sway + p.ph) * 0.06) * 2.2;
        p.y += (p.vy + Math.cos(t * p.sway * 0.8 + p.ph) * 0.05) * 2.2;
        if (p.x < -4) p.x = W + 4;
        if (p.x > W + 4) p.x = -4;
        if (p.y < -4) p.y = H + 4;
        if (p.y > H + 4) p.y = -4;
        ctx.globalAlpha = 0.22 + 0.54 * (0.5 + 0.5 * Math.sin(t * p.twk + p.ph));
        if (dark) {
          ctx.fillStyle = p.tone < 0.33 ? "rgb(125,211,252)" : (p.tone < 0.7 ? "rgb(56,189,248)" : "rgb(37,99,235)");
        } else {
          ctx.fillStyle = p.tone < 0.35 ? "rgb(254,243,199)" : (p.tone < 0.72 ? "rgb(252,211,77)" : "rgb(245,158,11)");
        }
        const pd = p.r * 2;
        ctx.fillRect(p.x - p.r, p.y - p.r, pd, pd);
      }
    }
  };
  topbarEng.draw(performance.now() / 1000);
}

const PAGE_PARTICLE_THEMES = {
  today:      { light: ["rgb(217,119,6)", "rgb(245,158,11)", "rgb(180,83,9)"],     dark: ["rgb(254,243,199)", "rgb(251,191,36)", "rgb(245,158,11)"], halo: "rgba(245,158,11,", glow: "rgba(251,191,36," },
  math:       { light: ["rgb(37,99,235)", "rgb(14,165,233)", "rgb(3,105,161)"],    dark: ["rgb(224,242,254)", "rgb(96,165,250)", "rgb(56,189,248)"], halo: "rgba(56,189,248,", glow: "rgba(37,99,235," },
  signal:     { light: ["rgb(13,148,136)", "rgb(20,184,166)", "rgb(8,145,178)"],   dark: ["rgb(204,251,241)", "rgb(45,212,191)", "rgb(34,211,238)"], halo: "rgba(45,212,191,", glow: "rgba(8,145,178," },
  english:    { light: ["rgb(202,138,4)", "rgb(234,179,8)", "rgb(217,119,6)"],     dark: ["rgb(254,249,195)", "rgb(250,204,21)", "rgb(245,158,11)"], halo: "rgba(234,179,8,",  glow: "rgba(245,158,11," },
  politics:   { light: ["rgb(124,58,237)", "rgb(168,85,247)", "rgb(109,40,217)"],  dark: ["rgb(243,232,255)", "rgb(192,132,252)", "rgb(167,139,250)"], halo: "rgba(168,85,247,", glow: "rgba(124,58,237," },
  vocab:      { light: ["rgb(79,70,229)", "rgb(99,102,241)", "rgb(124,58,237)"],   dark: ["rgb(224,231,255)", "rgb(129,140,248)", "rgb(167,139,250)"], halo: "rgba(99,102,241,", glow: "rgba(79,70,229," },
  practice:   { light: ["rgb(5,150,105)", "rgb(16,185,129)", "rgb(13,148,136)"],   dark: ["rgb(209,250,229)", "rgb(52,211,153)", "rgb(45,212,191)"], halo: "rgba(16,185,129,", glow: "rgba(5,150,105," },
  exams:      { light: ["rgb(234,88,12)", "rgb(249,115,22)", "rgb(225,29,72)"],    dark: ["rgb(255,237,213)", "rgb(251,146,60)", "rgb(251,113,133)"], halo: "rgba(249,115,22,", glow: "rgba(244,63,94," },
  "ext-exams":{ light: ["rgb(67,56,202)", "rgb(99,102,241)", "rgb(37,99,235)"],    dark: ["rgb(224,231,255)", "rgb(129,140,248)", "rgb(96,165,250)"], halo: "rgba(99,102,241,", glow: "rgba(59,130,246," },
  timer:      { light: ["rgb(180,83,9)", "rgb(217,119,6)", "rgb(245,158,11)"],     dark: ["rgb(254,243,199)", "rgb(251,191,36)", "rgb(245,158,11)"], halo: "rgba(245,158,11,", glow: "rgba(217,119,6," },
  resources:  { light: ["rgb(15,118,110)", "rgb(6,182,212)", "rgb(20,184,166)"],   dark: ["rgb(207,250,254)", "rgb(34,211,238)", "rgb(45,212,191)"], halo: "rgba(6,182,212,",  glow: "rgba(13,148,136," },
  calendar:   { light: ["rgb(2,132,199)", "rgb(56,189,248)", "rgb(37,99,235)"],    dark: ["rgb(224,242,254)", "rgb(56,189,248)", "rgb(96,165,250)"], halo: "rgba(56,189,248,", glow: "rgba(2,132,199," },
  retest:     { light: ["rgb(29,78,216)", "rgb(59,130,246)", "rgb(79,70,229)"],    dark: ["rgb(219,234,254)", "rgb(96,165,250)", "rgb(129,140,248)"], halo: "rgba(59,130,246,", glow: "rgba(79,70,229," },
  notes:      { light: ["rgb(219,39,119)", "rgb(244,114,182)", "rgb(236,72,153)"], dark: ["rgb(252,231,243)", "rgb(244,114,182)", "rgb(244,63,94)"], halo: "rgba(244,114,182,", glow: "rgba(236,72,153," },
  plotter:    { light: ["rgb(2,132,199)", "rgb(14,165,233)", "rgb(71,85,105)"],    dark: ["rgb(224,242,254)", "rgb(56,189,248)", "rgb(148,163,184)"], halo: "rgba(14,165,233,", glow: "rgba(2,132,199," }
};

export function mountGlobalParticles() {
  startAnimLoop();
  if (document.getElementById("globalParticlesCanvas")) return;
  const canvas = document.createElement("canvas");
  canvas.id = "globalParticlesCanvas";
  canvas.className = "global-particles-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(canvas, document.body.firstChild);
  const ctx = canvas.getContext("2d");
  let W = window.innerWidth || 1440, H = window.innerHeight || 900;
  const pts = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = Math.max(320, window.innerWidth || 1440);
    H = Math.max(320, window.innerHeight || 900);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lowPerf = (navigator.hardwareConcurrency || 8) <= 4;
    const want = Math.round((W < 640 ? 140 : 260) * (lowPerf ? 0.55 : 1));
    while (pts.length < want) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.04 + Math.random() * 0.2;
      const soft = Math.random() > 0.76;
      const spark = !soft && Math.random() < 0.11;
      const x = Math.random();
      const edge = W < 640 ? 18 : 28;
      pts.push({
        x: spark && Math.random() < 0.55 ? (x < 0.5 ? x * 2 * edge : W - (1 - x) * 2 * edge) : x * W, y: Math.random() * H,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: soft ? (2.3 + Math.random() * 1.7) : spark ? (1.5 + Math.random() * 0.8) : (0.95 + Math.random() * 1.35),
        ph: Math.random() * Math.PI * 2,
        fadeSpd: 0.28 + Math.random() * 0.85,
        sway: 0.22 + Math.random() * 0.65,
        swayAmp: 0.05 + Math.random() * 0.14,
        tone: Math.random(),
        soft,
        spark
      });
    }
    if (pts.length > want) pts.length = want;
  }

  resize();
  window.addEventListener("resize", resize);
  globalSkyEng = {
    draw(t) {
      const fs1 = document.getElementById("examCdFsOverlay");
      const fs2 = document.getElementById("timerFsOverlay");
      if ((fs1 && !fs1.classList.contains("hidden")) || (fs2 && !fs2.classList.contains("hidden"))) return;

      const dark = isDarkMode();
      const sub = document.body.getAttribute("data-subject-theme") || "";
      const route = document.body.getAttribute("data-route-theme") || "today";
      const pal = PAGE_PARTICLE_THEMES[sub || route] || PAGE_PARTICLE_THEMES.today;
      const cols = dark ? pal.dark : pal.light;

      ctx.clearRect(0, 0, W, H);

      // 与全屏沙漏背景同款呼吸星云光晕（随页面自动换色）
      const cx = W * 0.54, cy = H * 0.34;
      const rad = Math.min(W, H) * 0.62;
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      halo.addColorStop(0, `${pal.halo}${dark ? "0.23)" : "0.16)"}`);
      halo.addColorStop(0.5, `${pal.glow}${dark ? "0.10)" : "0.065)"}`);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      // 与全屏沙漏背景同款圆润呼吸星尘粒子 + 柔光浮尘
      for (const p of pts) {
        p.x += (p.vx + Math.sin(t * p.sway + p.ph) * p.swayAmp) * 1.45;
        p.y += (p.vy + Math.cos(t * p.sway * 0.75 + p.ph) * p.swayAmp) * 1.45;
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;
        if (p.y < -10) p.y = H + 10;
        if (p.y > H + 10) p.y = -10;

        const wave = 0.5 + 0.5 * Math.sin(t * p.fadeSpd + p.ph);
        const fade = 0.32 + 0.68 * Math.pow(wave, 1.2);

        if (p.soft) {
          const gr = p.r * 2.7;
          const dg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
          const aSoft = (dark ? 0.66 : 0.58) * fade;
          dg.addColorStop(0, `${pal.halo}${aSoft.toFixed(3)})`);
          dg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, gr, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const color = p.tone < 0.34 ? cols[0] : (p.tone < 0.70 ? cols[1] : cols[2]);
          if (p.spark) {
            const flare = p.r * 2.8;
            ctx.globalAlpha = 0.44 * fade;
            ctx.fillStyle = color;
            ctx.fillRect(p.x - flare, p.y - 0.45, flare * 2, 0.9);
            ctx.fillRect(p.x - 0.45, p.y - flare, 0.9, flare * 2);
          }
          ctx.globalAlpha = (p.spark ? 1 : dark ? 0.96 : 0.90) * fade;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  };
  globalSkyEng.draw(performance.now() / 1000);
}

export function mountFsBgParticles(ov) {
  startAnimLoop();
  if (!ov || ov._fsBgMounted) return;
  ov._fsBgMounted = true;
  const canvas = document.createElement("canvas");
  canvas.className = "fs-particles-canvas";
  canvas.setAttribute("aria-hidden", "true");
  ov.insertBefore(canvas, ov.firstChild);
  const ctx = canvas.getContext("2d");
  let W = window.innerWidth || 1280, H = window.innerHeight || 720;
  const pts = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = Math.max(320, window.innerWidth || 1280);
    H = Math.max(320, window.innerHeight || 720);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lowPerf = (navigator.hardwareConcurrency || 8) <= 4;
    const want = Math.round((W < 640 ? 140 : 260) * (lowPerf ? 0.55 : 1));
    while (pts.length < want) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.04 + Math.random() * 0.2;
      const soft = Math.random() > 0.78;
      pts.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: soft ? (1.3 + Math.random() * 1.1) : (0.4 + Math.random() * 0.95),
        ph: Math.random() * Math.PI * 2, fadeSpd: 0.28 + Math.random() * 0.85,
        sway: 0.22 + Math.random() * 0.65, swayAmp: 0.05 + Math.random() * 0.14,
        tone: Math.random(), soft
      });
    }
    if (pts.length > want) pts.length = want;
  }

  resize();
  window.addEventListener("resize", resize);
  fsBgEngines.push({
    ov,
    draw(t) {
      if (!ov.isConnected || ov.classList.contains("hidden")) return;
      const isAmber = ov.classList.contains("is-hg-amber");
      const isPaper = ov.classList.contains("is-paper");
      const pal = isAmber ? PALETTES.amber : PALETTES.blue;
      ctx.clearRect(0, 0, W, H);
      if (ov.dataset.particlesOff === "1") return;

      if (!isPaper) {
        const g1 = ctx.createRadialGradient(W * 0.22, H * 0.20, 0, W * 0.22, H * 0.20, Math.max(W, H) * 0.62);
        g1.addColorStop(0, isAmber ? "rgba(180,83,9,0.16)" : "rgba(30,64,175,0.20)");
        g1.addColorStop(0.5, isAmber ? "rgba(120,53,15,0.06)" : "rgba(14,116,144,0.07)");
        g1.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, W, H);
      }

      const cx = W * 0.5, cy = H * 0.38;
      const rad = Math.min(W, H) * 0.60;
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      halo.addColorStop(0, `${pal.glow1}${isPaper ? "0.14)" : "0.22)"}`);
      halo.addColorStop(0.48, `${pal.glow2}${isPaper ? "0.05)" : "0.10)"}`);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      for (const p of pts) {
        p.x += (p.vx + Math.sin(t * p.sway + p.ph) * p.swayAmp) * 1.45;
        p.y += (p.vy + Math.cos(t * p.sway * 0.75 + p.ph) * p.swayAmp) * 1.45;
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;
        if (p.y < -10) p.y = H + 10;
        if (p.y > H + 10) p.y = -10;

        const wave = 0.5 + 0.5 * Math.sin(t * p.fadeSpd + p.ph);
        const fade = Math.pow(wave, 1.85);
        if (fade < 0.02) continue;

        let col;
        if (isAmber) {
          col = isPaper
            ? (p.tone < 0.35 ? "rgb(180,83,9)" : (p.tone < 0.72 ? "rgb(217,119,6)" : "rgb(146,64,14)"))
            : (p.tone < 0.32 ? "rgb(254,243,199)" : (p.tone < 0.68 ? "rgb(245,185,72)" : "rgb(217,119,6)"));
        } else {
          col = isPaper
            ? (p.tone < 0.35 ? "rgb(3,105,161)" : (p.tone < 0.72 ? "rgb(14,165,233)" : "rgb(30,64,175)"))
            : (p.tone < 0.32 ? "rgb(224,242,254)" : (p.tone < 0.68 ? "rgb(96,165,250)" : "rgb(56,189,248)"));
        }

        if (p.soft) {
          const gr = p.r * 2.4;
          const dg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
          const aSoft = (isPaper ? 0.24 : 0.42) * fade;
          dg.addColorStop(0, `${pal.waist1}${aSoft.toFixed(3)})`);
          dg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, gr, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = (isPaper ? 0.38 : 0.68) * fade;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  });
}

export function isParticlesOff() {
  return particlesOff;
}

export function applyParticlesState() {
  document.documentElement.classList.toggle("particles-off", particlesOff);
  const badge = document.getElementById("particlesStatusBadge");
  if (badge) {
    badge.textContent = particlesOff ? "省电已关" : "已开启";
    badge.className = particlesOff ? "badge badge-muted" : "badge badge-sky";
  }
}

export function toggleParticles() {
  particlesOff = !particlesOff;
  try { localStorage.setItem(PARTICLES_KEY, particlesOff ? "1" : "0"); } catch {}
  applyParticlesState();
  return !particlesOff;
}

// ---------- Exam Countdown Formatting & Preferences ----------
export function getExamCountdownPref() {
  const pref = { mode: "dhms", fsTheme: "dark" };
  try {
    const saved = JSON.parse(localStorage.getItem(TOP_CD_PREF_KEY) || "null");
    if (saved && typeof saved === "object") {
      if (CD_MODES.includes(saved.mode)) pref.mode = saved.mode;
      if (saved.fsTheme === "dark" || saved.fsTheme === "paper") pref.fsTheme = saved.fsTheme;
    }
  } catch {}
  return pref;
}

export function saveExamCountdownPref(pref) {
  try { localStorage.setItem(TOP_CD_PREF_KEY, JSON.stringify(pref)); } catch {}
}

export function getExamProgress() {
  const now = Date.now();
  const totalSpan = Math.max(1, TARGET_MS - START_MS);
  const prog = Math.max(0.06, Math.min(0.98, (now - START_MS) / totalSpan));
  return { prog, flowing: now < TARGET_MS };
}

export function formatExamCountdownHtml(mode = "dhms") {
  const diffSec = Math.max(0, Math.floor((TARGET_MS - Date.now()) / 1000));
  if (mode === "seconds") return String(diffSec);
  if (mode === "hms") {
    const th = Math.floor(diffSec / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;
    return `${th}<span class="cd-sep">:</span>${pad2(m)}<span class="cd-sep">:</span>${pad2(s)}`;
  }
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${d}<span class="cd-sep">:</span>${pad2(h)}<span class="cd-sep">:</span>${pad2(m)}<span class="cd-sep">:</span>${pad2(s)}`;
}

// ---------- Per-Task Live Countdown Helpers ----------
export function parseTimeRanges(str) {
  const out = [];
  const re = /(\d{1,2}):(\d{2})\s*[-~–—]\s*(\d{1,2}):(\d{2})/g;
  let m;
  while ((m = re.exec(String(str || ""))) !== null) {
    const s = Number(m[1]) * 60 + Number(m[2]);
    const e = Number(m[3]) * 60 + Number(m[4]);
    if (e > s) out.push({ s, e });
  }
  return out;
}

export function getRangeDurationMinutes(str) {
  const ranges = parseTimeRanges(str);
  if (!ranges.length) return 60;
  return Math.max(10, ranges.reduce((acc, r) => acc + (r.e - r.s), 0));
}

export function formatSlotDuration(sec) {
  sec = Math.max(0, Math.floor(sec));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${d > 0 ? `${d}天 ` : ""}${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

export function computeSlotCountdown(ranges, baseDayMs, nowMs = Date.now()) {
  if (!ranges || !ranges.length) return null;
  let chosenIdx = -1;
  for (let i = 0; i < ranges.length; i++) {
    const sMs = baseDayMs + ranges[i].s * 60000;
    const eMs = baseDayMs + ranges[i].e * 60000;
    if (nowMs >= sMs && nowMs < eMs) { chosenIdx = i; break; }
  }
  if (chosenIdx === -1) {
    for (let j = 0; j < ranges.length; j++) {
      if (nowMs < baseDayMs + ranges[j].s * 60000) { chosenIdx = j; break; }
    }
  }
  if (chosenIdx === -1) chosenIdx = ranges.length - 1;

  const seg = ranges[chosenIdx];
  const sMs = baseDayMs + seg.s * 60000;
  const eMs = baseDayMs + seg.e * 60000;
  const tag = ranges.length > 1 ? `时段${chosenIdx + 1} · ` : "";

  if (nowMs < sMs) {
    return { text: `${tag}距开始 ${formatSlotDuration((sMs - nowMs) / 1000)}`, prog: 0.14, flowing: true, state: "upcoming", theme: "blue" };
  }
  if (nowMs >= sMs && nowMs < eMs) {
    const frac = Math.max(0.05, Math.min(0.95, (nowMs - sMs) / Math.max(1, eMs - sMs)));
    return { text: `${tag}距结束 ${formatSlotDuration((eMs - nowMs) / 1000)}`, prog: frac, flowing: true, state: "active", theme: "amber" };
  }
  return { text: `${tag}已结束 ${formatSlotDuration((nowMs - eMs) / 1000)}`, prog: 1, flowing: false, state: "ended", theme: "amber" };
}

// ---------- Fullscreen UX: Wake Lock + 4s Idle Bar Fade + Keyboard Shortcuts (Space/C/T/Esc) ----------
let fsWakeLock = null;
let fsBarIdleTimer = null;
let fsBarHover = false;
let fsUxBound = false;

function getActiveFsOverlay() {
  const t = document.getElementById("timerFsOverlay");
  if (t && !t.classList.contains("hidden")) return t;
  const h = document.getElementById("examCdFsOverlay");
  if (h && !h.classList.contains("hidden")) return h;
  return null;
}

function acquireWakeLock() {
  if (!("wakeLock" in navigator) || !navigator.wakeLock || fsWakeLock) return;
  navigator.wakeLock.request("screen").then((s) => {
    fsWakeLock = s;
    s.addEventListener("release", () => { fsWakeLock = null; });
  }).catch(() => {});
}

function releaseWakeLock() {
  if (!fsWakeLock) return;
  const s = fsWakeLock;
  fsWakeLock = null;
  try { s.release().catch(() => {}); } catch {}
}

function wakeFsBar() {
  const ov = getActiveFsOverlay();
  if (fsBarIdleTimer) { clearTimeout(fsBarIdleTimer); fsBarIdleTimer = null; }
  if (!ov) return;
  const bar = ov.querySelector(".fs-cd-bar");
  if (!bar) return;
  bar.classList.remove("is-idle");
  if (fsBarHover) return;
  fsBarIdleTimer = setTimeout(() => {
    if (!fsBarHover && getActiveFsOverlay() === ov) bar.classList.add("is-idle");
  }, 4000);
}

function bindGlobalFsUx() {
  if (fsUxBound) return;
  fsUxBound = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && getActiveFsOverlay()) {
      acquireWakeLock();
      wakeFsBar();
    }
  });
  document.addEventListener("keydown", (e) => {
    const ov = getActiveFsOverlay();
    if (!ov) return;
    const tag = (e.target?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const isTimer = ov.id === "timerFsOverlay";
    const k = (e.key || "").toLowerCase();
    if (e.code === "Space" || k === " ") {
      e.preventDefault();
      ov.querySelector(isTimer ? "#timerFsToggleBtn" : "#examFsModeBtn")?.click();
      wakeFsBar();
    } else if (k === "c") {
      e.preventDefault();
      ov.querySelector(isTimer ? "#timerFsHgBtn" : "#examFsHgBtn")?.click();
      wakeFsBar();
    } else if (k === "t") {
      e.preventDefault();
      ov.querySelector(isTimer ? "#timerFsThemeBtn" : "#examFsThemeBtn")?.click();
      wakeFsBar();
    } else if (e.key !== "Escape") {
      wakeFsBar();
    }
  });
}

function attachFsOverlayUx(ov) {
  bindGlobalFsUx();
  if (ov._uxBound) return;
  ov._uxBound = true;
  const bar = ov.querySelector(".fs-cd-bar");
  if (bar) {
    bar.addEventListener("mouseenter", () => { fsBarHover = true; wakeFsBar(); });
    bar.addEventListener("mouseleave", () => { fsBarHover = false; wakeFsBar(); });
  }
  ["mousemove", "pointerdown", "touchstart"].forEach((ev) => {
    ov.addEventListener(ev, wakeFsBar, { passive: true });
  });
}

// ---------- Fullscreen Exam Countdown Overlay ----------
let examFsTimer = null;
export function openExamCountdownFullscreen(onModeSync) {
  let ov = document.getElementById("examCdFsOverlay");

  if (!ov) {
    ov = document.createElement("div");
    ov.id = "examCdFsOverlay";
    ov.className = "fs-cd-overlay hidden";
    ov.innerHTML = `
      <div class="fs-cd-clock"><span id="examFsDate" class="fs-cd-clock-date"></span><span id="examFsTime" class="fs-cd-clock-time"></span></div>
      <div id="examFsHgMount" class="fs-hg-mount"></div>
      <div id="examFsDigits" class="fs-cd-digits">000:00:00:00</div>
      <div class="fs-cd-bar">
        <button type="button" id="examFsModeBtn" class="fs-cd-btn" title="切换显示模式 (空格)"></button>
        <button type="button" id="examFsHgBtn" class="fs-cd-btn" title="切换蓝/金沙漏 (C)"></button>
        <button type="button" id="examFsThemeBtn" class="fs-cd-btn" title="切换极简黑/护眼白 (T)"></button>
        <button type="button" id="examFsCloseBtn" class="fs-cd-btn" title="退出全屏 (Esc)">退出</button>
      </div>
    `;
    document.body.appendChild(ov);
    mountFsBgParticles(ov);
    attachFsOverlayUx(ov);
    const hg = createHourglass(128, 160, "hero");
    ov.querySelector("#examFsHgMount").appendChild(hg);
    ov._hg = hg;

    const close = () => {
      ov.classList.add("hidden");
      if (examFsTimer) { clearInterval(examFsTimer); examFsTimer = null; }
      if (fsBarIdleTimer) { clearTimeout(fsBarIdleTimer); fsBarIdleTimer = null; }
      releaseWakeLock();
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch {}
    };
    ov._close = close;

    ov.querySelector("#examFsCloseBtn").addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !ov.classList.contains("hidden")) close();
    });
  }

  const syncUi = () => {
    const p = getExamCountdownPref();
    let curColor = "blue";
    try { if (localStorage.getItem("kaoyan28_v176_home_hg") === "amber") curColor = "amber"; } catch {}
    ov.classList.toggle("is-paper", p.fsTheme === "paper");
    ov.classList.toggle("is-hg-amber", curColor === "amber");
    ov.classList.toggle("is-hg-blue", curColor !== "amber");
    ov.querySelector("#examFsModeBtn").textContent = CD_MODE_LABELS[p.mode];
    ov.querySelector("#examFsHgBtn").textContent = curColor === "amber" ? "蓝色沙漏" : "金色沙漏";
    ov.querySelector("#examFsThemeBtn").textContent = p.fsTheme === "paper" ? "极简黑" : "护眼白";

    const now = new Date();
    ov.querySelector("#examFsDate").textContent = `${now.getFullYear()}.${pad2(now.getMonth() + 1)}.${pad2(now.getDate())}`;
    ov.querySelector("#examFsTime").textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    ov.querySelector("#examFsDigits").innerHTML = formatExamCountdownHtml(p.mode);
    const { prog, flowing } = getExamProgress();
    setHourglassState(ov._hg, prog, flowing, curColor);
  };

  ov.querySelector("#examFsModeBtn").onclick = () => {
    const p = getExamCountdownPref();
    p.mode = CD_MODES[(CD_MODES.indexOf(p.mode) + 1) % CD_MODES.length];
    saveExamCountdownPref(p);
    syncUi();
    onModeSync?.(p.mode);
  };
  ov.querySelector("#examFsHgBtn").onclick = () => {
    let cur = "blue";
    try { if (localStorage.getItem("kaoyan28_v176_home_hg") === "amber") cur = "amber"; } catch {}
    const nxt = cur === "amber" ? "blue" : "amber";
    try { localStorage.setItem("kaoyan28_v176_home_hg", nxt); } catch {}
    syncUi();
  };
  ov.querySelector("#examFsThemeBtn").onclick = () => {
    const p = getExamCountdownPref();
    p.fsTheme = p.fsTheme === "paper" ? "dark" : "paper";
    saveExamCountdownPref(p);
    syncUi();
  };

  ov.classList.remove("hidden");
  syncUi();
  acquireWakeLock();
  wakeFsBar();
  if (examFsTimer) clearInterval(examFsTimer);
  examFsTimer = setInterval(syncUi, 1000);
  try { if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {}); } catch {}
}

// ---------- Fullscreen Study/Exam Timer Overlay (Exact Original v173 + v177 + v178 Content) ----------
let timerFsUnsub = null;
let timerFsClock = null;
export function openTimerFullscreen(timerEngine) {
  let ov = document.getElementById("timerFsOverlay");
  let fsPaper = false;
  let fsHgTheme = "amber";
  try { fsPaper = localStorage.getItem("kaoyan28_v122_fs_paper") === "1"; } catch {}
  try { if (localStorage.getItem("kaoyan28_v176_timer_hg") === "blue") fsHgTheme = "blue"; } catch {}

  if (!ov) {
    ov = document.createElement("div");
    ov.id = "timerFsOverlay";
    ov.className = "fs-cd-overlay hidden";
    ov.innerHTML = `
      <div class="fs-cd-clock"><span id="timerFsDate" class="fs-cd-clock-date"></span><span id="timerFsTime" class="fs-cd-clock-time"></span></div>
      <div id="timerFsHgMount" class="fs-hg-mount"></div>
      <div id="timerFsDigits" class="fs-cd-digits">00<span class="cd-sep">:</span>00</div>
      <div class="fs-cd-bar">
        <button type="button" id="timerFsToggleBtn" class="fs-cd-btn" title="暂停/继续计时 (空格)">暂停</button>
        <button type="button" id="timerFsHgBtn" class="fs-cd-btn" title="切换蓝/金沙漏 (C)"></button>
        <button type="button" id="timerFsThemeBtn" class="fs-cd-btn" title="切换极简黑/护眼白 (T)"></button>
        <button type="button" id="timerFsCloseBtn" class="fs-cd-btn" title="退出全屏 (Esc)">退出</button>
      </div>
    `;
    document.body.appendChild(ov);
    mountFsBgParticles(ov);
    attachFsOverlayUx(ov);
    const hg = createHourglass(128, 160, "hero");
    ov.querySelector("#timerFsHgMount").appendChild(hg);
    ov._hg = hg;

    const close = () => {
      ov.classList.add("hidden");
      if (timerFsUnsub) { timerFsUnsub(); timerFsUnsub = null; }
      if (timerFsClock) { clearInterval(timerFsClock); timerFsClock = null; }
      if (fsBarIdleTimer) { clearTimeout(fsBarIdleTimer); fsBarIdleTimer = null; }
      releaseWakeLock();
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch {}
    };
    ov._close = close;
    ov.querySelector("#timerFsCloseBtn").addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !ov.classList.contains("hidden")) close();
    });
  }

  const fmtDigits = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${pad2(h)}<span class="cd-sep">:</span>${pad2(m)}<span class="cd-sep">:</span>${pad2(s)}`;
    return `${pad2(m)}<span class="cd-sep">:</span>${pad2(s)}`;
  };

  const sync = () => {
    const snap = timerEngine.getSnapshot();
    ov.classList.toggle("is-paper", fsPaper);
    ov.classList.toggle("is-hg-amber", fsHgTheme === "amber");
    ov.classList.toggle("is-hg-blue", fsHgTheme !== "amber");
    ov.querySelector("#timerFsHgBtn").textContent = fsHgTheme === "amber" ? "蓝色沙漏" : "金色沙漏";
    ov.querySelector("#timerFsThemeBtn").textContent = fsPaper ? "极简黑" : "护眼白";
    ov.querySelector("#timerFsToggleBtn").textContent = snap.running ? "暂停" : "继续";
    ov.querySelector("#timerFsDigits").innerHTML = fmtDigits(snap.remainingSec);

    const now = new Date();
    ov.querySelector("#timerFsDate").textContent = `${now.getFullYear()}.${pad2(now.getMonth() + 1)}.${pad2(now.getDate())}`;
    ov.querySelector("#timerFsTime").textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

    const prog = snap.totalSec > 0 ? Math.max(0.03, Math.min(1, 1 - snap.remainingSec / snap.totalSec)) : 0;
    setHourglassState(ov._hg, prog, snap.running && snap.remainingSec > 0, fsHgTheme);
  };

  ov.querySelector("#timerFsToggleBtn").onclick = () => {
    if (timerEngine.running) timerEngine.pause();
    else timerEngine.start();
    sync();
  };
  ov.querySelector("#timerFsHgBtn").onclick = () => {
    fsHgTheme = fsHgTheme === "amber" ? "blue" : "amber";
    try { localStorage.setItem("kaoyan28_v176_timer_hg", fsHgTheme); } catch {}
    sync();
  };
  ov.querySelector("#timerFsThemeBtn").onclick = () => {
    fsPaper = !fsPaper;
    try { localStorage.setItem("kaoyan28_v122_fs_paper", fsPaper ? "1" : "0"); } catch {}
    sync();
  };

  ov.classList.remove("hidden");
  sync();
  acquireWakeLock();
  wakeFsBar();
  if (timerFsUnsub) timerFsUnsub();
  timerFsUnsub = timerEngine.subscribe(sync);
  if (timerFsClock) clearInterval(timerFsClock);
  timerFsClock = setInterval(() => sync(), 1000);
  try { if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {}); } catch {}
}
