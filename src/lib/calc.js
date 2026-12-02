// =====================================================================
// Moteur de calcul SafeMetric
// Toutes les valeurs sont manipulées en Go en interne (1 To = 1000 Go,
// convention des constructeurs de stockage).
// =====================================================================

export const GB_PER_TB = 1000

export const GROWTH_SCENARIOS = {
  prudent:   { label: 'Prudent',   rate: 10 },
  standard:  { label: 'Standard',  rate: 15 },
  dynamique: { label: 'Dynamique', rate: 25 },
  custom:    { label: 'Personnalisé', rate: null },
}

export const HORIZONS = [3, 5, 7]

/** Convertit une saisie (valeur + unité) en Go. Accepte "1,5" (virgule FR). */
export function toGB(value, unit = 'Go') {
  const n = parseNumber(value)
  if (n == null) return 0
  return unit === 'To' ? n * GB_PER_TB : n
}

export function parseNumber(v) {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const n = Number(String(v).replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Affichage lisible : bascule automatiquement en To au-delà de 1000 Go. */
export function formatVolume(gb, { forceUnit } = {}) {
  const v = Number(gb) || 0
  const useTB = forceUnit ? forceUnit === 'To' : Math.abs(v) >= GB_PER_TB
  const val = useTB ? v / GB_PER_TB : v
  const digits = useTB ? (val >= 100 ? 0 : val >= 10 ? 1 : 2) : (val >= 100 ? 0 : 1)
  return `${val.toLocaleString('fr-FR', { maximumFractionDigits: digits })} ${useTB ? 'To' : 'Go'}`
}

export function growthRate(study) {
  if (!study) return GROWTH_SCENARIOS.standard.rate
  if (study.growth_scenario === 'custom') return parseNumber(study.growth_custom) ?? 0
  return GROWTH_SCENARIOS[study.growth_scenario]?.rate ?? GROWTH_SCENARIOS.standard.rate
}

/** V(n) = V(0) × (1 + t)^n */
export function project(v0, ratePct, years) {
  return v0 * Math.pow(1 + ratePct / 100, years)
}

export const CATEGORY_LABELS = {
  workstations: 'Postes informatiques',
  servers: 'Serveurs & stockage',
  mail_cloud: 'Messagerie & Cloud',
  apps: 'Applications & autres',
  backups: 'Sauvegardes',
}

/**
 * Calcule l'ensemble des indicateurs d'une étude.
 * Distinction obligatoire :
 *   - volume métier (logique)  : lignes nature = business, hors sauvegardes
 *   - volume physique constaté : tout ce qui est occupé sur les équipements (business + copy)
 *   - volume de sauvegarde     : catégorie backups + lignes nature = backup
 *   - capacité libre           : capacité - occupé, sur les lignes ayant une capacité
 */
export function computeStudy(study, items = []) {
  const rate = growthRate(study)
  const margin = parseNumber(study?.capacity_margin) ?? 20

  const byCategory = {}
  for (const key of Object.keys(CATEGORY_LABELS)) {
    byCategory[key] = { business: 0, copy: 0, backup: 0, total: 0, count: 0, quantity: 0 }
  }

  let business = 0, physical = 0, backup = 0, capacity = 0, usedOnCapacity = 0
  const storageAlerts = []

  for (const it of items) {
    const cat = byCategory[it.category]
    if (!cat) continue
    const vol = Number(it.volume_gb) || 0
    const nature = it.category === 'backups' ? 'backup' : (it.nature || 'business')
    cat[nature] += vol
    cat.total += vol
    cat.count += 1
    cat.quantity += Number(it.quantity) || 0

    if (nature === 'business') business += vol
    if (nature === 'business' || nature === 'copy') physical += vol
    if (nature === 'backup') backup += vol

    const cap = Number(it.capacity_gb) || 0
    if (cap > 0) {
      // Seul le stockage de production compte dans la capacité disponible
      if (nature !== 'backup') { capacity += cap; usedOnCapacity += vol }
      const occ = (vol / cap) * 100
      if (occ >= 80) storageAlerts.push({ label: it.label || it.item_type || 'Stockage', occupancy: occ, capacity: cap, used: vol })
    }
  }

  const projections = [0, 1, 2, 3, 4, 5, 6, 7].map((year) => ({
    year,
    label: year === 0 ? "Aujourd'hui" : `+${year} an${year > 1 ? 's' : ''}`,
    business: project(business, rate, year),
    backup: project(backup, rate, year),
  }))

  const horizons = HORIZONS.map((n) => {
    const projected = project(business, rate, n)
    return {
      years: n,
      business: projected,
      // Capacité utile cible = volume projeté + réserve configurable
      targetUsable: projected * (1 + margin / 100),
    }
  })

  const freeCapacity = Math.max(capacity - usedOnCapacity, 0)
  // Nombre d'années avant saturation du stockage de production actuel,
  // si son contenu croît au même rythme que les données
  let saturationYear = null
  if (capacity > 0 && usedOnCapacity > 0 && rate > 0) {
    saturationYear = usedOnCapacity >= capacity ? 0 : Math.log(capacity / usedOnCapacity) / Math.log(1 + rate / 100)
  }

  return {
    rate, margin,
    business, physical, backup, capacity, freeCapacity,
    occupancy: capacity > 0 ? (usedOnCapacity / capacity) * 100 : null,
    duplicates: physical - business,
    byCategory, projections, horizons, storageAlerts, saturationYear,
  }
}
