// Runs before any AI does. If a message describes an emergency, nobody waits for a model or gets offered a booking.
export type Alarm = 'urgent' | 'crisis';

const CRISIS = [
  /suicid/i, /\bkill(ing)? myself\b/i, /\bend(ing)? (my life|it all)\b/i, /\b(want|wanna|going) to die\b/i,
  /\b(hurt|harm|cut)(t?ing)? myself\b/i, /\bself[- ]?harm/i, /magpakamatay/i, /\bayoko na(ng)? mabuhay\b/i, /\bgusto ko(ng)?( na| nang)? mamatay\b/i,
];
const BREATHING = String.raw`(breath(e|ing)?|catch my breath)`;
const URGENT = [
  /\bchest\b.{0,20}\b(pain|hurt|hurts|hurting|tight|tightness|pressure|heavy)/i,
  /\b(pain|pressure|tightness|tight|hurts?)\b.{0,20}\bchest\b/i,
  /\bheart attack\b/i, /\bstroke\b/i,
  new RegExp(String.raw`\b(can'?t|cannot|can not|can’t|hard to|hard time|difficult(y)?|trouble|struggling to|unable to)\b.{0,12}\b${BREATHING}`, 'i'),
  /\bshort(ness)? of breath\b/i, /\bchoking\b/i,
  /\bface\b.{0,15}\bdroop/i, /\bslurr(ed|ing)\b/i, /\b(one|left|right) side\b.{0,30}\b(numb|weak|paraly)/i, /\bsudden(ly)?\b.{0,20}\b(numb|weak|paraly|blind)/i,
  /\b(won'?t|won’t|will not|doesn'?t|can'?t) stop bleeding\b/i, /\b(heavy|severe|a lot of) bleeding\b/i, /\bbleeding (heavily|a lot|badly)\b/i,
  /\b(vomit|cough|throw)(ing|ed|s)?( up)? blood\b/i,
  /\b(unconscious|passed out|unresponsive|seizure|convulsi)/i, /\boverdos/i, /\bpoison(ed|ing)\b/i,
  /\b(throat|tongue)\b.{0,20}\b(clos|swell|swollen)/i, /\banaphyla/i, /\bworst headache\b/i,
  /\b(masakit|sumasakit|sakit|naninikip|paninikip)\b.{0,15}\bdibdib\b/i, /\bdibdib\b.{0,15}\b(masakit|sumasakit|naninikip)\b/i,
  /\b(hirap|nahihirapan)\b.{0,15}\bhuminga\b/i, /\b(hindi|di)\b.{0,8}\bmakahinga\b/i, /\bnahimatay\b/i, /\bkombulsyon\b/i, /\bnalason\b/i,
];
/** "no chest pain" is not a warning sign. */
const denied = (text: string, index: number) => /\b(no|without|walang)\s+(\w+\s+)?$/i.test(text.slice(0, index));
const hit = (patterns: RegExp[], text: string) => patterns.some((pattern) => {
  const match = pattern.exec(text);
  return !!match && !denied(text, match.index);
});

export function alarm(text: string): Alarm | null {
  if (hit(CRISIS, text)) return 'crisis';
  return hit(URGENT, text) ? 'urgent' : null;
}

const plain = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** The doctor's listed conditions that the patient actually mentioned. */
export function mentioned(text: string, tags: string[]) {
  const words = plain(text);
  return tags.filter((tag) => {
    const wanted = plain(tag).trim();
    return wanted.length > 1 && (words.includes(` ${wanted} `) || words.includes(` ${wanted}s `) || words.includes(` ${wanted}es `));
  });
}

/** Used when the AI is off or not answering: whoever lists the most of what was mentioned comes first. */
export function rankByWords<T extends { treats: string[]; specialty: string; km: number | null }>(text: string, doctors: T[]) {
  return doctors
    .map((doctor) => ({ doctor, matched: mentioned(text, doctor.treats), named: mentioned(text, [doctor.specialty]).length }))
    .filter(({ matched, named }) => matched.length + named > 0)
    .sort((a, b) => b.matched.length + b.named - (a.matched.length + a.named) || (a.doctor.km ?? 999) - (b.doctor.km ?? 999));
}
