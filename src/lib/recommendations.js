// =====================================================================
// Préconisations techniques — indépendantes des marques (choix validé).
// Chaque règle produit : constat (finding) + préconisation (action).
// Le commercial peut ensuite activer/désactiver et réécrire chaque ligne.
// Une association au catalogue IXEO pourra être ajoutée plus tard via `key`.
// =====================================================================
import { formatVolume } from './calc.js'

const yes = (v) => v === true || v === 'yes'

export function generateRecommendations(study, items, r) {
  const recs = []
  const add = (key, priority, title, finding, action) => recs.push({ key, priority, title, finding, action, enabled: true })

  const backups = items.filter((i) => i.category === 'backups')
  const pct = (a, b) => (b > 0 ? (a / b) * 100 : 0)

  // --- Capacité de stockage -----------------------------------------
  for (const a of r.storageAlerts) {
    add(`storage_full:${a.label}`, a.occupancy >= 90 ? 'high' : 'medium',
      'Saturation du stockage',
      `${a.label} est occupé à ${Math.round(a.occupancy)} % (${formatVolume(a.used)} / ${formatVolume(a.capacity)}).`,
      'Augmenter la capacité ou remplacer l\'équipement en le dimensionnant sur la projection à 5 ans.')
  }
  if (r.saturationYear !== null && r.saturationYear < 3) {
    add('saturation', r.saturationYear < 1 ? 'high' : 'medium',
      'Capacité insuffisante à court terme',
      r.saturationYear === 0
        ? 'Le stockage de production est déjà plein.'
        : `Au rythme de ${r.rate} %/an, le stockage de production sera saturé dans environ ${r.saturationYear.toFixed(1).replace('.', ',')} an(s).`,
      `Prévoir une capacité utile d'environ ${formatVolume(r.horizons.find((h) => h.years === 5).targetUsable)} (projection 5 ans + ${r.margin} % de réserve).`)
  }

  // --- Croissance ----------------------------------------------------
  if (r.rate >= 20) {
    add('growth_high', 'medium', 'Forte croissance des données',
      `Croissance estimée de ${r.rate} % par an : le volume métier sera multiplié par ${(Math.pow(1 + r.rate / 100, 5)).toFixed(1).replace('.', ',')} en 5 ans.`,
      'Retenir une architecture évolutive (ajout de disques/nœuds) ou hybride avec le cloud pour absorber la croissance.')
  }

  // --- Dispersion des données ---------------------------------------
  const ws = r.byCategory.workstations.business
  if (r.business > 0 && pct(ws, r.business) >= 30) {
    add('decentralized', 'medium', 'Données dispersées sur les postes',
      `${Math.round(pct(ws, r.business))} % des données métier sont stockées localement sur les postes (${formatVolume(ws)}).`,
      'Centraliser les données sur un espace partagé ou un service de synchronisation, et les inclure dans la sauvegarde.')
  }

  const pst = items.filter((i) => i.category === 'mail_cloud' && /pst/i.test(`${i.item_type} ${i.label}`))
  if (pst.length) {
    add('pst', 'medium', 'Archives de messagerie locales (PST)',
      `${formatVolume(pst.reduce((s, i) => s + (Number(i.volume_gb) || 0), 0))} d'archives PST identifiées.`,
      'Migrer les archives vers une solution d\'archivage centralisée et sauvegardée ; les PST locaux sont fragiles et rarement sauvegardés.')
  }

  // --- Sauvegarde ----------------------------------------------------
  if (backups.length === 0) {
    add('no_backup', 'high', 'Aucune sauvegarde identifiée',
      'Aucune solution de sauvegarde n\'a été relevée.',
      'Mettre en place une sauvegarde suivant la règle 3-2-1 : 3 copies, 2 supports différents, 1 copie externalisée.')
  } else {
    if (!backups.some((b) => yes(b.data?.offsite))) {
      add('no_offsite', 'high', 'Pas de copie externalisée',
        'Les sauvegardes sont conservées uniquement sur site.',
        'Ajouter une copie externalisée (autre site ou cloud) pour se protéger d\'un sinistre local.')
    }
    if (!backups.some((b) => yes(b.data?.immutable))) {
      add('no_immutable', 'high', 'Sauvegardes exposées aux ransomwares',
        'Aucune sauvegarde immuable ou isolée du réseau n\'a été identifiée.',
        'Mettre en place une copie immuable ou déconnectée (air gap) pour garantir la restauration après une attaque.')
    }
    if (backups.every((b) => !yes(b.data?.restore_test))) {
      add('no_restore_test', 'medium', 'Restaurations non testées',
        'Aucun test de restauration régulier n\'est réalisé.',
        'Planifier des tests de restauration périodiques et documenter les durées de reprise (RTO).')
    }
    if (r.backup > 0 && r.backup < r.business * 0.8) {
      add('backup_coverage', 'high', 'Couverture de sauvegarde incomplète',
        `Le volume sauvegardé (${formatVolume(r.backup)}) est inférieur au volume métier (${formatVolume(r.business)}).`,
        'Vérifier le périmètre sauvegardé et y inclure toutes les sources de données métier (postes, messagerie, cloud).')
    }
  }

  const cloud = r.byCategory.mail_cloud.business
  if (cloud > 0 && !backups.some((b) => /365|cloud|onedrive|sharepoint|exchange|messagerie/i.test(`${b.item_type} ${b.label}`))) {
    add('saas_backup', 'medium', 'Données cloud non sauvegardées',
      `${formatVolume(cloud)} de messagerie et données cloud sans sauvegarde dédiée identifiée.`,
      'Ajouter une sauvegarde spécifique des services cloud : l\'éditeur garantit la disponibilité, pas la restauration à long terme.')
  }

  // --- Doublons ------------------------------------------------------
  if (r.duplicates > 0 && pct(r.duplicates, r.physical) >= 25) {
    add('duplicates', 'low', 'Volume important de copies',
      `${formatVolume(r.duplicates)} de données synchronisées ou répliquées (${Math.round(pct(r.duplicates, r.physical))} % du volume physique).`,
      'Rationaliser les copies et les synchronisations pour limiter l\'espace consommé et clarifier la source de référence.')
  }

  // --- Projet de numérisation ---------------------------------------
  if (yes(study?.evolution?.digitization)) {
    add('digitization', 'low', 'Projet de numérisation documentaire',
      'Le client prévoit de numériser des documents.',
      'Prévoir un espace documentaire structuré (GED) et intégrer ce volume additionnel dans le dimensionnement.')
  }

  const order = { high: 0, medium: 1, low: 2 }
  return recs.sort((a, b) => order[a.priority] - order[b.priority])
}

/** Fusionne les nouvelles règles avec les modifications déjà faites par le commercial. */
export function mergeRecommendations(previous = [], generated = []) {
  const prevByKey = Object.fromEntries(previous.map((p) => [p.key, p]))
  const merged = generated.map((g) => (prevByKey[g.key]?.edited ? prevByKey[g.key] : { ...g, enabled: prevByKey[g.key]?.enabled ?? true }))
  const manual = previous.filter((p) => p.key.startsWith('manual:'))
  return [...merged, ...manual]
}

export const PRIORITY_LABELS = { high: 'Prioritaire', medium: 'Recommandé', low: 'À étudier' }
