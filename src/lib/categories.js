// =====================================================================
// Configuration des tableaux dynamiques.
// Types de colonnes :
//   select   -> item_type (liste)        text     -> champ libre
//   quantity -> quantity (nombre)        volume   -> volume_gb (valeur + unité Go/To)
//   capacity -> capacity_gb (Go/To)      nature   -> business | copy | backup
//   criticality -> low | medium | high   yesno    -> data.<key> = 'yes' | 'no'
//   computed -> valeur calculée en lecture seule
// `field` = colonne SQL ; sinon stocké dans data.<key>
// =====================================================================

export const NATURE_OPTIONS = [
  { value: 'business', label: 'Données métier', hint: 'Comptées dans le volume métier' },
  { value: 'copy', label: 'Copie / synchro', hint: 'Synchronisé ou répliqué ailleurs : non compté' },
  { value: 'backup', label: 'Sauvegarde', hint: 'Copie de sauvegarde : comptée à part' },
]

export const CRITICALITY_OPTIONS = [
  { value: 'low', label: 'Faible' },
  { value: 'medium', label: 'Moyenne' },
  { value: 'high', label: 'Critique' },
]

const label = { key: 'label', label: 'Désignation', type: 'text', field: 'label', placeholder: 'Ex. : Service compta' }
const comment = { key: 'comment', label: 'Commentaire', type: 'text' }
const nature = { key: 'nature', label: 'Nature', type: 'nature', field: 'nature' }
const criticality = { key: 'criticality', label: 'Criticité', type: 'criticality', field: 'criticality' }

export const CATEGORIES = {
  workstations: {
    title: 'Postes informatiques',
    intro: 'Regroupez les postes par type et saisissez le volume TOTAL de données du groupe.',
    addLabel: 'Ajouter un groupe de postes',
    quantityLabel: 'utilisateurs',
    defaults: { item_type: 'Fixe', nature: 'business', data: { volume_unit: 'Go' } },
    columns: [
      { key: 'item_type', label: 'Type de poste', type: 'select', field: 'item_type', options: ['Fixe', 'Portable', 'Poste spécifique', 'Autre'] },
      { ...label, placeholder: 'Ex. : Commerciaux' },
      { key: 'quantity', label: "Nb d'utilisateurs", type: 'quantity', field: 'quantity' },
      { key: 'volume', label: 'Volume total', type: 'volume', field: 'volume_gb' },
      { key: 'avg', label: 'Moyenne / utilisateur', type: 'computed', compute: (it) => (Number(it.quantity) > 0 ? (Number(it.volume_gb) || 0) / Number(it.quantity) : null) },
      nature,
      comment,
    ],
  },

  servers: {
    title: 'Serveurs & stockage',
    intro: 'Pour chaque équipement, relevez la capacité totale et l\'espace réellement utilisé.',
    addLabel: 'Ajouter un serveur / stockage',
    quantityLabel: 'équipements',
    defaults: { item_type: 'NAS', nature: 'business', quantity: 1, data: { volume_unit: 'To', capacity_unit: 'To' } },
    columns: [
      { key: 'item_type', label: 'Type', type: 'select', field: 'item_type', options: ['Serveur physique', 'Serveur virtuel', 'NAS', 'SAN / baie', 'Partage de fichiers', 'Autre'] },
      { ...label, placeholder: 'Ex. : NAS principal' },
      { key: 'quantity', label: 'Nombre', type: 'quantity', field: 'quantity' },
      { key: 'capacity', label: 'Capacité totale', type: 'capacity', field: 'capacity_gb' },
      { key: 'volume', label: 'Espace utilisé', type: 'volume', field: 'volume_gb' },
      { key: 'occupancy', label: 'Occupation', type: 'computed', format: 'percent', compute: (it) => (Number(it.capacity_gb) > 0 ? ((Number(it.volume_gb) || 0) / Number(it.capacity_gb)) * 100 : null) },
      nature,
      criticality,
      { key: 'backed_up', label: 'Sauvegardé ?', type: 'yesno' },
      { key: 'location', label: 'Localisation', type: 'text' },
    ],
  },

  mail_cloud: {
    title: 'Messagerie & Cloud',
    intro: 'Relevez les volumes depuis la console d\'administration (ex. Microsoft 365 > Rapports > Utilisation).',
    addLabel: 'Ajouter une source',
    quantityLabel: 'comptes',
    defaults: { item_type: 'Exchange Online', nature: 'business', data: { volume_unit: 'Go' } },
    columns: [
      { key: 'item_type', label: 'Source', type: 'select', field: 'item_type', options: ['Exchange Online', 'Messagerie hébergée', 'Boîtes partagées', 'Archives PST', 'OneDrive', 'SharePoint', 'Teams', 'Autre cloud'] },
      label,
      { key: 'quantity', label: 'Nb de comptes', type: 'quantity', field: 'quantity' },
      { key: 'volume', label: 'Volume total', type: 'volume', field: 'volume_gb' },
      { key: 'avg', label: 'Moyenne / compte', type: 'computed', compute: (it) => (Number(it.quantity) > 0 ? (Number(it.volume_gb) || 0) / Number(it.quantity) : null) },
      nature,
      comment,
    ],
  },

  apps: {
    title: 'Applications & autres données',
    intro: 'GED, ERP, bases de données, médias, supports externes : tout ce qui contient des données de l\'entreprise.',
    addLabel: 'Ajouter une source',
    quantityLabel: 'utilisateurs',
    defaults: { item_type: 'GED', nature: 'business', data: { volume_unit: 'Go' } },
    columns: [
      { key: 'item_type', label: 'Type', type: 'select', field: 'item_type', options: ['GED', 'ERP / logiciel métier', 'Base de données', 'Données de production', 'Images / vidéos', 'Supports externes', 'Autre'] },
      { ...label, placeholder: 'Ex. : Divalto, OpenBee…' },
      { key: 'quantity', label: 'Utilisateurs', type: 'quantity', field: 'quantity' },
      { key: 'volume', label: 'Volume', type: 'volume', field: 'volume_gb' },
      nature,
      criticality,
      { key: 'location', label: 'Localisation', type: 'text' },
      comment,
    ],
  },

  backups: {
    title: 'Sauvegardes',
    intro: 'Décrivez chaque sauvegarde en place. Les volumes sauvegardés sont comptés à part du volume métier.',
    addLabel: 'Ajouter une sauvegarde',
    quantityLabel: 'versions',
    defaults: { item_type: 'Sauvegarde locale (NAS / disque)', nature: 'backup', data: { volume_unit: 'To', offsite: 'no', immutable: 'no', restore_test: 'no' } },
    columns: [
      { key: 'item_type', label: 'Type', type: 'select', field: 'item_type', options: ['Sauvegarde locale (NAS / disque)', 'Sauvegarde externalisée', 'Sauvegarde cloud', 'Sauvegarde Microsoft 365', 'Bande / RDX', 'Disque USB', 'Autre'] },
      { ...label, placeholder: 'Périmètre sauvegardé' },
      { key: 'volume', label: 'Volume sauvegardé', type: 'volume', field: 'volume_gb' },
      { key: 'frequency', label: 'Fréquence', type: 'select', options: ['Quotidienne', 'Plusieurs fois / jour', 'Hebdomadaire', 'Mensuelle', 'Manuelle'] },
      { key: 'retention', label: 'Rétention', type: 'text', placeholder: 'Ex. : 30 jours' },
      { key: 'offsite', label: 'Externalisée ?', type: 'yesno' },
      { key: 'immutable', label: 'Immuable / isolée ?', type: 'yesno' },
      { key: 'restore_test', label: 'Restauration testée ?', type: 'yesno' },
    ],
  },
}

export const STEPS = [
  { id: 1, title: 'Informations générales', short: 'Client' },
  { id: 2, title: 'Postes informatiques', short: 'Postes', category: 'workstations' },
  { id: 3, title: 'Serveurs & stockage', short: 'Serveurs', category: 'servers' },
  { id: 4, title: 'Messagerie & Cloud', short: 'Messagerie', category: 'mail_cloud' },
  { id: 5, title: 'Applications & autres', short: 'Applications', category: 'apps' },
  { id: 6, title: 'Sauvegarde & évolution', short: 'Évolution', category: 'backups' },
  { id: 7, title: 'Synthèse & préconisation', short: 'Synthèse' },
]

export const SECTORS = ['Industrie', 'Services', 'Commerce / distribution', 'BTP', 'Santé', 'Expertise comptable / juridique', 'Transport / logistique', 'Collectivité / public', 'Association', 'Autre']

/** Lit la valeur d'une colonne sur une ligne. */
export function getCell(item, col) {
  return col.field ? item[col.field] : item.data?.[col.key]
}
