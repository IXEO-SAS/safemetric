/**
 * Couleurs SafeMetric : pilotées par des variables CSS (format "R G B"),
 * modifiables par l'administrateur (Administration > Personnalisation).
 * Les valeurs par défaut sont dans src/index.css (:root).
 */
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: v('primary'),         // fonds : en-tête, panneaux
          secondary: v('secondary'),     // boutons, liens, graphiques
          accent: v('accent'),           // badges, filets
          text: v('text'),               // polices principales
          soft: v('soft'),               // teinte claire dérivée du secondaire
          onprimary: v('onprimary'),     // texte lisible sur le fond primaire (calculé)
          onsecondary: v('onsecondary'),
          onaccent: v('onaccent'),
        },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'Segoe UI', 'sans-serif'] },
    },
  },
  plugins: [],
}
