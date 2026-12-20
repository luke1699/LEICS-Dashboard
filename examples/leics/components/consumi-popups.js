// /config/www/leics/components/consumi-popups.js  (da elencare in site.yaml → components:)
// Pop-up della pagina Consumi: andamento elettricità, impostazioni carichi, impostazioni allerta, consumi mensili, costi mensili.
// Aperto da  tap: { popup: consumi, part: andamento | carichi | allerta | mensili | costi }
// Firma del pannello: wrap(titolo, grande, sottotitolo, corpo); il corpo usa i blocchi YAML (ctx.blocks).

const N = (n) => String(n).padStart(2, "0");
const AGO = ["mese scorso", ...Array.from({ length: 10 }, (_, i) => `${i + 2} mesi fa`), "1 anno fa"];
const nums = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
const num = (hass, id) => { const v = parseFloat(hass.states[id]?.state); return Number.isFinite(v) ? v : null; };
const fmt = (v, d = 1) => v == null ? "–" : v.toLocaleString("it-IT", { maximumFractionDigits: d });
const on = (hass, id) => hass.states[id]?.state === "on";

// "ottobre 2026" per il mese di i mesi fa (1 = mese scorso)
const monthLabel = (i) => {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
  return d.toLocaleDateString("it-IT", { month: "long", year: "numeric" });
};

// ---------- Andamento elettricità (stile Tesla: casa, flussi, tessere + storico 6h/24h/7g) ----------
// Imposta qui i tuoi sensori. Quelli null vengono nascosti.
const CFG = {
  use: "sensor.energy_power_sh2",   // consumo casa (W)
  pv: null,                          // potenza FV (W), es. "sensor.fotovoltaico_potenza"
  grid: null,                        // potenza rete (W); null = calcolata come consumo − FV
  gridPositive: "import",            // "import" = valore + è prelievo; "export" = valore + è immissione
  battery: null,                     // % batteria casa, es. "sensor.batteria_livello"
  batteryPower: null,                // potenza batteria (W), es. "sensor.batteria_potenza"
  batteryPositive: "charge",         // "charge" = valore + è carica; "discharge" = valore + è scarica
  ev: null,                          // % batteria auto, es. "sensor.auto_batteria"
  evPlug: null,                      // binary_sensor collegata (on = collegata), es. "binary_sensor.auto_cavo"
};
const COL = { use: "#f59e0b", pv: "#fbbf24", grid: "#3b82f6", bat: "#22c55e", ev: "#ef4444" };

class LeicsEnergyChart extends HTMLElement {
  set hass(h) {
    this._hass = h;
    if (!this._started) {
      this._started = true; this._hours = "oggi";
      this.innerHTML = `<style>
        .le-tot{display:flex;justify-content:space-between;gap:8px;margin-bottom:6px}
        .le-tot b{display:block;font-size:22px;line-height:1.1}.le-tot span{font-size:12px;opacity:.6}
        .le-fl{fill:none;stroke-width:3;stroke-linecap:round;stroke-dasharray:6 8;animation:le-f 1s linear infinite}
        .le-rev{animation-direction:reverse}@keyframes le-f{to{stroke-dashoffset:-14}}
        .le-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 14px}
        .le-t{display:flex;align-items:center;gap:10px;padding:12px;border-radius:14px;background:rgba(128,128,128,.14)}
        .le-t b{display:block;font-size:15px}.le-t span{font-size:12px;opacity:.65}
      </style><div class="le-live"></div><div class="le-hist"></div>`;
      this.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-h]"); if (b) { this._hours = b.dataset.h === "oggi" ? "oggi" : +b.dataset.h; this._load(); }
      });
      this._load();
    }
    this._live();
  }

  // parte "in tempo reale": totali periodo, casa con flussi, tessere
  _live() {
    const el = this.querySelector(".le-live"); if (!el || !this._hass) return;
    const hass = this._hass, T = this._tot || {};
    const w = num(hass, CFG.use), pv = CFG.pv ? num(hass, CFG.pv) : null;
    let g = CFG.grid ? num(hass, CFG.grid) : (w != null ? w - (pv ?? 0) : null);
    if (CFG.grid && g != null && CFG.gridPositive === "export") g = -g;
    const act = (v) => v != null && Math.abs(v) > 10;
    const evPlugged = CFG.evPlug ? on(hass, CFG.evPlug) : false;
    let bp = CFG.batteryPower ? num(hass, CFG.batteryPower) : null;
    if (bp != null && CFG.batteryPositive === "discharge") bp = -bp;
    const led = bp == null ? "#6b7280" : bp > 10 ? COL.bat : bp < -10 ? "#f59e0b" : "#6b7280";
    const P = { sun: "M224 98 V133", home: "M236 150 H300", grid: "M224 169 V206 H30", ev: "M212 152 H184" };
    const base = (d) => `<path d="${d}" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="3" stroke-linecap="round"/>`;
    const flow = (d, col, ok, rev) => ok
      ? `<path d="${d}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" opacity=".28" filter="url(#leBlur)"/>` +
        `<path d="${d}" class="le-fl ${rev ? "le-rev" : ""}" stroke="${col}"/>` : "";
    const lbl = (x, y, t, col, anchor = "start") => t ? `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="9.5" font-weight="700" fill="${col}">${t}</text>` : "";
    const fw = (v) => v == null ? "" : `${fmt(Math.abs(v), 0)} W`;

    // pannelli sul tetto (3 file × 6 celle, tetto a trapezio)
    const rB = 100, kk = 50 / 48, xl = (y) => 190 + (rB - y) * kk, xr = (y) => 390 - (rB - y) * kk;
    const lerp = (a, b, t) => a + (b - a) * t;
    let panels = "";
    for (let r = 0; r < 3; r++) {
      const yb = rB - 5 - r * 14.5, yt = yb - 12, pad = 9, cols = 6;
      const l0 = xl(yb) + pad, r0 = xr(yb) - pad, l1 = xl(yt) + pad, r1 = xr(yt) - pad;
      for (let c = 0; c < cols; c++) {
        const t0 = c / cols + 0.012, t1 = (c + 1) / cols - 0.012;
        const pts = [[lerp(l0, r0, t0), yb], [lerp(l0, r0, t1), yb], [lerp(l1, r1, t1), yt], [lerp(l1, r1, t0), yt]];
        panels += `<polygon points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}" fill="url(#lePan)" stroke="rgba(170,200,255,.4)" stroke-width=".6"/>`;
      }
    }
    const sunny = pv != null && pv > 10, lit = w != null && w > 10;
    const stars = [[40,20],[88,34],[140,14],[196,26],[250,12],[318,22],[372,16],[22,64],[120,60]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.8 : 1.2}" fill="#fff" opacity=".5"/>`).join("");
    const house = `<div style="border-radius:16px;overflow:hidden;margin-bottom:2px"><svg viewBox="0 0 400 220" style="width:100%;height:auto;display:block">
      <defs>
        <linearGradient id="leSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151b2e"/><stop offset="1" stop-color="#242c45"/></linearGradient>
        <linearGradient id="lePan" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${sunny ? "#3b5fa8" : "#26355c"}"/><stop offset="1" stop-color="${sunny ? "#1d3a78" : "#141d38"}"/></linearGradient>
        <linearGradient id="leWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b0"/><stop offset="1" stop-color="#f5c46b"/></linearGradient>
        <linearGradient id="leWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c3350"/><stop offset="1" stop-color="#394264"/></linearGradient>
        <filter id="leBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
      </defs>
      <rect width="400" height="220" fill="url(#leSky)"/>${stars}
      <circle cx="372" cy="30" r="9" fill="#e8ecff" opacity=".85"/><circle cx="376" cy="27" r="8" fill="#151b2e"/>
      <rect y="190" width="400" height="30" fill="#0d1120"/><line x1="0" y1="190" x2="400" y2="190" stroke="rgba(255,255,255,.1)"/>
      <!-- garage -->
      <rect x="48" y="128" width="156" height="62" fill="#222a42"/><rect x="42" y="122" width="168" height="8" rx="2" fill="#2f3855"/>
      <rect x="62" y="142" width="124" height="48" fill="#0f1424"/>
      <path d="M70 188V176Q70 170 78 168L92 165Q100 153 114 153H142Q156 153 162 163L172 167Q180 169 180 176V188Z" fill="#3a4464"/>
      <path d="M100 165Q104 157 114 157H140Q150 157 154 165Z" fill="#1d2438"/>
      <circle cx="88" cy="188" r="7" fill="#0a0d16" stroke="#4a5578"/><circle cx="162" cy="188" r="7" fill="#0a0d16" stroke="#4a5578"/>
      ${evPlugged ? `<circle cx="180" cy="171" r="2.6" fill="${COL.bat}"/><circle cx="180" cy="171" r="6" fill="${COL.bat}" opacity=".3" filter="url(#leBlur)"/>` : ""}
      <!-- casa -->
      <rect x="204" y="100" width="176" height="90" fill="url(#leWall)"/>
      <polygon points="190,100 240,52 340,52 390,100" fill="#3a4263"/><polygon points="190,100 240,52 340,52 390,100" fill="none" stroke="rgba(255,255,255,.15)"/>
      ${panels}
      ${sunny ? `<polygon points="190,100 240,52 340,52 390,100" fill="${COL.pv}" opacity=".07"/>` : ""}
      <rect x="186" y="100" width="208" height="5" rx="2" fill="#2a3150"/>
      <rect x="300" y="118" width="54" height="58" rx="2" fill="${lit ? "url(#leWin)" : "#1a2036"}"/>
      ${lit ? `<rect x="294" y="112" width="66" height="70" rx="6" fill="#ffd98a" opacity=".22" filter="url(#leBlur)"/>` : ""}
      <g stroke="#232a45" stroke-width="2.5"><line x1="327" y1="118" x2="327" y2="176"/><line x1="300" y1="147" x2="354" y2="147"/></g>
      <rect x="300" y="118" width="54" height="58" rx="2" fill="none" stroke="#232a45" stroke-width="3"/>
      <!-- traliccio -->
      <g stroke="rgba(255,255,255,.55)" stroke-width="1.6" fill="none" stroke-linecap="round"><polyline points="10,206 20,168 30,206"/><line x1="13" y1="190" x2="27" y2="190"/><line x1="8" y1="176" x2="32" y2="176"/><line x1="15" y1="183" x2="25" y2="199"/><line x1="25" y1="183" x2="15" y2="199"/></g>
      <!-- flussi -->
      ${(pv != null ? base(P.sun) : "")}${base(P.home)}${base(P.grid)}${evPlugged ? base(P.ev) : ""}
      ${flow(P.sun, COL.pv, sunny)}${flow(P.home, COL.use, lit)}${flow(P.grid, COL.grid, act(g), g > 0)}${flow(P.ev, COL.ev, evPlugged)}
      <!-- inverter -->
      <rect x="212" y="133" width="24" height="36" rx="4" fill="#161c30" stroke="#5a6690"/>
      <polygon points="226,139 220,150 224,150 222,158 229,146 225,146" fill="#fff" opacity=".85"/>
      <circle cx="224" cy="164" r="2.4" fill="${led}"/>
      ${lbl(230, 120, sunny ? fw(pv) : "", COL.pv)}${lbl(268, 144, lit ? fw(w) : "", COL.use, "middle")}${lbl(120, 201, act(g) ? fw(g) : "", COL.grid, "middle")}
    </svg></div>`;
    const tile = (icon, col, title, sub) => `<div class="le-t"><ha-icon icon="${icon}" style="color:${col};--mdc-icon-size:26px"></ha-icon><div><b>${title}</b><span>${sub}</span></div></div>`;
    const tiles = [];
    if (g != null) tiles.push(tile("mdi:transmission-tower", COL.grid, "Elettricità", `${fmt(Math.abs(g), 0)} W · ${g > 0 ? "Prelievo" : g < 0 ? "Immissione" : "Pareggio"}`));
    if (pv != null) tiles.push(tile("mdi:white-balance-sunny", COL.pv, "Solare", `${fmt(pv, 0)} W`));
    if (CFG.ev) {
      const plug = CFG.evPlug ? (on(hass, CFG.evPlug) ? "Collegata" : "Scollegata") : "";
      tiles.push(tile("mdi:car-electric", COL.ev, "Veicolo elettrico", `${fmt(num(hass, CFG.ev), 0)}%${plug ? " · " + plug : ""}`));
    }
    if (CFG.battery) {
      const st = bp == null ? "" : bp > 10 ? " · In carica" : bp < -10 ? " · In scarica" : " · Inattiva";
      tiles.push(tile("mdi:battery-charging", COL.bat, "Batteria", `${fmt(num(hass, CFG.battery), 0)}%${st}`));
    }
    const kw = (v) => v == null ? "–" : `${fmt(v, 1)} kWh`;
    el.innerHTML = `<div class="le-tot">
        <div><b>${kw(T.imp)}</b><span>Rete</span></div>
        <div style="text-align:center"><b>${CFG.pv ? kw(T.pv) : "–"}</b><span>Pannelli solari</span></div>
        <div style="text-align:right"><b>${kw(T.use)}</b><span>Casa</span></div></div>
      ${house}<div class="le-tiles">${tiles.join("")}</div>`;
  }

  async _load() {
    const hass = this._hass, B = 96, box = this.querySelector(".le-hist");
    box.innerHTML = `<div style="padding:24px;text-align:center;opacity:.6">Carico lo storico…</div>`;
    const ids = [CFG.use, CFG.pv, CFG.grid].filter(Boolean);
    const end = new Date();
    let start, hours;
    if (this._hours === "oggi") { start = new Date(end); start.setHours(0, 0, 0, 0); hours = Math.max((end - start) / 3600e3, 0.25); }
    else { hours = this._hours; start = new Date(end - hours * 3600e3); }
    let res = {};
    try {
      res = await hass.callWS({
        type: "history/history_during_period",
        start_time: start.toISOString(), end_time: end.toISOString(),
        entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
    } catch (e) {
      box.innerHTML = `<div style="padding:24px;opacity:.7">Storico non disponibile.</div>`;
      return;
    }
    const t0 = start.getTime(), step = (end - start) / B;
    const series = (id) => {
      if (!id) return null;
      const pts = (res[id] || []).map((p) => {
        const t = p.lu ?? p.lc ?? p.last_updated ?? p.last_changed;
        return { t: (typeof t === "number" ? t * 1000 : Date.parse(t)) || t0, v: parseFloat(p.s ?? p.state) };
      }).filter((p) => Number.isFinite(p.v)).sort((a, b) => a.t - b.t);
      let i = 0, last = pts.length ? pts[0].v : null;
      return Array.from({ length: B }, (_, k) => {
        const tt = t0 + (k + 1) * step;
        while (i < pts.length && pts[i].t <= tt) last = pts[i++].v;
        return last;
      });
    };
    const use = series(CFG.use), pv = series(CFG.pv);
    let grid = series(CFG.grid);
    if (grid && CFG.gridPositive === "export") grid = grid.map((v) => (v == null ? v : -v));
    if (!grid && use) grid = use.map((v, k) => (v == null ? null : v - (pv?.[k] ?? 0)));
    this._draw({ use, pv, grid }, hours, B, box);
  }

  _draw(S, hours, B, box) {
    const W = 600, H = 220, P = { l: 40, r: 8, t: 8, b: 20 };
    const all = Object.values(S).flat().filter((v) => v != null);
    if (!all.length) { box.innerHTML = `<div style="padding:24px;opacity:.7">Nessun dato nel periodo.</div>`; return; }
    const lo = Math.min(0, ...all), hi = Math.max(1, ...all);
    const X = (k) => P.l + (k / (B - 1)) * (W - P.l - P.r);
    const Y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
    const line = (a, col, dash = "") => a
      ? `<polyline fill="none" stroke="${col}" stroke-width="2" ${dash ? `stroke-dasharray="${dash}"` : ""} points="${a.map((v, k) => v == null ? "" : `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).filter(Boolean).join(" ")}"/>`
      : "";
    const ticks = [lo, (lo + hi) / 2, hi].map((v) =>
      `<text x="${P.l - 4}" y="${Y(v) + 3}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${fmt(v, 0)}</text>` +
      `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".12"/>`).join("");
    const zero = lo < 0 ? `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="currentColor" opacity=".45"/>` : "";

    // energie in kWh (somma bucket × ore per bucket)
    const hb = hours / B, kwh = (a) => a ? a.reduce((s, v) => s + (v ?? 0) * hb, 0) / 1000 : null;
    const eUse = kwh(S.use), ePv = kwh(S.pv);
    const eImp = kwh(S.grid?.map((v) => v == null ? 0 : Math.max(v, 0)));
    const eExp = kwh(S.grid?.map((v) => v == null ? 0 : Math.max(-v, 0)));
    const auto = ePv != null ? Math.max(ePv - (eExp ?? 0), 0) : null;
    this._tot = { use: eUse, pv: ePv, imp: eImp };
    this._live();

    const row = (label, val, col) =>
      `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(128,128,128,.15)"><span>${col ? `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${col};margin-right:8px"></span>` : ""}${label}</span><b>${val}</b></div>`;
    const kw = (v) => `${fmt(v, 2)} kWh`;
    const btn = (h, l) =>
      `<button data-h="${h}" style="flex:1;padding:6px;border-radius:8px;border:1px solid rgba(128,128,128,.3);background:${h === this._hours ? "rgba(128,128,128,.25)" : "transparent"};color:inherit">${l}</button>`;

    box.innerHTML = `
      <div style="display:flex;gap:6px;margin-bottom:8px">${btn("oggi", "Oggi")}${btn(6, "6h")}${btn(24, "24h")}${btn(168, "7g")}</div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${ticks}${zero}${line(S.use, COL.use)}${line(S.pv, COL.pv)}${line(S.grid, COL.grid, "4 3")}</svg>
      <div style="font-size:11px;opacity:.6;margin:2px 0 10px">Potenza in W · rete: sopra 0 prelievo, sotto 0 immissione</div>
      ${row("Consumo casa", kw(eUse), COL.use)}
      ${S.pv ? row("Produzione FV", kw(ePv), COL.pv) : ""}
      ${row("Prelevato dalla rete", kw(eImp), COL.grid)}
      ${S.pv ? row("Immesso in rete", kw(eExp)) : ""}
      ${S.pv ? row("Autoconsumo FV", kw(auto)) : ""}
      ${S.pv && ePv > 0 && eUse > 0 ? row("Quota FV sul consumo", `${fmt(Math.min(auto / eUse, 1) * 100, 0)}%`) : ""}
      ${row("Saldo rete (prelievo − immissione)", kw((eImp ?? 0) - (eExp ?? 0)))}`;
  }
}
if (!customElements.get("leics-energy-chart")) customElements.define("leics-energy-chart", LeicsEnergyChart);

// ---------- storico mensile ----------
function history(hass, prefix, decimals, icon) {
  const ids = nums(12, (i) => `${prefix}${N(i)}`);
  const vals = ids.map((id) => num(hass, id)), ok = vals.filter((v) => v != null);
  const total = ok.reduce((a, b) => a + b, 0), avg = ok.length ? total / ok.length : 0;
  const unit = ids.map((id) => hass.states[id]?.attributes?.unit_of_measurement).find(Boolean) || "";
  const items = ids.map((id, k) => ({
    entity: id, name: AGO[k], sub: monthLabel(k + 1), icon, decimals,
    highlight: { above: Math.round(avg * 100) / 100 },       // evidenzia i mesi sopra la media
  }));
  return { items, total, avg, unit, count: ok.length };
}

const buttons = (items) => ({
  type: "list", title: "Aggiornamento",
  items: items.map(([entity, name, icon]) => ({ entity, name, icon, control: "none", tap: { service: "input_button.press" } })),
});

function parts(props, c) {
  const { hass } = c;

  if (props.part === "andamento") {
    const w = num(hass, CFG.use), pv = CFG.pv ? num(hass, CFG.pv) : null;
    let g = CFG.grid ? num(hass, CFG.grid) : (w != null ? w - (pv ?? 0) : null);
    if (CFG.grid && g != null && CFG.gridPositive === "export") g = -g;
    const stato = g == null ? "" : g > 0 ? `Prelievo ${fmt(g, 0)} W` : g < 0 ? `Immissione ${fmt(-g, 0)} W` : "Rete in pareggio";
    return {
      head: "Consumi", big: "Andamento elettricità",
      sub: [stato, CFG.pv && pv != null ? `FV ${fmt(pv, 0)} W` : ""].filter(Boolean).join(" · "),
      body: c.html`<leics-energy-chart .hass=${hass}></leics-energy-chart>`,
    };
  }

  if (props.part === "carichi") {
    return {
      head: "Consumi", big: "Impostazione carichi", sub: on(hass, "input_boolean.attiva_power_control") ? "Power control attivo" : "Power control spento",
      body: c.blocks([
        { type: "list", title: "Soglie e tempi", items: [
          { entity: "input_select.potenza_carichi", name: "Potenza casa", icon: "mdi:lightning-bolt" },
          { entity: "input_number.potenza_massima_ritardato", icon: "mdi:chart-bell-curve" },
          { entity: "input_number.tempo_stop_ritardato", icon: "mdi:timer-sand" },
          { entity: "input_number.potenza_massima_immediato", icon: "mdi:chart-bell-curve" },
          { entity: "input_number.tempo_start", icon: "mdi:timer-sand" },
          { entity: "input_number.attesa_stop", icon: "mdi:timer-sand" },
          { entity: "input_number.attesa_start", icon: "mdi:timer-sand" },
        ] },
        { type: "list", title: "Sensori potenza carichi", items: nums(10, (n) => ({ entity: `input_select.carico_${n}_potenza`, icon: `mdi:numeric-${n}-circle` })) },
        { type: "list", title: "Interruttori carichi", items: nums(10, (n) => ({ entity: `input_select.carico_${n}_switch`, icon: `mdi:numeric-${n}-circle` })) },
      ]),
    };
  }

  if (props.part === "allerta") {
    return {
      head: "Consumi", big: "Impostazioni allerta contatore", sub: on(hass, "input_boolean.power_automations_alert") ? "Allerta attiva" : "Allerta spenta",
      body: c.blocks([
        { type: "list", title: "Contatore", items: [
          { entity: "input_select.selettore_kw_contatore", name: "Selettore kW", icon: "mdi:meter-electric-outline" },
          { entity: "input_select.accensione_automatica_carico", name: "Accensione automatica", icon: "mdi:power-cycle" },
          { entity: "input_boolean.power_automations_active_power_critical_status_alert", icon: "mdi:alert-octagon-outline" },
          { entity: "input_boolean.power_automations_active_power_exceeded_status_alert", icon: "mdi:alert-outline" },
          { entity: "input_number.power_automations_wait_active_power_alert", icon: "mdi:timer-sand" },
          { entity: "input_number.power_automations_active_power_critical_alert", icon: "mdi:chart-bell-curve" },
          { entity: "input_number.power_automations_active_power_exceeded_alert", icon: "mdi:chart-bell-curve" },
        ] },
        { type: "list", title: "Priorità carichi", items: nums(10, (n) => ({ entity: `input_select.carico_${n}`, icon: `mdi:numeric-${n}-circle` })) },
      ]),
    };
  }

  if (props.part === "mensili") {
    const h = history(hass, "sensor.year_power_usage_value_", 1, "mdi:calendar-month-outline");
    return {
      head: "Consumi", big: "Consumi mensili", sub: h.count ? `${fmt(h.total, 0)} ${h.unit} in ${h.count} mesi · media ${fmt(h.avg, 0)} ${h.unit}/mese` : "nessun dato storico",
      body: c.blocks([
        { type: "list", title: "Questo mese", items: [
          { entity: "sensor.energyspenthome", name: "Consumo mensile attuale", icon: "mdi:flash", decimals: 1 },
          { entity: "sensor.energy_daily_home", name: "Consumo giornaliero", icon: "mdi:flash-outline", decimals: 1 },
        ] },
        { type: "list", title: "Storico consumi", meta: "ultimi 12 mesi", items: h.items },
        buttons([
          ["input_button.aggiorna_sensori_mensili", "Aggiorna sensori mensili", "mdi:refresh"],
          ["input_button.reset_consumi_mensili", "Reset consumi mensili", "mdi:calendar-refresh-outline"],
        ]),
      ]),
    };
  }

  if (props.part === "costi") {
    const h = history(hass, "sensor.year_energy_cost_value_", 2, "mdi:cash");
    const u = h.unit || "€";
    return {
      head: "Consumi", big: "Costi mensili", sub: h.count ? `${fmt(h.total, 2)} ${u} in ${h.count} mesi · media ${fmt(h.avg, 2)} ${u}/mese` : "nessun dato storico",
      body: c.blocks([
        { type: "list", title: "Questo mese", items: [
          { entity: "sensor.costo_mese_consumi", name: "Costo energia mensile", icon: "mdi:cash-clock", decimals: 2 },
          { entity: "input_number.costo_energia", name: "Prezzo energia", icon: "mdi:currency-eur" },
        ] },
        { type: "list", title: "Storico costi", meta: "ultimi 12 mesi", items: h.items },
        buttons([
          ["input_button.aggiorna_sensori_mensili", "Aggiorna sensori mensili", "mdi:refresh"],
          ["input_button.reset_costi_mensili", "Reset costi mensili", "mdi:calendar-refresh-outline"],
        ]),
      ]),
    };
  }

  return { head: "Consumi", big: "Consumi", sub: "", body: c.html`` };
}

export default {
  name: "consumi",
  // Il componente vive solo nei pop-up: nella pagina non disegna nulla.
  render(props, { nothing }) { return nothing; },
  popup(pop, c, wrap) {
    const x = parts(pop.props || {}, c);
    return wrap(x.head, x.big, x.sub, x.body);
  },
};
