// /config/www/leics/components/sticky-header.js  (da elencare in site.yaml → components:)
// L'intestazione delle pagine (eyebrow + titolo + pulsanti) resta fissa in alto e il contenuto scorre sotto.
// Vale per telefono, tablet e desktop:
//   ≤ 900px  → layout mobile (telefono e tablet in verticale): il titolo sta sotto la barra in alto
//   > 900px  → layout desktop (anche tablet in orizzontale): la pagina parte 158px sotto il bordo
//
// Uso: come PRIMO blocco di ogni pagina in cui lo vuoi (consumi.yaml, split.yaml):
//   blocks:
//     - type: sticky-header
//
// Il velo dietro l'header ridisegna lo STESSO sfondo che il pannello mette sulle pagine (.bg.plain),
// ancorato al bordo alto dello schermo: il colore combacia e il contenuto sparisce sotto l'header.
// Se in leics-dashboard.js cambi lo sfondo .bg.plain, cambia anche PLAIN qui sotto (o passa `bg:` dal YAML).

const PLAIN = "radial-gradient(120% 90% at 15% 0%, #3d454d 0%, #2a2f35 55%, #1d2125 100%)";

export default {
  name: "sticky-header",
  render(props, { html }) {
    const bg = props.bg || PLAIN;
    return html`<style>
      section.page:not(.settings) {
        --safe-top: var(--safe-area-inset-top, env(safe-area-inset-top, 0px));
        --hdr-top: 0px;                              /* spazio sopra il titolo dentro l'header */
        --hdr-off: calc(158px + var(--safe-top));    /* distanza tra il bordo alto dello schermo e l'inizio dell'area che scorre */
      }
      @media (max-width: 900px) {
        section.page:not(.settings) {
          --hdr-top: calc(88px + var(--safe-top));
          --hdr-off: 0px;
          padding-top: 0 !important;
        }
      }
      section.page:not(.settings) > .phead {
        position: sticky;
        top: 0;
        z-index: 4;                                  /* sotto la barra in alto (.nav, z-index 5) */
        margin-left: calc(-1 * var(--pad));
        margin-right: calc(-1 * var(--pad));
        padding: var(--hdr-top) var(--pad) 18px;
        isolation: isolate;
      }
      /* stesso gradiente dello sfondo, alto come lo schermo e spostato in su dell'altezza che sta sopra la pagina */
      section.page:not(.settings) > .phead::before {
        content: "";
        position: absolute;
        inset: 0 0 -14px 0;
        z-index: -1;
        background: ${bg} 0 calc(-1 * var(--hdr-off)) / 100% 100dvh no-repeat;
        -webkit-mask-image: linear-gradient(#000 calc(100% - 22px), transparent);
        mask-image: linear-gradient(#000 calc(100% - 22px), transparent);
        pointer-events: none;
      }
    </style>`;
  },
};
