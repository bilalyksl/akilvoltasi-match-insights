import canonical from '../config/legal-release.json' with { type: 'json' };
import english from '../config/legal-release.en.json' with { type: 'json' };
import type { LegalRelease } from '../services/legalService';

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.entries(value).sort(([a],[b]) => a.localeCompare(b)).map(([key,item]) => JSON.stringify(key) + ':' + canonicalJson(item)).join(',') + '}';
  return JSON.stringify(value);
}

/** Display only: never substitute this object for a signed snapshot or digest. */
export function localizeLegalRelease(data: LegalRelease, language: string): LegalRelease {
  if (language !== 'en' || data.version !== canonical.version) return data;
  // Only translate exact current text. Historical/custom snapshots stay intact.
  const documents = Object.fromEntries(Object.entries(data.documents).map(([slug, doc]) => {
    const original = canonical.documents[slug as keyof typeof canonical.documents];
    const translated = english.documents[slug as keyof typeof english.documents];
    if (!original || !translated || canonicalJson(doc) !== canonicalJson(original)) return [slug, doc];
    return [slug, translated];
  }));
  return { ...data, documents,
    membership_statement: data.membership_statement === canonical.membership_statement ? english.membership_statement : data.membership_statement,
    notice_statement: data.notice_statement === canonical.notice_statement ? english.notice_statement : data.notice_statement,
    purchase_statements: data.purchase_statements?.map((text,index) => text === canonical.purchase_statements[index] ? english.purchase_statements[index] : text)
  };
}
