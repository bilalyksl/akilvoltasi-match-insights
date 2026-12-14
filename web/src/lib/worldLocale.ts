import translations from './worldContentLocale.json' with { type: 'json' };
const dictionary: Record<string,string> = translations;
const textFields = new Set(['title','description','body','question_text','answered_question_text','options','explanation','badge','alt','caption','transcript','correct_text']);

/** Translate presentation fields only; preserve IDs, routes, answer indices and input values. */
export function localizeWorldView<T>(value: T, language: string): T {
  if (language !== 'en') return value;
  function visit(input: unknown, key = ''): unknown {
    if (typeof input === 'string') return textFields.has(key) ? dictionary[input] ?? input : input;
    if (Array.isArray(input)) return input.map(item => visit(item,key));
    if (input && typeof input === 'object') return Object.fromEntries(Object.entries(input).map(([childKey,child]) => [childKey,visit(child,childKey)]));
    return input;
  }
  return visit(value) as T;
}
