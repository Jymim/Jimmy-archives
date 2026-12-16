// tr(lang)('English', 'ไทย') -> the text in the chosen language.
export const mk = (lang) => (en, th) => (lang === 'th' && th ? th : en)
