# LEICS Dashboard

**Pannello per Home Assistant guidato da file YAML.** Fork di [HaCasa Nova](https://github.com/damianeickhoff/HaCasa) (design [Homio](https://github.com/iamtherufus/Homio) di iamtherufus), esteso con pagine, stanze e componenti personalizzati per clima, energia e gestione dei carichi.

Il JavaScript decide **come** si vede un componente; i file YAML decidono **cosa** mostra ogni pagina. Nessuna build: modifichi un file e ricarichi il browser.

## Screenshot

<p align="center">
  <img src="docs/images/home.png" alt="Home di LEICS Dashboard" width="30%">
  <img src="docs/images/split.png" alt="Pagina Split Settings" width="30%">
  <img src="docs/images/consumi.png" alt="Pagina Consumi e controllo carichi" width="30%">
</p>

## Indice

1. [Cosa è LEICS e cosa è HaCasa Nova](#cosa-è-leics-e-cosa-è-hacasa-nova)
2. [Funzionalità del pannello base](#funzionalità-del-pannello-base)
3. [Novità LEICS](#novità-leics)
4. [Struttura dei file](#struttura-dei-file)
5. [site.yaml](#siteyaml)
6. [Pagine](#pagine)
7. [Blocchi](#blocchi)
8. [Opzioni comuni e template](#opzioni-comuni-e-template)
9. [Stanze](#stanze)
10. [Home](#home)
11. [Pagina Split Settings](#pagina-split-settings)
12. [Pagina Consumi](#pagina-consumi)
13. [Pagina Panoramica](#pagina-panoramica)
14. [Componenti JS](#componenti-js)
15. [Popup](#popup)
16. [Entità e helper richiesti](#entità-e-helper-richiesti)
17. [Installazione](#installazione)
18. [Configurazione](#configurazione)
19. [Creare una pagina, una stanza o un componente](#creare-una-pagina-una-stanza-o-un-componente)
20. [Permessi e limiti](#permessi-e-limiti)
21. [Risoluzione dei problemi](#risoluzione-dei-problemi)
22. [Sviluppo](#sviluppo)
23. [Contribuire, crediti e licenza](#contribuire-crediti-e-licenza)

---

## Cosa è LEICS e cosa è HaCasa Nova

| Parte | Origine |
| --- | --- |
| Pannello, stanze dalle aree, card, popup, impostazioni per utente, pagine integrate | HaCasa Nova (upstream) |
| Design, sfondi, vetro smerigliato, navigazione a pillole | Homio |
| `site.yaml`, pagine, stanze, componenti `split-*`, `consumi-popups`, `distacco-carichi`, `barre`, `diffusore`, `sticky-header` | LEICS |

## Funzionalità del pannello base

- **Home** con saluto, meteo, avvisi, persone e sicurezza.
- **Pagine stanza**: una per area, con foto, temperatura, umidità e una striscia di card.
- **Card**: luci, interruttori, prese smart, media, tapparelle, termostati, ventilatori, serrature, aspirapolvere, telecamere, elettrodomestici, scene e card template.
- **Pagine integrate**: Sensori, Energia, Automazioni, Telecamere, Sistema.
- **Attenzione**: dispositivi non disponibili, batterie, aggiornamenti e notifiche.
- **Popup di dettaglio** per ogni card, con storico delle ultime 24 ore.
- **Impostazioni per card e per utente**, esportabili in JSON.
- **Nessuna dipendenza**: niente button-card, card-mod, layout-card né temi.

## Novità LEICS

- **`site.yaml`** come unico punto di controllo: titolo, stanze e ordine, grafici, menu, pagine, componenti.
- **Pagine YAML** `consumi` e `split` che rimpiazzano le vecchie viste Lovelace.
- **Stanze personalizzate** da YAML con pillole di stato, card nascoste e card aggiuntive.
- **Controllo carichi** con distacco automatico in base alla potenza.
- **Popup dedicati** per clima, timer AC, programmi, consumi e storico.
- **Editor del calendario settimanale** (helper `schedule`) dentro un popup.
- **Grafico Andamento elettricità** con flussi e storico 6h / 24h / 7g.
- **Componenti propri**: barre di avanzamento, scheda diffusore, intestazione fissa.
- **Template** `[[ entità | decimali ]]` e Jinja `{{ }}`.
- **Ricaricamento automatico** dei file (`reload`) mentre lavori.

## Struttura dei file

```
/config/www/leics/
  site.yaml
  pages/
    consumi.yaml        Consumi e controllo carichi
    split.yaml          Split Settings (/leics/split)
    panoramica.yaml     esempio con tutti i componenti integrati
  rooms/
    home.yaml           schede della home
    soggiorno.yaml  cucina.yaml  camera_da_letto.yaml
    cameretta.yaml  bagno.yaml   balcone.yaml  disinpegno.yaml
  components/
    barre.js              barre di avanzamento per sensori
    diffusore.js          scheda per diffusore di essenze
    sticky-header.js      intestazione fissa in alto
    split-popups.js       popup clima (timer, soglie, programmi, stanze, contatti)
    split-calendario.js   editor del calendario settimanale
    consumi-popups.js     popup consumi (andamento, carichi, allerta, mensili, costi)
```

Nel repo: `examples/leics` (esempi), `docs/` (documentazione), `src/` (sorgenti), `theme/`, `icons/`, `dist/` (bundle).

## site.yaml

| Chiave | Funzione |
| --- | --- |
| `reload` | Rilegge i file ogni N secondi mentre lavori; `0` = solo all'apertura. |
| `settings` | Impostazioni del pannello, con le stesse chiavi dell'export JSON. Hanno la precedenza su quelle salvate dall'interfaccia. |
| `settings.bottomTabs` | Le due scorciatoie nella barra in basso su telefono (`consumi`, `split`). |
| `settings.title` | Titolo del pannello (qui *Sea House 2*). |
| `settings.rooms` | Stanze e ordine nella navigazione (id, slug o nome dell'area). |
| `settings.graphs` | Grafici (`id`, `hours`, `entity`, `name`, `room`) usati dalle card `graph:<id>` delle stanze. |
| `settings.energy` | Sensori energia (`power`, `today`, `price`), disponibile ma commentato. |
| `menu` | Voci del menu *Altro*: chiavi di pagina oppure link con `label`, `sub`, `icon`, `path`. |
| `pages` | Le pagine da caricare (`consumi` = `pages/consumi.yaml`). Una pagina con la chiave di una integrata la sostituisce. |
| `rooms` | Un file YAML per la home e per ogni stanza. Senza voce, schede automatiche. |
| `components` | I file JS caricati a runtime. |

Pagine integrate richiamabili nel menu: `energie`, `sensoren`, `automatiseringen`, `cameras`, `systeem`. Una pagina non elencata nel menu resta raggiungibile dal suo URL.

## Pagine

```yaml
title: Consumi
description: potenza, controllo carichi, impostazioni
icon: mdi:flash-outline
ha: /energy
sub: "[[ sensor.energy_power_sh2 | 0 ]] W · [[ sensor.costo_mese_consumi | 2 ]] € questo mese"

blocks:
  - type: sticky-header
  - type: kpis
    items: [ ... ]
```

| Campo | Significato |
| --- | --- |
| `title`, `description`, `icon` | Titolo, descrizione breve e icona MDI |
| `ha` | Percorso di Home Assistant collegato (es. `/energy`) |
| `sub` | Sottotitolo dinamico, accetta template |
| `blocks` | Lista ordinata di blocchi |

Header, navigazione e sfondo li fornisce il pannello. Un blocco sconosciuto o in errore mostra un riquadro rosso con il motivo, la pagina resta in piedi.

## Blocchi

| Blocco | Cosa fa |
| --- | --- |
| `kpis` | Tessere di riepilogo con `label`, `name`, `icon`, `value` o `entity`, `unit`, `prefix`, `decimals`, `bar`, `highlight`, `history`. |
| `heading` | Titolo di sezione (`text`, `sub`). |
| `pills` | Pillole che accendono/spengono un'entità o eseguono un servizio (`tap: { service, target }`). |
| `card` | Scheda singola. Schede di fila formano una griglia. `visible` la mostra solo se la condizione vale. |
| `cards` | Schede generate da `query` (es. tutte le luci accese). |
| `list` | Righe a mano (`items`) o da `query`, con `row`, `meta`, `empty`. Due liste di fila vanno in colonne affiancate. |
| `section` | Gruppo di blocchi con un titolo. |
| `text` | Testo libero. |
| `hourly` | Grafico orario di una o più entità (`entities`, `meta`). |
| `page` | Inserisce pezzi di una pagina integrata (`page: energie`, `parts: [kpis]`). |
| `distacco-carichi` | Controllo del distacco carichi (vedi sotto). |
| `barre`, `diffusore`, `sticky-header` | Componenti LEICS (vedi [Componenti JS](#componenti-js)). |

**`list` con `query`:** filtra per `domain`, `device_class`, `unit`, `min`, `state`, ordina con `sort` (`-value` = decrescente), limita con `limit`, esclude con `exclude`.

**`distacco-carichi`:**

| Parametro | Significato |
| --- | --- |
| `title` | Titolo |
| `house` | `input_select` con la potenza di casa |
| `limit` | `input_number` con la soglia massima |
| `numbers` | Soglie e tempi modificabili (`name`, `icon`) |
| `power` | Schema dei sensori di potenza, `{n}` = numero del carico |
| `switches` | Schema degli interruttori, `{n}` = numero del carico |
| `slots` | Numero di carichi gestiti (10) |

## Opzioni comuni e template

| Opzione | Effetto |
| --- | --- |
| `highlight: { entity, state }` | Evidenzia se l'entità ha quello stato |
| `highlight: { entity, state_not: [...] }` | Evidenzia se lo stato non è tra quelli elencati |
| `highlight: { above: N }` | Evidenzia sopra la soglia |
| `visible: { entity, state_not }` | Mostra la scheda solo se la condizione vale |
| `tap` | `{ popup, part }`, `{ page }`, `{ navigate }`, `{ service, target }`, `more-info`, `none` |
| `decimals`, `unit`, `prefix` | Formattazione del valore |
| `bar: { max }` | Barra proporzionale al massimo |
| `history` | Minigrafico |

**Template:**

- `[[ entità | decimali ]]` legge lo stato, con arrotondamento opzionale.
- `{{ ... }}` è un template Jinja di Home Assistant (richiede un utente amministratore).
- `$energy.power`, `$energy.today`, `$home.alarm` sono alias di entità configurate nel pannello.

## Stanze

Ogni stanza ha un file in `rooms/`, registrato in `site.yaml → rooms`.

| Chiave | Significato |
| --- | --- |
| `mode` | `only` = solo queste schede; `append` = automatiche e poi queste; `prepend` = queste e poi le automatiche |
| `title` | Rinomina la stanza |
| `image` | Foto della stanza |
| `hide` | Schede automatiche da togliere (entità, `device:<id>`, `graph:<id>`) |
| `pills` | Pillole di stato sotto il titolo, visibili in base a un'altra entità (`visEntity`, `visOp`, `visValue`) |
| `cards` | Schede: chiavi del pannello (`air`, `scenes`, `presets`), entità, oggetti con impostazioni, componenti |

Stanze configurate:

| Stanza | Contenuto principale |
| --- | --- |
| **Soggiorno** | Qualità dell'aria (`prepend`). |
| **Cucina** | Luce, forno, induzione, lavatrice e microonde con consumo; pillola finestra. |
| **Camera da letto** | Aria, clima, luci, TV, diffusore, batteria di iPhone e iPad; pillole presenza, movimento e finestra. |
| **Cameretta** | Aria (solo con il sensore IAQ), clima, luce, sensore finestra con batteria; grafici nascosti. |
| **Bagno** | Aria, grafico probabilità muffa, termostato, luci; pillole finestra, movimento, occupazione. |
| **Esterne** (balcone) | Luce balcone, tapparella, luce ingresso; pillole porta ingresso e finestra balcone. |
| **Disimpegno** | Luce del disimpegno. |

## Home

`rooms/home.yaml`: `mode: only` con le schede del pannello `attention`, `weather`, `people`, `security` e una scheda **Potenza ora** (`$energy.power`) che apre la pagina Consumi. Sono pronte, commentate, `agenda`, `energy` e le schede per entità.

## Pagina Split Settings

Gestione di tre split più il termostato del bagno. URL `/leics/split`.

| Sezione | Contenuto |
| --- | --- |
| **Riepilogo** | Split accesi (su 3), temperatura media, stagione, programmi attivi (su 3). |
| **Stagione** | Pillole Estate e Inverno. La stagione risulta Estate + Inverno, Estate, Inverno o Manuale. |
| **Ambienti** | Card Soggiorno, Camera, Cameretta, Bagno con temperatura, umidità e stato del clima. Il tocco apre scheda termostato e sensori. |
| **Porte e finestre** | Conteggio dei contatti aperti; popup con stato e batteria di 5 sensori. |
| **Temperature e soglie** | Popup con soglie di Inverno o Estate secondo la stagione attiva; in modalità manuale mostra entrambe. |
| **Timer AC** | Tre timer (Fermo / In corso / In pausa). |
| **Programmi e automazioni** | Automazioni per stanza, schedulazione, calendario, Arrivo e Partenza. |
| **Calendario settimanale** | Editor delle fasce orarie di `schedule.programmazione`. |

## Pagina Consumi

| Sezione | Contenuto |
| --- | --- |
| **Potenza** | Uso attuale (barra 0–3300 W, evidenziata da 1600 W, con storico), potenza sospesa, costo del mese. Il tocco sull'uso apre il grafico Andamento. |
| **Controllo carichi** | Interruttore Power Control e blocco `distacco-carichi` per 10 carichi. |
| **Storico mensile** | Consumi e costi del mese scorso, con dettaglio per gli ultimi 12 mesi. |
| **Grandi consumatori** | I 10 sensori in watt con consumo più alto, evidenziati sopra 100 W. I sensori di servizio sono esclusi. |

Sono presenti ma commentati i blocchi *Allerta contatore* e le card *Impostazione carichi* / *Allerta contatore*: si riattivano togliendo il `#`.

## Pagina Panoramica

`pages/panoramica.yaml` è una pagina di esempio con tutti i componenti integrati: testo, pezzi della pagina Energia, grafico orario, interruttori rapidi, luci accese, batterie, automazioni, barre di umidità e schede singole. Togli ciò che non serve oppure rimuovila da `site.yaml`.

## Componenti JS

Un modulo esporta `{ name, render(props, ctx) }`. `ctx` fornisce `html`, i dati (`state`, `find`, `query`), le azioni (`call`, `more`, `go`, `popup`) e i pezzi grafici (`ui.kpi`, `ui.row`, `ui.block`, `ui.card`). Con `kind: "block"` va in colonna con le liste, con `kind: "card"` in griglia con le schede.

| Componente | Funzione |
| --- | --- |
| **`barre`** | Lista di sensori con barra di avanzamento (`title`, `entities` e/o `query`, `max`). |
| **`diffusore`** | Scheda per diffusore di essenze: stato, fine del timer, pulsante durata e pulsante colore LED (8 colori da `counter`). |
| **`sticky-header`** | Intestazione della pagina fissa in alto; il contenuto scorre sotto. Va come primo blocco. Adatta telefono, tablet e desktop; il gradiente di sfondo si cambia con `bg:`. |
| **`split-popups`** | Popup del clima: Timer AC, Temperature e soglie, Programmi, Stanze, Porte e finestre. |
| **`split-calendario`** | Editor delle fasce orarie di un `schedule`: aggiungi, togli, salva, annulla. Usa i comandi WebSocket `schedule/list` e `schedule/update`. Inline: `- type: split-calendario`. |
| **`consumi-popups`** | Popup dei consumi e grafico Andamento. |

## Popup

Si aprono con `tap: { popup: <componente>, part: <parte> }`.

| Popup | Parti |
| --- | --- |
| `split` | `timer1`, `timer2`, `timer3`, `temperature`, `programmi`, `stanza` (con `room`: soggiorno, camera, cameretta, bagno), `contatti` |
| `split-calendario` | editor del calendario settimanale |
| `consumi` | `andamento`, `carichi`, `allerta`, `mensili`, `costi` |

Dettagli:

- **Timer AC:** scelta split e modalità, durata, −5 / +5 minuti (a timer in corso cambia il tempo rimasto, a timer fermo la durata).
- **Andamento:** casa, flussi (FV, rete, batteria, auto, tutti opzionali), tessere e storico 6h / 24h / 7g. I sensori si impostano nell'oggetto `CFG` in `consumi-popups.js`.
- **Carichi:** soglie e tempi, 10 sensori di potenza, 10 interruttori.
- **Allerta:** selettore kW del contatore, accensione automatica, soglie critica e superata, priorità dei 10 carichi.
- **Mensili e costi:** valore del mese, giornaliero, prezzo energia e storico di 12 mesi.

## Entità e helper richiesti

Adatta i nomi alla tua casa.

**Clima**

- `climate.soggiorno`, `climate.camera`, `climate.studio`, `climate.termostato_bagno`
- `input_boolean.on_off_estate`, `on_off_inverno`, `debug_climate_logs`
- `input_boolean.automazioni_soggiorno`, `_camera`, `_studio`, `automazione_schedulazione_attiva`
- `input_number.temperatura_target_*`, `temperatura_accensione_*`, `impostazione_temperatura_*` (inverno ed estate)
- `input_select.ac_list`, `ac_list_2`, `ac_list_3` e `lista_modalita_hvac*`
- `input_datetime.ac_timer`, `ac_timer_2`, `ac_timer_3`, `accensione_automazioni_split`, `spegnimento_split`
- `timer.timer_ac_soggiorno`, `_camera`, `_cameretta`
- `schedule.programmazione` (creato da interfaccia, altrimenti è sola lettura)
- sensori di temperatura e umidità per stanza; 5 `binary_sensor` Shelly BLU porta/finestra

**Consumi**

- `sensor.energy_power_sh2`, `potenza_carichi_sospesa`, `costo_mese_consumi`, `energy_daily_home`, `energyspenthome`
- `sensor.year_power_usage_value_01…12`, `year_energy_cost_value_01…12`
- `input_boolean.attiva_power_control`, `power_automations_alert`
- `input_number.potenza_massima_ritardato`, `tempo_stop_ritardato`, `potenza_massima_immediato`, `tempo_start`, `attesa_stop`, `attesa_start`, `costo_energia`
- `input_select.potenza_carichi`, `carico_{n}`, `carico_{n}_potenza`, `carico_{n}_switch` (n da 1 a 10), `selettore_kw_contatore`, `accensione_automatica_carico`

**Diffusore (camera da letto):** `timer.timer_deo`, `button.minuti`, `button.led`, `counter.led_deo`.

## Installazione

Serve Home Assistant **2024.4 o successivo**.

1. Installa il pannello (HACS come repository personalizzato di tipo *Dashboard*, oppure copia a mano il file `.js` in `/config/www/`).
2. Registralo in `configuration.yaml` e riavvia:

   ```yaml
   frontend:
     extra_module_url:
       - /hacsfiles/HaCasa/hacasa-nova.js

   panel_custom:
     - name: hacasa-nova
       url_path: hacasa
       sidebar_title: LEICS
       sidebar_icon: hacasa:logo
       module_url: /hacsfiles/HaCasa/hacasa-nova.js
   ```

3. Copia `examples/leics` in `/config/www/leics/` (servita come `/local/leics/`).
4. Ricarica il browser: parte la procedura guidata.

In alternativa il pannello funziona come card (`type: custom:hacasa-nova-card`, vista *Panel*).

## Configurazione

1. Adatta entità e stanze nei file YAML.
2. Registra pagine, stanze e componenti in `site.yaml`.
3. Aggiungi le foto delle stanze in `/config/www/images/rooms/` (`soggiorno.jpg`; la home usa `home.jpg`).
4. Rifinisci da **Altro → Impostazioni**. Le impostazioni sono per utente; quelle scritte in `site.yaml → settings` hanno la precedenza.

## Creare una pagina, una stanza o un componente

**Pagina:** crea `pages/nome.yaml`, aggiungi `nome` a `pages:` e a `menu:` in `site.yaml`, ricarica. URL `/leics/nome`.

**Stanza:** crea `rooms/nome.yaml`, aggiungi la riga in `rooms:` e il nome in `settings.rooms`.

**Componente:** crea `components/nome.js` con `export default { name, render }`, elencalo in `components:` e usalo con `type: nome`. Per un popup aggiungi `popup(pop, c, wrap)` e aprilo con `tap: { popup: nome, part: ... }`. Parti da `barre.js` (il più semplice).

## Permessi e limiti

- Template `{{ }}`, ticker, aggiornamenti e l'editor del calendario richiedono un utente **amministratore**.
- Il calendario è modificabile solo per `schedule` creati da interfaccia; quelli in YAML sono in sola lettura.
- Il font Hanken Grotesk viene da Google Fonts; offline si usa il font di sistema.
- Il pannello è in sviluppo: le versioni possono cambiare comportamento.

## Risoluzione dei problemi

| Problema | Cosa controllare |
| --- | --- |
| La pagina non compare | È in `pages:` e in `menu:`? |
| Il popup non si apre | Il componente è in `components:` e il nome in `popup:` coincide? |
| Valori `{{ }}` vuoti | L'utente è amministratore? Il template è valido negli strumenti sviluppatore? |
| "Entità non trovata" | Nome sbagliato o helper non creato. |
| Calendario non trovato | Utente non amministratore o `schedule` definito in YAML. |
| Modifiche non visibili | Imposta `reload` o svuota la cache del browser. |
| Il controllo carichi non agisce | `attiva_power_control` è acceso? Gli helper `carico_{n}_*` sono compilati? |
| Intestazione fissa con sfondo diverso | Allinea `PLAIN` in `sticky-header.js` o passa `bg:`. |

## Sviluppo

```
npm install
npm run watch        # ricompila dev/build/hacasa-nova.js a ogni modifica
npm run deploy:dev   # pannello di sviluppo nel tuo Home Assistant
```

`dev/index.html` esegue il pannello fuori da Home Assistant con una casa simulata (`dev/mock-hass.js`). Le icone sono disegnate da `dev/make-icons.mjs`. La documentazione è generata con `mkdocs.yml`; le modifiche sono in [CHANGELOG.md](CHANGELOG.md).

## Contribuire, crediti e licenza

Issues e Pull Request sono benvenute: vedi [CONTRIBUTING.md](CONTRIBUTING.md) e [SECURITY.md](SECURITY.md).

- **Design:** [Homio](https://github.com/iamtherufus/Homio) di iamtherufus.
- **HaCasa / HaCasa Nova:** [Damian Eickhoff](https://github.com/damianeickhoff). Logo di Fredrik Persson.
- **LEICS:** pagine, stanze, componenti e adattamenti di [luke1699](https://github.com/luke1699).
- Costruito con [Lit](https://lit.dev). Realizzato anche con l'aiuto di assistenti AI.

Licenza [MIT](LICENSE). I crediti Homio e le licenze dei componenti inclusi sono in [NOTICE.md](NOTICE.md).
