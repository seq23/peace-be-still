// Manifesting and the Bible: the bridge pages (her ask 29 Nov 2026: "do research around people searching for
// manifesting with bible and find some blue ocean search landing pages"; "we need to sell the full comprehensive
// bridge in our landing pages ... say we offer it"). Searches from OpenSEO keyword research (US, read 29 Nov
// 2026): "manifesting bible" 1,300/mo KD 0, "bible verses about manifesting" 480 KD 0, the "law of attraction
// (in the) bible" family ~1,200 KD 0, "is manifestation christian" / "christian manifestation" 90 each KD 0.
// Rules (site/test/mindset.test.mjs): Mindset door pages, the one place besides the vs pages where a Mindset
// page brings in the Word; every verse is pasted from the stored KJV (V/Q), never typed; honest about where
// Christians disagree; no outcome promise; they never link a God's Word page.
import { FEAT, NIGHTS } from "./mindset.mjs";
import { facts } from "./parts.mjs";
import { V, Q } from "./scripture.mjs";

const F = facts();
const D = { published: "2026-11-29", updated: "2026-11-29", publishedText: "29 Nov 2026", updatedText: "29 Nov 2026", lang: "en", door: "mindset" };
const GROUP = "Mindset: manifesting and the Bible";
// Off the general questions index (it is read from both doors); reached from the compare index, each other and the sitemap.
const page = (slug, p) => ({ ...D, listed: false, group: GROUP, ...p, path: `/questions/${slug}/` });
// The one sentence that sells the bridge (the vs pages use it too); mindset.test.mjs requires it on every bridge page.
export const BRIDGE_ON = "On the Mindset door the Word is yours to bring in: turn on <strong>Weave scripture in</strong> and a King James verse joins your morning line, your chat answers and your night sessions";
export const BRIDGE_LINE = `Peace Be Still is one app with two doors: Mindset, for picturing what you hope for at night and saying it out loud in the morning, and God's Word, with the whole King James Bible. ${BRIDGE_ON}.`;
const PRICE = `<p>Peace Be Still is {{stores.tag}}. It is free to download, with a free version that stays free. A plan is ${F.monthly} a month or ${F.yearly} a year: no trial, no ads, and you can cancel any time from the paid screen.</p>`;
const app = (heading, lead) => [heading, `<p>${lead}</p>\n<p>${BRIDGE_LINE}</p>\n<ul>\n${FEAT.en.words}\n${FEAT.en.nights}\n${FEAT.en.chat}\n${FEAT.en.journal}\n</ul>\n${PRICE}`];
const HONEST = `<p class="muted">A practice for your own mind and prayer life, not a promise of any result. It does not replace work, money advice, health care or other people's choices.</p>`;
const KJV_SRC = ["King James Version (public domain in the US), quoted word for word from the stored text", "https://ebible.org/kjv/"];
const RELATED = ["/questions/manifesting-and-the-bible/", "/questions/bible-verses-about-manifesting/", "/questions/law-of-attraction-in-the-bible/", "/questions/is-manifesting-christian/", "/compare/manifestation-apps/", "/mindset/"];
const rel = (self) => RELATED.filter((r) => r !== `/questions/${self}/`);

export const BRIDGE = [
  page("manifesting-and-the-bible", {
    indexLabel: "Manifesting and the Bible", indexNote: "Where picturing what you hope for meets the Word, honestly.",
    title: "Manifesting and the Bible: what Scripture says · Peace Be Still",
    description: "Manifesting and the Bible: verses on believing before you see, renewing your mind and writing the vision, and where Christians draw the line.",
    h1: "Manifesting and the Bible: where the two meet",
    definition: "The word manifesting is not in the Bible in today's sense, but the Bible speaks often about the things manifesting is built on: believing before you see, renewing your mind, guarding your heart, and writing down a vision. Many Christians picture what they hope for in prayer and keep it before God, rather than trying to pull it from the universe.",
    quick: "Write what you hope for in one sentence, read one verse about faith or the mind with it, picture it in prayer each night, take one real step each day, and leave the outcome with God.",
    bestFor: "anyone who is drawn to manifesting and also holds the Bible close, and wants the two to fit.",
    sections: [
      ["What does the Bible say about manifesting?", `<p>The Bible describes faith as being sure of what you cannot see yet:</p>
${V("HEB 11:1")}
<p>It also asks you to change how you think, not only what you do:</p>
${V("ROM 12:2")}
<p>And it tells you to keep your eyes on what is unseen:</p>
${V("2CO 4:18")}
<p>These are the verses people mean when they talk about manifesting and the Bible. The difference is the centre: in the Bible the hope is placed before God, who answers, not drawn by your thoughts alone.</p>`],
      ["Write the vision", `<p>Vision boards and scripting have a close cousin in the prophets:</p>
${V("HAB 2:2")}
<p>Writing it down keeps one clear hope in front of you. Reading it with a verse keeps it honest.</p>`],
      ["Where Christians draw the line", `<p>Christians disagree about manifesting. Some pastors warn against it, because the law of attraction teaches that your thoughts alone control what happens to you, and the Bible puts the outcome in God's hands:</p>
${V("JAM 4:15")}
<p>Others see picturing, declaring and writing a vision as a way to pray with focus. A simple test many use: does it keep me close to God and kind to people, or does it make me anxious and self-centred?</p>
${HONEST}`],
      app("Manifesting with the Word, in one app", "Peace Be Still is built for people who hold both worlds."),
    ],
    faq: [
      ["Is manifesting in the Bible?", "Not by that name. The Bible speaks about faith before sight (Hebrews 11:1), renewing the mind (Romans 12:2) and writing a vision (Habakkuk 2:2), which are the ideas manifesting borrows."],
      ["Can I manifest and still trust God?", "Many Christians picture and declare what they hope for in prayer, and leave the result with God. That is the line most draw: hope placed before God, not a technique to control outcomes."],
      ["Is there an app for manifesting with the Bible?", "Yes. Peace Be Still has a Mindset door for imagination and declarations, a God's Word door with the whole King James Bible, and Weave scripture in, which brings a KJV verse into the Mindset morning line, chat and nights."],
    ],
    sources: [KJV_SRC],
    related: rel("manifesting-and-the-bible"),
  }),
  page("bible-verses-about-manifesting", {
    indexLabel: "Bible verses about manifesting", indexNote: "The KJV verses people pair with picturing, declaring and writing a vision.",
    title: "Bible verses about manifesting (KJV) · Peace Be Still",
    description: "Bible verses about manifesting, in the King James text: faith before sight, renewing your mind, writing the vision and work. What each says, in context.",
    h1: "Bible verses about manifesting, in the King James Bible",
    definition: "The Bible verses most often linked with manifesting are about faith before sight, the power of the mind and words, writing down a vision, and diligent work. Read in context, they place what you hope for before God and pair it with real steps, rather than promising that thinking alone brings it.",
    quick: "Pick one verse, write it under your one-sentence hope, read both aloud in the morning, picture the hope at night, and take one real step each day.",
    bestFor: "people who manifest or affirm and want verses to pray, read or write beside their hopes.",
    sections: [
      ["Faith before you see", `${V("HEB 11:1")}
${V("MAR 11:24")}
<p>Jesus says this about prayer: believing as you ask. It is a verse about trust in God, not a formula, and it sits beside "thy will be done" (Matthew 6:10).</p>
${V("ROM 4:17")}
<p>This verse is about God, who calls what is not yet as though it were. Many read it as the reason they may speak hope before they see it.</p>`],
      ["Your mind and your words", `${V("ROM 12:2")}
${V("PRO 4:23")}
${V("PHI 4:8")}
${V("PRO 18:21")}`],
      ["Write the vision, then work", `${V("HAB 2:2")}
${V("PRO 16:3")}
${V("JAM 2:17")}
<p>Faith and steps go together: a written hope, committed to God, with work beside it.</p>`],
      ["Verses people pair with money and work", `${V("DEU 8:18")}
${V("PRO 10:4")}
<p>Read honestly, these verses tie provision to God and to diligent work. No verse promises a sum of money for believing.</p>
${HONEST}`],
      app("Read these verses beside your hopes, in one app", "In Peace Be Still you can keep a verse with your morning line and your night scene."),
    ],
    faq: [
      ["What is the Bible verse about manifesting?", "Hebrews 11:1 and Mark 11:24 are the two most quoted: faith as the substance of things hoped for, and believing as you pray. Romans 12:2, Proverbs 4:23 and Habakkuk 2:2 are close behind."],
      ["Is there a Bible verse about manifesting money?", "No verse promises money for believing. Deuteronomy 8:18 and Proverbs 10:4 tie provision to God and to diligent work, which is how most Christians read them."],
      ["Which Bible translation is quoted here?", "The King James Version, pasted word for word from a stored copy, so no verse is retyped or changed."],
    ],
    sources: [KJV_SRC],
    related: rel("bible-verses-about-manifesting"),
  }),
  page("law-of-attraction-in-the-bible", {
    indexLabel: "Is the law of attraction in the Bible?", indexNote: "The verses people quote, read in context.",
    title: "Is the law of attraction in the Bible? An honest answer",
    description: "Is the law of attraction in the Bible? Not by name. Here are the verses people quote (Proverbs 23:7, Mark 11:24, Galatians 6:7) in the KJV, read in context.",
    h1: "Is the law of attraction in the Bible?",
    definition: "The law of attraction is not in the Bible. It is a 19th and 20th century idea that like attracts like, so your thoughts draw matching events. People point to verses about faith, the heart and sowing and reaping, but in context those verses put the outcome with God and with what you do, not with thoughts alone.",
    quick: "Read the verses people quote in their full context: they speak of trusting God, guarding your heart and reaping what you sow, which is close to manifesting's hope but different in who holds the result.",
    bestFor: "anyone who has heard the law of attraction is biblical and wants to check the verses themselves.",
    sections: [
      ["The verses people quote", `<p>The most quoted is half a verse. Here it is in full:</p>
${V("PRO 23:7")}
<p>In context it describes a stingy host whose heart does not match his words. It is about who a person really is inside, not about thoughts drawing things to you.</p>
${V("MAR 11:24")}
<p>This is Jesus teaching on prayer to God, a few verses after he says "Have faith in God" (Mark 11:22).</p>
${V("GAL 6:7")}
<p>Sowing and reaping is about the fruit of how you live, which is why many readers hear an echo of attraction in it.</p>`],
      ["Where the Bible and the law of attraction differ", `<p>The law of attraction puts the power in your thoughts. The Bible puts it with God and asks you to pray in line with his will:</p>
${V("1JO 5:14")}
<p>That is why some Christians reject the law of attraction outright, and others keep the parts that fit, like hope, focus and gratitude, and drop the rest.</p>
${HONEST}`],
      app("Hope, focus and the Word, together", "If you want the calm, focused parts of manifesting with the Bible beside them, Peace Be Still is made for you."),
    ],
    faq: [
      ["Is the law of attraction biblical?", "Not as taught. The phrase and the idea that thoughts alone draw events are not in the Bible. Verses about faith, the heart and sowing and reaping are often quoted, but in context they point to God and to how you live."],
      ["What does Proverbs 23:7 really mean?", "In context, \"as he thinketh in his heart, so is he\" describes a stingy host who says \"eat and drink\" while his heart is not with you. It is about the real person inside."],
      ["Can a Christian use the law of attraction?", "Christians disagree. Many keep hope, focus and gratitude in prayer and leave the outcome with God; others avoid the practice entirely."],
    ],
    sources: [KJV_SRC],
    related: rel("law-of-attraction-in-the-bible"),
  }),
  page("is-manifesting-christian", {
    indexLabel: "Is manifesting Christian?", indexNote: "Both sides, honestly, with the verses each side reads.",
    title: "Is manifesting Christian? Both sides, honestly",
    description: "Is manifesting Christian, or a sin? What pastors who warn against it say, what Christians who practise it say, and the verses each side reads, in the KJV.",
    h1: "Is manifesting Christian? What each side says",
    definition: "Manifesting is not a Christian practice in origin: it grew out of New Thought and the law of attraction. Christians are split. Some call it unbiblical because it puts the power in your mind instead of God; others practise a Christian version that pictures and declares hopes in prayer and leaves the result with God.",
    quick: "If you want to manifest as a Christian, keep it inside prayer: picture what you hope for before God, read a verse with it, act on it, and say \"if the Lord will\".",
    bestFor: "Christians curious about manifesting, and people who manifest and are curious about faith.",
    sections: [
      ["Why some pastors say no", `<p>Their concern is who is in charge. Manifesting teaches that your thoughts and feelings decide what happens; the Bible teaches trust in God's will:</p>
${V("PRO 3:5")}
<p>Some also ask whether manifesting is a kind of witchcraft. The Bible's list of forbidden practices names divination, enchanters and witches (Deuteronomy 18:10-12); it does not name picturing a hope, which is why Christians who practise it say the line is what you trust, not the act of imagining.</p>`],
      ["Why other Christians say yes, with care", `<p>They point to faith that sees ahead and speaks before it sees:</p>
${V("HEB 11:3")}
${V("PHI 4:6")}
<p>For them, picturing and declaring is prayer with focus: the hope is brought to God with thanks, not pulled from the universe.</p>
${HONEST}`],
      app("A calm, faith-friendly way to picture what you hope for", "Peace Be Still keeps both worlds in one app, so you choose how much of each you bring in."),
    ],
    faq: [
      ["Is manifesting a sin?", "Christians disagree. Those who say yes object to trusting your thoughts instead of God. Those who say no keep picturing and declaring inside prayer and leave the outcome with God."],
      ["Is manifesting witchcraft in the Bible?", "The Bible names divination, enchantment and witchcraft (Deuteronomy 18:10-12), not imagining a hope. Many Christians draw the line at what you trust and who you ask."],
      ["What is Christian manifestation?", "Picturing what you hope for, praying it, reading Scripture beside it and acting on it, while saying \"if the Lord will\" (James 4:15)."],
    ],
    sources: [KJV_SRC],
    related: rel("is-manifesting-christian"),
  }),
];
export const BRIDGE_PATHS = BRIDGE.map((p) => p.path);
