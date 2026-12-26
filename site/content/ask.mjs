// The one line each page's download ask says, by what the page is about (her ask 25 Dec 2026: every page
// meant to be found asks, right after its answer). The topic comes from the page's own path and door; hubs
// and home pages have no topic (their ask says where the app is, as before). Every line is a claim the app
// keeps: free tier = 1 chat a day up to 5 messages, the first sleep night then one a week, a daily
// declaration, a journal, the whole Bible; bedtime audio and read-aloud are English or Spanish only, so the
// Korean and Chinese lines say so. Mindset-door pages get no faith words.

import { facts } from "./parts.mjs";

const HUB = /^(|es|about|questions|es\/preguntas|(ko|zh)|(kr|tw|hk|sg)(\/en)?)$/;
const NIGHT = /sleep|bedtime|asleep|psalm|salmo|dormir|night-prayer|noche|asmr|whispered|worry|visualization/;

// First match wins.
const RULES = [
  ["teen", (slug) => /teens|jovenes/.test(slug)],
  ["mindsetNight", (slug, door) => door === "mindset" && NIGHT.test(slug)],
  ["journal", (slug, door) => door === "mindset" && /journal|gratitude|gratitud|diario/.test(slug)],
  ["mindset", (slug, door) => door === "mindset"],
  ["sleep", (slug) => NIGHT.test(slug)],
  ["cost", (slug) => /cancel|promo-code|cost|-free$|is-.*-free|review|customer-service|download|alternative|-vs-|compare/.test(slug)],
  ["chat", (slug) => /chat|(^|\/)ai-|christian-ai|private|conversation|haven/.test(slug)],
  ["heavy", (slug) => /anxiety|grief|duelo|caregiver|invisible|feels-quiet|fortaleza/.test(slug)],
  ["prayer", (slug) => /prayer|oracion|vigil|watch-night|ayuno|21-day-fast|crossover|culto|declar|devotional|devocional|affirm|afirmac|saebyeok/.test(slug)],
  ["voice", (slug) => /black|african|hush|who-are|tribe|bathsheba|samson/.test(slug)],
  ["reading", () => true],
];

export const slugOf = (page) => String(page).replace(/^\/+/, "").replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "").replace(/\/+$/, "");

/** The page's topic, or null for a home or hub page. */
export function topicOf(page, door = "neutral") {
  const slug = slugOf(page);
  if (HUB.test(slug)) return null;
  return RULES.find(([, test]) => test(slug, door))[0];
}

export const LINES = {
  en: {
    teen: "Ages 13 to 17: Young Faith gives Bible stories, the whole King James Bible and one AI answer a day, free.",
    mindsetNight: "Tonight: a whispered Imagination Night with a sleep timer. Your first night is free, then one a week.",
    journal: "Free every day: your daily line and a private journal we never receive.",
    mindset: "Free: your daily line, a private journal, and your first Imagination Night, then one a week.",
    sleep: "Tonight: a whispered Psalm with a sleep timer. Your first night is free, then one a week.",
    cost: `The free version stays free, with up to {n} messages a day (ages 13 to 17: one AI answer a day), no trial that turns into a charge and no weekly plan.`,
    chat: `Ask your Bible question free: up to {n} messages a day (ages 13 to 17: one AI answer a day), no card and no trial.`,
    heavy: "For the heavy days: the whole King James Bible free, with nearly every chapter read aloud.",
    prayer: "Free every morning: a declaration with its Bible verse, ready to pray.",
    voice: "Hear the Bible in a Black church voice: your first three Hush Harbor videos are free.",
    reading: "The whole King James Bible free, nearly every chapter read aloud, and today's story.",
  },
  es: {
    teen: "De 13 a 17 años: historias de la Biblia, la Biblia completa y una respuesta de la IA al día, gratis.",
    mindsetNight: "Esta noche: imaginación susurrada con temporizador para dormir. La primera noche es gratis; después, una por semana.",
    journal: "Gratis cada día: tu frase del día y un diario privado que nunca recibimos.",
    mindset: "Gratis: tu frase del día, un diario privado y tu primera noche de imaginación; después, una por semana.",
    sleep: "Esta noche: un salmo susurrado con temporizador para dormir. La primera noche es gratis; después, una por semana.",
    cost: `La versión gratis sigue gratis, con hasta {n} mensajes al día (de 13 a 17 años: una respuesta de la IA al día), sin prueba que termine en cobro y sin plan semanal.`,
    chat: `Haz tu pregunta sobre la Biblia gratis: hasta {n} mensajes al día (de 13 a 17 años: una respuesta de la IA al día), sin tarjeta y sin prueba.`,
    heavy: "Para los días pesados: la Biblia Reina-Valera 1909 completa, gratis.",
    prayer: "Gratis cada mañana: una declaración con su versículo, lista para orar.",
    voice: "La historia de hoy y la Biblia Reina-Valera 1909 completa, gratis.",
    reading: "La Biblia Reina-Valera 1909 completa y la historia de hoy, gratis.",
  },
  ko: {
    mindsetNight: "오늘 밤: 속삭이는 상상 음성(영어)과 수면 타이머. 첫 밤은 무료, 이후 일주일에 한 번 무료.",
    journal: "매일 무료: 오늘의 문장과 일기.",
    mindset: "무료: 오늘의 문장, 일기, 첫 상상의 밤(영어 음성), 이후 일주일에 한 번.",
    sleep: "오늘 밤: 속삭이는 시편(영어 음성)과 수면 타이머. 첫 밤은 무료, 이후 일주일에 한 번 무료.",
    cost: "무료 버전은 계속 무료입니다. 결제로 바뀌는 체험판도, 주간 요금제도 없습니다.",
    chat: `성경 질문을 무료로: 하루 메시지 {n}개까지(13~17세는 하루 한 번 답을 받아요), 카드도 체험판도 없이.`,
    heavy: "힘든 날을 위해: 개역한글 성경 전체가 무료입니다.",
    prayer: "매일 아침 무료: 말씀 구절과 함께 기도할 선언문.",
    reading: "개역한글 성경 전체를 무료로 읽을 수 있습니다.",
  },
  "zh-Hans": {
    mindsetNight: "今晚：轻声想象引导（英语音频），带睡眠定时器。第一晚免费，之后每周一晚。",
    journal: "每天免费：今日一句和一本日记。",
    mindset: "免费：今日一句、日记、第一晚想象之夜（英语音频），之后每周一晚。",
    sleep: "今晚：轻声诵读的诗篇（英语音频），带睡眠定时器。第一晚免费，之后每周一晚。",
    cost: "免费版一直免费：没有到期扣款的试用，也没有按周收费。",
    chat: `免费问圣经问题：每天最多 {n} 条消息（13 至 17 岁每天可以得到一次回答），无需银行卡，没有试用期。`,
    heavy: "为沉重的日子：和合本全本圣经免费阅读。",
    prayer: "每天早晨免费：一句配经文的宣告，可以拿来祷告。",
    reading: "和合本全本圣经免费阅读。",
  },
  "zh-Hant": {
    mindsetNight: "今晚：輕聲想像引導（英語音訊），附睡眠定時器。第一晚免費，之後每週一晚。",
    journal: "每天免費：今日一句和一本日記。",
    mindset: "免費：今日一句、日記、第一晚想像之夜（英語音訊），之後每週一晚。",
    sleep: "今晚：輕聲誦讀的詩篇（英語音訊），附睡眠定時器。第一晚免費，之後每週一晚。",
    cost: "免費版一直免費：沒有到期扣款的試用，也沒有按週收費。",
    chat: `免費問聖經問題：每天最多 {n} 條訊息（13 至 17 歲每天可以得到一次回答），無需信用卡，沒有試用期。`,
    heavy: "為沉重的日子：和合本全本聖經免費閱讀。",
    prayer: "每天早晨免費：一句配經文的宣告，可以拿來禱告。",
    reading: "和合本全本聖經免費閱讀。",
  },
};

/** The ask's line for a page, or null on a home or hub page. Use the localized reading line when the topic has no translation. */
export function askLine(lang, page, door = "neutral") {
  const topic = topicOf(page, door);
  if (!topic) return null;
  const lines = LINES[lang] || LINES.en;
  const line = lines[topic] ?? lines.reading;
  if (!line) throw new Error(`NAMED STOP [NO_ASK_LINE] ${page}: no ${lang} line for topic "${topic}"`);
  return line.replace("{n}", facts().free);
}
