export const DOCS_BASE_URL = 'https://openstad.org/docs/admin/';

export const SETTINGS_DOCS: Record<string, string> = {
  '/projects/[project]/settings': 'projectinstellingen#algemeen',
  '/projects/[project]/settings/voting': 'projectinstellingen#stemmen',
  '/projects/[project]/settings/comments': 'projectinstellingen#reacties',
  '/projects/[project]/settings/users': 'anonimiseren',
  '/projects/[project]/settings/notifications': 'projectinstellingen#email',
  '/projects/[project]/settings/map': 'kaarten',
  '/projects/[project]/settings/alloweddomains': 'toegestane-websites',
  '/projects/[project]/settings/design': 'projectinstellingen#vormgeving',
  '/settings/globaltags/create': 'tags',
  '/settings/globaltags/[tag]': 'tags',
};

export const WIDGET_DOCS: Record<string, string> = {
  account: 'widgets/accountgegevens',
  activity: 'widgets/gebruikersactiviteit',
  agenda: 'widgets/agenda',
  begrootmodule: 'widgets/begrootmodule',
  choiceguide: 'widgets/keuzewijzer',
  choiceguideResults: 'widgets/keuzewijzer-resultaten',
  comments: 'widgets/reacties',
  counter: 'widgets/teller',
  datecountdownbar: 'widgets/aftelbalk',
  distributionmodule: 'widgets/verdeelmodule',
  documentmap: 'widgets/interactieve-afbeelding',
  enquete: 'widgets/enquete',
  likes: 'widgets/likes',
  multiprojectresourceoverview: 'widgets/projectenoverzicht',
  rawresource: 'widgets/inzending-maatwerk',
  resourcedetail: 'widgets/inzending-detailpagina',
  resourceform: 'widgets/inzending-formulier',
  resourceoverview: 'widgets/inzendingen-overzicht',
  resourcesmap: 'widgets/inzending-kaart',
  resourcewithmap: 'widgets/interactieve-kaart',
  simplevoting: 'widgets/stemmodule',
};

const WIDGET_PATH = /^\/projects\/\[project\]\/widgets\/([^/]+)\//;

export function getDocsLink(pathname: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(SETTINGS_DOCS, pathname)) {
    return DOCS_BASE_URL + SETTINGS_DOCS[pathname];
  }
  const match = WIDGET_PATH.exec(pathname);
  if (match && Object.prototype.hasOwnProperty.call(WIDGET_DOCS, match[1])) {
    return DOCS_BASE_URL + WIDGET_DOCS[match[1]];
  }
  return undefined;
}
