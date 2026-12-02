// =====================================================================
// Personnalisation SafeMetric : couleurs, logos, textes.
// Les couleurs « on-… » (texte posé sur une couleur) sont calculées
// automatiquement pour rester lisibles, quel que soit le choix de l'admin.
// =====================================================================

export const PROGRAM_NAME = 'SafeMetric'

export const DEFAULT_BRANDING = {
  company_name: 'IXEO',
  company_logo_url: null,
  company_logo_dark_url: null,
  primary_color: '#000D71',
  secondary_color: '#1A3FB8',
  accent_color: '#B20413',
  text_color: '#0F172A',
  login_title: 'Diagnostic de volumétrie informatique',
  login_tagline: 'Relevez le parc de votre client, projetez sa volumétrie à 3, 5 et 7 ans et générez une préconisation en moins de 30 minutes.',
}

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return [0, 0, 0]
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Luminance relative WCAG (0 = noir, 1 = blanc). */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

/** Blanc ou quasi-noir selon ce qui se lit le mieux sur la couleur donnée. */
export const isDark = (hex) => contrastRatio(hex, '#FFFFFF') >= contrastRatio(hex, '#0F172A')
export const onColor = (hex) => (isDark(hex) ? '#FFFFFF' : '#0F172A')

/** Mélange avec du blanc (ratio = part de la couleur). */
export function tint(hex, ratio = 0.1) {
  return '#' + hexToRgb(hex).map((c) => Math.round(255 - (255 - c) * ratio).toString(16).padStart(2, '0')).join('')
}

const rgbVar = (hex) => hexToRgb(hex).join(' ')

/** Applique les couleurs à toute l'interface via les variables CSS. */
export function applyTheme(b) {
  const s = { ...DEFAULT_BRANDING, ...b }
  const root = document.documentElement.style
  root.setProperty('--c-primary', rgbVar(s.primary_color))
  root.setProperty('--c-secondary', rgbVar(s.secondary_color))
  root.setProperty('--c-accent', rgbVar(s.accent_color))
  root.setProperty('--c-text', rgbVar(s.text_color))
  root.setProperty('--c-soft', rgbVar(tint(s.secondary_color, 0.1)))
  root.setProperty('--c-onprimary', rgbVar(onColor(s.primary_color)))
  root.setProperty('--c-onsecondary', rgbVar(onColor(s.secondary_color)))
  root.setProperty('--c-onaccent', rgbVar(onColor(s.accent_color)))
}

/**
 * Logos à afficher selon le fond.
 *  - programme (SafeMetric) : version blanche sur fond sombre, officielle sur fond clair
 *  - entreprise : logo « fond sombre » s'il existe ; sinon on pose le logo normal dans une pastille blanche
 */
export function logos(b) {
  const s = { ...DEFAULT_BRANDING, ...b }
  const darkPrimary = isDark(s.primary_color)
  const custom = Boolean(s.company_logo_url)
  return {
    program: darkPrimary ? '/safemetric-white.png' : '/safemetric.png',
    programOnLight: '/safemetric.png',
    company: s.company_logo_url || '/company-logo.png',
    // null => afficher `company` dans une pastille blanche
    companyOnPrimary: darkPrimary ? (s.company_logo_dark_url || (custom ? null : '/company-logo-white.png')) : (s.company_logo_url || '/company-logo.png'),
  }
}
