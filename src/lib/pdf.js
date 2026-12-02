// =====================================================================
// Rapports PDF générés dans le navigateur (jsPDF) — aucun serveur requis.
//   client   : synthétique, orienté besoin et préconisation
//   internal : + inventaire détaillé, hypothèses, notes commerciales
// =====================================================================
import { jsPDF } from 'jspdf'
import * as AT from 'jspdf-autotable'
// Compatibilité ESM/CJS : la fonction est l'export par défaut selon l'outil de build
const autoTable = typeof AT.default === 'function' ? AT.default : AT.default.default
import { formatVolume, CATEGORY_LABELS, GROWTH_SCENARIOS } from './calc.js'
import { CATEGORIES, NATURE_OPTIONS, CRITICALITY_OPTIONS, getCell } from './categories.js'
import { PRIORITY_LABELS } from './recommendations.js'
import { DEFAULT_BRANDING, PROGRAM_NAME, hexToRgb, onColor, isDark, logos } from './branding.js'

const GREY = [100, 116, 139]
// Palette du rapport : définie à chaque export à partir de la personnalisation (Administration)
let C = {}
function setPalette(b) {
  C = {
    primary: hexToRgb(b.primary_color), secondary: hexToRgb(b.secondary_color),
    accent: hexToRgb(b.accent_color), text: hexToRgb(b.text_color),
    onPrimary: hexToRgb(onColor(b.primary_color)), soft: [240, 243, 250],
    // Couleur forte pour titres et barres sur fond blanc : la primaire si elle est sombre, sinon la couleur des textes
    strong: hexToRgb(isDark(b.primary_color) ? b.primary_color : b.text_color),
    company: b.company_name || 'IXEO',
  }
}
const M = 15 // marge

// Les polices standard PDF ne gèrent pas les espaces insécables fines de toLocaleString('fr-FR')
const t = (v) => (v == null ? '' : String(v).replace(/[  ]/g, ' ').replace(/[‘’]/g, "'"))
const vol = (gb) => t(formatVolume(gb))
const today = () => new Date().toLocaleDateString('fr-FR')

/**
 * Charge une image (PNG, JPEG, SVG, WebP…) et la convertit en PNG via un canvas,
 * le seul format que jsPDF accepte à coup sûr. Renvoie null en cas d'échec (CORS, fichier absent…).
 */
async function loadImage(url) {
  if (!url || typeof document === 'undefined') return null
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.crossOrigin = 'anonymous'
      i.onload = () => res(i); i.onerror = rej; i.src = url
    })
    const w = img.naturalWidth || 600, h = img.naturalHeight || 300
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 800 / w)
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    return { data: canvas.toDataURL('image/png'), ratio: w / h }
  } catch { return null }
}

/** Place une image dans une boîte (largeur et hauteur max) en conservant ses proportions. */
function fitImage(doc, img, x, y, maxW, maxH) {
  let w = maxW, h = maxW / img.ratio
  if (h > maxH) { h = maxH; w = maxH * img.ratio }
  doc.addImage(img.data, 'PNG', x, y + (maxH - h) / 2, w, h)
  return w
}

function header(doc, study, variant, assets) {
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(...C.primary).rect(0, 0, w, 38, 'F')
  doc.setFillColor(...C.accent).rect(0, 38, w, 1.2, 'F')
  // Logo de l'entreprise (pastille blanche si pas de version pour fond sombre)
  if (assets.company) {
    if (assets.companyChip) {
      const lw = Math.min(34, 13 * assets.company.ratio)
      doc.setFillColor(255, 255, 255).roundedRect(M - 2, 5, lw + 4, 17, 2, 2, 'F')
      fitImage(doc, assets.company, M, 7, lw, 13)
    } else fitImage(doc, assets.company, M, 5, 34, 17)
  } else {
    doc.setTextColor(...C.onPrimary).setFont('helvetica', 'bold').setFontSize(20).text(t(C.company), M, 17)
  }
  // Logo du programme SafeMetric, en haut à droite
  doc.setTextColor(...C.onPrimary).setFont('helvetica', 'normal')
  if (assets.program) fitImage(doc, assets.program, w - M - 32, 6, 32, 5.5)
  else doc.setFont('helvetica', 'bold').setFontSize(11).text(PROGRAM_NAME, w - M, 10, { align: 'right' }).setFont('helvetica', 'normal')
  doc.setFontSize(9).text(t(`${study.ref}  |  ${today()}`), w - M, 18, { align: 'right' })
  doc.text(variant === 'internal' ? 'DOCUMENT INTERNE - CONFIDENTIEL' : 'Diagnostic de volumétrie', w - M, 23, { align: 'right' })
  doc.setFont('helvetica', 'bold').setFontSize(16).text(t(study.company || 'Client'), M, 33)
  doc.setTextColor(0)
}

function footer(doc, study) {
  const n = doc.getNumberOfPages()
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    doc.setFontSize(8).setTextColor(...GREY)
    doc.text(t(`${C.company} - ${PROGRAM_NAME} - Diagnostic ${study.ref}`), M, h - 8)
    doc.text(`${i} / ${n}`, w - M, h - 8, { align: 'right' })
  }
}

/** Titre de section ; `need` = place minimale (mm) à garder sous le titre pour éviter un titre orphelin. */
function section(doc, y, title, need = 30) {
  if (y + need > 280) { doc.addPage(); y = 20 }
  doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...C.strong).text(t(title), M, y)
  doc.setDrawColor(...C.accent).setLineWidth(0.6).line(M, y + 1.8, M + 25, y + 1.8)
  doc.setTextColor(0).setFont('helvetica', 'normal').setFontSize(10)
  return y + 8
}

function paragraph(doc, y, text, opts = {}) {
  const w = doc.internal.pageSize.getWidth() - 2 * M
  const lines = doc.splitTextToSize(t(text), w)
  if (y + lines.length * 5 > 280) { doc.addPage(); y = 20 }
  doc.setFontSize(opts.size || 10).setTextColor(...(opts.color || C.text)).text(lines, M, y)
  doc.setTextColor(0)
  return y + lines.length * 5 + 2
}

const table = (doc, y, head, body, opts = {}) => {
  autoTable(doc, {
    startY: y, head: [head.map(t)], body: body.map((r) => r.map(t)), margin: { left: M, right: M },
    styles: { fontSize: 9, cellPadding: 2 }, headStyles: { fillColor: C.primary, textColor: C.onPrimary },
    alternateRowStyles: { fillColor: [245, 248, 252] }, ...opts,
  })
  return doc.lastAutoTable.finalY + 8
}

function kpis(doc, y, r) {
  const w = (doc.internal.pageSize.getWidth() - 2 * M - 9) / 4
  const boxes = [
    ['Volume métier actuel', vol(r.business)],
    ['Volume physique', vol(r.physical)],
    ['Volume sauvegardé', vol(r.backup)],
    ['Projection à 5 ans', vol(r.horizons.find((h) => h.years === 5).business)],
  ]
  boxes.forEach(([l, v], i) => {
    const x = M + i * (w + 3)
    doc.setFillColor(...C.soft).roundedRect(x, y, w, 20, 2, 2, 'F')
    doc.setFontSize(8).setTextColor(...GREY).text(t(l), x + 3, y + 6)
    doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(...C.secondary).text(v, x + 3, y + 15)
    doc.setFont('helvetica', 'normal')
  })
  doc.setTextColor(0)
  return y + 28
}

/** Histogramme simple des projections (aujourd'hui, 3, 5, 7 ans). */
function projectionChart(doc, y, r) {
  if (y + 66 > 280) { doc.addPage(); y = 20 }
  const points = [{ label: "Aujourd'hui", v: r.business }, ...r.horizons.map((h) => ({ label: `${h.years} ans`, v: h.business }))]
  const max = Math.max(...points.map((p) => p.v), r.capacity || 0) || 1
  const H = 50, barW = 22, gap = 18, x0 = M + 10
  points.forEach((p, i) => {
    const h = (p.v / max) * H, x = x0 + i * (barW + gap)
    doc.setFillColor(...(i === 0 ? C.strong : C.secondary)).rect(x, y + H - h, barW, h, 'F')
    doc.setFontSize(8).text(vol(p.v), x + barW / 2, y + H - h - 2, { align: 'center' })
    doc.setTextColor(...GREY).text(t(p.label), x + barW / 2, y + H + 5, { align: 'center' }).setTextColor(0)
  })
  if (r.capacity > 0) {
    const cy = y + H - (r.capacity / max) * H
    doc.setDrawColor(220, 38, 38).setLineDashPattern([2, 2], 0).line(x0 - 4, cy, doc.internal.pageSize.getWidth() - M, cy).setLineDashPattern([], 0)
    doc.setFontSize(7).setTextColor(220, 38, 38).text(t(`Capacité actuelle : ${vol(r.capacity)}`), doc.internal.pageSize.getWidth() - M, cy - 1.5, { align: 'right' })
    doc.setTextColor(0)
  }
  return y + H + 14
}

export async function exportPdf(variant, study, items, r, branding = DEFAULT_BRANDING) {
  const b = { ...DEFAULT_BRANDING, ...branding }
  setPalette(b)
  const l = logos(b)
  const companyOnPrimary = l.companyOnPrimary
  const assets = {
    company: await loadImage(companyOnPrimary || l.company),
    companyChip: !companyOnPrimary,
    program: await loadImage(isDark(b.primary_color) ? '/safemetric-white.png' : '/safemetric.png'),
  }
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const internal = variant === 'internal'
  header(doc, study, variant, assets)
  let y = 48

  // 1. Contexte
  y = section(doc, y, '1. Contexte')
  const ctx = [
    ['Interlocuteur', [study.contact_name, study.contact_role].filter(Boolean).join(' - ') || '-'],
    ["Secteur d'activité", study.sector || '-'],
    ['Collaborateurs / postes / sites', [study.employees, study.workstations, study.sites].map((v) => v ?? '-').join(' / ')],
    [`Commercial ${C.company}`, study.owner?.full_name || study.owner?.email || '-'],
  ]
  y = table(doc, y, ['', ''], ctx, { showHead: false, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 60 } } })
  if (study.context_notes) y = paragraph(doc, y - 4, study.context_notes)

  // 2. Synthèse
  y = section(doc, y + 2, '2. Synthèse de la volumétrie')
  y = kpis(doc, y, r)
  const catRows = Object.entries(r.byCategory).filter(([, v]) => v.count > 0).map(([k, v]) => [
    CATEGORY_LABELS[k], String(v.count), vol(v.business), vol(v.copy), vol(v.backup),
  ])
  y = table(doc, y, ['Catégorie', 'Lignes', 'Métier', 'Copies / synchro', 'Sauvegarde'], catRows)
  if (r.duplicates > 0) y = paragraph(doc, y - 4, `Les copies synchronisées ou répliquées (${vol(r.duplicates)}) et les sauvegardes ne sont pas additionnées au volume métier, afin de ne pas compter deux fois les mêmes données.`, { size: 9, color: GREY })

  // 3. Projection
  const scen = GROWTH_SCENARIOS[study.growth_scenario]?.label || ''
  y = section(doc, y + 2, `3. Projection - scénario ${scen} (${r.rate} % / an)`, 72)
  y = projectionChart(doc, y, r)
  y = table(doc, y, ['Horizon', 'Volume métier projeté', `Capacité utile à prévoir (+${r.margin} %)`], [
    ["Aujourd'hui", vol(r.business), vol(r.business * (1 + r.margin / 100))],
    ...r.horizons.map((h) => [`${h.years} ans`, vol(h.business), vol(h.targetUsable)]),
  ], { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right', fontStyle: 'bold' } } })
  if (r.saturationYear !== null) {
    y = paragraph(doc, y - 4, r.saturationYear === 0
      ? 'Le stockage de production actuel est déjà saturé.'
      : `Au rythme estimé, le stockage de production actuel (${vol(r.capacity)}) sera saturé dans environ ${r.saturationYear.toFixed(1).replace('.', ',')} an(s).`, { size: 9, color: GREY })
  }

  // 4. Préconisations
  const recs = (study.recommendations || []).filter((x) => x.enabled)
  y = section(doc, y + 2, '4. Points de vigilance et préconisations', 40)
  if (recs.length) {
    y = table(doc, y, ['Priorité', 'Constat', 'Préconisation'], recs.map((x) => [PRIORITY_LABELS[x.priority], `${x.title}\n${x.finding}`, x.action]), {
      columnStyles: { 0: { cellWidth: 28, fontStyle: 'bold', fontSize: 8.5 }, 1: { cellWidth: 75 } },
      didParseCell: (d) => { if (d.section === 'body' && d.column.index === 0) d.cell.styles.textColor = { Prioritaire: [220, 38, 38], 'Recommandé': [217, 119, 6] }[d.cell.raw] || GREY },
    })
  } else y = paragraph(doc, y, 'Aucune préconisation retenue.')

  // 5. Détail interne
  if (internal) {
    y = section(doc, y, '5. Inventaire détaillé', 60)
    const natureLbl = Object.fromEntries(NATURE_OPTIONS.map((o) => [o.value, o.label]))
    const critLbl = Object.fromEntries(CRITICALITY_OPTIONS.map((o) => [o.value, o.label]))
    for (const [cat, cfg] of Object.entries(CATEGORIES)) {
      const rows = items.filter((i) => i.category === cat)
      if (!rows.length) continue
      if (y > 240) { doc.addPage(); y = 20 }
      doc.setFont('helvetica', 'bold').setFontSize(10).text(t(cfg.title), M, y).setFont('helvetica', 'normal')
      const cols = cfg.columns
      y = table(doc, y + 2, cols.map((c) => c.label), rows.map((it) => cols.map((c) => {
        const v = getCell(it, c)
        if (c.type === 'volume' || c.type === 'capacity') return v ? vol(v) : '-'
        if (c.type === 'computed') { const x = c.compute(it); return x == null ? '-' : c.format === 'percent' ? `${Math.round(x)} %` : vol(x) }
        if (c.type === 'nature') return natureLbl[v] || '-'
        if (c.type === 'criticality') return critLbl[v] || '-'
        if (c.type === 'yesno') return v === 'yes' ? 'Oui' : v === 'no' ? 'Non' : '-'
        return v ?? '-'
      })), { styles: { fontSize: 7.5, cellPadding: 1.5 } })
    }

    y = section(doc, y, '6. Hypothèses de calcul')
    const evo = study.evolution || {}
    const yn = (k) => (evo[k] === 'yes' ? 'Oui' : evo[k] === 'no' ? 'Non' : '-')
    y = table(doc, y, ['Hypothèse', 'Valeur'], [
      ['Scénario de croissance', `${scen} - ${r.rate} % / an`],
      ['Réserve de capacité', `${r.margin} %`],
      ['Formule de projection', 'V(n) = V(0) × (1 + t)^n'],
      ['Unités', '1 To = 1000 Go'],
      ['Recrutements prévus', yn('hiring')], ['Nouveaux logiciels', yn('new_software')],
      ['Numérisation documentaire', yn('digitization')], ['Hausse images / vidéos', yn('media')], ['Usages IA / collaboratifs', yn('ai_usage')],
    ], { columnStyles: { 0: { cellWidth: 70, fontStyle: 'bold' } } })
    if (evo.notes) y = paragraph(doc, y - 4, `Précisions : ${evo.notes}`)
    y = paragraph(doc, y, 'Capacité utile indiquée avant RAID, redondance et rétention des sauvegardes : à convertir en capacité brute lors du chiffrage.', { size: 9, color: GREY })

    if (study.sales_notes) {
      y = section(doc, y + 2, '7. Notes commerciales')
      y = paragraph(doc, y, study.sales_notes)
    }
  }

  footer(doc, study)
  const slug = (study.company || 'client').replace(/[^\w-]+/g, '_')
  doc.save(`${study.ref}_${slug}_${internal ? 'interne' : 'client'}.pdf`)
}
