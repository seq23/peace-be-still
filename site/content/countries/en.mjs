// English words for the four country download pages (site/content/countries.mjs holds the structure). Only what is
// true today: since 1.0.1 on both stores the screens, the whole Bible and chat follow the phone's language; spoken
// audio is English and Spanish only; prices come from facts() (US prices; each store shows the country's own).
const C = {
  kr: { name: "South Korea", in: "in South Korea", local: "Korean", bible: "the 개역한글 (1961)", langName: "English", extra: " On a Korean phone the God's Word door also has 새벽기도, 40 mornings of dawn prayer, each with a verse, a short prayer and a reminder at the time you pick." },
  tw: { name: "Taiwan", in: "in Taiwan", local: "Traditional Chinese", bible: "the 1919 Chinese Union Version (和合本)", langName: "English", extra: "" },
  hk: { name: "Hong Kong", in: "in Hong Kong", local: "Traditional Chinese", bible: "the 1919 Chinese Union Version (和合本)", langName: "English", extra: "" },
  sg: { name: "Singapore", in: "in Singapore", local: "Simplified Chinese", bible: "the 1919 Chinese Union Version (和合本)", langName: "English", extra: "" },
};

export const words = ({ F, app, cc }) => {
  const c = C[cc];
  return {
    langName: "English",
    title: `Peace Be Still app ${c.in}: free on iPhone and Android`,
    description: `Get Peace Be Still free ${c.in} on the App Store or Google Play: God's Word or Mindset, in English or ${c.local}. No ads, no trial.`,
    h1: `Get Peace Be Still ${c.in}`,
    lead: `A calm phone app for the start and the end of the day, with two ways in. It is free to download on iPhone and Android ${c.in}, and the screens follow your phone: English, or ${c.local} if your phone is set to it.`,
    doorsH: "Two ways in. You pick one.",
    doorsP: `${app("door.intro")} ${app("door.later")}`,
    faith: {
      h: app("door.faith.title"),
      p: `${app("door.faith.detail")}. In English it quotes the King James Bible; in ${c.local}, ${c.bible}.${c.extra}`,
      li: [
        "The whole Bible to read, free",
        `${app("journey.psalmNights.name")}: a Psalm whispered at bedtime, with the screen kept dark`,
        `${app("journey.morningWord.name")}: one verse and one line to say out loud each morning`,
      ],
      links: ["Psalms for sleep", "Bible affirmations with their verses", "A bedtime prayer"],
    },
    mind: {
      h: app("door.mindset.title"),
      p: `${app("door.mindset.detail")}. No religious content unless you choose to add it.`,
      li: [
        `${app("journey.morningWord.name")}: one calm line to say out loud each morning`,
        `${app("journey.imaginationNights.name")}: whispered night sessions inside a scene`,
        "A calm chat for what is on your mind",
      ],
      links: ["The Mindset page", "The 369 method, step by step", "The SATS method, step by step"],
    },
    gw: { h: "Why the name", p: "Peace Be Still is named for the words Jesus spoke to the storm. They are the last thing many people want to hear at night." },
    what: {
      h: "What is free, and what a plan adds",
      free: [
        "Free to download, with a free part that stays free: no ads, no trial that turns into a charge.",
        "The whole Bible to read, a daily line each morning, a journal that stays on your phone.",
        "The first night session free, then one a week.",
        `Chat: up to ${F.free} messages a day, free (ages 13 to 17: one AI answer a day).`,
      ],
      paid: `A paid plan opens a night session every night, every past story and longer journeys. With a paid plan your first ${F.paid} chat messages each day are private and never used to train AI.`,
      price: `The plan is ${F.monthly} a month or ${F.yearly} a year in the US; the App Store and Google Play show you the price ${c.in} before you pay. Cancel any time in your store's subscriptions.`,
    },
    speaks: {
      h: `In English and ${c.local}`,
      p: `Since version 1.0.1, on both the App Store and Google Play, the screens, the whole Bible and chat follow your phone's language, English or ${c.local}. The spoken audio is not there yet: the Bible is read aloud in English (King James), and the night sessions are in English and Spanish only.`,
    },
    faqH: "What do people ask before they download?",
    faq: [
      [`Is Peace Be Still free ${c.in}?`, `Yes, it is free to download from the App Store and Google Play ${c.in}, and the free part stays free. A paid plan is optional; there are no ads and no trial that turns into a charge.`],
      ["Do I need an account?", `No. ${app("door.intro")}`],
      [`Is the app in ${c.local}?`, `The screens, the whole Bible and chat are, when your phone is set to ${c.local}. The spoken audio is English and Spanish only for now.`],
      ["Does it work on iPhone and Android?", "Yes. Tap the App Store or Google Play button on this page, or search “Peace Be Still” in your store."],
    ],
  };
};
