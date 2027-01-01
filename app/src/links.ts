// The public pages the app opens. Help, privacy and terms exist in English and Spanish; other languages read English.
export function siteLinks(language: string) {
  const site = 'https://peacebestillapp.com';
  const es = language === 'es';
  return {
    help: site + (es ? '/es/soporte' : '/support'),
    privacy: site + (es ? '/es/privacidad' : '/privacy'),
    terms: site + (es ? '/es/terminos' : '/terms'),
  };
}

/** The app's support address, the one the help and legal pages give. */
export const SUPPORT_EMAIL = 'info@peacebestillapp.com';
