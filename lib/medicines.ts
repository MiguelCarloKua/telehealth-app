import { PARTS, type Part } from './settings.ts';

/** A first guess at when to take something, from how the doctor wrote it. The patient can change it. */
export function partsFor(frequency: string): Part[] {
  const text = frequency.toLowerCase();
  if (/need|prn/.test(text)) return [];
  if (/four|4\s*(x|times)|every 6/.test(text)) return [...PARTS];
  if (/three|thrice|3\s*(x|times)|every 8/.test(text)) return ['morning', 'noon', 'evening'];
  if (/twice|two|2\s*(x|times)|every 12/.test(text)) return ['morning', 'evening'];
  if (/bed|night/.test(text)) return ['bedtime'];
  return /once|daily|a day|every day|morning/.test(text) ? ['morning'] : [];
}

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 3).map((word) => word.replace(/s$/, ''));
/** Too common to mean the same medicine. */
const COMMON = new Set(['acid', 'tablet', 'capsule', 'syrup', 'cream', 'drop', 'medicine', 'allergy', 'allergic', 'sodium', 'extended', 'release', 'food', 'drug', 'other']);
/**
 * Listed allergies that share a whole word with the medicine's name. It only compares words:
 * it does not know that amoxicillin is a kind of penicillin. The screens say so.
 */
export function allergyMatches(medicine: string, allergies: string[]) {
  const name = new Set(words(medicine));
  return allergies.filter((allergy) => words(allergy).some((word) => !COMMON.has(word) && name.has(word)));
}
