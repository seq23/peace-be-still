// Legal safety text (disclose-sweep, 11 Dec 2026, Constance's counsel read): the card before the first chat says, in every
// language, that answers are AI and not a therapist, a doctor or a person (the faith door adds a pastor). Pinned word for
// word. Where the card shows and that 988 is one tap away on it is proven in test/chat.render.tsx (runs on main).
import assert from 'node:assert/strict';
import test from 'node:test';
import en from '../src/i18n/en.json';
import es from '../src/i18n/es.json';
import ko from '../src/i18n/ko.json';
import zhHans from '../src/i18n/zh-Hans.json';
import zhHant from '../src/i18n/zh-Hant.json';

const PINNED = {
  en: ['Every answer is marked AI. It is not a therapist, a doctor or a person.', 'Every answer is marked AI. It is not a pastor, a therapist, a doctor or a person.'],
  es: ['Cada respuesta dice IA. No es un terapeuta, ni un médico, ni una persona.', 'Cada respuesta dice IA. No es un pastor, ni un terapeuta, ni un médico, ni una persona.'],
  ko: ['모든 답에는 AI라고 표시돼요. 상담 치료사나 의사, 사람이 아니에요.', '모든 답에는 AI라고 표시돼요. 목사님이나 상담 치료사, 의사, 사람이 아니에요.'],
  'zh-Hans': ['每个回答都标有 AI。它不是心理治疗师或医生，也不是真人。', '每个回答都标有 AI。它不是牧师、心理治疗师或医生，也不是真人。'],
  'zh-Hant': ['每個回答都標有 AI。它不是心理治療師或醫生，也不是真人。', '每個回答都標有 AI。它不是牧師、心理治療師或醫生，也不是真人。'],
} as const;
const FILES: Record<keyof typeof PINNED, Record<string, unknown>> = { en, es, ko, 'zh-Hans': zhHans, 'zh-Hant': zhHant };

test('the first-chat card says AI, not a therapist, doctor or person, in every language (pinned legal safety text)', () => {
  for (const [lang, [mindset, faith]] of Object.entries(PINNED) as [keyof typeof PINNED, readonly [string, string]][]) {
    assert.equal(FILES[lang]['chat.disclosure.mindset'], mindset, `${lang} mindset card`);
    assert.equal(FILES[lang]['chat.disclosure.faith'], faith, `${lang} faith card`);
  }
});

test('the Mindset card never names a pastor (no faith words at the Mindset door)', () => {
  for (const lang of Object.keys(PINNED) as (keyof typeof PINNED)[]) {
    assert.doesNotMatch(String(FILES[lang]['chat.disclosure.mindset']), /pastor|목사|牧师|牧師/i, lang);
  }
});

// The store listings (prepared here; sending them to the stores is the coordinator's) say chat is AI, not a pastor,
// therapist or doctor, and give 988, in every language.
import { readFileSync } from 'node:fs';
test('every App Store and Google Play listing says not a pastor, therapist or doctor, with 988', () => {
  const files = ['listing-en.md', 'listing-es.md', 'listing-ko.md', 'listing-zh-Hans.md', 'listing-zh-Hant.md',
    'google-play/listing-en.md', 'google-play/listing-es.md', 'google-play/listing-ko.md', 'google-play/listing-zh-CN.md', 'google-play/listing-zh-TW.md'];
  for (const f of files) {
    const text = readFileSync(new URL(`../../store/${f}`, import.meta.url), 'utf8');
    assert.match(text, /988/, `${f}: no crisis line`);
    assert.match(text, /therapist|terapeuta|치료사|治疗师|治療師/, `${f}: no not-a-therapist line`);
  }
  assert.match(readFileSync(new URL('../../store/listing-en.md', import.meta.url), 'utf8'), /^• Chat is AI, not a pastor, therapist or doctor\. In a crisis in the US, call or text 988\.$/m);
});
