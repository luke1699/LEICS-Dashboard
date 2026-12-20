// /config/www/leics/components/energy-flow.js  (da elencare in site.yaml → components:)
// Blocco "energy-flow": scena della casa con flussi di energia animati (sole, casa, rete, batteria, auto).
//
// Uso in una pagina:
//   - type: energy-flow
//     home: sensor.energy_power_sh2                 # consumo casa (W o kW)
//     solar: sensor.…                               # facoltativo
//     grid: sensor.…                                # facoltativo; senza, la rete è calcolata (casa − sole + batteria)
//     grid_positive: import                         # import = valore + è prelievo · export = valore + è immissione
//     battery: { power: sensor.…, soc: sensor.…, positive: charge }   # charge = valore + è carica · discharge = valore + è scarica
//     ev: { soc: sensor.…, power: sensor.…, plug: binary_sensor.…, tracker: device_tracker.… }
//     sun: sun.sun                                  # giorno/notte (predefinito sun.sun)
//     max: 3300                                     # potenza a cui i flussi corrono alla massima velocità
//
// I nodi senza entità non compaiono. Direzione: segue il segno; velocità: cresce con i watt; sotto 10 W la linea si spegne.

const COL = { pv: "#f5b800", use: "#f97316", grid: "#2563eb", bat: "#059669", ev: "#ef4444" };

const nf = (v, d) => v.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d });
const show = (w) => (w == null ? "–" : Math.abs(w) >= 1000 ? `${nf(Math.abs(w) / 1000, 1)} kW` : `${Math.round(Math.abs(w))} W`);

// potenza in W (converte i kW); null se non disponibile
const watts = (hass, id) => {
  if (!id) return null;
  const s = hass.states[id];
  const v = parseFloat(s?.state);
  if (!Number.isFinite(v)) return null;
  return (s.attributes?.unit_of_measurement || "").toLowerCase() === "kw" ? v * 1000 : v;
};
const pct = (hass, id) => {
  const v = id ? parseFloat(hass.states[id]?.state) : NaN;
  return Number.isFinite(v) ? v : null;
};

// accetta "sensor.x" oppure { power, soc, … }
const obj = (v, key) => (typeof v === "string" ? { [key]: v } : v || {});

// percorsi: il verso positivo è quello naturale (sorgente → destinazione)
const PATH = {
  pv: "M215 95 V112 H177 V142",          // pannelli → inverter
  home: "M188 159 H214",                 // inverter → casa
  grid: "M380 200 V222 H177 V176",       // rete → inverter
  bat: "M184 176 V212 H312 V200",        // inverter → batteria
  ev: "M170 176 V232 H80 V200",          // inverter → auto
};

const STYLE = `
.lef{display:block;border-radius:18px;overflow:hidden;line-height:0;
  --s1:#6fb6ee;--s2:#d9eefc;--g1:#a9c77b;--g2:#8db368;--wall:#3b4a66;--roof:#4c5b78;--slab:#eef1f5;
  --pyl:#55627a;--lane:rgba(255,255,255,.55);--car:#8b94a8;--cld:.92;--p1:#4a7bd0;--p2:#24489a;--win:#1b2438}
.lef.lef-night{--s1:#0f1527;--s2:#27314f;--g1:#1f2d2a;--g2:#16211f;--wall:#2a3350;--roof:#323b5a;--slab:#323b58;
  --pyl:#9aa6c4;--lane:rgba(255,255,255,.14);--car:#3a4464;--cld:.05;--p1:#26355c;--p2:#141d38}
.lef.lef-sunny{--p1:#5b92ea;--p2:#2a56b4}
.lef svg{width:100%;height:auto;display:block}
.lef-base{fill:none;stroke:var(--lane);stroke-width:3;stroke-linecap:round}
.lef-gl{fill:none;stroke-width:8;stroke-linecap:round;opacity:.22}
.lef-fl{fill:none;stroke-width:3;stroke-linecap:round;stroke-dasharray:6 8;animation:lef-f var(--d,1.2s) linear infinite}
.lef-rev{animation-direction:reverse}
.lef g[data-f]{transition:opacity .4s}
@keyframes lef-f{to{stroke-dashoffset:-14}}
@media (prefers-reduced-motion:reduce){.lef-fl{animation:none}}
.lef [data-k="sun"],.lef [data-k="moon"],.lef [data-k="stars"]{transition:opacity .6s}
`;

function scene(u) {
  // pannelli sul tetto: 2 file × 5 celle, tetto a trapezio (base 128–302 a y=120, cima 168–262 a y=72)
  const k = 40 / 48, xl = (y) => 128 + (120 - y) * k, xr = (y) => 302 - (120 - y) * k;
  const lerp = (a, b, t) => a + (b - a) * t;
  let panels = "";
  for (let r = 0; r < 2; r++) {
    const yb = 114 - r * 21, yt = yb - 18, pad = 7, cols = 5;
    const l0 = xl(yb) + pad, r0 = xr(yb) - pad, l1 = xl(yt) + pad, r1 = xr(yt) - pad;
    for (let c = 0; c < cols; c++) {
      const t0 = c / cols + 0.01, t1 = (c + 1) / cols - 0.01;
      const pts = [[lerp(l0, r0, t0), yb], [lerp(l0, r0, t1), yb], [lerp(l1, r1, t1), yt], [lerp(l1, r1, t0), yt]];
      panels += `<polygon points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}" fill="url(#${u}pan)" stroke="rgba(190,215,255,.55)" stroke-width=".6"/>`;
    }
  }
  const pill = (key, cx, cy) =>
    `<g data-k="${key}"><rect x="${cx - 33}" y="${cy - 14}" width="66" height="28" rx="10" fill="#fff" fill-opacity=".94" stroke="rgba(0,0,0,.08)"/>` +
    `<text data-t="cap" x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="7.5" fill="#6b7280"></text>` +
    `<text data-t="val" x="${cx}" y="${cy + 9}" text-anchor="middle" font-size="12" font-weight="700" fill="#1f2937"></text></g>`;
  const flow = (key, col) =>
    `<g data-f="${key}" style="opacity:0"><path class="lef-gl" d="${PATH[key]}" stroke="${col}"/><path class="lef-fl" d="${PATH[key]}" stroke="${col}"/></g>`;
  const base = (key) => `<path class="lef-base" data-b="${key}" d="${PATH[key]}"/>`;
  const cloud = (x, y, s) =>
    `<g style="opacity:var(--cld)" transform="translate(${x} ${y}) scale(${s})" fill="#fff"><ellipse cx="0" cy="0" rx="26" ry="8"/><ellipse cx="-10" cy="-6" rx="13" ry="9"/><ellipse cx="9" cy="-8" rx="16" ry="11"/></g>`;
  const stars = [[40, 18], [128, 30], [176, 12], [250, 22], [330, 14], [392, 40], [22, 70], [110, 62], [300, 54]]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.8 : 1.2}" fill="#fff" opacity=".6"/>`).join("");

  return `<svg viewBox="0 0 420 244" role="img" data-k="svg">
  <defs>
    <linearGradient id="${u}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--s1)"/><stop offset="1" style="stop-color:var(--s2)"/></linearGradient>
    <linearGradient id="${u}gnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--g1)"/><stop offset="1" style="stop-color:var(--g2)"/></linearGradient>
    <linearGradient id="${u}pan" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--p1)"/><stop offset="1" style="stop-color:var(--p2)"/></linearGradient>
    <linearGradient id="${u}win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b0"/><stop offset="1" stop-color="#f5c46b"/></linearGradient>
    <radialGradient id="${u}glow"><stop offset="0" stop-color="#fff3a8" stop-opacity=".75"/><stop offset="1" stop-color="#fff3a8" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="420" height="244" fill="url(#${u}sky)"/>
  <g data-k="stars" style="opacity:0">${stars}</g>
  <g data-k="sun"><circle cx="70" cy="40" r="30" fill="url(#${u}glow)"/><circle cx="70" cy="40" r="13" fill="#fff6b8"/></g>
  <g data-k="moon" style="opacity:0"><circle cx="70" cy="40" r="11" fill="#e8ecff"/><circle cx="75" cy="37" r="10" style="fill:var(--s1)"/></g>
  ${cloud(160, 34, 1)}${cloud(330, 52, 0.8)}${cloud(24, 92, 0.6)}
  <rect y="200" width="420" height="44" fill="url(#${u}gnd)"/>
  <rect y="190" width="420" height="10" fill="url(#${u}gnd)" opacity=".7"/>

  <!-- garage -->
  <rect x="22" y="135" width="112" height="65" fill="#10162a"/>
  <rect x="14" y="135" width="6" height="65" style="fill:var(--wall)"/>
  <rect x="10" y="126" width="132" height="9" rx="2" style="fill:var(--slab)"/>
  <g data-k="car">
    <path d="M34 198V189Q34 183 42 181L54 178Q62 166 76 166H96Q108 166 114 176L120 180Q126 182 126 189V198Z" style="fill:var(--car)"/>
    <path d="M64 178Q68 170 77 170H94Q102 170 106 178Z" fill="#1d2438" opacity=".85"/>
    <circle cx="52" cy="198" r="6" fill="#0a0d16" stroke="#4a5578"/><circle cx="108" cy="198" r="6" fill="#0a0d16" stroke="#4a5578"/>
  </g>

  <!-- casa -->
  <rect x="266" y="56" width="13" height="24" fill="#5b6a80"/>
  <rect x="140" y="120" width="150" height="80" style="fill:var(--wall)"/>
  <polygon points="128,120 168,72 262,72 302,120" style="fill:var(--roof)"/>
  ${panels}
  <polygon data-k="sunwash" points="128,120 168,72 262,72 302,120" fill="#ffd34d" opacity="0"/>
  <rect x="126" y="120" width="178" height="4" rx="2" fill="rgba(0,0,0,.25)"/>
  <rect data-k="winglow" x="208" y="132" width="56" height="52" rx="8" fill="#ffd98a" opacity="0"/>
  <rect data-k="win" x="214" y="138" width="44" height="40" rx="2" style="fill:var(--win)"/>
  <g stroke="#2a3350" stroke-width="2.4"><line x1="236" y1="138" x2="236" y2="178"/><line x1="214" y1="158" x2="258" y2="158"/></g>
  <rect x="214" y="138" width="44" height="40" rx="2" fill="none" stroke="#e6eaf2" stroke-width="2.4"/>

  <!-- batteria -->
  <g data-k="batbox">
    <rect x="298" y="148" width="30" height="52" rx="3" fill="#dfe4ec" stroke="rgba(0,0,0,.15)"/>
    <rect data-c="2" x="302" y="151" width="22" height="14" rx="2" fill="#9aa3b5"/>
    <rect data-c="1" x="302" y="167" width="22" height="14" rx="2" fill="#9aa3b5"/>
    <rect data-c="0" x="302" y="183" width="22" height="14" rx="2" fill="#9aa3b5"/>
  </g>

  <!-- traliccio -->
  <g style="stroke:var(--pyl)" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="364,200 380,146 396,200"/><line x1="371" y1="170" x2="389" y2="170"/><line x1="367" y1="184" x2="393" y2="184"/>
    <line x1="371" y1="170" x2="393" y2="184"/><line x1="389" y1="170" x2="367" y2="184"/><line x1="368" y1="156" x2="392" y2="156"/>
  </g>

  <!-- corsie dei flussi sul prato -->
  ${base("grid")}<g data-k="bbat">${base("bat")}</g><g data-k="bev">${base("ev")}</g><g data-k="bpv">${base("pv")}</g>${base("home")}
  ${flow("grid", COL.grid)}${flow("bat", COL.bat)}${flow("ev", COL.ev)}${flow("pv", COL.pv)}${flow("home", COL.use)}

  <!-- inverter -->
  <rect x="166" y="142" width="22" height="34" rx="4" fill="#f1f4f9" stroke="rgba(0,0,0,.25)"/>
  <polygon points="177,148 171,159 175,159 173,168 181,156 177,156" fill="#475069"/>
  <circle data-k="led" cx="177" cy="172" r="2" fill="#9ca3af"/>

  ${pill("pv", 215, 46)}${pill("home", 350, 70)}${pill("grid", 380, 112)}${pill("bat", 313, 130)}${pill("ev", 80, 104)}
</svg>`;
}

class LeicsEnergyFlow extends HTMLElement {
  set cfg(c) { this._cfg = c; this._norm = null; this._try(); }
  set hass(h) { this._hass = h; this._try(); }

  _try() {
    if (!this._cfg || !this._hass) return;
    if (!this._built) this._build();
    this._update();
  }

  _n() {
    if (this._norm) return this._norm;
    const c = this._cfg;
    this._norm = {
      home: obj(c.home, "power").power || c.home,
      solar: obj(c.solar, "power").power || null,
      grid: obj(c.grid, "power").power || null,
      gridPositive: c.grid_positive === "export" ? "export" : "import",
      bat: obj(c.battery, "soc"),
      ev: obj(c.ev, "soc"),
      sun: c.sun || "sun.sun",
      max: Number(c.max) > 0 ? Number(c.max) : 3300,
    };
    return this._norm;
  }

  _build() {
    this._built = true;
    const u = "lef" + Math.random().toString(36).slice(2, 7);
    this.style.display = "block";
    this.style.marginTop = "16px";   // stacco dal pulsante "Apri in Home Assistant" sopra
    this.innerHTML = `<style>${STYLE}</style><div class="lef">${scene(u)}</div>`;
    this._root = this.querySelector(".lef");
    this._el = {};
    this._dur = {};
    const q = (s) => this.querySelector(s);
    ["pv", "home", "grid", "bat", "ev"].forEach((k) => {
      this._el[k] = { g: q(`[data-f="${k}"]`), line: q(`[data-f="${k}"] .lef-fl`) };
    });
  }

  _pill(key, cap, val, visible = true) {
    const g = this.querySelector(`[data-k="${key}"]`);
    if (!g) return;
    g.style.display = visible ? "" : "none";
    if (cap != null) g.querySelector('[data-t="cap"]').textContent = cap;
    if (val != null) g.querySelector('[data-t="val"]').textContent = val;
  }

  _show(sel, visible) {
    const e = this.querySelector(sel);
    if (e) e.style.display = visible ? "" : "none";
  }

  // value > 0 = nel verso del percorso, < 0 = inverso; |value| ≤ 10 W = spento
  _flow(key, value, max) {
    const f = this._el[key];
    if (!f) return;
    const active = value != null && Math.abs(value) > 10;
    f.g.style.opacity = active ? 1 : 0;
    if (!active) return;
    f.line.classList.toggle("lef-rev", value < 0);
    const d = (2.2 - 1.7 * Math.min(Math.abs(value) / max, 1)).toFixed(1) + "s";
    if (this._dur[key] !== d) { this._dur[key] = d; f.line.style.setProperty("--d", d); }
  }

  _update() {
    const h = this._hass, c = this._n(), root = this._root;

    const night = h.states[c.sun]?.state === "below_horizon";
    const home = watts(h, c.home);
    const pv = c.solar ? watts(h, c.solar) : null;
    let bp = c.bat.power ? watts(h, c.bat.power) : null;
    if (bp != null && c.bat.positive === "discharge") bp = -bp;
    let g;
    if (c.grid) {
      g = watts(h, c.grid);
      if (g != null && c.gridPositive === "export") g = -g;
    } else {
      g = home != null ? home - (pv ?? 0) + (bp ?? 0) : null;
    }
    const hasBat = !!(c.bat.power || c.bat.soc);
    const hasEv = !!(c.ev.soc || c.ev.power || c.ev.plug);
    const evp = c.ev.power ? watts(h, c.ev.power) : null;
    const plugged = c.ev.plug ? h.states[c.ev.plug]?.state === "on" : false;
    const away = c.ev.tracker ? h.states[c.ev.tracker]?.state !== "home" : false;

    const sunny = pv != null && pv > 10 && !night;
    const lit = home != null && home > 10;
    root.classList.toggle("lef-night", night);
    root.classList.toggle("lef-sunny", sunny);
    this._setOp('[data-k="sun"]', night ? 0 : 1);
    this._setOp('[data-k="moon"]', night ? 1 : 0);
    this._setOp('[data-k="stars"]', night ? 1 : 0);
    this._setOp('[data-k="sunwash"]', sunny ? 0.1 : 0);
    this._setOp('[data-k="winglow"]', lit ? 0.3 : 0);
    const win = this.querySelector('[data-k="win"]');
    win.style.fill = lit ? `url(#${this.querySelector("linearGradient[id$=win]").id})` : "var(--win)";

    // flussi
    this._flow("pv", pv, c.max);
    this._flow("home", home, c.max);
    this._flow("grid", g, c.max);
    this._flow("bat", bp, c.max);
    this._flow("ev", evp != null && !away ? evp : null, c.max);

    // elementi opzionali
    this._show('[data-k="bpv"]', !!c.solar);
    this._show('[data-k="bbat"]', hasBat);
    this._show('[data-k="batbox"]', hasBat);
    this._show('[data-k="bev"]', hasEv && !away);
    this._show('[data-k="car"]', hasEv && !away);

    // batteria: 3 celle accese in base alla carica
    const soc = pct(h, c.bat.soc);
    this.querySelectorAll("[data-c]").forEach((r) => {
      const i = +r.dataset.c;
      r.setAttribute("fill", soc != null && soc > i * 33 ? (bp != null && bp < -10 ? "#f59e0b" : "#34d399") : "#9aa3b5");
    });

    // led dell'inverter: blu = prelievo, verde = immissione/sole, grigio = fermo
    this.querySelector('[data-k="led"]').setAttribute("fill", g == null ? "#9ca3af" : g > 10 ? COL.grid : g < -10 || sunny ? "#22c55e" : "#9ca3af");

    // etichette
    this._pill("pv", sunny ? "Sole" : night ? "Sole · notte" : "Sole", show(pv), !!c.solar);
    this._pill("home", "Casa", show(home));
    this._pill("grid", g == null ? "Rete" : g > 10 ? "Dalla rete" : g < -10 ? "In rete" : "Rete", show(g));
    const bcap = bp == null ? "Batteria" : bp > 10 ? "In carica" : bp < -10 ? "In scarica" : "Batteria";
    this._pill("bat", bcap, soc != null ? `${Math.round(soc)}%` : show(bp), hasBat);
    const esoc = pct(h, c.ev.soc);
    const ecap = away ? "Fuori casa" : evp != null && evp > 10 ? "In carica" : plugged ? "Collegata" : "Auto";
    this._pill("ev", ecap, esoc != null ? `${Math.round(esoc)}%` : evp != null ? show(evp) : "–", hasEv);

    this.querySelector('[data-k="svg"]').setAttribute(
      "aria-label",
      [c.solar && `Sole ${show(pv)}`, `Casa ${show(home)}`, `Rete ${show(g)}`, hasBat && soc != null && `Batteria ${Math.round(soc)}%`].filter(Boolean).join(", ")
    );
  }

  _setOp(sel, v) {
    const e = this.querySelector(sel);
    if (e) e.style.opacity = v;
  }
}
if (!customElements.get("leics-energy-flow")) customElements.define("leics-energy-flow", LeicsEnergyFlow);

export default {
  name: "energy-flow",
  render(props, ctx = {}) {
    const hass = ctx.hass || document.querySelector("home-assistant")?.hass;
    if (ctx.html) return ctx.html`<leics-energy-flow .cfg=${props} .hass=${hass}></leics-energy-flow>`;
    const el = document.createElement("leics-energy-flow");
    el.cfg = props;
    el.hass = hass;
    return el;
  },
};
