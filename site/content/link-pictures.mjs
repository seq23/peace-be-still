// The picture a shared link shows (og:image), one per side, so a person sees only the side they came
// for. The two-sided og.png / og-es.png belong to the home pages (content/home.mjs, countries.mjs) only.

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

// What each Bible picture shows, for someone who cannot see it.
export const PICTURE_ALT = {
  "og-hush-harbor.jpg": "Hush Harbor · Black Bible Chat & Stories. Bible stories in a Black church voice. A painting of a Black family at a child’s bedside.",
  "og-faith.jpg": "Peace Be Still. God’s Word, whispered as you fall asleep. A painting of two men talking by lamplight.",
  "og-mi-refugio.jpg": "Mi Refugio · Biblia y Chat en Español. La Palabra de Dios, en susurros, mientras te duermes. Pintura de dos hombres que conversan a la luz de una lámpara.",
  "og-ko.png": "Peace Be Still 로고와 ‘새벽 5시의 기도, 어디에 있든’이라는 문구, 옆에는 동트기 전 창가 탁자에 펼쳐진 성경과 안경, 켜진 스탠드, 빈 의자를 그린 그림",
  "og-zh.png": "Peace Be Still 标志和“夜里睡不着的时候，有一节经文陪你”字样，旁边是一幅画：天亮前窗边的桌上，一本翻开的圣经、一副眼镜和一盏亮着的台灯",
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
