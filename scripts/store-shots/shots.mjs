// Store screenshots for Peace Be Still, the full set (her rule 29 Nov 2026: "make as many screenshots as the app store
// allows for all apps fill it up to max and put our best foot forward"; storyboard: docs/store-shots.md).
//   --apple        App Store: 10 shots for every store language (en-US, es-MX, ko, zh-Hans, zh-Hant) at 6.9"
//                  (1320x2868, APP_IPHONE_67) and 6.5" (1284x2778, APP_IPHONE_65), plus the Imagination Nights custom
//                  page's "Write your own night" shot (adults, Mindset door: never on a default page a teen sees).
//                  and the 5 shots of the Korean (saebyeok) and Chinese (chinese-bible) custom product pages.
//   --play-main    Google Play main listing: 8 phone shots (1080x1920) per Play language and its 1024x500 feature graphic.
//   --play-custom  Google Play custom store listings (store/google-play/custom/<page>.md): 8 phone shots per listing
//                  language, its feature graphic and (on the Mac only, sips keeps the alpha) the 512x512 icon.
// Every screen is the real app from a main web preview (the same commit as the store build), captured at 390x800 @3x
// in a phone locale and region, then set under a headline and one sub line in the brand's type. Captures run on a
// GitHub runner (.github/workflows/store-shots.yml), never on the 8 GB Mac.
// Two things the app cannot show by itself are answered here, never invented: one "Write your own night" moment (a
// real model output saved from the 27 Nov 2026 prompt run) and the night player's position (the real night, played,
// then moved to a minute inside it). The chat shots are real: the question is typed into the preview's chat and the
// live Worker answered on the free lane (no DeviceCheck on the web, so never the paid route) once; that real answer is
// saved in chat/live.json (record.mjs) and replayed by later runs, so captures never spend the free allowance real
// people chat on. A shot with no recording asks live. The answer is kept in shots.json; one not kind "answer" fails.
// Usage: PW_DIR=<dir with playwright-core> node scripts/store-shots/shots.mjs <preview url> <out dir> --apple|--play-main|--play-custom [--only=<id piece>[,<id piece>]]
// Output: --apple <out>/<locale>/<DISPLAY_TYPE>/NN-key.png and <out>/custom/...; --play-main <out>/<locale>/phone/NN-key.png
// and <out>/<locale>/feature-graphic.png; --play-custom <out>/<page>/<locale>/phone/NN-key.png, <out>/<page>/<locale>/
// feature-graphic.png and <out>/icon-512.png; always <out>/shots.json (every screen's visible text, the chat answers).
// Exits 1 (NAMED STOP STORE_SHOTS_BAD) on a missing line, an error screen, a preview label left on screen, an
// iPhone-only word on a Play shot, a chat that did not answer, a caption or feature-graphic line that does not fit, or
// a page error, or a line of text or a button cut by the frame's top or bottom edge (frame.mjs); STORE_SHOTS_SHORT
// when a listing is not full (10 Apple, 8 Play). The run's pictures go into store/ only by take.mjs (proof.mjs checks).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { cleanScroll, cutAtEdges, halfShown, headsOf, spanOf, BUTTON_MAX, SAFE } from './frame.mjs';
import { uncounted, asNewInstall, CHAT_ATTEMPTS, recordedFor, RECORDED_URL, retryWaitMs } from './chatRetry.mjs';
import { serve } from '../../app/scripts/preview/check.mjs';
import { badOnScreen } from './badScreen.mjs';
import { SHOT_DAY, SHOT_NOW, CARD_DAY, noonOn, readLive, paintingOnPage, artProblem, cardOnPage, cardProblem, cardSpan } from './day.mjs';

const args = process.argv.slice(2);
const [TARGET, OUT_ARG] = args;
const MODE = args.find(a => /^--(apple|play-main|play-custom)$/.test(a))?.slice(2);
const ONLY = args.find(a => a.startsWith('--only='))?.slice(7);
if (!TARGET || !OUT_ARG || !MODE) { console.error('usage: node scripts/store-shots/shots.mjs <preview url or built dist folder> <out dir> --apple|--play-main|--play-custom [--only=<id piece>[,<id piece>]]'); process.exit(2); }
// A folder is a web preview built from this checkout (the workflow's default), served here with the Bible's two headers.
const local = /^https:\/\//.test(TARGET) ? null : await serve(TARGET);
const BASE = local ? local.base : TARGET;
const PLAY = MODE !== 'apple';
const OUT = resolve(OUT_ARG);
const I18N = Object.fromEntries(['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'].map(l => [l, JSON.parse(readFileSync(fileURLToPath(new URL(`../../app/src/i18n/${l}.json`, import.meta.url)), 'utf8'))]));

// The community listings' chat screen replays one real answer per language, saved from the live chat worker on
// 28 Nov 2026 (scripts/store-shots/chat/<language>.json, marked TEST), never written or edited by hand.
const CHAT = Object.fromEntries(['ko', 'zh-Hans', 'zh-Hant'].map((l) => [l, JSON.parse(readFileSync(fileURLToPath(new URL(`chat/${l}.json`, import.meta.url)), 'utf8'))]));
const chatMust = (l) => CHAT[l].response.text.slice(0, 16);
// Every other chat shot's real answer from an earlier run (chatRetry.mjs recordedFor; saved by record.mjs).
const RECORDED = JSON.parse(readFileSync(fileURLToPath(RECORDED_URL), 'utf8'));
let askedLive = 0;
const adult = { age: 'adult', ageSetAt: 0 };
const S = {
  hush: { door: 'faith', ...adult, voice: 'church', language: 'en', journey: 'hush-harbor' },
  plain: { door: 'faith', ...adult, voice: 'plain', language: 'en', journey: 'psalm-nights' },
  morning: { door: 'faith', ...adult, voice: 'plain', language: 'en', journey: 'morning-word' },
  teen: { door: 'faith', age: 'teen', ageSetAt: 0, voice: 'teen', language: 'en', journey: 'young-faith' },
  es: { door: 'faith', ...adult, voice: 'spanish', language: 'es', journey: 'mi-refugio' },
  esPsalms: { door: 'faith', ...adult, voice: 'spanish', language: 'es', journey: 'psalm-nights' },
  ko: { door: 'faith', ...adult, voice: 'plain', language: 'ko', journey: 'saebyeok', dawnStart: SHOT_DAY },
  zhHans: { door: 'faith', ...adult, voice: 'plain', language: 'zh-Hans', journey: 'psalm-nights' },
  zhHant: { door: 'faith', ...adult, voice: 'plain', language: 'zh-Hant', journey: 'psalm-nights' },
  mindset: { door: 'mindset', ...adult, voice: 'plain', language: 'en', journey: 'living-in-the-end' },
};
// The phone the screen is seen on: its locale picks the date format, its region the crisis line.
const PHONE = { 'en-US': 'en-US', 'es-MX': 'es-MX', 'es-US': 'es-US', ko: 'ko-KR', 'ko-KR': 'ko-KR', 'zh-Hans': 'zh-SG', 'zh-CN': 'zh-SG', 'zh-Hant': 'zh-TW', 'zh-TW': 'zh-TW' };
// Caption type per store language: Libre Caslon Text has no Hangul or Han, so Korean and Chinese use Noto in that script.
const SCRIPT = { ko: 'KR', 'ko-KR': 'KR', 'zh-Hans': 'SC', 'zh-CN': 'SC', 'zh-Hant': 'TC', 'zh-TW': 'TC' };
const langOf = (locale) => ({ ko: 'ko', 'ko-KR': 'ko', 'zh-Hans': 'zh-Hans', 'zh-CN': 'zh-Hans', 'zh-Hant': 'zh-Hant', 'zh-TW': 'zh-Hant' })[locale] ?? locale.slice(0, 2);

const L = (h) => `/listen/${h}`;
const NIGHT = {
  psalm23: L('c10885fa4115a5242d8168a181befd093cc41b1576fe515f9665ba2e556b00df'),
  psalm23es: L('e2a7d1e8f455d757d48a35154b722d6cbf3a7a531446f386f420dd15f8fe5b51'),
  psalm4: L('72cc59da9306b0aefc10ca8286d267c357932696b6b5e38ce3110dfc4a83ef92'),
  psalm4es: L('1b9458586973861087a175b5825f1e82e6876170db117575dffa05bead626708'),
  psalm91: L('df5bdeb8f719ae9eeb1b93926adae6cedf1625f5e5ac0a2d457e6afe3679b231'),
  psalm91es: L('082012850bb582c48980fa761369626723bda2948dc865dcc15e1df4ec53817f'),
  drowsy: L('f63df26bb96b9b7169afe5a0d76db715d7f03f8d96226ea33645be49f828bde2'),
  walk: L('36c447cb2b3c9d92e2b767eb5557f3820780d8344035426d17091e11f36bbd10'),
};
const BIBLE_23 = '/bible/chapter?book=PSA&chapter=23';
const PSALM_4 = '/bible/chapter?book=PSA&chapter=4';
const PSALM_91 = '/bible/chapter?book=PSA&chapter=91';
// Isaiah 55:1, "without money and without price": the closing free shot's screen, from the chapter's top.
const ISAIAH_55 = '/bible/chapter?book=ISA&chapter=55';
const MOMENT = "I hear Marcus' voice on the phone, his words tumbling out in excitement. My son is talking about his new job at the hospital. Marcus is making plans for us to celebrate this weekend.";
// Real questions people bring at night, typed into the real chat (the answer is the live Worker's, on the free lane).
const ASK = {
  en: "I can't sleep. My mind keeps racing about money and tomorrow. What does the Bible say about worry?",
  es: 'No puedo dormir. Me preocupa el dinero y el mañana. ¿Qué dice la Biblia sobre la preocupación?',
  ko: '걱정 때문에 잠이 안 와요. 성경은 염려에 대해 뭐라고 하나요?',
  'zh-Hans': '我因为担心钱和明天的事睡不着。圣经怎么说忧虑？',
  'zh-Hant': '我因為擔心錢和明天的事睡不著。聖經怎麼說憂慮？',
  griefEn: 'My mom passed last month and the nights are the hardest. What does the Bible say?',
  griefEs: 'Mi mamá falleció el mes pasado y las noches son lo más difícil. ¿Qué dice la Biblia?',
  morning: 'Give me a verse to start my day with. I have a hard meeting this morning.',
  awakeEn: "I wake up at 3 AM and can't get back to sleep. What Psalm can I read?",
  awakeEs: 'Me despierto a las 3 de la mañana y no puedo volver a dormir. ¿Qué Salmo puedo leer?',
  mindset: 'How do I quiet my mind before bed when tomorrow feels big?',
  koDawn: '새벽기도를 시작하고 싶어요. 어떤 말씀으로 시작하면 좋을까요?',
  zhHansStart: '我想开始每天读圣经，应该从哪一卷开始？',
  zhHantStart: '我想開始每天讀聖經，應該從哪一卷開始？',
};
const PLAY_AT = 252; // the night player, 4:12 in
// A screen with no tab bar (the night player, Write your own night) ends where a phone keeps its home-indicator area:
// it is captured HOME_BAR px shorter and set in the same 390x800 phone over its own background, so its last line sits
// clear of the phone's edge as on a real phone, never against it (run 46473754948: Psalm 4's last line touched it).
const HOME_BAR = 24;
// The farthest a shot is moved to get clean edges: one button-sized control cleared at each edge, with its safe space
// (run 46484380326: grief en-US 03 needed 97 px to clear a 61 px card at the bottom, and 80 px failed it). The shot's
// own line (`must`) is checked on screen after the move, so a move never loses what the shot is about.
const FRAME_MOVE = 2 * (BUTTON_MAX + SAFE);

// A shot: [n, key, route, scheme, headline, sub line, line the screen must show, extra]. extra: hour (the phone's hour,
// Today changes with it), tap (open a shelf), scroll (bring a line near the top, `gap` px below it, or 'end'), chat
// (a question typed into the real chat), playAt (play the night, then move to that second), wish (own night),
// noRecording (drop the voice choice the Android build never shows: canRecord() is iPhone only).
const shots = (settings, list) => list.map(([n, key, route, scheme, caption, sub, must, extra = {}]) => ({ settings, n, key, route, scheme, caption, sub, must, ...extra }));
const night = { playAt: PLAY_AT };

// App Store, default product page, every store language. Shots 1 to 3 sell on their own; the paywall is never shown.
const APPLE = {
  'en-US': shots(S.hush, [
    ['01', 'night', NIGHT.psalm23, 'dark', 'Fall asleep to the Psalms', 'Whispered, word for word from the King James Bible', 'my shepherd', night],
    ['02', 'chat', '/chat', 'light', 'Bring what keeps you up at night', 'Bible chat answers with Scripture, day or night. Every answer is marked AI.', ASK.en, { chat: ASK.en }],
    ['03', 'morning', '/today/declaration', 'light', 'A word for every morning', 'One verse, one line to say out loud, and a short prayer', 'Daily declaration', { hour: '7' }],
    ['04', 'story', '/today/story', 'light', 'A new Bible story every day', 'Say it back, call and response, the way church does', 'Say it with me', { day: CARD_DAY.hush, sayCard: true }],
    ['05', 'stories', '/nights', 'dark', 'Bible stories told in a Black church voice', 'Hush Harbor: read aloud, every verse King James', 'Hush Harbor', { tap: ['Hush Harbor · Black Bible Chat & Stories'], scroll: 'Hush Harbor · Black Bible Chat & Stories', gap: 16 }],
    ['06', 'bible', BIBLE_23, 'light', 'The whole King James Bible, free', 'Read every chapter. Hear most of them read aloud.', 'my shepherd'],
    ['07', 'psalms', '/nights', 'dark', 'A whispered Psalm for each night', 'Psalm Nights · Whispered Scripture for Sleep', 'Psalm 1', { tap: ['Psalm Nights'] }],
    ['08', 'grief', '/grief', 'light', 'For the days after a loss', 'Verses and a few quiet words to say. Free.', "For when you've lost someone"],
    ['09', 'plans', '/today/plans', 'light', 'Reading plans for every season', 'Seven-day plans are free. Longer ones come with a subscription.', 'A week of rest'],
    ['10', 'free', '/today', 'light', 'No ads. No trial. Free stays free.', 'The Bible, today’s story, a morning word and a chat every day, free', 'Open declaration'],
  ]),
  'es-MX': shots(S.es, [
    ['01', 'night', NIGHT.psalm23es, 'dark', 'Duérmete con los Salmos', 'Susurrados, palabra por palabra de la Reina-Valera 1909', 'JEHOVÁ es mi pastor', night],
    ['02', 'chat', '/chat', 'light', 'Trae lo que no te deja dormir', 'El chat bíblico responde con la Escritura, de día o de noche. Cada respuesta va marcada como IA.', ASK.es, { chat: ASK.es }],
    ['03', 'morning', '/today/declaration', 'light', 'Una palabra para cada mañana', 'Un versículo, una frase para decir en voz alta y una oración corta', 'Declaración diaria', { hour: '7' }],
    ['04', 'story', '/today/story', 'light', 'Una historia bíblica nueva cada día', 'Dilo conmigo: llamada y respuesta, como en la iglesia', 'Dilo conmigo', { day: CARD_DAY.es, sayCard: true }],
    ['05', 'stories', '/nights', 'dark', 'Historias de la Biblia, en español', 'Mi Refugio: leídas en voz alta', 'Mi Refugio', { tap: ['Mi Refugio'] }],
    ['06', 'bible', BIBLE_23, 'light', 'Toda la Reina-Valera 1909, gratis', 'Cada capítulo, palabra por palabra', 'JEHOVÁ es mi pastor'],
    ['07', 'psalms', '/nights', 'dark', 'Un Salmo susurrado para cada noche', 'Salmos para dormir: Escritura susurrada', 'Salmo 1', { tap: ['Salmos para dormir'] }],
    ['08', 'grief', '/grief', 'light', 'Para los días después de una pérdida', 'Versículos y unas palabras tranquilas para decir. Gratis.', 'Para cuando has perdido a alguien'],
    ['09', 'plans', '/today/plans', 'light', 'Planes de lectura para cada etapa', 'Los planes de siete días son gratis. Los más largos vienen con la suscripción.', 'Una semana de descanso'],
    ['10', 'free', '/today', 'light', 'Sin anuncios. Sin prueba.', 'Lo gratis sigue gratis: la Biblia, la historia de hoy y un chat cada día', 'Abrir declaración'],
  ]),
  // Korean and Chinese sets show only screens with no English on them (the daily story and the night titles are
  // English, so Today and Nights are left out); Bible chapters stand in, each one a verse for a night worry.
  ko: shots(S.ko, [
    ['01', 'dawn', '/today/declaration', 'light', '새벽마다 말씀 한 구절과 기도', '40일 새벽기도 · 개역한글 성경', '개역한글', { hour: '5' }],
    ['02', 'chat', '/chat', 'light', '잠 못 드는 밤, 마음을 털어놓으세요', '말씀으로 답하는 성경 대화 · 모든 답변에 AI 표시', ASK.ko, { chat: ASK.ko }],
    ['03', 'bible', BIBLE_23, 'light', '개역한글 성경 전체를 무료로', '모든 장을 한 구절 한 구절 그대로', '여호와는 나의 목자시니'],
    ['04', 'ask', '/chat', 'light', '새벽기도, 어디서 시작할지 물어보세요', '성경 대화가 말씀으로 답해요 · 모든 답변에 AI 표시', ASK.koDawn, { chat: ASK.koDawn }],
    ['05', 'sleep', PSALM_4, 'light', '평안히 눕고 잠드는 밤', '시편 4편 · 잠들기 전에 읽는 말씀', '내가 평안히 눕고 자기도 하리니', { scroll: '내가 평안히 눕고 자기도 하리니', gap: 'end' }],
    ['06', 'grief', '/grief', 'light', '사랑하는 사람을 잃은 날들에', '말씀과 조용히 드릴 몇 마디 · 무료', '사랑하는 사람을 잃었을 때'],
    ['07', 'plans', '/today/plans', 'light', '삶의 계절마다 읽기 계획', '7일 계획은 무료, 더 긴 계획은 구독으로', '쉼의 한 주'],
    ['08', 'refuge', PSALM_91, 'light', '두려운 밤, 피난처가 되는 말씀', '시편 91편 · 개역한글', '지존자의 은밀한 곳에 거하는 자는'],
    ['09', 'books', '/bible/books', 'light', '원하는 책과 장으로 바로', '개역한글판 (1961) · 저장한 구절까지', '책과 장'],
    ['10', 'free', ISAIAH_55, 'light', '광고 없음. 체험판 없음. 무료는 계속 무료.', '성경, 새벽 말씀, 매일의 대화가 무료예요', '목마른'],
  ]),
  'zh-Hans': shots(S.zhHans, [
    ['01', 'bible', BIBLE_23, 'light', '整本和合本圣经，免费读', '诗篇 23 篇 · 每一章逐字呈现', '耶和华是我的牧者'],
    ['02', 'chat', '/chat', 'light', '睡不着的夜里，说出心里的话', '圣经聊天用经文回答 · 每个回答都标有 AI', ASK['zh-Hans'], { chat: ASK['zh-Hans'] }],
    ['03', 'morning', '/today/declaration', 'light', '每天早晨一节经文\u200b和一句祷告', '一节经文，一句说出口的话，一段简短的祷告', '和合本', { hour: '7' }],
    ['04', 'ask', '/chat', 'light', '想读圣经，不知从哪开始？', '问一问，圣经聊天用经文回答 · 每个回答都标有 AI', ASK.zhHansStart, { chat: ASK.zhHansStart }],
    ['05', 'sleep', PSALM_4, 'light', '安然躺下，安然睡觉', '诗篇第 4 篇 · 睡前读的经文', '我必安然躺下睡觉', { scroll: '我必安然躺下睡觉', gap: 'end' }],
    ['06', 'grief', '/grief', 'light', '失去亲人的日子里', '经文和几句安静的话 · 免费', '诗篇 34:18'],
    ['07', 'plans', '/today/plans', 'light', '每个季节都有读经计划', '七天计划免费，更长的计划需要订阅', '安息的一周'],
    ['08', 'refuge', PSALM_91, 'light', '害怕的夜里，有处可藏', '诗篇第 91 篇 · 和合本', '住在至高者隐密处的'],
    ['09', 'books', '/bible/books', 'light', '直接翻到想读的书卷和章节', '和合本（1919 年版） · 还能保存经文', '和合本'],
    ['10', 'free', ISAIAH_55, 'light', '没有广告，没有试用期，免费的一直免费', '圣经、今日祷告和每天的聊天都免费', '干渴'],
  ]),
  'zh-Hant': shots(S.zhHant, [
    ['01', 'bible', BIBLE_23, 'light', '整本和合本聖經，免費讀', '詩篇 23 篇 · 每一章逐字呈現', '耶和華是我的牧者'],
    ['02', 'chat', '/chat', 'light', '睡不著的夜裡，說出心裡的話', '聖經聊天用經文回答 · 每個回答都標有 AI', ASK['zh-Hant'], { chat: ASK['zh-Hant'] }],
    ['03', 'morning', '/today/declaration', 'light', '每天早晨一節經文\u200b和一句禱告', '一節經文，一句說出口的話，一段簡短的禱告', '和合本', { hour: '7' }],
    ['04', 'ask', '/chat', 'light', '想讀聖經，不知從哪開始？', '問一問，聖經聊天用經文回答 · 每個回答都標有 AI', ASK.zhHantStart, { chat: ASK.zhHantStart }],
    ['05', 'sleep', PSALM_4, 'light', '安然躺下，安然睡覺', '詩篇第 4 篇 · 睡前讀的經文', '我必安然躺下睡覺', { scroll: '我必安然躺下睡覺', gap: 'end' }],
    ['06', 'grief', '/grief', 'light', '失去親人的日子裡', '經文和幾句安靜的話 · 免費', '詩篇 34:18'],
    ['07', 'plans', '/today/plans', 'light', '每個季節都有讀經計畫', '七天計畫免費，更長的計畫需要訂閱', '安息的一週'],
    ['08', 'refuge', PSALM_91, 'light', '害怕的夜裡，有處可藏', '詩篇第 91 篇 · 和合本', '住在至高者隱密處的'],
    ['09', 'books', '/bible/books', 'light', '直接翻到想讀的書卷和章節', '和合本（1919 年版） · 還能儲存經文', '和合本'],
    ['10', 'free', ISAIAH_55, 'light', '沒有廣告，沒有試用期，免費的一直免費', '聖經、今日禱告和每天的聊天都免費', '乾渴'],
  ]),
};

// Google Play main listing: the App Store set for that language less two (Play takes 8), never the price screen.
const pick = (locale, keep) => APPLE[locale].filter(s => keep.includes(s.n)).map((s, i) => ({ ...s, n: String(i + 1).padStart(2, '0') }));
const PLAY_MAIN = {
  'en-US': pick('en-US', ['01', '02', '03', '04', '05', '06', '08', '10']),
  'es-US': pick('es-MX', ['01', '02', '03', '04', '05', '06', '08', '10']),
  'ko-KR': pick('ko', ['01', '02', '03', '04', '05', '06', '07', '10']),
  'zh-CN': pick('zh-Hans', ['01', '02', '03', '04', '05', '06', '07', '10']),
  'zh-TW': pick('zh-Hant', ['01', '02', '03', '04', '05', '06', '07', '10']),
};

// Google Play custom store listings: 8 each, in the listing's own theme. Captions are true of the Android build.
const PLAY_CUSTOM = {
  'grief en-US': shots(S.plain, [
    ['01', 'grief', '/grief', 'light', 'For the days after a loss', 'Verses from the King James Bible and a few quiet words to say', "For when you've lost someone"],
    ['02', 'verses', '/grief', 'light', 'Your tears are not a lack of faith', 'A verse, and a few words to say back to God', 'Jesus wept.', { scroll: /Jesus wept\./ }],
    ['03', 'alone', '/grief', 'light', 'You do not have to carry this alone', 'And a pointer to someone you can talk to', 'the Father of mercies', { scroll: 'the Father of mercies', gap: 24 }],
    ['04', 'nights', '/nights', 'dark', 'Quiet nights for the hardest hours', 'Whispered Scripture for the nights after a loss', "For when you've lost someone", { tap: ["For when you've lost someone"] }],
    ['05', 'chat', '/chat', 'light', 'Talk it through, any hour', 'Bible chat answers with Scripture. Every answer is marked AI.', ASK.griefEn, { chat: ASK.griefEn }],
    ['06', 'plan', '/today/plans', 'light', 'Thirty days for a hard season', 'Laments, Job, Ruth and the promises that held them. With a subscription.', 'When it is heavy', { scroll: 'When it is heavy', gap: 'end' }],
    ['07', 'night', NIGHT.psalm23, 'dark', 'Fall asleep to Psalm 23, whispered', 'Word for word from the King James Bible', 'my shepherd', night],
    ['08', 'today', '/today', 'light', 'Find it any day, from Today', 'Free, and no ads', 'lost someone', { hideOffer: true, scroll: 'Whispered scripture. Your first night is free.', gap: 44 }],
  ]),
  'grief es-US': shots(S.es, [
    ['01', 'grief', '/grief', 'light', 'Para los días después de una pérdida', 'Versículos de la Reina-Valera 1909 y unas palabras tranquilas para decir', 'Para cuando has perdido a alguien'],
    ['02', 'verses', '/grief', 'light', 'Un versículo y unas palabras para decir', 'Para cuando las palabras no salen', 'Y lloró Jesús', { scroll: /Y lloró Jesús/ }],
    ['03', 'alone', '/grief', 'light', 'No tienes que cargar esto a solas', 'Y alguien con quien hablar cuando lo necesites', 'Padre de misericordias', { scroll: 'Padre de misericordias', gap: 24 }],
    ['04', 'nights', '/nights', 'dark', 'Noches tranquilas para las horas más duras', 'Escritura susurrada para las noches después de una pérdida', 'Para cuando has perdido a alguien', { tap: ['Para cuando has perdido a alguien'] }],
    ['05', 'chat', '/chat', 'light', 'Habla de lo que sientes, a cualquier hora', 'El chat bíblico responde con la Escritura. Cada respuesta va marcada como IA.', ASK.griefEs, { chat: ASK.griefEs }],
    ['06', 'plan', '/today/plans', 'light', 'Treinta días para una temporada difícil', 'Lamentos, Job, Rut y las promesas que los sostuvieron. Con la suscripción.', 'Cuando la carga pesa', { scroll: 'Cuando la carga pesa', gap: 'end' }],
    ['07', 'night', NIGHT.psalm23es, 'dark', 'Duérmete con el Salmo 23, susurrado', 'Palabra por palabra de la Reina-Valera 1909', 'JEHOVÁ es mi pastor', night],
    ['08', 'today', '/today', 'light', 'Encuéntralo cualquier día, desde Hoy', 'Gratis y sin anuncios', 'has perdido a alguien', { hideOffer: true, scroll: 'Escrituras susurradas. Tu primera noche es gratis.', gap: 44 }],
  ]),
  'hush-harbor en-US': shots(S.hush, [
    ['01', 'story', '/today/story', 'light', 'A new Bible story every day', 'Told in a Black church voice, with call and response', 'Say it with me', { day: CARD_DAY.hush, sayCard: true }],
    ['02', 'stories', '/nights', 'dark', 'Bible stories told in a Black church voice', 'Hush Harbor: read aloud, every verse King James', 'Hush Harbor', { tap: ['Hush Harbor · Black Bible Chat & Stories'], scroll: 'Hush Harbor · Black Bible Chat & Stories', gap: 16 }],
    ['03', 'chat', '/chat', 'light', 'Bring what keeps you up at night', 'Bible chat in a Black church voice. Every answer is marked AI.', ASK.en, { chat: ASK.en }],
    ['04', 'night', NIGHT.psalm23, 'dark', 'Fall asleep to the Psalms', 'Whispered, word for word from the King James Bible', 'my shepherd', night],
    ['05', 'bible', BIBLE_23, 'light', 'Every verse word for word, King James', 'The whole Bible, free to read', 'my shepherd'],
    ['06', 'morning', '/today/declaration', 'light', 'A word for every morning', 'One verse, one line to say out loud, and a short prayer', 'Daily declaration', { hour: '7' }],
    ['07', 'grief', '/grief', 'light', 'For the days after a loss', 'Verses and a few quiet words to say. Free.', "For when you've lost someone"],
    ['08', 'free', '/today', 'light', 'No ads. No trial. Free stays free.', 'The Bible, today’s story, a morning word and a chat every day', 'Open declaration'],
  ]),
  'mi-refugio es-US': shots(S.es, [
    ['01', 'night', NIGHT.psalm23es, 'dark', 'Duérmete con los Salmos', 'Susurrados, palabra por palabra de la Reina-Valera 1909', 'JEHOVÁ es mi pastor', night],
    ['02', 'bible', BIBLE_23, 'light', 'Toda la Reina-Valera 1909, gratis', 'Cada capítulo, palabra por palabra', 'JEHOVÁ es mi pastor'],
    ['03', 'chat', '/chat', 'light', 'Trae lo que no te deja dormir', 'El chat bíblico responde con la Escritura. Cada respuesta va marcada como IA.', ASK.es, { chat: ASK.es }],
    ['04', 'stories', '/nights', 'dark', 'Historias de la Biblia, en español', 'Mi Refugio: leídas en voz alta', 'Mi Refugio', { tap: ['Mi Refugio'] }],
    ['05', 'story', '/today/story', 'light', 'Una historia bíblica nueva cada día', 'Dilo conmigo: llamada y respuesta, como en la iglesia', 'Dilo conmigo', { day: CARD_DAY.es, sayCard: true }],
    ['06', 'morning', '/today/declaration', 'light', 'Una palabra para cada mañana', 'Un versículo, una frase para decir en voz alta y una oración corta', 'Declaración diaria', { hour: '7' }],
    ['07', 'grief', '/grief', 'light', 'Para los días después de una pérdida', 'Versículos y unas palabras tranquilas para decir. Gratis.', 'Para cuando has perdido a alguien'],
    ['08', 'free', '/today', 'light', 'Sin anuncios. Sin prueba. Lo gratis sigue gratis.', 'La Biblia, la historia de hoy y un chat cada día', 'Abrir declaración'],
  ]),
  'young-faith en-US': shots(S.teen, [
    ['01', 'story', '/today/story', 'light', 'A short Bible story, every day', 'Retold for today, every verse King James', 'Retelling'],
    ['02', 'declaration', '/today/declaration', 'light', 'A declaration for the day', 'One verse and one line to say out loud', 'Daily declaration', { hour: '7' }],
    ['03', 'bible', BIBLE_23, 'light', 'The whole King James Bible, free to read', 'Every chapter, word for word', 'my shepherd'],
    ['04', 'today', '/today', 'light', 'Everything for today on one screen', 'Today’s verse, story and reading plans', 'Open declaration', { hour: '7' }],
    ['05', 'plans', '/today/plans', 'light', 'Seven-day plans, free', 'A week of rest, of courage, of mercy', 'A week of rest'],
    ['06', 'night', NIGHT.psalm23, 'dark', 'Fall asleep to a whispered Psalm', 'Your first night is free, then one a week', 'my shepherd', night],
    ['07', 'stories', '/nights', 'dark', 'Bible stories to read or hear', 'Read aloud, every verse King James', 'Bible Stories', { tap: ['Bible Stories'], scroll: 'Bible Stories', gap: 50 }],
    ['08', 'grief', '/grief', 'light', 'For when you’ve lost someone', 'Verses and a few quiet words to say', "For when you've lost someone"],
  ]),
  'imagination-nights en-US': shots(S.mindset, [
    ['01', 'night', NIGHT.drowsy, 'dark', 'Fall asleep inside the scene you hope for', 'Whispered scenes to rest in as you drift off', 'The Drowsy Moment', night],
    ['02', 'own-night', '/own-night?paid=1', 'dark', 'Write your own night (paid, 18+)', 'Fall asleep to it, read softly', 'Every word is yours to change', { wish: 'my son calling to tell me about his new hospital job', noRecording: true, scroll: 'YOUR MOMENT', gap: 8 }],
    ['03', 'nights', '/nights', 'dark', 'A new scene for each night', 'Imagination Nights, whispered', 'The Drowsy Moment', { tap: ['Imagination Nights'] }],
    ['04', 'walk', NIGHT.walk, 'dark', 'Settle in. Breathe slower.', 'Every scene is read softly, with a sleep timer', 'Sleep timer', night],
    ['05', 'today', '/today', 'light', 'A calm start, every morning', 'One line for the day and a scene to write', 'Open declaration', { hour: '7' }],
    ['06', 'declaration', '/today/declaration', 'light', 'One line to carry through the day', 'Say it once. Mark it as said.', 'Daily declaration', { hour: '7' }],
    ['07', 'chat', '/chat', 'light', 'Talk it through before sleep', 'A calm chat for the end of the day. Every answer is marked AI.', ASK.mindset, { chat: ASK.mindset }],
    ['08', 'free', '/nights', 'dark', 'No ads. No trial.', 'Nothing free is ever taken back', 'Imagination Nights'],
  ]),
  'morning-word en-US': shots(S.morning, [
    ['01', 'declaration', '/today/declaration', 'light', 'One verse. One thing to say out loud.', 'And a short prayer to start the day', 'Daily declaration', { hour: '7' }],
    ['02', 'today', '/today', 'light', 'A word for each morning', 'Today’s verse, story and plans in one place', 'Open declaration', { hour: '7' }],
    ['03', 'bible', BIBLE_23, 'light', 'The whole King James Bible, free to read', 'Every chapter, word for word', 'my shepherd', { hour: '7' }],
    ['04', 'chat', '/chat', 'light', 'Start the day with a word for it', 'Bible chat answers with Scripture. Every answer is marked AI.', ASK.morning, { chat: ASK.morning, hour: '7' }],
    ['05', 'story', '/today/story', 'light', 'A new Bible story every day', 'Read it in a few minutes', 'Retelling', { hour: '7' }],
    ['06', 'plans', '/today/plans', 'light', 'Reading plans for every season', 'Seven-day plans are free', 'A week of rest', { hour: '7' }],
    ['07', 'night', NIGHT.psalm23, 'dark', 'And a whispered Psalm at night', 'Your first night is free, then one a week', 'my shepherd', night],
    ['08', 'free', ISAIAH_55, 'light', 'No ads. No trial. Free stays free.', 'A morning word, today’s story and a chat every day', 'without money and without price', { hour: '7' }],
  ]),
  'psalm-nights en-US': shots(S.plain, [
    ['01', 'night', NIGHT.psalm23, 'dark', 'Fall asleep to the Psalms, whispered', 'Word for word from the King James Bible', 'my shepherd', night],
    ['02', 'psalms', '/nights', 'dark', 'A whispered Psalm for each night', 'Psalm Nights · Whispered Scripture for Sleep', 'Psalm 1', { tap: ['Psalm Nights'] }],
    ['03', 'psalm-4', NIGHT.psalm4, 'dark', 'Psalm 4, for when sleep will not come', 'A sleep timer that fades out softly', 'Psalm 4', night],
    ['04', 'books', '/nights', 'dark', 'Most chapters, read aloud', 'The Bible by book, for the dark', 'Bible by book', { tap: ['Bible by book'] }],
    ['05', 'bible', BIBLE_23, 'dark', 'The whole King James Bible, free to read', 'Read along in the dark', 'my shepherd'],
    ['06', 'plan', '/today/plans', 'dark', 'Thirty nights in the Psalms', 'A psalm before bed each night. With a subscription.', 'Thirty nights in the Psalms', { scroll: 'LONGER PLANS', gap: 8 }],
    ['07', 'chat', '/chat', 'dark', 'Awake at 3 AM? Bring it here.', 'Bible chat answers with Scripture. Every answer is marked AI.', ASK.awakeEn, { chat: ASK.awakeEn }],
    ['08', 'free', '/nights', 'dark', 'No ads. No trial. Free stays free.', 'Your first Psalm Night is free, then one a week', 'Psalm Nights'],
  ]),
  'psalm-nights es-US': shots(S.esPsalms, [
    ['01', 'night', NIGHT.psalm23es, 'dark', 'Duérmete con los Salmos, susurrados', 'Palabra por palabra de la Reina-Valera 1909', 'JEHOVÁ es mi pastor', night],
    ['02', 'psalms', '/nights', 'dark', 'Un Salmo susurrado para cada noche', 'Salmos para dormir: Escritura susurrada', 'Salmo 1', { tap: ['Salmos para dormir'] }],
    ['03', 'psalm-4', NIGHT.psalm4es, 'dark', 'Salmo 4, para cuando el sueño no llega', 'Un temporizador que se apaga suavemente', 'Salmo 4', night],
    ['04', 'psalm-91', NIGHT.psalm91es, 'dark', 'Salmo 91, debajo de sus alas', 'Doce minutos, leído en voz baja', 'Salmo 91', night],
    ['05', 'bible', BIBLE_23, 'dark', 'Toda la Reina-Valera 1909, gratis para leer', 'Lee en la oscuridad', 'JEHOVÁ es mi pastor'],
    ['06', 'plan', '/today/plans', 'dark', 'Treinta noches en los Salmos', 'Un salmo antes de dormir cada noche. Con la suscripción.', 'Treinta noches en los Salmos', { scroll: 'PLANES MÁS LARGOS', gap: 8 }],
    ['07', 'chat', '/chat', 'dark', '¿Despierto a las 3 de la mañana? Tráelo aquí.', 'El chat bíblico responde con la Escritura. Cada respuesta va marcada como IA.', ASK.awakeEs, { chat: ASK.awakeEs }],
    ['08', 'free', '/nights', 'dark', 'Sin anuncios. Sin prueba. Lo gratis sigue gratis.', 'Tu primera noche es gratis, luego una por semana', 'Salmos para dormir'],
  ]),
  // The Korean and Chinese community listings (store/google-play/custom/saebyeok.md, chinese-bible.md): no English on
  // any screen. `verse` is a verse the screen shows, checked word for word against store/scripture.md.
  // The reader sets a psalm's title above the number 1, so verse 1 with its title is not one run of text: the Chinese
  // Bible screens declare verse 2 and require the whole of verse 1 as their `must` line.
  'saebyeok ko-KR': shots(S.ko, [
    ['01', 'dawn', '/today/declaration', 'dark', '새벽기도 40일, 매일 새벽 말씀과 기도', '개역한글판 (대한성서공회 번역, 1961)', '개역한글', { hour: '5', verse: 'PSA 5:3 KRV' }],
    ['02', 'chat', '/chat', 'light', '마음에 걸린 것은 한국어로 물어보세요', '말씀으로 답하는 성경 대화 · 모든 답변에 AI 표시', chatMust('ko'), { hour: '5', replay: 'ko', verse: 'PSA 56:3 KRV' }],
    ['03', 'bible', BIBLE_23, 'light', '개역한글 성경 전체를 무료로', '모든 장을 한 구절 한 구절 그대로', '여호와는 나의 목자시니', { hour: '5', verse: 'PSA 23:1 KRV' }],
    ['04', 'sleep', PSALM_4, 'light', '평안히 눕고 잠드는 밤', '시편 4편 · 잠들기 전에 읽는 말씀', '내가 평안히 눕고 자기도 하리니', { hour: '5', scroll: '내가 평안히 눕고 자기도 하리니', gap: 'end' }],
    ['05', 'plans', '/today/plans', 'light', '7일 읽기 계획도 무료예요', '더 긴 계획은 구독으로', '쉼의 한 주', { hour: '5' }],
    ['06', 'grief', '/grief', 'light', '사랑하는 사람을 잃은 날들에', '말씀과 조용히 드릴 몇 마디 · 무료', '사랑하는 사람을 잃었을 때', { hour: '5' }],
    ['07', 'refuge', PSALM_91, 'light', '두려운 밤, 피난처가 되는 말씀', '시편 91편 · 개역한글', '지존자의 은밀한 곳에 거하는 자는', { hour: '5' }],
    ['08', 'free', ISAIAH_55, 'light', '광고 없음. 체험판 없음. 무료는 계속 무료.', '성경, 새벽 말씀, 매일의 대화가 무료예요', '목마른', { hour: '5' }],
  ]),
  'chinese-bible zh-CN': shots(S.zhHans, [
    ['01', 'bible', BIBLE_23, 'light', '整本和合本圣经，免费读', '诗篇 23 篇 · 每一章逐字呈现', '耶和华是我的牧者．我必不至缺乏。', { verse: 'PSA 23:2 CUVS' }],
    ['02', 'chat', '/chat', 'light', '心里有事，用中文聊一聊', '圣经聊天用经文回答 · 每个回答都标有 AI', chatMust('zh-Hans'), { replay: 'zh-Hans', verse: 'PSA 56:3 CUVS' }],
    ['03', 'declaration', '/today/declaration', 'light', '每天一节经文和一句祷告', '和合本（1919 年版，公有领域）', '和合本', { hour: '7' }],
    ['04', 'sleep', PSALM_4, 'light', '安然躺下，安然睡觉', '诗篇第 4 篇 · 睡前读的经文', '我必安然躺下睡觉', { scroll: '我必安然躺下睡觉', gap: 'end' }],
    ['05', 'plans', '/today/plans', 'light', '七天读经计划，免费', '更长的计划需要订阅', '安息的一周'],
    ['06', 'grief', '/grief', 'light', '失去亲人的日子里', '经文和几句安静的话 · 免费', '诗篇 34:18', { verse: 'PSA 34:18 CUVS' }],
    ['07', 'refuge', PSALM_91, 'light', '害怕的夜里，有处可藏', '诗篇第 91 篇 · 和合本', '住在至高者隐密处的'],
    ['08', 'free', ISAIAH_55, 'light', '没有广告，没有试用期，免费的一直免费', '圣经、今日祷告和每天的聊天都免费', '干渴'],
  ]),
  'chinese-bible zh-TW': shots(S.zhHant, [
    ['01', 'bible', BIBLE_23, 'light', '整本和合本聖經，免費讀', '詩篇 23 篇 · 每一章逐字呈現', '耶和華是我的牧者．我必不至缺乏。', { verse: 'PSA 23:2 CUV' }],
    ['02', 'chat', '/chat', 'light', '心裡有事，用中文聊一聊', '聖經聊天用經文回答 · 每個回答都標有 AI', chatMust('zh-Hant'), { replay: 'zh-Hant', verse: 'PSA 139:1-4 CUV' }],
    ['03', 'declaration', '/today/declaration', 'light', '每天一節經文和一句禱告', '和合本（1919 年版，公有領域）', '和合本', { hour: '7' }],
    ['04', 'sleep', PSALM_4, 'light', '安然躺下，安然睡覺', '詩篇第 4 篇 · 睡前讀的經文', '我必安然躺下睡覺', { scroll: '我必安然躺下睡覺', gap: 'end' }],
    ['05', 'plans', '/today/plans', 'light', '七天讀經計畫，免費', '更長的計畫需要訂閱', '安息的一週'],
    ['06', 'grief', '/grief', 'light', '失去親人的日子裡', '經文和幾句安靜的話 · 免費', '詩篇 34:18', { verse: 'PSA 34:18 CUV' }],
    ['07', 'refuge', PSALM_91, 'light', '害怕的夜裡，有處可藏', '詩篇第 91 篇 · 和合本', '住在至高者隱密處的'],
    ['08', 'free', ISAIAH_55, 'light', '沒有廣告，沒有試用期，免費的一直免費', '聖經、今日禱告和每天的聊天都免費', '乾渴'],
  ]),
  'whispered-bible en-US': shots(S.plain, [
    ['01', 'night', NIGHT.psalm23, 'dark', 'Scripture, whispered close', 'Word for word from the King James Bible', 'my shepherd', night],
    ['02', 'psalms', '/nights', 'dark', 'A whispered Psalm for each night', 'No ads, ever', 'Psalm 1', { tap: ['Psalm Nights'] }],
    ['03', 'bible', BIBLE_23, 'dark', 'Read along in the King James Bible', 'The whole Bible, free to read', 'my shepherd'],
    ['04', 'books', '/nights', 'dark', 'Most chapters, read aloud', 'Choose a book, choose a chapter', 'Bible by book', { tap: ['Bible by book'] }],
    ['05', 'psalm-91', NIGHT.psalm91, 'dark', 'Psalm 91, read softly', 'Twelve minutes, with a sleep timer that fades out', 'Psalm 91', night],
    ['06', 'stories', '/nights', 'dark', 'Bible stories, read aloud', 'A new one every day', 'Bible Stories', { tap: ['Bible Stories'], scroll: 'Bible Stories', gap: 50 }],
    ['07', 'plan', '/today/plans', 'dark', 'Thirty nights in the Psalms', 'A psalm before bed each night. With a subscription.', 'Thirty nights in the Psalms', { scroll: 'LONGER PLANS', gap: 8 }],
    ['08', 'free', '/today', 'dark', 'No ads. No trial. Free stays free.', 'Your first night is free, then one a week', 'Open declaration'],
  ]),
};

const fromPlay = (key, keep, page, locale) => PLAY_CUSTOM[key].filter(s => keep.includes(s.n)).map((s, i) => ({ ...s, n: String(i + 1).padStart(2, '0'), page, locale }));
// Each adult custom product page's LAST picture (24 Dec 2026). No price in a screenshot (Apple guideline 2.3.7), so it
// is a screen a free user has, taken from that page's own Play set; a chat replays that shot's recorded answer.
// Headline only, and true for a free user. Hush Harbor and Morning Word show a screen other than
// chat: their chat answers are short, so "N of 5 messages left today" is on screen. 'default' is the night chat of the
// default page, for a set with no chat of its own. Young Faith has none. Each row: page, store language, its place on
// the page, headline, Play set, that set's shot number, extra settings.
const CUSTOM_LAST = [
  ['grief', 'en-US', '04', 'Talk it through, any hour', 'grief en-US', '05'],
  ['grief', 'es-MX', '04', 'Habla de lo que sientes, a cualquier hora', 'grief es-US', '05'],
  // Its Nights list, not its Bible reader: the public page already shows that Psalm 23 reader as picture 2.
  ['hush-harbor', 'en-US', '04', 'Bible stories told in a Black church voice', 'hush-harbor en-US', '02'],
  ['mi-refugio', 'en-US', '04', 'Trae lo que no te deja dormir', 'mi-refugio es-US', '03'],
  ['mi-refugio', 'es-MX', '04', 'Trae lo que no te deja dormir', 'mi-refugio es-US', '03'],
  ['morning-word', 'en-US', '03', 'The whole King James Bible, free to read', 'morning-word en-US', '03'],
  ['psalm-nights', 'en-US', '03', 'Bring what keeps you up at night', 'psalm-nights en-US', 'default'],
  ['psalm-nights', 'es-MX', '03', '¿Despierto a las 3 de la mañana? Tráelo aquí.', 'psalm-nights es-US', '07'],
  ['whispered-bible', 'en-US', '03', 'Bring what keeps you up at night', 'whispered-bible en-US', 'default'],
].map(([page, locale, n, caption, from, shot, extra = {}]) => {
  const { settings } = PLAY_CUSTOM[from][0];
  const own = shot === 'default' ? APPLE['en-US'].find(s => s.n === '02') : PLAY_CUSTOM[from].find(s => s.n === shot);
  const record = !own.chat ? undefined : shot === 'default' ? `en-US-${own.n}-${own.key}` : `${from.replace(' ', '-')}-${own.n}-${own.key}`;
  return { ...own, ...extra, settings, n, caption, sub: '', record, page, locale };
});
// Imagination Nights custom product page, screenshot 2 (store/custom/imagination-nights.md): adults on the Mindset door only.
const APPLE_CUSTOM = [...shots(S.mindset, [
  ['02', 'own-night', '/own-night?paid=1', 'dark', 'Write your own night (paid, 18+)', 'Fall asleep to it, read softly', 'Every word is yours to change', { page: 'imagination-nights', locale: 'en-US', wish: 'my son calling to tell me about his new hospital job', scroll: 'YOUR MOMENT', gap: 8 }],
]),
  // The Korean and Chinese community product pages (store/custom/saebyeok.md, chinese-bible.md): 5 shots each, the
  // same screens and captions as their Google Play listings, so the whole store/ set comes from one proven run.
  ...fromPlay('saebyeok ko-KR', ['01', '02', '03', '05', '06'], 'saebyeok', 'ko'),
  ...fromPlay('chinese-bible zh-CN', ['01', '02', '03', '05', '06'], 'chinese-bible', 'zh-Hans'),
  ...fromPlay('chinese-bible zh-TW', ['01', '02', '03', '05', '06'], 'chinese-bible', 'zh-Hant'),
  ...CUSTOM_LAST,
];

// Each Play listing's 1024x500 feature graphic: its name and one line, on the night tile of the app icon. God's Word
// listings carry the dawn line; the Mindset listing uses still water only (design-every-tongue).
const FEATURE_CUSTOM = {
  'grief en-US': ['For when you’ve lost someone', 'Verses from the King James Bible for the days and nights after a loss'],
  'grief es-US': ['Para cuando has perdido a alguien', 'Versículos de la Reina-Valera 1909 para los días y las noches después de una pérdida'],
  'hush-harbor en-US': ['Hush Harbor · Black Bible Chat & Stories', 'Bible stories and chat in a Black church voice, every verse King James'],
  'mi-refugio es-US': ['Mi Refugio · Biblia y Chat en Español', 'La Reina-Valera 1909 completa, gratis para leer'],
  'young-faith en-US': ['Young Faith · Bible for Teens', 'For ages 13 to 17: a short Bible story and a declaration every day'],
  'imagination-nights en-US': ['Imagination Nights', 'Fall asleep inside the scene you hope for'],
  'morning-word en-US': ['Morning Word · Daily Declarations', 'One verse, one thing to say out loud and a short prayer'],
  'psalm-nights en-US': ['Psalm Nights · Psalms for Sleep', 'Whispered Psalms from the King James Bible'],
  'psalm-nights es-US': ['Salmos para dormir', 'Salmos susurrados de la Reina-Valera 1909'],
  'whispered-bible en-US': ['Whispered Bible for Sleep', 'Scripture, whispered close. No ads.'],
  'saebyeok ko-KR': ['새벽기도 · 개역한글 성경', '매일 새벽 말씀 한 구절과 짧은 기도, 40일'],
  'chinese-bible zh-CN': ['和合本圣经 · 中文圣经聊天', '整本 1919 年和合本圣经，免费读'],
  'chinese-bible zh-TW': ['和合本聖經 · 中文聖經聊天', '整本 1919 年和合本聖經，免費讀'],
};
// The main listing's: the tagline (Mark 4:39, "a great calm") and the listing's short description.
const FEATURE_MAIN = {
  'en-US': ['A great calm, every night.', 'Whispered sessions to fall asleep to, a word for morning, and a calm chat.'],
  'es-US': ['Una gran calma, cada noche.', 'Sesiones susurradas para dormir, una palabra para la mañana y un chat sereno.'],
  'ko-KR': ['매일 밤, 아주 잔잔하게', '개역한글 성경, 한국어 성경 대화, 새벽기도 40일. 무료 체험도, 광고도 없어요.'],
  'zh-CN': ['每一夜，大大的平静', '整本和合本圣经免费读，用中文聊圣经。没有试用期，没有广告。'],
  'zh-TW': ['每一夜，大大的平靜', '整本和合本聖經免費讀，用中文聊聖經。沒有試用期，沒有廣告。'],
};

// Words a Play shot must never show: Apple's billing and account words, and the recording Android cannot make.
// "My voice" / "Mi voz" is the iPhone-only recording choice, a label on its own line; Psalm 5:3 ("My voice shalt thou hear") in a chat answer is Scripture, not that label.
const NOT_ON_ANDROID = /\bApple\b|App Store|iPhone|Restore Purchases|Restaurar compras|Ask to Buy|^\s*(?:My voice|Mi voz)\s*$/m;
const PREVIEW_LABEL = /^(Preview|Vista previa|미리보기|预览|預覽) · /;
const T = { light: { bg: '#F4F0E6', ink: '#0E1A22', muted: '#4F5B63', line: '#DCD5C6' }, dark: { bg: '#0E1A22', ink: '#F4F0E6', muted: '#A9B6BC', line: '#2A3B46' } };
const SIZES = [{ type: 'APP_IPHONE_67', w: 1320, h: 2868 }, { type: 'APP_IPHONE_65', w: 1284, h: 2778 }];
const serif = (locale) => SCRIPT[locale] ? `Noto Serif ${SCRIPT[locale]}` : 'Libre Caslon Text';
const sans = (locale) => SCRIPT[locale] ? `Noto Sans ${SCRIPT[locale]}` : 'Figtree';
const fontLink = (locale) => `https://fonts.googleapis.com/css2?family=${serif(locale).replace(/ /g, '+')}:wght@${SCRIPT[locale] ? 500 : 400}&family=${sans(locale).replace(/ /g, '+')}:wght@400&family=Spline+Sans+Mono:wght@500&display=block`;
// Where the headline, the sub line and the screen sit. The App Store canvas is 1320x2868, scaled down for 6.5"; Google
// Play's is its own 1080x1920 (9:16), drawn from the same raw screen, never an App Store PNG resized. The screen box
// keeps the 390x800 capture's shape.
const LAYOUT = {
  apple: { w: 1320, h: 2868, top: 130, side: 90, font: 108, cjkFont: 94, sub: 50, cjkSub: 46, gap: 30, img: { left: 140, top: 680, w: 1040, h: 2133, r: 60 } },
  play: { w: 1080, h: 1920, top: 72, side: 64, font: 76, cjkFont: 68, sub: 36, cjkSub: 34, gap: 18, img: { left: 194, top: 440, w: 692, h: 1420, r: 40 } },
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const frame = (shot, png, size, Lx) => {
  const t = T[shot.scheme], k = Math.min(size.w / Lx.w, size.h / Lx.h), cjk = !!SCRIPT[shot.locale];
  return `<!doctype html><html lang="${shot.locale}"><head><meta charset="utf-8"><link href="${fontLink(shot.locale)}" rel="stylesheet">
<style>html,body{margin:0;width:${size.w}px;height:${size.h}px;background:${t.bg};overflow:hidden}
.c{position:absolute;left:${(size.w - Lx.w * k) / 2}px;top:0;width:${Lx.w}px;height:${Lx.h}px;transform:scale(${k});transform-origin:0 0}
.cap{position:absolute;top:${Lx.top}px;left:${Lx.side}px;right:${Lx.side}px;text-align:center}
h1{margin:0;color:${t.ink};font:${cjk ? 500 : 400} ${cjk ? Lx.cjkFont : Lx.font}px/1.2 '${serif(shot.locale)}',Georgia,serif;letter-spacing:${cjk ? 0 : -0.8}px;text-wrap:balance;word-break:keep-all}
p{margin:${Lx.gap}px 0 0;color:${t.muted};font:400 ${cjk ? Lx.cjkSub : Lx.sub}px/1.4 '${sans(shot.locale)}',sans-serif;text-wrap:balance;word-break:keep-all}
.ph{position:absolute;left:${Lx.img.left}px;top:${Lx.img.top}px;width:${Lx.img.w}px;height:${Lx.img.h}px;border-radius:${Lx.img.r}px;border:2px solid ${t.line};box-sizing:border-box;overflow:hidden;background:${t.bg};box-shadow:0 24px 64px rgba(14,26,34,${shot.scheme === 'dark' ? 0.5 : 0.14})}
.ph img{display:block;width:100%;height:auto}
</style></head><body><div class="c"><div class="cap"><h1>${esc(shot.caption)}</h1><p>${esc(shot.sub)}</p></div><div class="ph"><img src="data:image/png;base64,${png.toString('base64')}"></div></div></body></html>`;
};
const MARK = (line) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="56" height="56"><rect width="64" height="64" rx="15" fill="#16252F"/><path d="M14 27 q6 -8 12 0 t12 0 t12 0" fill="none" stroke="#F4F0E6" stroke-opacity="0.62" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 41 H50" fill="none" stroke="${line}" stroke-width="4.5" stroke-linecap="round"/></svg>`;
const feature = (title, line, mindset, locale) => { const accent = mindset ? '#86CBC1' : '#E0A33E', cjk = !!SCRIPT[locale];
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><link href="${fontLink(locale)}" rel="stylesheet">
<style>html,body{margin:0;width:1024px;height:500px;background:#0E1A22;overflow:hidden}
.m{position:absolute;left:72px;top:60px;display:flex;align-items:center;gap:18px;color:#86CBC1;font:500 17px/1 'Spline Sans Mono',monospace;letter-spacing:2.5px;text-transform:uppercase}
.b{position:absolute;left:72px;width:640px;top:50%;transform:translateY(-38%)}
.t{margin:0;color:#F4F0E6;font:${cjk ? 500 : 400} ${cjk ? 42 : 46}px/1.16 '${serif(locale)}',Georgia,serif;letter-spacing:${cjk ? 0 : -0.5}px;text-wrap:balance;word-break:keep-all}
.r{width:88px;height:4px;border-radius:2px;background:${accent};margin:24px 0 20px}
.l{color:#A9B6BC;font:400 ${cjk ? 22 : 24}px/1.45 '${sans(locale)}',sans-serif;text-wrap:balance;word-break:keep-all}
.w{position:absolute;right:64px;top:50%;transform:translateY(-50%)}
</style></head><body><div class="m">${MARK(accent)}<span>Peace Be Still</span></div>
<div class="b"><h1 class="t">${esc(title).replace(' · ', '<br>')}</h1><div class="r"></div><div class="l">${esc(line)}</div></div>
<svg class="w" viewBox="10 14 44 32" width="200" height="145"><path d="M14 27 q6 -8 12 0 t12 0 t12 0" fill="none" stroke="#F4F0E6" stroke-opacity="0.32" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 41 H50" fill="none" stroke="${accent}" stroke-opacity="0.85" stroke-width="3" stroke-linecap="round"/></svg></body></html>`; };
async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts?.ready).catch(() => undefined);
  await page.waitForTimeout(2500);
}
// Bring a line to `gap` px below the top of its scrolling list (the card around it stays whole), or the list to its end.
async function scrollTo(page, text, gap, errors, again = false) {
  await page.getByText(text).last().evaluate((el, g) => {
    el.scrollIntoView({ block: 'start' });
    for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY)) { p.scrollTop = g === 'end' ? p.scrollHeight : p.scrollTop - g; break; }
  }, gap ?? 40).catch((e) => errors.push(`scroll "${text}": ${String(e).slice(0, 120)}`));
  await page.waitForTimeout(800);
  if (!again) await scrollTo(page, text, gap, errors, true);
}

// The run's list: every shot with its id, locale, where it is written and the expected count per listing.
const LIST = [], FULL = {};
if (MODE === 'apple') {
  for (const [locale, list] of Object.entries(APPLE)) { FULL[locale] = 10; for (const s of list) LIST.push({ ...s, locale, id: `${locale}-${s.n}-${s.key}`, dirs: SIZES.map(size => ({ dir: join(OUT, locale, size.type), size, L: LAYOUT.apple })), group: locale }); }
  for (const s of APPLE_CUSTOM) LIST.push({ ...s, id: `${s.page}-${s.locale}-${s.n}-${s.key}`, dirs: SIZES.map(size => ({ dir: join(OUT, 'custom', s.page, s.locale, size.type), size, L: LAYOUT.apple })) });
} else if (MODE === 'play-main') {
  for (const [locale, list] of Object.entries(PLAY_MAIN)) { FULL[locale] = 8; for (const s of list) LIST.push({ ...s, locale, id: `main-${locale}-${s.n}-${s.key}`, play: 'main', dirs: [{ dir: join(OUT, locale, 'phone'), size: LAYOUT.play, L: LAYOUT.play }], group: locale }); }
} else {
  for (const [key, list] of Object.entries(PLAY_CUSTOM)) { const [page, locale] = key.split(' '); FULL[key] = 8;
    for (const s of list) LIST.push({ ...s, locale, id: `${page}-${locale}-${s.n}-${s.key}`, play: page, dirs: [{ dir: join(OUT, page, locale, 'phone'), size: LAYOUT.play, L: LAYOUT.play }], group: key }); }
}
for (const [group, n] of Object.entries(FULL)) if (LIST.filter(s => s.group === group).length !== n) { console.error(`NAMED STOP STORE_SHOTS_SHORT ${group} has ${LIST.filter(s => s.group === group).length} of ${n}`); process.exit(1); }
// --only takes a comma list of pieces of shot ids (a page, a language, a whole id); plain text, never a pattern.
const ONLY_PARTS = (ONLY ?? '').split(',').map(x => x.trim()).filter(Boolean);
const RUN = ONLY_PARTS.length ? LIST.filter(s => ONLY_PARTS.some(p => s.id.includes(p))) : LIST;

// Every request proxied to the live Worker carries the test key, so the Worker keeps it out of the shared free chat
// budget real people use. On CI a missing key stops the run rather than spending that budget. The key is never printed.
const TEST_KEY = (process.env.PBS_CHAT_TEST_KEY ?? '').trim();
if (!TEST_KEY && process.env.CI) { console.error('NAMED STOP [TEST_KEY_MISSING] PBS_CHAT_TEST_KEY is empty; the captures would spend the shared free chat budget'); process.exit(1); }
if (!TEST_KEY) console.error('warning: PBS_CHAT_TEST_KEY not set; live chat calls count against the shared free budget');

mkdirSync(join(OUT, 'raw'), { recursive: true });
const require = createRequire(join(resolve(process.env.PW_DIR ?? '.'), 'node_modules', 'x.js'));
const { chromium } = require('playwright-core');
// Google Chrome (not Chromium) plays the nights' AAC audio; muted, and allowed to start without a gesture.
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const log = [], bad = [];
for (const shot of RUN) {
  // The app's own buttons speak the app's language, which on a Spanish app's English store page is not the page's.
  const t = I18N[shot.settings.language ?? langOf(shot.locale)];
  const VH = 800 - (shot.playAt || shot.wish ? HOME_BAR : 0);
  const ctx = await browser.newContext({ viewport: { width: 390, height: VH }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: shot.scheme, locale: PHONE[shot.locale], timezoneId: 'America/Chicago' });
  // Apple pictures only: the preview stands in for an iPhone, so the iPhone-only way into her own voice shows (1.1.0).
  const seed = { 'peace-be-still-settings': JSON.stringify(shot.settings), 'pbs-preview-hour': shot.hour ?? '21', 'peace-be-still-own-night-consent': 'yes', ...(PLAY ? {} : { 'pbs-preview-store': 'apple' }), ...(shot.hideOffer ? { 'pbs-paid-offer-hidden-until': '4102444800000' } : {}) };
  await ctx.addInitScript((entries) => {
    // Every audio element the player starts, so the run can move the night to a minute inside it.
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { (window.__media ??= new Set()).add(this); return play.call(this); };
    if (sessionStorage.getItem('__seeded')) return;
    for (const [k, v] of entries) localStorage.setItem(k, v);
    sessionStorage.setItem('__seeded', '1');
  }, Object.entries(seed));
  // The live Worker sends no CORS header for a preview origin, so the browser cannot call it from the web preview.
  // Playwright makes the same request outside the browser and hands the Worker's real answer back.
  await ctx.route('https://peacebestillapp.com/api/**', async (r) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    let res = null;
    for (let i = 0; i < 3 && !(res && res.status() < 500); i++) { if (i) await new Promise(ok => setTimeout(ok, 4000)); res = await r.fetch({ timeout: 90000, headers: TEST_KEY ? { ...r.request().headers(), 'x-pbs-test-key': TEST_KEY } : undefined }).catch(() => res); }
    return res ? r.fulfill({ response: res, headers: { ...res.headers(), ...cors } }) : r.abort();
  });
  if (shot.replay) {
    const reply = (json) => (r) => r.request().method() === 'OPTIONS'
      ? r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS' } })
      : r.fulfill({ json, headers: { 'access-control-allow-origin': '*' } });
    await ctx.route('**/api/token', reply({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', installId: 'store-shot' }));
    await ctx.route('**/api/chat', reply(uncounted(CHAT[shot.replay].response)));
  }
  // A chat shot with a recorded real answer to this exact question replays it: no live model call (chatRetry.mjs).
  const recorded = shot.chat ? recordedFor(RECORDED, shot.record ?? shot.id, shot.chat) : null;
  // A shot that borrows another's recording never asks live.
  if (shot.record && !recorded) throw new Error(`NAMED STOP [NO_RECORDING] ${shot.id} has no recorded answer under ${shot.record}`);
  if (recorded) {
    await ctx.route('**/api/token', (r) => r.fulfill({ json: { token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', installId: 'store-shot' }, headers: { 'access-control-allow-origin': '*' } }));
    await ctx.route('**/api/chat', (r) => r.request().method() === 'OPTIONS'
      ? r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS' } })
      : r.fulfill({ json: uncounted(recorded), headers: { 'access-control-allow-origin': '*' } }));
  } else if (shot.chat) { askedLive++; console.log('chat asks live (no recording for this question)', shot.id); }
  if (shot.wish) {
    await ctx.route('**/api/token', (r) => r.fulfill({ json: { token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', installId: 'store-shot' } }));
    await ctx.route('**/api/own-night/scene', (r) => r.fulfill({ json: { kind: 'scene', scene: MOMENT, remaining: 49 } }));
  }
  // The app reads the same day in every picture, or the shot's own day (day.mjs); timers keep running.
  await ctx.clock.setFixedTime(shot.day ? noonOn(shot.day) : SHOT_NOW);
  const page = await ctx.newPage();
  const errors = [];
  await readLive(ctx, errors);
  let answer = null;
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await page.goto(BASE + shot.route, { waitUntil: 'load', timeout: 60000 });
  await settle(page);
  if (shot.wish) {
    await page.getByRole('button', { name: 'Write a new night' }).click().catch(() => undefined);
    await page.getByLabel('What do you hope for?').fill(shot.wish);
    await page.getByRole('button', { name: 'Write my moment' }).click();
    await page.getByText(MOMENT.slice(0, 40)).first().waitFor({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(1200);
    // Picture it as she finds it when she comes back: the draft is kept, and the count of paid messages left is not.
    await page.reload({ waitUntil: 'load', timeout: 60000 });
    await settle(page);
    // She comes back to the list; opening a new night puts her kept words back.
    await page.getByRole('button', { name: 'Write a new night' }).click();
    await page.getByText(MOMENT.slice(0, 40)).first().waitFor({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(1200);
  }
  if (shot.chat) {
    // The real chat: her one-time yes to free chat, the question, and the live answer.
    await page.getByText(t['chat.free.continue'], { exact: true }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(800);
    // A failed attempt's errors count only if no later attempt brings a real answer.
    let tried = [];
    for (let attempt = 0; attempt < (recorded ? 1 : CHAT_ATTEMPTS) && answer?.kind !== 'answer'; attempt++) {
      tried = [];
      // A retry is a new install, never a second conversation on this one (chatRetry.mjs).
      if (attempt) {
        console.log('retry chat', shot.id, attempt, `(answered ${answer?.kind ?? 'nothing'})`);
        await page.waitForTimeout(retryWaitMs(attempt));
        await asNewInstall(page);
        await settle(page);
        await page.getByText(t['chat.free.continue'], { exact: true }).first().click({ timeout: 8000 }).catch(() => undefined);
        await page.getByText(t['chat.new'], { exact: true }).first().click({ timeout: 8000 }).catch(() => undefined);
        await page.waitForTimeout(800);
      }
      await page.getByLabel(t['chat.input']).first().fill(shot.chat).catch((e) => tried.push(`chat input: ${String(e).slice(0, 120)}`));
      const reply = page.waitForResponse((r) => /\/api\/chat$/.test(new URL(r.url()).pathname) && r.request().method() === 'POST', { timeout: 120000 }).catch(() => null);
      await page.getByRole('button', { name: t['chat.send'] }).first().click().catch((e) => tried.push(`chat send: ${String(e).slice(0, 120)}`));
      const res = await reply;
      answer = res ? await res.json().catch(() => null) : null;
      await page.waitForTimeout(3000);
    }
    errors.push(...tried);
    await scrollTo(page, shot.chat, 24, errors);
  }
  if (shot.replay) {
    const ui = I18N[shot.replay];
    await page.getByText(ui['chat.free.continue'], { exact: true }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.getByLabel(ui['chat.input']).first().fill(CHAT[shot.replay].request.messages[0].text).catch((e) => errors.push(`chat input: ${String(e).slice(0, 120)}`));
    await page.getByRole('button', { name: ui['chat.send'] }).first().click().catch((e) => errors.push(`chat send: ${String(e).slice(0, 120)}`));
    await page.getByText(chatMust(shot.replay)).first().waitFor({ timeout: 15000 }).catch((e) => errors.push(`chat answer: ${String(e).slice(0, 120)}`));
    answer = uncounted(CHAT[shot.replay].response);
    await page.waitForTimeout(1500);
    await scrollTo(page, CHAT[shot.replay].request.messages[0].text, 24, errors);
  }
  if (shot.search) {
    await page.getByLabel(t['reader.query']).first().fill(shot.search).catch((e) => errors.push(`search: ${String(e).slice(0, 120)}`));
    await page.getByText(t['reader.search'], { exact: true }).last().click().catch((e) => errors.push(`search: ${String(e).slice(0, 120)}`));
    await settle(page);
  }
  for (const label of shot.tap ?? []) { await page.getByText(label, { exact: true }).first().click().catch((e) => errors.push(`tap "${label}": ${String(e).slice(0, 120)}`)); await settle(page); }
  if (shot.scroll) await scrollTo(page, shot.scroll, shot.gap, errors);
  let position = null;
  if (shot.playAt) {
    await page.getByRole('button', { name: t['listen.play'], exact: true }).first().click().catch((e) => errors.push(`play: ${String(e).slice(0, 120)}`));
    const loaded = await page.waitForFunction(() => [...(window.__media ?? [])].some(m => m.readyState >= 1), null, { timeout: 30000 }).then(() => true, () => false);
    if (loaded) {
      position = await page.evaluate((at) => { for (const m of window.__media ?? []) { m.currentTime = at; } return [...(window.__media ?? [])].map(m => Math.round(m.currentTime)); }, shot.playAt);
      await page.waitForTimeout(2500);
    } else {
      // The night would not start on this runner: the clean player, never one showing a play error.
      await page.goto(BASE + shot.route, { waitUntil: 'load', timeout: 60000 });
      await settle(page);
      position = 'not started';
    }
  }
  // The Android build has no voice choice on this screen (recording is iPhone only); the web preview offers its TEST recording.
  if (shot.noRecording) await page.evaluate(() => document.querySelector('[role=radiogroup][aria-label="Voice"]')?.parentElement?.remove());
  if (shot.route === '/today/story') {
    await page.waitForFunction(() => document.querySelector('[data-testid="story-art"] img')?.naturalWidth > 0, null, { timeout: 30000 }).catch(() => undefined);
    await page.waitForTimeout(1000); // the painting fades in
  }
  // The web preview's sample nights (app/src/screens/listen/preview.ts) are never listed on a phone or store build.
  await page.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), rows = [];
    for (let n; (n = w.nextNode());) if (/\((preview|vista previa)\)\s*$/.test(n.nodeValue)) rows.push(n.parentElement?.closest('[role=button],[role=link],a,[tabindex]') ?? n.parentElement);
    for (const r of rows) r?.remove(); });
  await page.waitForTimeout(300);
  // The web preview prefixes the buy button with "Preview ·" (paid.previewJoin); the store build shows the action alone.
  await page.evaluate((re) => { const rx = new RegExp(re); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) n.nodeValue = n.nodeValue.replace(rx, ''); }, PREVIEW_LABEL.source);
  // Clean edges (frame.mjs): move the screen's scroll area to the nearest position where no line of text or button
  // is cut by the top or bottom of the frame, then measure every line once more; a cut line fails the run.
  // Every text line is measured as ink (frame.mjs inkOf): the page gets the same formula, fed by canvas measureText.
  await page.evaluate(() => { const cv = document.createElement('canvas').getContext('2d'), memo = new Map();
    window.__pbsInk = (el, text, top, bottom) => { const cs = getComputedStyle(el), font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, k = `${font}\u0000${text}`;
      if (!memo.has(k)) { cv.font = font; const m = cv.measureText(text); memo.set(k, { fontAscent: m.fontBoundingBoxAscent, inkAscent: m.actualBoundingBoxAscent, inkDescent: m.actualBoundingBoxDescent }); }
      const m = memo.get(k); if (!(m.fontAscent > 0) || !(m.inkAscent + m.inkDescent > 0)) return [top, bottom];
      const base = top + m.fontAscent; return [base - m.inkAscent, base + m.inkDescent]; };
    // A chat's boxes that show whole or not at all: the message box first, then the person's bubble, found by the words
    // she typed (climbing to the painted box). Found by its styling it matched nothing on the real preview, so a bubble
    // was cut 7 px at the top of Hush Harbor and Morning Word and no run said so (run 51831944903). None off a chat screen.
    window.__pbsWhole = (said) => { const box = document.querySelector('[data-testid="composer"]'); if (!box) return [];
      const clear = (e) => /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(e).backgroundColor);
      const mine = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) { if (!said || n.nodeValue.trim() !== said.trim() || !n.parentElement) continue;
        let e = n.parentElement; while (e.parentElement && clear(e)) e = e.parentElement; mine.push(e); }
      return [box, ...mine]; };
    // Painted cards taller than a button: a list's end must not fall between a card's top and its first line of words.
    window.__pbsCards = (root, buttonMax) => [...root.querySelectorAll('*')].flatMap((e) => { const x = e.getBoundingClientRect(), st = getComputedStyle(e);
      const painted = parseFloat(st.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(st.backgroundColor);
      return painted && x.height > buttonMax && x.width >= 24 ? [[x.top, x.bottom]] : []; }); });
  const said = shot.replay ? CHAT[shot.replay].request.messages[0].text : shot.chat ?? null;
  const geo = await page.evaluate(([buttonMax, must, said]) => {
    const H = innerHeight;
    const scrollers = [...document.querySelectorAll('*')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2);
    const sc = scrollers.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0];
    if (!sc) return null;
    sc.setAttribute('data-pbs-frame', '1');
    const r = sc.getBoundingClientRect(), lines = [];
    const add = (x, box = false) => { if (x.height > 0 && x.width > 0) lines.push([x.top - r.top + sc.scrollTop, x.bottom - r.top + sc.scrollTop, box]); };
    const w = document.createTreeWalker(sc, NodeFilter.SHOW_TEXT);
    let keep = null;
    // keep is the ONE text node holding the shot's line that is nearest the screen as it stands (scrollTo has already
    // brought its copy into view): a line the screen shows twice (grief es-US "Y lloró Jesús", run 46500316000) once
    // spanned both copies, 2,400 px, and no frame could hold it; "Psalm 1" also matches "Psalm 150" 12,000 px down
    // (run 46505118641), and Spanish "Salmo 1" sits off screen while "Salmo 121: …" shows it: the copy nearest the
    // visible window wins, an exact match breaking a tie.
    let keepScore = Infinity;
    for (let n; (n = w.nextNode());) { if (!n.nodeValue.trim() || !n.parentElement) continue; const rg = document.createRange(); rg.selectNodeContents(n); let mine = null;
      for (const x of rg.getClientRects()) { if (!(x.height > 0 && x.width > 0)) continue; const [a, b] = window.__pbsInk(n.parentElement, n.nodeValue.trim(), x.top, x.bottom);
        lines.push([a - r.top + sc.scrollTop, b - r.top + sc.scrollTop, false]);
        mine = mine ? [Math.min(mine[0], a - r.top + sc.scrollTop), Math.max(mine[1], b - r.top + sc.scrollTop)] : [a - r.top + sc.scrollTop, b - r.top + sc.scrollTop]; }
      if (must && mine && n.nodeValue.includes(must)) {
        const away = Math.max(0, sc.scrollTop - mine[1], mine[0] - (sc.scrollTop + sc.clientHeight));
        const score = away * 2 + (n.nodeValue.trim() === must ? 0 : 1);
        if (score < keepScore) { keepScore = score; keep = mine; } } }
    // An icon draws its own outline: the Home button's square has no CSS border or fill, and 6 px of it showed at the top
    // of the Play zh-CN chat picture, cut in half.
    for (const e of sc.querySelectorAll('*')) { const x = e.getBoundingClientRect(), st = getComputedStyle(e);
      const control = e.tagName === 'svg' || parseFloat(st.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(st.backgroundColor);
      if (control && x.height >= 16 && x.height <= buttonMax && x.width >= 24) add(x, true); }
    const whole = window.__pbsWhole(said).map((e) => { const x = e.getBoundingClientRect(); return [x.top - r.top + sc.scrollTop, x.bottom - r.top + sc.scrollTop]; });
    const cards = window.__pbsCards(sc, buttonMax).map(([a, b]) => [a - r.top + sc.scrollTop, b - r.top + sc.scrollTop]);
    // A list's end above the tab bar is an edge too, on every screen: nothing is sliced there.
    return { top: r.top, view: sc.clientHeight, scroll: sc.scrollTop, max: sc.scrollHeight - sc.clientHeight, topEdge: r.top <= 1, bottomEdge: true, lines, keep, cards, whole, listEnd: r.bottom < H - 1 };
  }, [BUTTON_MAX, shot.must, said]);
  // A story whose small line promises call and response is framed with the card's title and its line to say back on
  // screen: a shorter screen (Play) otherwise ends above that line (run 51823241258).
  const cardWords = shot.sayCard ? [t['story.sayWithMe'], t['story.yourLine'].split('%{line}')[0]] : null;
  const card = geo && cardWords ? cardSpan(await page.evaluate(cardOnPage, cardWords), geo.top, geo.scroll) : null;
  const edges = VH < 800 ? { safeBottom: 0 } : {};
  // A box counts only with an edge you can see (a border or a fill); a whole verse row you can tap has neither, and its
  // text lines count. The nearest clean position within FRAME_MOVE px; past that the shot fails, never reframed blind.
  let framedAt = null;
  if (geo) {
    const heads = geo.listEnd ? headsOf(geo.cards, geo.lines.filter((l) => !l[2])).map(([a, b]) => [a, b, true]) : [];
    framedAt = cleanScroll([...geo.lines, ...heads], geo.scroll, geo.max, geo.view, geo.topEdge, geo.bottomEdge, { ...edges, listEnd: geo.listEnd, keep: spanOf(geo.keep, card), whole: geo.whole });
    if (framedAt !== null && Math.abs(framedAt - geo.scroll) > FRAME_MOVE) { errors.push(`clean edges only ${Math.round(framedAt - geo.scroll)} px from the asked position`); framedAt = null; }
    if (framedAt !== null && framedAt !== Math.round(geo.scroll)) { await page.evaluate((y) => { document.querySelector('[data-pbs-frame]').scrollTop = y; }, framedAt); await page.waitForTimeout(600); }
  }
  const lineBoxes = await page.evaluate((buttonMax) => {
    const out = [];
    const clipOf = (el) => { let t = -Infinity, b = Infinity, sc = false; for (let p = el; p && p !== document.documentElement; p = p.parentElement) { const oy = getComputedStyle(p).overflowY; if (oy !== 'visible') { const r = p.getBoundingClientRect(); t = Math.max(t, r.top); b = Math.min(b, r.bottom); if (/auto|scroll/.test(oy) && p.scrollHeight > p.clientHeight + 2) sc = true; } } return [t, b, sc]; };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { if (!n.nodeValue.trim() || !n.parentElement) continue; const [clipTop, clipBottom, scrolls] = clipOf(n.parentElement); const rg = document.createRange(); rg.selectNodeContents(n);
      for (const x of rg.getClientRects()) if (x.height > 0 && x.width > 0) { const [top, bottom] = window.__pbsInk(n.parentElement, n.nodeValue.trim(), x.top, x.bottom); out.push({ top, bottom, clipTop, clipBottom, scrolls, text: n.nodeValue.trim().slice(0, 60) }); } }
    for (const e of document.body.querySelectorAll('*')) { const x = e.getBoundingClientRect(), st = getComputedStyle(e);
      const control = e.tagName === 'svg' || parseFloat(st.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(st.backgroundColor);
      if (control && x.height >= 16 && x.height <= buttonMax && x.width >= 24) { const [clipTop, clipBottom, scrolls] = clipOf(e.parentElement ?? e); out.push({ top: x.top, bottom: x.bottom, clipTop, clipBottom, scrolls, box: true, text: `[control] ${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 50)}` }); } }
    return out;
  }, BUTTON_MAX);
  const chat = await page.evaluate(([said, buttonMax]) => { const els = window.__pbsWhole(said); if (!els.length) return null; let top = 0, bottom = innerHeight;
    for (let p = els[0].parentElement; p; p = p.parentElement) { if (!/auto|scroll/.test(getComputedStyle(p).overflowY)) continue; const r = p.getBoundingClientRect(); top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); }
    return { top, bottom, boxes: els.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }), cards: window.__pbsCards(document.body, buttonMax) }; }, [said, BUTTON_MAX]);
  const cut = cutAtEdges(lineBoxes, VH, { ...edges, listEnd: chat?.bottom ?? (geo?.listEnd ? geo.top + geo.view : null) });
  // What the small line promises is looked for on the screen as framed, the one the picture shows.
  if (shot.route === '/today/story') { const problem = artProblem(await page.evaluate(paintingOnPage)); if (problem) errors.push(problem); }
  if (cardWords) { const problem = cardProblem(await page.evaluate(cardOnPage, cardWords)); if (problem) errors.push(problem); }
  const halved = chat ? chat.boxes.findIndex((b) => halfShown(b, chat.top, chat.bottom)) : -1;
  if (halved >= 0) errors.push(halved === 0 ? 'the message box is cut in half' : 'a message bubble is cut in half');
  const words = lineBoxes.filter((l) => !l.box).map((l) => [l.top, l.bottom]);
  if (chat && headsOf(chat.cards, words).some((h) => halfShown(h, -Infinity, chat.bottom))) errors.push('an empty card edge shows above the tab bar');
  // Nothing measured is no pass: a chat shot whose bubble cannot be found fails.
  if (said && (chat?.boxes.length ?? 0) < 2) errors.push('her message was not found on the screen');
  const png = await page.screenshot({ fullPage: false });
  writeFileSync(join(OUT, 'raw', `${shot.id}.png`), png);
  const text = await page.evaluate(() => document.body.innerText);
  const shown = shot.wish ? text.includes(MOMENT) || (await page.locator('textarea').evaluateAll((els, m) => els.some(e => e.value === m), MOMENT)) : true;
  // A preview-only label (a sample button, a TEST line) fails only where the shot can see it: inside the viewport.
  const onScreen = await page.evaluate(() => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const r = n.parentElement?.getBoundingClientRect(); if (r && r.bottom > 0 && r.top < innerHeight && n.nodeValue.trim()) out.push(n.nodeValue); } return out.join('\n'); });
  // The line the shot is about must be on screen, not only somewhere below the fold.
  // An adult's Apple declaration picture shows the way into her own voice (1.1.0, iPhone only): on screen for Morning
  // Word, somewhere on the page for the 새벽기도 morning, whose written prayer runs past the fold.
  const ownVoiceWhere = !PLAY && shot.route === '/today/declaration' && shot.settings.age === 'adult' ? (shot.key === 'dawn' ? text : onScreen) : null;
  const noOwnVoice = ownVoiceWhere !== null && ![t['ownVoice.offer'], t['ownVoice.link']].some(w => ownVoiceWhere.includes(w));
  const missing = !onScreen.includes(shot.must) ? shot.must : !shown ? 'the moment' : noOwnVoice ? t['ownVoice.offer'] : null;
  const chatBad = shot.chat && (answer?.kind !== 'answer' || !answer?.ai || !answer?.text) ? `chat answered ${answer?.kind ?? 'nothing'}` : null;
  const playBad = shot.playAt && position !== 'not started' && !(position ?? []).some(p => p >= shot.playAt - 5) ? `night not moved to ${shot.playAt}s (${JSON.stringify(position)})` : null;
  const english = /^(?:ko|zh)/.test(shot.locale) ? onScreen.replace(/Peace Be Still|\bAI\b/g, '').match(/[A-Za-z]{2,}(?:[ '’-]+[A-Za-z]+)*/)?.[0] : null;
  const notReady = english ? `English on a ${shot.locale} screen: ${english}` : badOnScreen(onScreen) ?? (PLAY && NOT_ON_ANDROID.test(`${onScreen}\n${shot.caption}\n${shot.sub}`) ? `${`${onScreen}\n${shot.caption}\n${shot.sub}`.match(NOT_ON_ANDROID)?.[0]} (not on Android)` : chatBad ?? playBad);
  const cutBad = cut.length ? `cut at the ${cut[0].edge} edge: "${cut[0].text}" (${cut[0].top}..${cut[0].bottom})` : null;
  if (missing || notReady || cutBad || errors.length) bad.push({ id: shot.id, missing, notReady: notReady ?? cutBad, cut, errors });
  await ctx.close();
  for (const { dir, size, L: Lx } of shot.dirs) {
    mkdirSync(dir, { recursive: true });
    const fctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 1 });
    const fp = await fctx.newPage();
    await fp.setContent(frame(shot, png, size, Lx), { waitUntil: 'networkidle' });
    await fp.evaluate(() => document.fonts.ready);
    // A caption that runs into the screen under it, or off its side of the picture, is a broken shot, not a near miss.
    const fits = await fp.evaluate((spare) => document.querySelector('.cap').getBoundingClientRect().bottom + 16 <= document.querySelector('.ph').getBoundingClientRect().top
      && [...document.querySelectorAll('.cap h1, .cap p')].every((e) => e.scrollWidth - e.clientWidth <= spare), Lx.side / 4);
    if (!fits) bad.push({ id: shot.id, missing: null, notReady: `caption does not fit above the screen (${size.w}x${size.h})`, errors: [] });
    await fp.screenshot({ path: join(dir, `${shot.n}-${shot.key}.png`), fullPage: false });
    await fctx.close();
  }
  log.push({ id: shot.id, ...(PLAY ? { play: shot.play, locale: shot.locale } : {}), url: BASE + shot.route, finalUrl: page.url(), framedAt, cut, caption: shot.caption, sub: shot.sub, ...(shot.verse ? { verse: shot.verse } : {}), errors, text: text.slice(0, 900), onScreen: onScreen.slice(0, 1500),
    ...(shot.chat || shot.replay ? { question: shot.chat ?? CHAT[shot.replay].request.messages[0].text, answer, ...(recorded || shot.replay ? { replayed: true } : {}) } : {}), ...(shot.playAt ? { position } : {}) });
  console.log('shot', shot.id, missing ? `MISSING "${missing}"` : notReady ? `NOT READY "${notReady}"` : cutBad ? `CUT ${cutBad}` : errors.length ? `errors ${errors.length}: ${errors[0]}` : 'clean');
}
const art = [];
if (PLAY && !ONLY) {
  // Feature graphics: 1024x500, no alpha. Every line has to fit inside the frame with its margins.
  const FEATURE = MODE === 'play-main' ? Object.fromEntries(Object.entries(FEATURE_MAIN).map(([l, v]) => [`main ${l}`, v])) : FEATURE_CUSTOM;
  for (const [key, [title, line]] of Object.entries(FEATURE)) {
    const [slug, locale] = key.split(' ');
    const fctx = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
    const fp = await fctx.newPage();
    await fp.setContent(feature(title, line, slug === 'imagination-nights', locale), { waitUntil: 'networkidle' });
    await fp.evaluate(() => document.fonts.ready);
    const fits = await fp.evaluate(() => { const b = document.querySelector('.b').getBoundingClientRect(), m = document.querySelector('.m').getBoundingClientRect(), w = document.querySelector('.w').getBoundingClientRect(); return b.top >= m.bottom + 24 && b.bottom <= 500 - 40 && b.right <= w.left - 24 && [...document.querySelectorAll('.t, .l')].every((e) => e.scrollWidth - e.clientWidth <= 16); });
    if (!fits) bad.push({ id: `${slug}-${locale}-feature-graphic`, missing: null, notReady: 'feature graphic text runs past the frame', errors: [] });
    const dir = MODE === 'play-main' ? join(OUT, locale) : join(OUT, slug, locale);
    mkdirSync(dir, { recursive: true });
    await fp.screenshot({ path: join(dir, 'feature-graphic.png') });
    await fctx.close();
    art.push({ id: `${slug}-${locale}-feature-graphic`, title, line });
  }
  // The icon: the app's own icon at Play's 512x512, alpha kept (Play asks for a 32-bit PNG). Chrome drops the alpha
  // channel of an opaque picture, so macOS sips resizes it; on a Linux runner the icon in the repo stays as it is.
  if (MODE === 'play-custom' && process.platform === 'darwin') execFileSync('sips', ['-z', '512', '512', fileURLToPath(new URL('../../app/assets/icon.png', import.meta.url)), '--out', join(OUT, 'icon-512.png')], { stdio: 'ignore' });
}
await browser.close();
local?.server.close();
console.log(`OUTPUT chat: ${askedLive} shot(s) asked the live Worker; every other chat shot replayed a recorded real answer`);
writeFileSync(join(OUT, 'shots.json'), JSON.stringify({ base: BASE, log, art, bad }, null, 2));
if (log.length !== RUN.length) { console.error('NAMED STOP STORE_SHOTS_SHORT'); process.exit(1); }
if (bad.length) { console.error(`NAMED STOP STORE_SHOTS_BAD ${bad.map((b) => b.id).join(' ')}`); process.exit(1); }
console.log(`OUTPUT ${MODE}: ${log.length} screens${MODE === 'apple' ? ` x ${SIZES.length} sizes` : `, ${art.length} feature graphics`}`);
