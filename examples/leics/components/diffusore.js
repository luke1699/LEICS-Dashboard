// /config/www/leics/components/diffusore.js  (da elencare in site.yaml → components:)
// Scheda per un diffusore di essenze comandato da pulsanti (IR/RF): pulsante timer (cambia la durata),
// pulsante LED (cambia il colore) e un timer che mostra se è in funzione e fino a quando.
// Tocco sulla scheda = dettagli del timer.
//
//   - type: diffusore
//     name: Diffusore
//     timer: timer.timer_deo               # stato e fine del timer
//     timer_button: button.minuti          # button.press: passa alla durata successiva
//     led_button: button.led               # button.press: passa al colore successivo
//     led_counter: counter.led_deo         # 1…8 = colore del LED, altro = spento
//     icon: mdi:scent                      # facoltativo

// colori del LED in base al contatore (gli stessi della scheda mushroom originale)
const LED = { 1: "orange", 2: "red", 3: "blue", 4: "green", 5: "yellow", 6: "cyan", 7: "pink", 8: "white" };

const hhmm = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
};

export default {
  name: "diffusore",
  kind: "card",
  render(props, c) {
    const { html, ui, state, call, action } = c;
    const t = props.timer ? state(props.timer) : null;
    const cnt = props.led_counter ? state(props.led_counter) : null;
    const led = LED[parseInt(cnt?.state, 10)] || null;
    const down = t?.state === "unavailable";
    const active = t?.state === "active", paused = t?.state === "paused";

    const press = (id) => (ev) => { ev.stopPropagation(); if (id) call("button", "press", { entity_id: id }); };

    const status = down ? "Non disponibile" : active ? "Acceso" : paused ? "In pausa" : "Spento";
    const label = active && t.attributes.finishes_at ? `fino alle ${hhmm(t.attributes.finishes_at)}`
      : paused && t.attributes.remaining ? `restano ${String(t.attributes.remaining).replace(/\.\d+$/, "")}`
      : "";

    const buttons = [
      props.timer_button ? html`<button title="Timer: cambia durata" @click=${press(props.timer_button)}><ha-icon icon="mdi:timer"></ha-icon></button>` : null,
      props.led_button ? html`<button class=${led ? "on" : ""} title="LED: cambia colore" @click=${press(props.led_button)}><ha-icon icon="mdi:led-on" style=${led ? `color:${led}` : "opacity:.45"}></ha-icon></button>` : null,
    ].filter(Boolean);

    const pr = ui.press({ tap: t ? action("more-info", t) : null, hold: null });

    return html`<style>.card.dif .ctl button.on{background:rgba(255,255,255,.22)}</style>
      <div class="card dif ${active ? "on" : ""} ${down ? "unavailable" : ""}" ${pr}>
        <div class="n">${props.name || "Diffusore"}</div>
        <div class="s">${status}</div>
        ${label ? html`<div class="lbl">${label}</div>` : ""}
        <div class="i">${ui.anyIco(props.icon || "mdi:scent")}</div>
        ${buttons.length ? html`<div class="ctl">${buttons}</div>` : ""}
      </div>`;
  },
};
