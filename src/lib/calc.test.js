import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toGB, computeStudy, project, formatVolume } from './calc.js'
import { generateRecommendations } from './recommendations.js'

const close = (a, b, eps = 0.05) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`)

test('conversion Go/To et virgule française', () => {
  assert.equal(toGB('1,2', 'To'), 1200)
  assert.equal(toGB('750', 'Go'), 750)
  assert.equal(toGB('', 'Go'), 0)
})

test('projection composée (exemple du cahier des charges : 12,8 To à 15 %)', () => {
  close(project(12.8, 15, 3), 19.47)
  close(project(12.8, 15, 5), 25.75)
  close(project(12.8, 15, 7), 34.05)
})

test('les copies et sauvegardes ne gonflent pas le volume métier', () => {
  const items = [
    { category: 'workstations', volume_gb: 1200, quantity: 15, nature: 'business' },
    { category: 'workstations', volume_gb: 2400, quantity: 20, nature: 'business' },
    { category: 'workstations', volume_gb: 750, quantity: 3, nature: 'business' },
    { category: 'servers', volume_gb: 8000, capacity_gb: 10000, nature: 'business', label: 'NAS principal' },
    { category: 'servers', volume_gb: 8000, capacity_gb: 16000, nature: 'backup', label: 'NAS sauvegarde' },
    { category: 'mail_cloud', volume_gb: 500, nature: 'copy', item_type: 'OneDrive' },
    { category: 'backups', volume_gb: 9000, data: { offsite: 'no' } },
  ]
  const r = computeStudy({ growth_scenario: 'standard', capacity_margin: 20 }, items)
  assert.equal(r.business, 4350 + 8000)          // postes + NAS principal
  assert.equal(r.physical, 4350 + 8000 + 500)    // + copie OneDrive
  assert.equal(r.backup, 8000 + 9000)
  assert.equal(r.capacity, 10000)                // le NAS de sauvegarde n'est pas du stockage de production
  assert.equal(r.byCategory.workstations.quantity, 38)
  assert.equal(r.storageAlerts.length, 1)        // NAS principal à 80 %
  close(r.horizons[1].targetUsable, 12350 * Math.pow(1.15, 5) * 1.2, 1)
  assert.equal(formatVolume(4350), '4,35 To')

  const recs = generateRecommendations({}, items, r).map((x) => x.key)
  assert.ok(recs.includes('no_offsite'))
  assert.ok(recs.includes('no_immutable'))
  assert.ok(recs.includes('decentralized'))      // 35 % des données sur les postes
})

test('scénario personnalisé', () => {
  const r = computeStudy({ growth_scenario: 'custom', growth_custom: '8' }, [{ category: 'apps', volume_gb: 100 }])
  assert.equal(r.rate, 8)
  close(r.projections[1].business, 108)
})

import { onColor, contrastRatio, tint, logos } from './branding.js'

test('personnalisation : texte lisible calculé automatiquement sur chaque couleur', () => {
  assert.equal(onColor('#000D71'), '#FFFFFF')   // bleu IXEO -> texte blanc
  assert.equal(onColor('#FFE066'), '#0F172A')   // jaune clair -> texte sombre
  assert.ok(contrastRatio('#000000', '#FFFFFF') > 20)
  assert.equal(tint('#000000', 0), '#ffffff')
  // fond primaire clair : logo programme officiel ; logo entreprise perso sans version sombre -> pastille
  assert.equal(logos({ primary_color: '#F1F5F9' }).program, '/safemetric.png')
  assert.equal(logos({ primary_color: '#000D71', company_logo_url: 'https://x/l.png' }).companyOnPrimary, null)
})
