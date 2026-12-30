export const SITE_NAME = 'Mon activité vélo';

export const SITE_DESCRIPTION =
  'Statistiques, heatmap, voyages et forfait mobilités durables, à partir de vos trajets Geovelo et de vos fichiers GPX.';

export const getPageTitle = (name: string) => `${name} · ${SITE_NAME}`;

export const getPublicName = (username: string | null) => username || 'Cycliste';
