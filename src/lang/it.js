{
  "_meta": {
    "language": "it",
    "name": "Italiano",
    "note": "Chiavi ricavate da split.yaml e consumi.yaml. Adattare i nomi delle chiavi alla struttura i18n di LEICS se diversa."
  },
  "common": {
    "on": "Acceso",
    "off": "Spento",
    "unavailable": "Non disponibile",
    "unknown": "Sconosciuto",
    "open": "Aperto",
    "closed": "Chiuso",
    "active": "Attivo",
    "inactive": "Non attivo",
    "save": "Salva",
    "cancel": "Annulla",
    "close": "Chiudi",
    "settings": "Impostazioni",
    "history": "Storico",
    "current": "Attuale",
    "this_month": "questo mese",
    "last_month": "mese scorso"
  },
  "states": {
    "timer": {
      "idle": "Fermo",
      "active": "In corso",
      "paused": "In pausa"
    },
    "season": {
      "summer_winter": "Estate + Inverno",
      "summer": "Estate",
      "winter": "Inverno",
      "manual": "Manuale"
    },
    "windows_open": "{count} aperte"
  },
  "pages": {
    "split": {
      "title": "Split Settings",
      "description": "clima, stagione, soglie, timer e programmi",
      "sub": "Split {active} attivi · {temp}° interni",
      "kpis": {
        "active": {
          "label": "Attivi",
          "name": "split accesi"
        },
        "average": {
          "label": "Media",
          "name": "temperatura interna"
        },
        "season": {
          "label": "Stagione",
          "name": "modalità automatica"
        },
        "programs": {
          "label": "Programmi",
          "name": "automazioni stanze attive"
        }
      },
      "headings": {
        "season": "Stagione",
        "rooms": "Ambienti",
        "thresholds": "Temperature e soglie",
        "timers": "Timer AC",
        "programs": "Programmi e automazioni"
      },
      "season": {
        "summer": "Estate",
        "winter": "Inverno"
      },
      "rooms": {
        "living_room": "Soggiorno",
        "bedroom": "Camera",
        "kids_room": "Cameretta",
        "bathroom": "Bagno",
        "doors_windows": {
          "name": "Porte e finestre",
          "label": "stato e batteria"
        }
      },
      "thresholds": {
        "name": "Temperature e soglie",
        "label": "soglie e target"
      },
      "timers": {
        "timer_1": "Timer 1",
        "timer_2": "Timer 2",
        "timer_3": "Timer 3"
      },
      "programs": {
        "name": "Programmi e automazioni",
        "value": "{count} / 3 stanze",
        "label": "stanze e schedulazione",
        "calendar": {
          "name": "Calendario settimanale",
          "label": "fasce orarie"
        }
      }
    },
    "consumi": {
      "title": "Consumi",
      "description": "potenza, controllo carichi, impostazioni",
      "sub": "{power} W · {cost} € questo mese",
      "kpis": {
        "usage": {
          "label": "Uso",
          "name": "potenza attuale"
        },
        "suspended": {
          "label": "Sospesa",
          "name": "potenza carichi staccati"
        },
        "cost": {
          "label": "Costo",
          "name": "questo mese"
        }
      },
      "headings": {
        "load_control": "Controllo carichi",
        "settings": "Impostazioni",
        "monthly_history": "Storico mensile"
      },
      "power_control": {
        "title": "Power control",
        "enable": "Attiva Power Control"
      },
      "meter_alert": {
        "title": "Allerta contatore",
        "name": "Allerta contatore",
        "label": "priorità carichi",
        "value": "Soglie"
      },
      "load_shedding": {
        "title": "Controllo carichi",
        "max_delayed_power": "Potenza massima ritardato",
        "stop_delay_time": "Tempo stop ritardato",
        "max_immediate_power": "Potenza massima immediato",
        "start_time": "Tempo start",
        "stop_wait": "Attesa stop",
        "start_wait": "Attesa start",
        "load_n_power": "Potenza carico {n}",
        "load_n_switch": "Interruttore carico {n}"
      },
      "load_settings": {
        "name": "Impostazione carichi",
        "value": "Soglie",
        "label": "sensori e interruttori"
      },
      "monthly": {
        "usage": {
          "name": "Consumi mensili",
          "label": "mese scorso"
        },
        "costs": {
          "name": "Costi mensili",
          "label": "mese scorso"
        }
      },
      "top_consumers": {
        "title": "Grandi consumatori",
        "meta": "{count} attivi"
      }
    }
  }
}
