// Traduction des messages du serveur (erreurs de l'API, textes affichés en jeu).
// Le français est la langue source ; `en` et `ru` associent chaque texte français à sa traduction.
import { EN_EXACT, EN_LABELS, EN_PATTERNS } from './locales/en.js';
import { RU_EXACT, RU_LABELS, RU_PATTERNS } from './locales/ru.js';
import { MOD_DESCRIPTIONS } from './locales/mod-descriptions.js';

const LOCALES = {
  en: { exact: { ...EN_EXACT, ...MOD_DESCRIPTIONS.en }, labels: EN_LABELS, patterns: EN_PATTERNS },
  ru: { exact: { ...RU_EXACT, ...MOD_DESCRIPTIONS.ru }, labels: RU_LABELS, patterns: RU_PATTERNS },
};

export const requestLanguage = (req) => {
  const lang = String(req.headers['x-panel-lang'] || '').toLowerCase();
  if (lang.startsWith('fr')) return 'fr';
  if (lang.startsWith('ru')) return 'ru';
  return 'en';
};

export function translate(lang, text) {
  if (lang === 'fr' || typeof text !== 'string') return text;
  const locale = LOCALES[lang];
  if (!locale) return text;
  if (locale.exact[text]) return locale.exact[text];
  for (const [pattern, replacement] of locale.patterns) {
    const match = text.match(pattern);
    // Les parties variables qui sont des noms de champs (ex. « Quantité », « Joueur ») sont traduites aussi.
    if (match) return replacement.replace(/\$(\d)/g, (_, i) => locale.labels[match[i]] ?? match[i]);
  }
  return text;
}

// Descriptions des reglages de mods : traduction ligne par ligne, sans motifs.
export function translateText(lang, text) {
  if (typeof text !== 'string' || !text || lang === 'fr') return text;
  const exact = LOCALES[lang]?.exact;
  if (!exact) return text;
  return text.split('\n').map((line) => exact[line] ?? line).join('\n');
}
