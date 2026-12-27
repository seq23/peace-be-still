import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { LANGUAGES, i18n, languageOf, setLanguage, t } from '../src/i18n';
import { TRANSLATION_CREDIT, TRANSLATION_OF, citation } from '../src/bible/core';
import { faithContentIssues, migrateSettings } from '../src/model';
import { regionHelp } from '../src/chat/regionHelp';
import { MICROPHONE, PHOTOS } from '../app.config';

test('phone locales map to Spanish, Korean, Simplified or Traditional Chinese, everything else to English', () => {
  for (const tag of ['es', 'es-MX', 'es_419', 'ES-us']) assert.equal(languageOf(tag), 'es', tag);
  for (const tag of ['ko', 'ko-KR', 'ko_US']) assert.equal(languageOf(tag), 'ko', tag);
  for (const tag of ['zh', 'zh-CN', 'zh-Hans', 'zh-Hans-US', 'zh-SG', 'zh-Hans-HK', 'zh_MY']) assert.equal(languageOf(tag), 'zh-Hans', tag);
  for (const tag of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant', 'zh-Hant-TW', 'zh_Hant_US']) assert.equal(languageOf(tag), 'zh-Hant', tag);
  for (const tag of ['en', 'en-US', 'pt-BR', 'eso', 'kok', 'zha', '', null, undefined]) assert.equal(languageOf(tag), 'en', String(tag));
});

test('a saved Korean or Chinese choice survives a restart; anything else reads as English', () => {
  for (const language of LANGUAGES) assert.equal(migrateSettings({ language }).language, language);
  assert.equal(migrateSettings({ language: 'fr' }).language, 'en');
});

test('every value slot is written %{name}: a bare {name} is shown to people as it stands', () => {
  for (const language of LANGUAGES) {
    for (const [key, value] of Object.entries(i18n.translations[language] as Record<string, unknown>)) {
      assert.doesNotMatch(JSON.stringify(value), /(^|[^%{]){[A-Za-z]\w*}/, `${language} ${key}`);
    }
  }
});

test('a key missing in Korean or Chinese never shows English: there is no fallback', () => {
  const store = i18n.translations as Record<string, Record<string, unknown>>;
  const saved = store.ko['door.title'];
  delete store.ko['door.title'];
  try {
    const shown = t('door.title', { locale: 'ko' });
    assert.notEqual(shown, 'What do you need tonight?');
    assert.match(shown, /missing/);
  } finally { store.ko['door.title'] = saved; }
  assert.equal(i18n.enableFallback, false);
});

test('no Korean or Chinese string names a price: every price is the store\'s own localized %{price}', () => {
  for (const lang of ['ko', 'zh-Hans', 'zh-Hant'] as const) {
    const text = readFileSync(`src/i18n/${lang}.json`, 'utf8');
    for (const literal of ['$', '7.99', '39.99', '₩', '￥', '¥', 'USD', 'KRW', 'TWD', 'HKD', 'CNY', '달러', '美元', '美金', '人民币', '新台币', '新台幣', '港币', '港幣', '韩元', '韓元']) {
      assert.ok(!text.includes(literal), `${lang}.json types a price by hand: ${literal}`);
    }
  }
});

test('the crisis line follows the phone region, never the language: a Korean or Chinese phone in the US gets 988', () => {
  for (const language of ['ko', 'zh-Hans', 'zh-Hant'] as const) {
    setLanguage(language);
    assert.equal(regionHelp('US').text, 'chat.help.us');
    assert.match(t(regionHelp('US').text), /988/);
    // No region (an unreadable phone setting) or one with no row: findahelpline, never a US-only number.
    for (const region of [null, 'FR', 'MO']) assert.equal(regionHelp(region, language).text, 'chat.help.other', String(region));
  }
  setLanguage('en');
});

test('every region in every language: its own line from the one table, one [link] per number, no 988 outside the US', () => {
  const lines: Record<string, RegExp> = { MX: /800 911 2000.*911/, ES: /024.*112/, KR: /109.*119/, TW: /1925.*119/, HK: /2389 2222.*999/, CN: /12356.*120/ };
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    for (const region of ['US', 'MX', 'ES', 'KR', 'TW', 'HK', 'CN', 'FR', null]) {
      const help = regionHelp(region, language);
      const shown = t(help.text, { ...help.values, locale: language });
      const tag = `${language} ${region}`;
      assert.equal((shown.match(/\[[^\]]+\]/g) ?? []).length, help.links.length, tag);
      assert.ok(!shown.includes('%{'), `${tag}: ${shown}`);
      for (const link of help.links) assert.ok(!t(link.label, { ...link.values, locale: language }).includes('%{'), tag);
      if (region && lines[region]) { assert.match(shown, lines[region], tag); assert.ok(!/988/.test(shown), tag); }
      if (region === 'US') assert.match(shown, /988/, tag);
    }
  }
});

test('the crisis card buttons follow the reply text, in its order, from the same table', () => {
  const { crisisLinks } = require('../src/chat/crisisLines') as typeof import('../src/chat/crisisLines');
  const urls = (text: string) => crisisLinks(text, 'en').map(l => l.url);
  assert.deepEqual(urls('지금 바로 자살예방상담전화 109에 전화해 주세요. 24시간 언제든 받아요. 지금 위험하다면 119에 전화하세요.'), ['tel:109', 'tel:119']);
  assert.deepEqual(urls('請現在就撥打安心專線1925，免費，24 小時都有人接聽。如果你現在有危險，請撥打 119。'), ['tel:1925', 'tel:119']);
  assert.deepEqual(urls('请现在就拨打心理援助热线12356。如果你现在有危险，请拨打 120。'), ['tel:12356', 'tel:120']);
  assert.deepEqual(urls('Please call Línea de la Vida at 800 911 2000, free, any time. If you are in danger right now, call 911.'), ['tel:8009112000', 'tel:911']);
  assert.deepEqual(urls('Please reach out right now to the 988 Suicide & Crisis Lifeline. If you are in danger this minute, call 911.'), ['tel:988', 'sms:988']);
  assert.deepEqual(urls("Please don't take any extra. call Poison Control now at 1-800-222-1222. call 911 now. call or text 988."), ['tel:18002221222', 'tel:911', 'tel:988', 'sms:988']);
  assert.deepEqual(urls('Please reach a crisis line where you live: findahelpline.com lists free ones.'), ['https://findahelpline.com']);
  assert.deepEqual(urls('지금 있는 곳의 위기 상담 전화에 연락해 주세요. findahelpline.com에서 찾을 수 있어요.'), ['https://findahelpline.com']);
  assert.deepEqual(urls('请联系你所在地的危机热线：findahelpline.com 列出了免费热线。'), ['https://findahelpline.com']);
  assert.deepEqual(urls('see notfindahelpline.com.evil.example'), []);
  // A KR reply never offers a US button, and a phone number that merely contains a line's digits is not that line.
  assert.ok(!urls('지금 바로 109에 전화해 주세요. 지금 위험하다면 119에 전화하세요.').some(u => u.includes('988') || u.includes('911')));
  assert.deepEqual(urls('Please call 1-800-799-7233. If you ever think about ending your life, call or text 988. If you are in danger this minute, call 911.'), ['tel:18007997233', 'sms:88788?body=START', 'tel:988', 'sms:988']);
});

test('the error note texts 988 with AYUDA prefilled for Spanish, and plain for English', () => {
  assert.equal(regionHelp('US', 'es').links[1].url, 'sms:988?body=AYUDA');
  assert.equal(regionHelp('US', 'en').links[1].url, 'sms:988');
});

test('each language reads its own Bible, and a Korean or Chinese verse always carries its credit line', () => {
  assert.deepEqual(TRANSLATION_OF, { en: 'KJV', es: 'RV1909', ko: 'KRV', 'zh-Hans': 'CUVS', 'zh-Hant': 'CUVT' });
  const krv = JSON.parse(readFileSync('../content/bible/krv_source.json', 'utf8'));
  const cuv = JSON.parse(readFileSync('../content/bible/cuv_source.json', 'utf8'));
  assert.equal(TRANSLATION_CREDIT.KRV, krv.credit);
  assert.equal(TRANSLATION_CREDIT.CUVS, cuv.credit);
  // The credit names the version once: never "시편 23:1 · 개역한글" above "개역한글판 (…)" (#157 review).
  assert.equal(citation('시편 23:1', 'KRV'), `시편 23:1\n${krv.credit}`);
  for (const [ref, tr] of [['시편 23:1', 'KRV'], ['诗篇 23:1', 'CUVS'], ['詩篇 23:1', 'CUVT']] as const) assert.equal(citation(ref, tr).split(/개역한글|和合本/).length - 1, 1, `${tr}: ${citation(ref, tr)}`);
  assert.match(citation('詩篇 23:1', 'CUVT'), /和合本（1919年版，公有領域）/);
  assert.equal(citation('Psalm 23:1', 'KJV'), 'Psalm 23:1 · KJV');
});

// The chat header (ChatScreen: chat.ai.kjv unless Spanish). On a Korean or Chinese phone the worker answers from that
// language's Bible (TRANSLATION_OF), never KJV, and every verse already carries its credit line (chat.render: the Bible
// is named once per answer), so the header says only that the answers are AI and not a person.
test('the chat header on a Korean or Chinese phone never names KJV: those chats quote 개역한글 or 和合本', () => {
  for (const [language, said] of [['ko', /^사람이 아닌 AI$/], ['zh-Hans', /^AI，不是真人$/], ['zh-Hant', /^AI，不是真人$/]] as const) {
    setLanguage(language);
    const label = t('chat.ai.kjv');
    assert.match(label, said, `${language}: ${label}`);
    assert.doesNotMatch(label, /KJV|King James|RV1909|Reina/, `${language} chats quote ${TRANSLATION_OF[language]}: ${label}`);
  }
  setLanguage('en');
  assert.match(t('chat.ai.kjv'), /KJV/, 'English still names KJV');
});

test('the Chinese Bible is the 1919 text: 她 (first printed in 1920s editions) is never in it', () => {
  for (const file of ['cuv', 'cuvs']) {
    const text = gunzipSync(readFileSync(`../content/bible/${file}_vpl.txt.gz`)).toString('utf8');
    const lines = text.split('\n').filter(line => line.includes('她'));
    assert.deepEqual(lines, [], `${file}: later-edition pronoun in ${lines.length} verse(s)`);
  }
});

test('Simplified strings use no Traditional-only character; Traditional strings are not Simplified copies', () => {
  const tradOnly = new Set([...JSON.parse(readFileSync('../content/bible/zh_script.json', 'utf8')).tradOnly as string]);
  const hans = readFileSync('src/i18n/zh-Hans.json', 'utf8');
  const hant = JSON.parse(readFileSync('src/i18n/zh-Hant.json', 'utf8')) as Record<string, unknown>;
  const hansObj = JSON.parse(hans) as Record<string, unknown>;
  assert.deepEqual([...hans].filter(ch => tradOnly.has(ch) && !'繁體中文'.includes(ch)), []);
  const changed = Object.keys(hansObj).filter(key => JSON.stringify(hant[key]) !== JSON.stringify(hansObj[key]));
  assert.ok(changed.length > 350, `only ${changed.length} Traditional strings differ from Simplified`);
  assert.equal(hant['door.title'], '今晚你需要什麼？');
});

test('the faith door refuses manifesting words in Korean and Chinese too, even with a particle attached', () => {
  for (const line of ['끌어당김의 법칙으로 기도해요', '시각화를 해 보세요', '用吸引力法则祷告', '宇宙能量會回應你']) assert.ok(faithContentIssues(line).length, line);
  assert.deepEqual(faithContentIssues('주님, 오늘 무슨 일이 있든 주님을 신뢰하도록 도와주세요. 아멘.'), []);
  assert.deepEqual(faithContentIssues('主啊，无论今天发生什么，求你帮助我信靠你。阿们。'), []);
});

test('the iPhone microphone question is written in every app language and each locale file says exactly that', () => {
  for (const lang of ['es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    const file = JSON.parse(readFileSync(`locales/${lang}.json`, 'utf8'));
    assert.equal(file.ios.NSMicrophoneUsageDescription, MICROPHONE[lang], lang);
  }
});

test('the iPhone photo words are written in every app language and each locale file says exactly that', () => {
  for (const lang of ['es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    const file = JSON.parse(readFileSync(`locales/${lang}.json`, 'utf8'));
    assert.equal(file.ios.NSPhotoLibraryUsageDescription, PHOTOS[lang], lang);
  }
});

test('strings follow the chosen language, per call or app-wide', () => {
  setLanguage('es');
  assert.equal(t('door.title'), '¿Qué necesitas esta noche?');
  assert.equal(t('age.continue', { locale: 'en' }), 'Continue');
  assert.equal(t('age.continue', { locale: 'es-MX' }), t('age.continue', { locale: 'es' }));
  setLanguage('en');
  assert.equal(t('door.title'), 'What do you need tonight?');
});

test('values and plurals: the week count and the Start button', () => {
  assert.equal(t('today.week', { count: 1, locale: 'en' }), '1 day this week');
  assert.equal(t('today.week', { count: 4, locale: 'en' }), '4 days this week');
  assert.equal(t('today.week', { count: 1, locale: 'es' }), '1 día esta semana');
  assert.equal(t('today.week', { count: 4, locale: 'es' }), '4 días esta semana');
  // The whole sentence is one key, so Spanish never mixes languages ("Comenzar with one" was a prefix hack).
  assert.equal(t('journeys.start', { name: 'Mi Refugio', locale: 'es' }), 'Comenzar Mi Refugio');
  assert.equal(t('journeys.intro', { locale: 'es' }), 'Empieza con uno. Puedes cambiarlo cuando quieras desde arriba en Hoy.');
});

test('Traditional strings use Taiwan usage OpenCC misses: 帳戶/帳號, 訂製, 計畫, and 「」 quotation marks, never “”', () => {
  const hant = readFileSync('src/i18n/zh-Hant.json', 'utf8');
  for (const mainlandUsage of ['賬戶', '賬號', '定製', '計劃', '“', '”']) assert.ok(!hant.includes(mainlandUsage), mainlandUsage);
  const values = JSON.parse(hant) as Record<string, unknown>;
  assert.match(String(values['paid.apple']), /Apple 帳戶/);
  assert.match(String(values['paid.madeForYouNoteTeen']), /「為你訂製」/);
  assert.equal(values['daily.title.plans'], '讀經計畫');
});

test('a sleep session is 助眠音频 / 音频 in Chinese, never 时段 ("time slot" to a native reader)', () => {
  for (const file of ['src/i18n/zh-Hans.json', 'src/i18n/zh-Hant.json']) {
    const values = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
    assert.deepEqual(Object.keys(values).filter(key => /[时時]段/.test(values[key])), [], file);
  }
  const hans = JSON.parse(readFileSync('src/i18n/zh-Hans.json', 'utf8')) as Record<string, string>;
  assert.equal(hans['paid.nights'], '每晚一段睡前轻声音频（而不是每周一段），均为英语朗读。');
  assert.equal(hans['madeForYou.shelf'], '你的音频');
  // Wording call, 24 Dec 2026: no door, price or upsell line calls a session a sleep aid (助眠).
  const selling = (key: string) => /^(door|paid)\./.test(key) || key === 'shorts.upgradeBody' || key === 'listen.everyNight';
  for (const file of ['src/i18n/zh-Hans.json', 'src/i18n/zh-Hant.json']) {
    const values = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
    assert.deepEqual(Object.keys(values).filter(key => selling(key) && values[key].includes('助眠')), [], file);
  }
});

test('the Living in the end scene is said to be kept on this phone in every language, never in a diary', () => {
  const thisPhone = { en: /on this phone/, es: /en este teléfono/, ko: /이 휴대폰에/, 'zh-Hans': /存在这部手机里/, 'zh-Hant': /存在這支手機裡/ };
  for (const [language, words] of Object.entries(thisPhone))
    assert.match(t('journey.livingInTheEnd.purpose', { locale: language }), words, language);
});

// The Korean saved line once read "tonight night screen": the word for night is also the tab's name.
test('no own-voice line says the same word twice in a row, in any language', () => {
  for (const locale of LANGUAGES) for (const key of ['ownVoice.saved', 'ownVoice.stopped', 'ownVoice.recording', 'ownVoice.shelfFull', 'ownVoice.empty', 'ownVoice.playerNote'] as const) {
    const words = t(key, { locale }).split(/\s+/);
    assert.deepEqual(words.filter((word, at) => at > 0 && word === words[at - 1]), [], `${locale} ${key}: ${t(key, { locale })}`);
  }
});

test('a privacy link that opens the English page says so where the site has no page in that language', () => {
  assert.equal(t('paid.privacy', { locale: 'ko' }), '개인정보 (영문)');
  assert.equal(t('paid.privacy', { locale: 'zh-Hans' }), '隐私（英文）');
  assert.equal(t('paid.privacy', { locale: 'zh-Hant' }), '隱私（英文）');
  // Spanish has its own page (/es/privacidad) and English is the page itself.
  assert.equal(t('paid.privacy', { locale: 'es' }), 'Privacidad');
  assert.equal(t('paid.privacy', { locale: 'en' }), 'Privacy');
});
