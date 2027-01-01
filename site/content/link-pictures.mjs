// The picture a shared link shows (og:image), one per side, so a person sees only the side they came
// for. The two-sided og.png / og-es.png belong to the home pages (content/home.mjs, countries.mjs) only.

import { storeConfig } from "./parts.mjs";
import { OG, ogLine } from "../scripts/og-render.mjs";

// The description with the same launch sentence og-render draws, so it moves with store.json as the picture does.
// home: the home pages' own words, where they differ (HOME_ALT).
export function pictureAlt(file, store = storeConfig(), { home = false } = {}) {
  const words = (home && HOME_ALT[file]) || PICTURE_ALT[file];
  return words?.replace("{{stores.line}}", () => ogLine(OG.find((o) => o.file === file).lang, store));
}

// Neutral-door pages that are about the Bible only. Listed by path on purpose: no word matching.
const FAITH_PATHS = new Set([
  "/ai-bible/", "/ai-bible-verse/", "/bible-app-for-teens/", "/bible-app-for-women/", "/bible-chat-alternative/",
  "/bible-chat-promo-code/", "/christian-ai/", "/daily-bible-verse-app/", "/free-bible-chat/", "/kjv-bible-app/",
  "/es/preguntas/como-cancelar-bible-chat/", "/questions/glorify-app-reviews/", "/questions/hallow-app-cost/",
  "/questions/hallow-app-review/", "/questions/haven-bible-chat/",
  "/questions/how-to-cancel-bible-app-subscription/", "/questions/how-to-cancel-bible-chat-subscription/",
  "/questions/how-to-cancel-bible-shorts-subscription/", "/questions/how-to-cancel-haven-subscription/",
  "/questions/is-creed-bible-app-free/", "/questions/is-duomo-bible-app-free/",
  "/questions/is-hallow-only-for-catholics/", "/questions/is-the-haven-bible-app-free/",
]);

// English pages about Hush Harbor or for Black readers (her ruling, 1 Jan 2027: "hush harbour - Black").
// Listed by path on purpose: no word matching. Question pages the Search Loop engine wrote are static
// files, so they carry the same picture in their own HTML (test/og.test.mjs holds both to this list).
export const HUSH_PATHS = new Set([
  "/black-bible-app/", "/black-bible-chat/", "/questions/african-american-bible/",
  "/questions/african-american-vernacular-bible/", "/questions/black-bible-verses/", "/questions/black-christian/",
  "/questions/black-history-in-the-bible/", "/questions/daily-devotional-for-black-woman/",
  "/questions/free-daily-devotional-for-black-women/", "/questions/hush-harbor/",
  "/questions/was-bathsheba-black-in-the-bible/", "/questions/was-jesus-black-in-the-bible/",
  "/questions/was-samson-black-in-the-bible/", "/questions/watch-night-service/",
  "/questions/what-tribe-are-black-people-in-the-bible-verse/", "/questions/who-are-black-americans-in-the-bible/",
  "/questions/who-are-black-people-in-the-bible/",
]);

// What each picture shows, for someone who cannot see it, in the picture's own language. {{stores.line}} is the
// launch sentence drawn on that picture: read a description through pictureAlt, never from here.
export const PICTURE_ALT = {
  // The country pages are neutral, so these words leave out the two the picture has for the second choice.
  // The English home page, which names both choices, has the whole picture in HOME_ALT.
  "og.png": "Peace Be Still. A great calm, every night: whispered Psalms and Bible chat, or Imagination Nights. {{stores.line}}.",
  "og-es.png": "Peace Be Still. La Biblia o la manifestación. Una gran calma, cada noche. Salmos susurrados y chat bíblico, o Imagination Nights para manifestar. {{stores.line}}.",
  "og-brand.png": "Peace Be Still. A great calm, every night. {{stores.line}}.",
  "og-brand-es.png": "Peace Be Still. Una gran calma, cada noche. {{stores.line}}.",
  "og-mindset.png": "Peace Be Still. Fall asleep inside the scene you hope for. Whispered manifesting nights, one free every week. {{stores.line}}. Beside the words, an audio player.",
  "og-mindset-es.png": "Peace Be Still. Duérmete imaginando lo que deseas. Sesiones susurradas para manifestar, una gratis cada semana. {{stores.line}}. Al lado, un reproductor de audio.",
  "og-mindset-ko.png": "Peace Be Still 로고와 ‘원하는 장면을 그리며 잠드는 밤’이라는 문구. 속삭이는 목소리로 듣는 끌어당김 명상, 영어·스페인어 음성, 매주 한 편 무료. {{stores.line}}. 옆에는 오디오 재생 화면",
  "og-mindset-zh.png": "Peace Be Still 标志和“在向往的画面里，慢慢入睡”字样。睡前显化，轻声引导，英语或西班牙语朗读，每周免费听一晚。{{stores.line}}。旁边是一个音频播放器",
  "og-plain.png": "The Peace Be Still logo and name. {{stores.line}}.",
  "og-plain-es.png": "El logotipo y el nombre de Peace Be Still. {{stores.line}}.",
  "og-plain-ko.png": "Peace Be Still 로고와 이름. {{stores.line}}.",
  "og-plain-zh.png": "Peace Be Still 标志和名称。{{stores.line}}。",
  "og-prayer-points.png": "The Peace Be Still logo and name with the words Prayer points, declarations and night vigils. King James verses to pray, morning and night. {{stores.line}}.",
  "og-hush-harbor.jpg": "Hush Harbor · Black Bible Chat & Stories. Bible stories in a Black church voice. {{stores.line}}. A painting of a Black family at a child’s bedside.",
  "og-faith.jpg": "Peace Be Still. God’s Word, whispered as you fall asleep. {{stores.line}}. A painting of two men talking by lamplight.",
  "og-mi-refugio.jpg": "Mi Refugio · Biblia y Chat en Español. La Palabra de Dios, en susurros, mientras te duermes. {{stores.line}}. Pintura de dos hombres que conversan a la luz de una lámpara.",
  "og-ko.png": "Peace Be Still 로고와 ‘새벽 5시의 기도, 어디에 있든’이라는 문구, 옆에는 동트기 전 창가 탁자에 펼쳐진 성경과 안경, 켜진 스탠드, 빈 의자를 그린 그림. {{stores.line}}.",
  "og-zh.png": "Peace Be Still 标志和“夜里睡不着的时候，有一节经文陪你”字样，旁边是一幅画：天亮前窗边的桌上，一本翻开的圣经、一副眼镜和一盏亮着的台灯。{{stores.line}}。",
};

// The English home page's words for og.png: the whole picture, headline and all. The country pages show the
// same picture but are neutral, so they keep the words in PICTURE_ALT.
export const HOME_ALT = {
  "og.png": "Peace Be Still. The Bible or manifesting. A great calm, every night: whispered Psalms and Bible chat, or Imagination Nights for manifesting. {{stores.line}}.",
};

const PICTURES = {
  faith: { en: "og-faith.jpg", es: "og-mi-refugio.jpg", ko: "og-ko.png", "zh-Hans": "og-zh.png" },
  mindset: { en: "og-mindset.png", es: "og-mindset-es.png", ko: "og-mindset-ko.png", "zh-Hans": "og-mindset-zh.png" },
  neither: { en: "og-brand.png", es: "og-brand-es.png", ko: "og-ko.png", "zh-Hans": "og-zh.png" },
};

export function linkPicture({ path, lang, door }) {
  if (lang === "en" && HUSH_PATHS.has(path)) return "og-hush-harbor.jpg";
  const side = door === "faith" || door === "mindset" ? door : FAITH_PATHS.has(path) ? "faith" : "neither";
  return PICTURES[side][lang] || PICTURES[side].en;
}
