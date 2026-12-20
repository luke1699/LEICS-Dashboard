// /config/www/leics/components/split-popups.js  (da elencare in site.yaml → components:)
// Un solo componente "split" con i pop-up di Timer AC, Temperature e soglie, Programmi, Stanze e Porte/finestre.
// Aperto da  tap: { popup: split, part: timer1 | timer2 | timer3 | temperature | programmi | stanza | contatti, room: … }
// La firma di wrap è quella del pannello: wrap(titolo, grande, sottotitolo, corpo). Il corpo usa i blocchi YAML
// (ctx.blocks) e la scheda termostato vera (ctx.ui.entityCard), quindi la grafica è quella di LEICS.

const TIMERS = {
  timer1: { title: "Timer 1", room: "Soggiorno", split: "input_select.ac_list", hvac: "input_select.lista_modalita_hvac", dur: "input_datetime.ac_timer", timer: "timer.timer_ac_soggiorno" },
  timer2: { title: "Timer 2", room: "Camera", split: "input_select.ac_list_2", hvac: "input_select.lista_modalita_hvac_lista_2", dur: "input_datetime.ac_timer_2", timer: "timer.timer_ac_camera" },
  timer3: { title: "Timer 3", room: "Cameretta", split: "input_select.ac_list_3", hvac: "input_select.lista_modalita_hvac_lista_3", dur: "input_datetime.ac_timer_3", timer: "timer.timer_ac_cameretta" },
};

const ROOMS = {
  soggiorno: { title: "Soggiorno", c: "climate.soggiorno", t: "sensor.stanza_temperatura", h: "sensor.stanza_umidita" },
  camera: { title: "Camera", c: "climate.camera", t: "sensor.stanza_temperatura_2", h: "sensor.sensore_rm4_mini_camera_humidity" },
  cameretta: { title: "Cameretta", c: "climate.studio", t: "sensor.sensore_rm4_mini_studio_temperature", h: "sensor.sensore_rm4_mini_studio_humidity" },
  bagno: { title: "Bagno", c: "climate.termostato_bagno", t: "sensor.stanza_temperatura_3", h: "sensor.stanza_umidita_3" },
};

const DOORS = [
  ["dc2b", "Porta balcone", "mdi:door"],
  ["919e", "Finestra bagno", "mdi:window-closed"],
  ["17a0", "Finestra cucina", "mdi:window-closed"],
  ["adb1", "Finestra camera", "mdi:window-closed"],
  ["2fb4", "Finestra cameretta", "mdi:window-closed"],
];

const SEASON = {
  inverno: { title: "Inverno", sw: "input_boolean.on_off_inverno", items: [
    { entity: "input_number.temperatura_target_inverno", name: "Temperatura target", sub: "obiettivo da raggiungere", icon: "mdi:target" },
    { entity: "input_number.temperatura_accensione_inverno", name: "Temperatura accensione", sub: "sotto questa soglia si accende", icon: "mdi:thermometer-chevron-down" },
    { entity: "input_number.impostazione_temperatura_inverno", name: "Temperatura impostata", sub: "valore inviato allo split", icon: "mdi:thermostat" },
  ] },
  estate: { title: "Estate", sw: "input_boolean.on_off_estate", items: [
    { entity: "input_number.temperatura_target_estate", name: "Temperatura target", sub: "obiettivo da raggiungere", icon: "mdi:target" },
    { entity: "input_number.temperatura_accensione_estate", name: "Temperatura accensione", sub: "sopra questa soglia si accende", icon: "mdi:thermometer-chevron-up" },
    { entity: "input_number.impostazione_temperatura_estate", name: "Temperatura impostata", sub: "valore inviato allo split", icon: "mdi:thermostat" },
  ] },
};

const TIMER_IT = { idle: "fermo", active: "in corso", paused: "in pausa" };
const off = (sw) => ({ entity: sw, state_not: "on" });
const on = (hass, id) => hass.states[id]?.state === "on";
const val = (hass, id, dec) => {
  const s = hass.states[id]; if (!s) return "–";
  const n = parseFloat(s.state); return Number.isFinite(n) ? n.toFixed(dec) : s.state;
};

// Riga con selettore data/ora per un input_datetime (usa has_date / has_time dell'entità). Stile delle righe LEICS.
const FIELD = "width:100%;min-width:0;height:36px;padding:0 10px;border:1px solid var(--line);border-radius:var(--r-sm);background:rgba(0,0,0,.25);color:#fff;color-scheme:dark;font:inherit;font-size:13px;font-weight:600;box-sizing:border-box";
function dateTimeRow(c, id, name, sub, icon) {
  const { html, ui, hass } = c, s = hass.states[id];
  if (!s) return ui.row({ icon: "mdi:help-circle-outline", raw: true, name, sub: `entità non trovata: ${id}`, dim: true });
  const a = s.attributes, hasDate = a.has_date !== false, hasTime = a.has_time !== false;
  const kind = hasDate && hasTime ? "datetime-local" : hasDate ? "date" : "time";
  const st = String(s.state || ""), ok = !["unknown", "unavailable", ""].includes(st);
  const value = !ok ? "" : kind === "datetime-local" ? st.slice(0, 16).replace(" ", "T") : kind === "date" ? st.slice(0, 10) : st.slice(0, 5);
  const save = (e) => {
    const v = e.target.value; if (!v) return;
    const data = kind === "datetime-local" ? { datetime: `${v.replace("T", " ")}:00` } : kind === "date" ? { date: v } : { time: `${v}:00` };
    c.call("input_datetime", "set_datetime", { entity_id: id, ...data });
  };
  return html`<div class="srow lsel">${ui.anyIco(icon)}<div class="nm">${name}<small>${sub}</small></div>
    <input type=${kind} .value=${value} style=${FIELD} @change=${save}></div>`;
}

// Card di controllo del timer AC: stato, durata modificabile e -5 / +5 minuti.
// -5 / +5: a timer in corso o in pausa cambiano il tempo rimasto (timer.change); a timer fermo cambiano la durata impostata.
const TBTN = "flex:1;min-width:0;height:40px;display:flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--line);border-radius:var(--r-sm);background:rgba(255,255,255,.1);color:#fff;font:inherit;font-size:13px;font-weight:600;cursor:pointer;padding:0";
const clock = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }); };

function timerBlock(c, x) {
  const { html, ui, hass } = c, t = hass.states[x.timer];
  const st = t?.state, active = st === "active", paused = st === "paused", running = active || paused;
  const dur = hass.states[x.dur], da = dur?.attributes || {};
  const durOk = !!dur && da.has_time !== false && da.has_date !== true && /^\d{1,2}:\d{2}/.test(dur.state);
  const left = active && t.attributes.finishes_at ? `fino alle ${clock(t.attributes.finishes_at)}`
    : paused && t.attributes.remaining ? `restano ${String(t.attributes.remaining).replace(/\.\d+$/, "")}` : "timer fermo";

  const step = (min) => (ev) => {
    ev.stopPropagation();
    if (running) { c.call("timer", "change", { entity_id: x.timer, duration: `${min < 0 ? "-" : ""}00:05:00` }); return; }
    const [h, m] = dur.state.split(":").map(Number);
    const tot = Math.min(23 * 60 + 59, Math.max(5, h * 60 + m + min));
    const p = (n) => String(n).padStart(2, "0");
    c.call("input_datetime", "set_datetime", { entity_id: x.dur, time: `${p(Math.floor(tot / 60))}:${p(tot % 60)}:00` });
  };
  const off = !running && !durOk;
  const btn = (icon, label, min) => html`<button style=${TBTN + (off ? ";opacity:.35;cursor:default" : "")} ?disabled=${off} @click=${step(min)}><ha-icon icon=${icon}></ha-icon>${label}</button>`;

  return ui.block("Controllo timer", [
    html`<div class="srow">${ui.anyIco("mdi:timer-sand")}<div class="nm">${running ? (active ? "In corso" : "In pausa") : "Fermo"}<small>${left}</small></div></div>`,
    dateTimeRow(c, x.dur, "Durata", "durata del timer", "mdi:timer-cog-outline"),
    html`<div style="display:flex;gap:10px;padding:12px 20px">${btn("mdi:minus", "5 min", -5)}${btn("mdi:plus", "5 min", 5)}</div>`,
  ]);
}

// ─── Editor fasce orarie per un'entità schedule ──────────────────────────────────────────────────────
// Le fasce di uno schedule NON stanno negli attributi dell'entità: si leggono e si scrivono via websocket
// (schedule/list e schedule/update). Funziona solo per schedule creati da interfaccia (editable: true);
// quelli definiti in YAML restano in sola lettura. Ogni modifica valida viene salvata subito.
// È un custom element a sé (senza shadow DOM, quindi eredita gli stili .srow del pannello) così il suo stato
// locale non viene azzerato quando il pop-up si ridisegna a ogni cambio di hass.
const WEEK = [
  ["monday", "Lun", "Lunedì"], ["tuesday", "Mar", "Martedì"], ["wednesday", "Mer", "Mercoledì"], ["thursday", "Gio", "Giovedì"],
  ["friday", "Ven", "Venerdì"], ["saturday", "Sab", "Sabato"], ["sunday", "Dom", "Domenica"],
];
const toSec = (t) => { const [h = 0, m = 0, s = 0] = String(t).split(":").map(Number); return h * 3600 + m * 60 + s; };
const p2 = (n) => String(n).padStart(2, "0");
const fromSec = (n) => (n >= 86400 ? "24:00:00" : `${p2(Math.floor(n / 3600))}:${p2(Math.floor((n % 3600) / 60))}:00`);
const shortT = (t) => (/^24:00/.test(String(t)) ? "00:00" : String(t).slice(0, 5)); // 24:00 si mostra come 00:00
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const DAYPILL = "flex:1;min-width:0;height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px solid var(--line);border-radius:var(--r-sm);background:rgba(255,255,255,.1);color:#fff;font:inherit;font-size:13px;font-weight:600;cursor:pointer;padding:0";
const SLOTFIELD = FIELD + ";width:auto;flex:1 1 0;min-width:0;max-width:none;margin:0";
const SLOTROW = "display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;gap:8px;padding:10px 20px;border-top:1px solid var(--line);box-sizing:border-box;width:100%";

class LeicsScheduleEditor extends HTMLElement {
  constructor() {
    super();
    this._day = (new Date().getDay() + 6) % 7; // giorno corrente (lun = 0)
    this._work = null; this._item = null; this._msg = ""; this._bad = false;
    this._busy = false; this._dirty = false; this._started = false; this._ro = false;
    this.addEventListener("click", (e) => this._onClick(e));
    this.addEventListener("change", (e) => this._onChange(e));
  }
  set hass(h) {
    this._hass = h;
    const st = h.states[this.entity], stamp = st && st.last_updated;
    if (!this._started) { this._started = true; this._stamp = stamp; this._load(); return; }
    if (stamp !== this._stamp) { this._stamp = stamp; if (!this._busy && !this._dirty) this._load(); } // modifica esterna
  }
  get hass() { return this._hass; }

  _ws(msg) { const h = this._hass; return h.callWS ? h.callWS(msg) : h.connection.sendMessagePromise(msg); }

  async _load() {
    try {
      const st = this._hass.states[this.entity];
      this._ro = st?.attributes?.editable === false;
      const list = await this._ws({ type: "schedule/list" });
      const id = this.entity.split(".")[1];
      const it = list.find((x) => x.id === id) || list.find((x) => x.name === st?.attributes?.friendly_name);
      if (!it) throw new Error(`schedule non trovato: ${this.entity}`);
      this._item = it; this._work = this._clone(it);
      this._msg = this._ro ? "Calendario definito in YAML: non modificabile da qui." : ""; this._bad = false;
    } catch (err) {
      this._work = null; this._msg = `Impossibile leggere il calendario: ${err?.message || err?.code || "errore"}`; this._bad = true;
    }
    this._render();
  }
  _clone(it) { const o = {}; WEEK.forEach(([k]) => { o[k] = (it[k] || []).map((s) => ({ ...s })); }); return o; }

  _validate() {
    for (const [k, , name] of WEEK) {
      const l = [...this._work[k]].sort((a, b) => toSec(a.from) - toSec(b.from));
      let prev = 0;
      for (const s of l) {
        const a = toSec(s.from), b = toSec(s.to);
        if (!(a < b)) return `${name}: l'inizio deve precedere la fine`;
        if (a < prev) return `${name}: fasce sovrapposte`;
        prev = b;
      }
    }
    return "";
  }

  async _save() {
    const err = this._validate();
    if (err) { this._msg = `${err} — non salvato`; this._bad = true; this._dirty = true; this._render(); return; }
    WEEK.forEach(([k]) => this._work[k].sort((a, b) => toSec(a.from) - toSec(b.from)));
    const msg = { type: "schedule/update", schedule_id: this._item.id, name: this._item.name };
    if (this._item.icon) msg.icon = this._item.icon;
    WEEK.forEach(([k]) => { msg[k] = this._work[k].map((s) => ({ ...s })); });
    this._busy = true; this._msg = "Salvataggio…"; this._bad = false; this._render();
    try {
      const res = await this._ws(msg);
      this._item = res || { ...this._item, ...this._work }; this._work = this._clone(this._item);
      this._msg = "Salvato"; this._dirty = false;
    } catch (e) {
      this._msg = `Salvataggio non riuscito: ${e?.message || e?.code || "errore"}`; this._bad = true; this._dirty = true;
    }
    this._busy = false; this._render();
  }

  _onClick(e) {
    const b = e.target.closest("[data-act]"); if (!b || this._ro || !this._work) return;
    e.stopPropagation();
    const list = this._work[WEEK[this._day][0]], act = b.dataset.act;
    if (act === "day") { this._day = Number(b.dataset.d); this._render(); return; }
    if (this._busy) return;
    if (act === "del") { list.splice(Number(b.dataset.i), 1); this._save(); return; }
    if (act === "add") {
      const last = list.reduce((m, s) => Math.max(m, toSec(s.to)), 0);
      let from, to;
      if (!list.length) { from = 8 * 3600; to = 9 * 3600; }
      else if (last > 86400 - 1800) { this._msg = "Nessuno spazio libero dopo l'ultima fascia: modifica quelle esistenti."; this._bad = true; this._render(); return; }
      else { from = last; to = Math.min(last + 3600, 86400); }
      list.push({ from: fromSec(from), to: fromSec(to) });
      this._save();
    }
  }

  _onChange(e) {
    const inp = e.target.closest("input[data-i]"); if (!inp || this._ro || this._busy || !this._work) return;
    e.stopPropagation();
    const v = inp.value, slot = this._work[WEEK[this._day][0]][Number(inp.dataset.i)];
    if (!v || !slot) { this._render(); return; }
    // "to" = 00:00 significa fine giornata (24:00:00)
    slot[inp.dataset.f] = inp.dataset.f === "to" && v === "00:00" ? "24:00:00" : `${v}:00`;
    this._save();
  }

  _render() {
    if (!this._work) { this.innerHTML = `<div class="srow"><div class="nm" style="${this._bad ? "color:#ff8a80" : ""}">${esc(this._msg || "Caricamento…")}</div></div>`; return; }
    const [key, , dayName] = WEEK[this._day], list = this._work[key], dis = this._ro || this._busy ? "disabled" : "";
    const tabs = WEEK.map(([k, s], i) => {
      const n = this._work[k].length, sel = i === this._day;
      return `<button data-act="day" data-d="${i}" style="${DAYPILL}${sel ? ";background:rgba(255,255,255,.3);border-color:rgba(255,255,255,.6)" : ""}">${s}<small style="font-size:10px;opacity:.7">${n ? n : "–"}</small></button>`;
    }).join("");
    const summary = list.length ? list.map((s) => `${shortT(s.from)}–${shortT(s.to)}`).join(" · ") : "nessuna fascia (spento tutto il giorno)";
    const rows = list.map((s, i) => `<div style="${SLOTROW}"><ha-icon icon="mdi:clock-outline" style="flex:none"></ha-icon>
      <input type="time" data-i="${i}" data-f="from" value="${shortT(s.from)}" ${dis} style="${SLOTFIELD}"><span style="opacity:.6;flex:none">–</span>
      <input type="time" data-i="${i}" data-f="to" value="${shortT(s.to)}" ${dis} style="${SLOTFIELD}">
      ${this._ro ? "" : `<button data-act="del" data-i="${i}" ${dis} title="Elimina fascia" style="${TBTN};flex:none;width:36px;height:36px;margin-left:4px"><ha-icon icon="mdi:trash-can-outline"></ha-icon></button>`}</div>`).join("");
    this.innerHTML = `<div style="display:flex;gap:6px;padding:12px 20px 4px">${tabs}</div>
      <div class="srow"><ha-icon icon="mdi:calendar-today" style="flex:none"></ha-icon><div class="nm">${dayName}<small>${esc(summary)}</small></div></div>
      ${rows}
      ${this._ro ? "" : `<div style="padding:12px 20px 4px"><button data-act="add" ${dis} style="${TBTN};width:100%"><ha-icon icon="mdi:plus"></ha-icon>Aggiungi fascia</button></div>`}
      <div style="padding:6px 20px 12px;font-size:12px;color:${this._bad ? "#ff8a80" : "rgba(255,255,255,.6)"}">${esc(this._msg)}</div>`;
  }
}
if (!customElements.get("leics-schedule-editor")) customElements.define("leics-schedule-editor", LeicsScheduleEditor);

function seasonBlocks() {
  const { inverno, estate } = SEASON;
  const list = (x, visible) => ({ type: "list", title: x.title, items: x.items, visible });
  return [
    { type: "pills", items: [
      { entity: estate.sw, name: "Estate", icon: "mdi:weather-sunny" },
      { entity: inverno.sw, name: "Inverno", icon: "mdi:snowflake" },
    ] },
    list(inverno, { entity: inverno.sw, state: "on" }),            // stagione attiva: solo le sue soglie
    list(estate, { entity: estate.sw, state: "on" }),
    list(inverno, [off(estate.sw), off(inverno.sw)]),               // nessuna stagione (manuale): entrambe
    list(estate, [off(estate.sw), off(inverno.sw)]),
    { type: "list", title: "Diagnostica", items: [
      { entity: "input_boolean.debug_climate_logs", name: "Log climatizzazione", icon: "mdi:bug-outline" },
    ] },
  ];
}

function parts(props, c) {
  const { hass, html, ui } = c, part = props.part;

  if (TIMERS[part]) {
    const x = TIMERS[part], st = hass.states[x.timer]?.state;
    return {
      head: "Timer AC", big: x.title, sub: `${x.room} · ${TIMER_IT[st] || st || "–"}`,
      body: html`${c.blocks([
        { type: "list", title: "Impostazioni", items: [
          { entity: x.split, name: "Split", icon: "mdi:air-conditioner" },
          { entity: x.hvac, name: "Modalità", icon: "mdi:tune-variant" },
        ] },
      ])}<div class="sblks" style="margin-top:6px">${timerBlock(c, x)}</div>`,
    };
  }

  if (part === "temperature") {
    const e = on(hass, SEASON.estate.sw), i = on(hass, SEASON.inverno.sw);
    return { head: "Clima", big: "Temperature e soglie", sub: e && i ? "Estate + Inverno" : e ? "Estate" : i ? "Inverno" : "Manuale", body: c.blocks(seasonBlocks()) };
  }

  if (part === "programmi") {
    const n = ["soggiorno", "camera", "studio"].filter((k) => on(hass, `input_boolean.automazioni_${k}`)).length;
    return {
      head: "Clima", big: "Programmi e automazioni", sub: `${n} / 3 stanze attive`,
      body: html`${c.blocks([
        { type: "list", title: "Automazioni stanze", items: [
          { entity: "input_boolean.automazioni_soggiorno", name: "Soggiorno", icon: "mdi:sofa" },
          { entity: "input_boolean.automazioni_camera", name: "Camera", icon: "mdi:bed" },
          { entity: "input_boolean.automazioni_studio", name: "Cameretta", icon: "mdi:teddy-bear" },
        ] },
        { type: "list", title: "Schedulazione", items: [
          { entity: "input_boolean.automazione_schedulazione_attiva", name: "Schedulazione automazioni", icon: "mdi:calendar-check" },
        ] },
      ])}<div class="sblks" style="margin-top:6px">${ui.block("Calendario · fasce orarie", [
        html`<leics-schedule-editor .entity=${"schedule.programmazione"} .hass=${hass}></leics-schedule-editor>`,
      ])}${ui.block("Partenza e arrivo", [
        dateTimeRow(c, "input_datetime.accensione_automazioni_split", "Arrivo", "accensione automazioni split", "mdi:calendar-arrow-right"),
        dateTimeRow(c, "input_datetime.spegnimento_split", "Partenza", "Spegnimento split", "mdi:calendar-arrow-left"),
      ])}</div>`,
    };
  }

  if (part === "stanza") {
    const r = ROOMS[props.room] || ROOMS.soggiorno;
    // La scheda termostato vera, a grandezza piena: fuori dalla griglia .cgrid (che la schiaccia a 150 px e fa
    // sovrapporre nome e pulsanti), dentro un contenitore normale prende l'altezza standard delle schede.
    return {
      head: "Ambienti", big: r.title, sub: `${val(hass, r.t, 1)}° · ${val(hass, r.h, 0)}% umidità`,
      body: html`<div style="display:flex;justify-content:center;margin-top:14px">${ui.entityCard(r.c)}</div>${c.blocks([
        { type: "list", title: "Sensori", items: [
          { entity: r.t, name: "Temperatura", icon: "mdi:thermometer" },
          { entity: r.h, name: "Umidità", icon: "mdi:water-percent" },
        ] },
      ])}`,
    };
  }

  if (part === "contatti") {
    const open = DOORS.filter(([id]) => on(hass, `binary_sensor.shelly_blu_door_window_${id}_window`)).length;
    return {
      head: "Ambienti", big: "Porte e finestre", sub: `${open} aperte`,
      body: c.blocks([{
        type: "list", title: "Stato e batteria",
        items: DOORS.map(([id, name, icon]) => ({
          entity: `binary_sensor.shelly_blu_door_window_${id}_window`, name, icon,
          sub: `batteria [[ sensor.shelly_blu_door_window_${id}_battery | 0 ]]%`,
          value: `{{ 'Aperta' if is_state('binary_sensor.shelly_blu_door_window_${id}_window', 'on') else 'Chiusa' }}`,
          highlight: { state: "on" },
        })),
      }]),
    };
  }

  return { head: "Split", big: "Split", sub: "", body: html`` };
}

export default {
  name: "split",
  // Il componente vive solo nei pop-up: nella pagina non disegna nulla.
  render(props, { nothing }) { return nothing; },
  popup(pop, c, wrap) {
    const x = parts(pop.props || {}, c);
    return wrap(x.head, x.big, x.sub, x.body);
  },
};