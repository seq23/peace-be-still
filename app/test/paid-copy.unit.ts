import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { FREE_CHAT_MESSAGES, PAID_CHAT_MESSAGES, PAID_SHORT_ANSWERS_DAILY } from '../src/gates';
import { disclosureWords } from '../src/chat/contract';

// Every place paid chat is described to people says the fair-use number the worker enforces
// (PAID_CHAT_MESSAGES) and the monthly heavy-use pause (CHAT_USER_MONTHLY_USD_*), in EN and ES.
const root = new URL('../../', import.meta.url);
// Pages are built with typographic apostrophes; the words are the same.
const read = (f: string) => readFileSync(new URL(f, root), 'utf8').replace(/\u2019/g, "'");
// The copy source is the app's own strings (app/src/i18n): the headline, the training promise and the
// small print (with the enforced PAID_CHAT_MESSAGES). Every other place paid chat is described says the
// same words, so nothing a person reads can drift from the setting.
const strings = { en: JSON.parse(read('app/src/i18n/en.json')), es: JSON.parse(read('app/src/i18n/es.json')) };
const claim = (lang: 'en' | 'es', head: 'paid.chatHeadline' | 'paid.chatHeadlineMindset' = 'paid.chatHeadline') => ({
  head: String(strings[lang][head]),
  promise: String(strings[lang]['paid.noTraining']),
  small: String(strings[lang]['paid.fairUse']).replace('%{count}', String(PAID_CHAT_MESSAGES)),
});
const described: Array<[string, 'en' | 'es']> = [ // the language each file is mainly in
  ['legal/terms.md', 'en'], ['legal/es/terminos.md', 'es'], ['store/listing-en.md', 'en'], ['store/listing-es.md', 'es'],
  // The site's content files (questions.mjs, blitz-*.mjs) write the claim as claimText() from these same strings;
  // their built pages are read here and in site/test/paid-lead.test.mjs (every page that sells unlimited chat).
  ['site/public/index.html', 'en'], ['site/public/es/index.html', 'es'], ['site/public/terms.html', 'en'], ['site/public/es/terminos.html', 'es'],
  ['site/public/free-bible-chat/index.html', 'en'], ['site/public/es/chat-biblico-gratis/index.html', 'es'], ['site/public/black-bible-chat/index.html', 'en'], ['site/public/black-bible-app/index.html', 'en'], ['site/public/bible-app-for-women/index.html', 'en'],
  ['site/public/mindset/index.html', 'en'], ['site/public/es/mentalidad/index.html', 'es'],
];
const privacy = ['legal/privacy.md', 'legal/es/privacidad.md', 'site/public/privacy.html', 'site/public/es/privacidad.html'];
const everywhere = [...described.map(([f]) => f), ...privacy, 'app/src/i18n/en.json', 'app/src/i18n/es.json', 'worker/src/replies.ts'];

test('every paid-chat number in the copy is the enforced paid-message setting', () => {
  for (const f of [...described.map(([f]) => f), ...privacy]) {
    // A day's count that is not the free day's is a paid count.
    const numbers = [...read(f).matchAll(/(\d+) (?:messages a day|mensajes al día)/g)].map(m => Number(m[1])).filter(n => n !== FREE_CHAT_MESSAGES);
    assert.ok(numbers.length > 0, `${f} names no paid-message number`);
    assert.deepEqual([...new Set(numbers)], [PAID_CHAT_MESSAGES], f);
  }
});

test('the site\'s content files never type the paid-chat claim by hand: they call claimText(), built from the app\'s strings', () => {
  for (const f of ['site/content/questions.mjs', 'site/content/blitz-black.mjs', 'site/content/blitz-apps.mjs', 'site/content/blitz-search.mjs']) {
    const text = read(f);
    assert.ok(text.includes('${claimText("en")}'), `${f} does not use claimText`);
    for (const lang of ['en', 'es'] as const) assert.ok(!text.includes(claim(lang).small), `${f} types the small print by hand`);
  }
});

test('wherever the "unlimited" claim appears, what it means and the small print come right with it, in the app\'s own words', () => {
  for (const [f] of described) {
    const text = read(f);
    let found = 0;
    // Either headline: "Unlimited Bible chat" (God's Word) or "Unlimited chat" (Mindset and the two-door home
    // pages, 21 Nov 2026); each must carry the small print and the promise (her ruling 24 Nov 2026: "unlimited is
    // what we are selling", the private limit is the small print).
    for (const lang of ['en', 'es'] as const) for (const key of ['paid.chatHeadline', 'paid.chatHeadlineMindset'] as const) {
      const c = claim(lang, key);
      for (const m of text.matchAll(new RegExp(c.head.replace(/^./, ch => `[${ch.toUpperCase()}${ch.toLowerCase()}]`), 'g'))) {
        found++;
        const near = text.slice(m.index!, m.index! + 700);
        assert.ok(near.includes(c.promise) && near.includes(c.small), `${f}: "${m[0]}" without "${c.promise}" and "${c.small}"`);
      }
    }
    assert.ok(found > 0, `${f} describes paid chat without the claim`);
  }
});

test('NEGATIVE: the old pause, never-free, 100-a-day, heavy-use and "kept private" headline wording is gone everywhere, and no "not kept" claim (Google logs paid prompts for abuse monitoring)', () => {
  const old = /until the 1st|never switches you to a free provider|chat pauses until|se pausa hasta el día 1|nunca lo pasa a un proveedor gratuito|never falls back to a free provider:|nunca pasa a un proveedor gratuito:|fair use(?: of)?:? \d+|uso (?:justo|razonable)(?: de)?:? \d+|\d+ chat messages a day|\d+ mensajes de chat al día|very heavy use across a month may be paused|month's chat limit|límite de chat de este mes|if the paid service is down, the app says so|si el servicio de pago no funciona, la app lo dice|100 private|100 mensajes privados|very heavy use across a month|uso muy intenso durante el mes|not kept by the AI companies|no lo guardan las empresas de IA|kept private|ilimitado y privado|private for up to \d+|privado hasta \d+/i;
  for (const f of everywhere) assert.doesNotMatch(read(f), old, f);
});

test('the terms and privacy policy name every time free chat is offered to a paid user, including while the paid service is down', () => {
  for (const [f, down] of [['legal/terms.md', 'or while the paid service is down'], ['legal/privacy.md', 'or while the paid service is down'], ['site/public/terms.html', 'or while the paid service is down'], ['site/public/privacy.html', 'or while the paid service is down'],
    ['legal/es/terminos.md', 'o mientras el servicio de pago no esté disponible'], ['legal/es/privacidad.md', 'o mientras el servicio de pago no esté disponible'], ['site/public/es/terminos.html', 'o mientras el servicio de pago no esté disponible'], ['site/public/es/privacidad.html', 'o mientras el servicio de pago no esté disponible']]) {
    assert.ok(read(f).includes(down), `${f} does not cover the outage path`);
  }
});

test('the privacy policy names the paid model and every host the Worker may send paid chat to, and the backup', () => {
  const vars = read('worker/wrangler.jsonc');
  const v = (name: string) => vars.match(new RegExp(`"${name}": "([^"]*)"`))?.[1] ?? '';
  const shown: Record<string, string> = { deepinfra: 'DeepInfra', together: 'Together', fireworks: 'Fireworks' };
  const hosts = v('PAID_HOSTS').split(',').filter(Boolean);
  assert.equal(v('PAID_PROVIDER'), 'openrouter-zdr');
  assert.ok(hosts.length > 0);
  for (const f of ['legal/privacy.md', 'legal/es/privacidad.md', 'site/public/privacy.html', 'site/public/es/privacidad.html']) {
    const text = read(f);
    for (const h of hosts) assert.ok(shown[h] && text.includes(shown[h]), `${f} does not name ${h}`);
    assert.ok(text.includes('DeepSeek V4.1 Flash') && text.includes('OpenRouter'), `${f} does not name the paid model`);
    assert.ok(/Google Gemini (?:on a paid plan|en un plan de pago)/.test(text), `${f} does not name the paid backup`);
  }
});

test('NEGATIVE: no customer-facing words say "lane" (internal jargon); code names may', () => {
  const files = execSync('git ls-files app/src/i18n app/src/config/products.json store legal site/content site/public', { cwd: new URL('.', root) }).toString().split('\n')
    .filter(f => /\.(json|md|mjs|html|txt|xml)$/.test(f));
  assert.ok(files.length > 50, `only ${files.length} customer files found`);
  const jargon = /\blanes?\b|\bparte (?:de pago|gratis|gratuita|privada)\b|\bdos partes\b/i;
  // What a person reads: in a page, the text and attributes people see, not the class names.
  const seen = (f: string) => (f.endsWith('.html') ? read(f).replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/\sclass="[^"]*"/g, ' ') : read(f));
  for (const f of files) assert.doesNotMatch(seen(f), jargon, f);
  const products = JSON.parse(read('app/src/config/products.json'));
  assert.equal(products.subscriptionGroup['en-US'], 'Peace Be Still');
});

test('every message count in customer copy is the setting: the free day is FREE_CHAT_MESSAGES, private ones PAID_CHAT_MESSAGES', () => {
  // Store text (App Store and Play, every language and caption), legal, the site, the app's strings and the
  // social post banks and their caption code: a number written as a word counts too ("ten messages"), and so do
  // up to three words between the number and "messages"/"mensajes"/"chats": "N chat messages", "N free daily messages",
  // "N private daily chat messages", "N mensajes diarios gratis" (reviews of #119 and #120).
  const files = execSync('git ls-files app/src/i18n store legal site/content site/public data/threads data/instagram scripts/threads scripts/instagram', { cwd: new URL('.', root) }).toString().split('\n')
    .filter(f => /\.(json|md|mjs|html|txt|xml)$/.test(f));
  assert.ok(files.some(f => f.startsWith('store/google-play/')) && files.some(f => f.startsWith('data/threads/')), 'the Play listings and the social banks are scanned');
  const spelled: Record<string, number> = {};
  ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'fifteen', 'twenty', 'thirty', 'fifty']
    .forEach((w, i) => { spelled[w] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 30, 50][i]; });
  ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'quince', 'veinte', 'treinta', 'cincuenta']
    .forEach((w, i) => { spelled[w] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 30, 50][i]; });
  const count = new RegExp(`\\b(\\d+|${Object.keys(spelled).join('|')}) (?:[\\p{L}'-]+ ){0,3}?(?:messages|mensajes|chats)\\b|메시지 (\\d+)개`, 'giu');
  // The pattern itself reads the phrasings reviews caught slipping past it.
  for (const [probe, n] of [['10 free daily messages', 10], ['ten private daily chat messages', 10], ['10 mensajes diarios gratis', 10], ['diez nuevos mensajes de chat', 10], ['75 private messages', 75]] as const) {
    const m = [...probe.matchAll(count)][0];
    assert.ok(m, `the count scan misses "${probe}"`);
    assert.equal(/^\d+$/.test(m[1]) ? Number(m[1]) : spelled[m[1].toLowerCase()], n, probe);
  }
  let free = 0;
  for (const f of files) {
    const text = read(f);
    for (const m of text.matchAll(count)) {
      const word = (m[1] ?? '').toLowerCase();
      const n = m[2] ? Number(m[2]) : /^\d+$/.test(word) ? Number(word) : spelled[word];
      const before = text.slice(Math.max(0, m.index! - 40), m.index! + m[0].length + 12);
      // A paid count says so before the number, or says right after it what the paid service does not do.
      const after = text.slice(m.index! + m[0].length, m.index! + m[0].length + 90);
      const paid = /private|privad|paid|pago|plan\b/i.test(before)
        || /^[^.!?]{0,20}?(?:that the (?:paid )?AI service does not use|that don't improve|que el servicio de IA no usa)/i.test(after);
      assert.equal(n, paid ? PAID_CHAT_MESSAGES : FREE_CHAT_MESSAGES, `${f}: "${before.replace(/\s+/g, ' ')}"`);
      if (!paid) free++;
    }
  }
  assert.ok(free > 30, `only ${free} free counts found: the scan read nothing`);
  // The limit moment's own lines take the number and price at run time, never a typed one.
  const en = JSON.parse(read('app/src/i18n/en.json')), es = JSON.parse(read('app/src/i18n/es.json'));
  for (const t of [en, es]) {
    assert.match(t['chat.limit.tomorrow'], /%\{count\}/);
    assert.match(t['chat.limit.upgrade'], /%\{price\}/);
    assert.doesNotMatch(t['chat.limit.upgrade'] + t['chat.limit.tomorrow'], /\d/);
  }
  assert.ok(en['chat.limit.upgrade'].includes(en['paid.chatHeadline']));
});

test('the short answers a paid user gets when free chat is down are the setting (PAID_SHORT_ANSWERS_DAILY), in EN and ES', () => {
  // The worker caps them with PAID_SHORT_ANSWERS_DAILY (worker/src/index.ts); the terms promise the same number.
  const short = /shorter answers from the paid AI service, up to (\d+) a day|respuestas más cortas del servicio de IA de pago, hasta (\d+) al día/g;
  for (const f of ['legal/terms.md', 'legal/es/terminos.md', 'site/public/terms.html', 'site/public/es/terminos.html']) {
    const numbers = [...read(f).matchAll(short)].map(m => Number(m[1] ?? m[2]));
    assert.ok(numbers.length > 0, `${f} names no short-answer number`);
    assert.deepEqual([...new Set(numbers)], [PAID_SHORT_ANSWERS_DAILY], f);
  }
  // Nowhere else in customer copy names a different short-answer number.
  const files = execSync('git ls-files app/src/i18n store legal site/content site/public', { cwd: new URL('.', root) }).toString().split('\n')
    .filter(f => /\.(json|md|mjs|html|txt|xml)$/.test(f));
  const loose = /(?:short(?:er)? answers|respuestas (?:más )?cortas)[^.]{0,60}?(\d+)/gi;
  for (const f of files) for (const m of read(f).matchAll(loose)) assert.equal(Number(m[1]), PAID_SHORT_ANSWERS_DAILY, `${f}: "${m[0]}"`);
});

// Her final ruling, 21 Nov 2026 19:29 CT: "ok keep 50" (after weighing 75, then 25 or 30). #119 set 75 from a
// brain line that missed this answer; the live 1.0.0 app says 50. Changing the number is her call, never a build's.
test('paid chat is 50 messages a day and free is 5 (her rulings, 21 Nov 2026)', () => {
  assert.equal(PAID_CHAT_MESSAGES, 50);
  assert.equal(FREE_CHAT_MESSAGES, 5);
});

// Every selling line on /paid (the faith door the tap-through walks) is mapped in tap-through.json to a screen the
// robot reaches, or to a native_only entry that says why the preview cannot show it; nothing on the price screen
// is left unmapped, and the small print's number there is the enforced setting.
test('every selling line on the paywall is mapped to a tap-through step, and its count is PAID_CHAT_MESSAGES', () => {
  // The flow is split across files (one holds at most 40 steps); the Mindset price screen is in tap-through-own-night.json.
  const flows = ['tap-through.json', 'tap-through-own-night.json'].map(f => JSON.parse(read(f)));
  const flow = { journeys: flows.flatMap(f => f.journeys), promises: flows.flatMap(f => f.promises), native_only: flows.flatMap(f => f.native_only ?? []) };
  const source = read('app/app/paid/index.tsx');
  const end = source.indexOf('{paid ? <Body');
  assert.ok(end > 0 && source.indexOf("'paid.madeForYouNote'") < end, 'the selling lines are on the paywall');
  // Made for you ships off (src/madeForYou/switch.ts): its two lines are not on the paywall the tap-through walks.
  assert.match(read('app/src/madeForYou/switch.ts'), /offered: false/, 'switched on: map its lines in the tap-through flows and drop this filter');
  // The future-self story ships off too; a render test holds that the paywall does not show its line.
  assert.match(read('app/src/ownNight/storySwitch.ts'), /offered: false/, 'switched on: map paid.ownNightStory in the tap-through flows and drop it from this filter');
  const block = source.slice(source.indexOf('<View style={{ gap: 8 }}>'), end);
  const faith = /faith: \[([^\]]+)\]/.exec(source)![1];
  const keys = [...new Set([...block.matchAll(/'(paid\.[A-Za-z.]+)'/g), ...faith.matchAll(/'(paid\.[A-Za-z.]+)'/g)].map(m => m[1]))]
    .filter(k => k !== 'paid.chatHeadlineMindset' && k !== 'paid.ownNightStory' && !/MadeForYou/i.test(k));
  // A teen reads her own words for three of these lines. The tap-through walks an adult, so hers are held by the
  // render test (screens.render.tsx, "a teen on the paywall"); each one stands beside the adult line it replaces.
  const teenKeys = keys.filter(k => k.endsWith('Teen'));
  // An adult's words about training are the fair-use sentence, so it is the line beside the teen's.
  for (const k of teenKeys) assert.ok(keys.includes(k === 'paid.noTrainingTeen' ? 'paid.fairUse' : k.slice(0, -4)), `${k} has no adult line beside it`);
  for (const k of teenKeys) keys.splice(keys.indexOf(k), 1);
  assert.ok(keys.length >= 8, `only ${keys.length} selling lines read from the paywall`);
  // The faith door's price screen (paywall) and the Mindset door's (paywall-mindset: Write your own night, adults only).
  const mapped = (flow.promises as Array<{ text: string; on: string; built?: string; native_only?: string }>).filter(p => p.on === 'paywall:plans' || p.on === 'paywall-mindset:plans');
  const steps = new Set((flow.journeys as Array<{ name: string; steps: Array<{ id?: string }> }>).flatMap(j => j.steps.filter(s => s.id).map(s => `${j.name}:${s.id}`)));
  for (const key of keys) {
    const line = String(strings.en[key]).replace('%{count}', String(PAID_CHAT_MESSAGES)).replace(/’/g, "'");
    let left = line;
    for (const p of mapped.filter(p => line.includes(p.text))) left = left.split(p.text).join('');
    assert.match(left, /^[\s.;,]*$/, `${key} ("${line}") is not fully mapped in the tap-through flows; unmapped: "${left.trim()}"`);
  }
  for (const p of mapped) {
    assert.ok(p.native_only ? flow.native_only.some((n: { feature: string }) => n.feature === p.native_only) : steps.has(p.built!), `"${p.text}" maps to ${p.built ?? p.native_only}, which is not in the flow`);
    for (const [, n] of p.text.matchAll(/(\d+) messages/g)) assert.equal(Number(n), PAID_CHAT_MESSAGES, `tap-through.json promises ${n}, not PAID_CHAT_MESSAGES`);
  }
  assert.ok(mapped.some(p => /\d+ messages/.test(p.text)), 'no tap-through promise names the private-message count');
});

// Her words 23 Dec 2026 ("walk all 5 apps"): the consent screen said "Paid chat is private." with no limit.
// The legal read of the same day: "private" promises more than the fact we can prove, which is only that the
// paid AI service does not use what they type to improve its AI. Safety words, so they are pinned.
const AFTER: Record<string, RegExp> = {
  en: /free AI services may use what you type, and we ask before you use it/i,
  es: /servicios de IA gratuitos pueden usar lo que escribes, y te preguntamos antes de que lo uses/i,
  ko: /무료 AI 서비스가 (?:내가 쓴|입력한) 내용을 사용할 수 있으며, 사용하기 전에 먼저 여쭤볼게요/,
  'zh-Hans': /免费 AI 服务可能会使用你输入的内容，使用前我们会先问你/,
  'zh-Hant': /免費 AI 服務可能會使用你輸入的內容，使用前我們會先問你/,
};

// The free-chat card names a plan with the fair-use line itself (her ruling 24 Dec 2026), which says it this way.
const IF_YES: Record<string, RegExp> = {
  en: /After that, if you say yes, chat keeps going on free AI services that may use what you type/,
  es: /Después, si dices que sí, el chat sigue en servicios de IA gratuitos que pueden usar lo que escribes/,
  ko: /그 뒤에는 동의하면, 이용할 수 있을 때 무료 AI 서비스에서 대화가 이어져요\. 이 서비스는 내가 쓴 내용을 사용할 수 있어요/,
  'zh-Hans': /之后，如果你同意，聊天会在可用的免费 AI 服务上继续，这些服务可能会使用你输入的内容/,
  'zh-Hant': /之後，如果你同意，聊天會在可用的免費 AI 服務上繼續，這些服務可能會使用你輸入的內容/,
};

test('every consent line names the daily count of a plan and what the free services may do after it', () => {
  for (const [lang, after] of Object.entries(AFTER)) {
    const words = JSON.parse(read(`app/src/i18n/${lang}.json`));
    for (const key of ['paid.fairUse', 'chat.paid.private', 'chat.limit.firstPrivate', 'chat.limit.firstPrivateNoPrice']) {
      assert.ok(String(words[key]).includes('%{count}'), `${lang} ${key} names no count`);
    }
    for (const key of ['chat.paid.private', 'chat.first.private']) {
      assert.match(String(words[key]), after, `${lang} ${key} does not say what comes after`);
    }
    assert.ok(String(words['chat.free.private']).includes('%{line}'), `${lang} chat.free.private does not carry the fair-use line`);
    assert.match(String(words['paid.fairUse']), IF_YES[lang], `${lang} paid.fairUse does not say what comes after`);
    const reply = lang === 'en' || lang === 'es' ? read('worker/src/replies.ts') : String(JSON.parse(read(`worker/src/replies.${lang}.json`)).consent);
    assert.match(reply, after, `${lang}: the Worker's consent reply does not say what comes after`);
  }
  for (const [f, line] of [
    ['legal/privacy.md', 'under terms that do not let it use what you type to train or improve its AI'],
    ['legal/privacy.md', `up to ${PAID_CHAT_MESSAGES} messages a day on the paid AI service`],
    ['legal/es/privacidad.md', `hasta ${PAID_CHAT_MESSAGES} mensajes al día en el servicio de IA de pago`],
    ['site/public/privacy.html', 'under terms that do not let it use what you type to train or improve its AI'],
    ['site/public/privacy.html', `up to ${PAID_CHAT_MESSAGES} messages a day on the paid AI service`],
    ['site/public/es/privacidad.html', `hasta ${PAID_CHAT_MESSAGES} mensajes al día en el servicio de IA de pago`],
  ]) assert.ok(read(f).includes(line), `${f} does not say: ${line}`);
});

// A promise of private or confidential chat must not come back, in any language. What may stay: saying free
// chat is not private, and asking people to leave out their private details.
const NOT_A_PROMISE = /\b(?:not|isn't|aren't) private\b|\bprivate (?:details|information)\b|\bno (?:es |son )?privad[oa]s?\b|\b(?:datos|detalles) privados\b|비공개(?:가)? 아|不(?:是|再)?私密|私人/gi;
const PROMISE = /\bprivate(?:ly)?\b|confidential|\bprivad[oa]s?\b|confidencial|비공개|비밀|私密|保密/i;

test('NEGATIVE: no app line, server reply, legal page or store text promises private or confidential chat', () => {
  // The probe: the sentences this replaced, one a language, are caught; the warnings that stay are not.
  for (const old of ['Paid chat is private.', 'Make chat private', 'Tu chat es privado', '유료 채팅은 비공개예요', '付费聊天是私密的', '付費聊天是私密的']) {
    assert.match(old.replace(NOT_A_PROMISE, ' '), PROMISE, old);
  }
  for (const kept of ['Keep chatting (not private)', 'Seguir conversando (no privado)', '무료 대화 (비공개 아님)', '继续聊天（不私密）', 'leave out names and private details']) {
    assert.doesNotMatch(kept.replace(NOT_A_PROMISE, ' '), PROMISE, kept);
  }
  const files = execSync('git ls-files app/src/i18n worker/src legal store', { cwd: new URL('.', root) }).toString().split('\n')
    .filter(f => /(?:i18n\/[^/]+\.json|replies[^/]*\.(?:ts|json)|\.md)$/.test(f) || /^legal\//.test(f) && /\.(md|html)$/.test(f));
  // The published legal pages too: the site claim check skips them, so this is their only guard.
  files.push(...privacy.filter(f => f.startsWith('site/')), 'site/public/terms.html', 'site/public/es/terminos.html');
  for (const lang of Object.keys(AFTER)) assert.ok(files.includes(`app/src/i18n/${lang}.json`), `${lang} strings are scanned`);
  assert.ok(files.includes('worker/src/replies.ts') && files.some(f => f.startsWith('store/google-play/')) && files.length > 30, 'replies and store listings are scanned');
  for (const f of files) {
    // In the app's strings and replies, what a person reads is the value; the key names are code.
    const lines = f.endsWith('.json') ? Object.entries(JSON.parse(read(f))).map(([k, v]) => [k, String(v)]) : read(f).split('\n').map((l, i) => [String(i + 1), l]);
    for (const [where, line] of lines) assert.doesNotMatch(line.replace(NOT_A_PROMISE, ' '), PROMISE, `${f} ${where}`);
  }
});

test('the first card shows the words that are true for who reads it, and a yes to the old words is asked again', () => {
  assert.equal(disclosureWords(true, false, false), 'chat.paid.private');
  assert.equal(disclosureWords(true, true, false), 'chat.paid.private');
  assert.equal(disclosureWords(false, true, false), 'chat.free.body');
  assert.equal(disclosureWords(false, false, false), 'chat.first.private'); // only the private first chat reaches here
  // A teen: one sentence in all three, never words about a service training on hers.
  for (const [paid, freeOk] of [[true, false], [false, true], [false, false]]) assert.equal(disclosureWords(paid, freeOk, true), 'chat.teen.noTraining');
  assert.doesNotMatch(read('app/src/chat/api.ts'), /'peace-be-still-chat-disclosure'/);
  assert.doesNotMatch(read('app/src/chat/ChatScreen.tsx'), /'peace-be-still-free-chat-consent'/);
});

// The count is a ceiling, not a promise: the Worker's monthly per-install limit can end paid chat earlier
// (worker/src/index.ts), so no surface says "your first 50". It says "up to".
const UP_TO = {
  en: 'Up to %{count} messages a day that the AI service does not use to improve its AI',
  es: 'Hasta %{count} mensajes al día que el servicio de IA no usa para mejorar su IA',
  ko: '하루 최대 %{count}개의 메시지는 AI 서비스가 AI 개선에 쓰지 않아요',
  'zh-Hans': '每天最多 %{count} 条消息，AI 服务不会用来改进它的 AI',
  'zh-Hant': '每天最多 %{count} 條訊息，AI 服務不會用來改進它的 AI',
};
const FLAT_FIRST = /(?:your|the) first 50 (?:chat |private )?messages (?:each|a) day|primeros 50 mensajes (?:de cada|al) día|매일 처음 50개|每天前 ?50 ?[条條則]/i;

// A count typed by hand into one translation would stop following the plan's real number.
test('every server reply carries the same {count} marks in Korean and both Chinese scripts', () => {
  const [ko, hans, hant] = ['ko', 'zh-Hans', 'zh-Hant'].map(l => JSON.parse(read(`worker/src/replies.${l}.json`)) as Record<string, unknown>);
  const marks = (v: unknown) => (JSON.stringify(v ?? null).match(/\{\w+\}/g) || []).sort().join(' ');
  assert.equal(marks(ko!.consent), '{n}', 'the free-chat notice says the paid count from the code');
  for (const key of Object.keys({ ...ko, ...hans, ...hant })) {
    assert.deepEqual([marks(hans![key]), marks(hant![key])], [marks(ko![key]), marks(ko![key])], `replies ${key}`);
  }
});

test('the price screen, legal pages and site say "up to" the paid count, never a flat first 50', () => {
  for (const [lang, line] of Object.entries(UP_TO)) {
    assert.ok(String(JSON.parse(read(`app/src/i18n/${lang}.json`))['paid.fairUse']).includes(line), `${lang} paid.fairUse`);
  }
  for (const f of ['legal/terms.md', 'legal/es/terminos.md', 'legal/privacy.md', 'legal/es/privacidad.md', 'search-loop.config.json', 'site/public/llms-full.txt']) {
    assert.doesNotMatch(read(f), FLAT_FIRST, `${f} promises the first 50`);
  }
  const line = `Up to ${PAID_CHAT_MESSAGES} messages a day that the AI service does not use to improve its AI`;
  assert.ok(read('legal/terms.md').includes(line), 'terms');
  assert.ok(read('site/public/llms-full.txt').includes(line), 'the built site');
});

test('one word for the paid plan in each language; only the store\'s own lines say "subscription"', () => {
  // paid.apple and paid.play.* quote the stores' terms; the night consent names Google's own paid tier.
  const theirs = /^paid\.(apple|play\.)|nothingToRestore$|^ownNight\.consent\.body$/;
  const other: Record<string, RegExp> = { en: /subscri|\bmembers?\b/i, es: /suscri|membres/i, ko: /구독|요금제|멤버십/, 'zh-Hans': /订阅|会员/, 'zh-Hant': /訂閱|會員/ };
  for (const [lang, word] of Object.entries(other)) {
    // A counted line is an object (one, other): read all of its words.
    const lines = Object.entries(JSON.parse(read(`app/src/i18n/${lang}.json`)) as Record<string, string | object>).filter(([key]) => !theirs.test(key)).map(([key, v]) => [key, typeof v === 'string' ? v : Object.values(v).join(' ')] as const);
    assert.ok(lines.length > 300, `${lang}: ${lines.length} lines read`);
    for (const [key, line] of lines) assert.doesNotMatch(line, word, `${lang} ${key}`);
  }
});

test('only these strings say "Unlimited", in all five languages: each is shown beside paid.fairUse (render tests)', () => {
  const beside = ['chat.limit.upgrade', 'chat.limit.upgradeNoPrice', 'paid.chatHeadline', 'paid.chatHeadlineMindset', 'paid.offer.head.faith', 'paid.offer.body.mindset', 'paid.offer.body.mindsetOwnNight', 'paid.offer.cta.faith',
    // The same two card lines with Made for you in them: shown only when that switch is on.
    'paid.offer.body.mindsetMadeForYou', 'paid.offer.body.mindsetOwnNightMadeForYou',
    // The faith card for someone not confirmed 18 or over: the same card, without the memory words.
    'paid.offer.body.faithTeen', 'paid.offer.body.faithMadeForYouTeen'];
  for (const lang of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant']) {
    const all = JSON.parse(read(`app/src/i18n/${lang}.json`)) as Record<string, string>;
    assert.deepEqual(Object.keys(all).filter(key => /unlimited|ilimitad|무제한|无限|無限/i.test(all[key]!)).sort(), [...beside].sort(), lang);
  }
});
