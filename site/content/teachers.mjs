// Teachers and methods people search for (her ask 29 Nov 2026: "u need to do all of it now fast u land it ---get it
// out there. tier 1 and tier 2 ... make sure u do everything right to make sure we dont get in trouble and also make sure
// we convert peole looking for this stuff let them know our app can help them manifest like these people do"; "we can
// help with sock lotus 0 method all of it b/c ppl can listen while doing what the y want"; "we solve it all").
// Searches from OpenSEO (US, read 29 Nov 2026): law of assumption 9,900/mo, neville goddard 27,100, abraham hicks 14,800,
// 369 method 2,900, ladder method 880, emotional guidance scale 720, morning rampage 590, SATS 210-320, and the rest.
// Rules (site/test/mindset.test.mjs):
// - Mindset door pages; no faith words, except the two Neville pages, which are bridge pages (he lectured from the
//   Bible), carry a stored KJV verse and sell Weave scripture in;
// - teachers are named only to explain their public teaching, with a no-link line; no logos, no "official", quotes
//   kept short; Abraham-Hicks is a trademark of its owner;
// - no outcome promise; other people's choices are their own; the app comes only in each page's last section, with
//   the two-store download (the page's CTA block also carries both stores).
// - God's Word pages (bible-affirmations, christian-affirmations, faith-declarations) carry no manifesting words.
import { FEAT } from "./mindset.mjs";
import { BRIDGE_LINE } from "./bridge.mjs";
import { facts } from "./parts.mjs";
import { V, Q } from "./scripture.mjs";

const F = facts();
const D = { published: "2026-11-29", updated: "2026-11-29", publishedText: "29 Nov 2026", updatedText: "29 Nov 2026", lang: "en" };
const G = { nev: "Mindset: Neville Goddard and the law of assumption", hicks: "Mindset: Abraham-Hicks", meth: "Mindset: manifesting methods" };
// Off the general questions index and llms.txt (read from both doors); reached from the Mindset hub, each other and the sitemap.
const mind = (slug, p) => ({ ...D, door: "mindset", listed: false, ...p, path: `/questions/${slug}/` });
const faith = (slug, p) => ({ ...D, door: "faith", group: "Morning", ...p, path: `/questions/${slug}/` });

const PRICE = `<p>Peace Be Still is {{stores.tag}}. It is free to download, with a free version that stays free. A plan is ${F.monthly} a month or ${F.yearly} a year: no trial, no ads, and you can cancel any time from the paid screen.</p>`;
const GET = `<p><strong><a href="#get-the-app">Download Peace Be Still free on the App Store or Google Play</a></strong>, and try it tonight: your first Imagination Night is free.</p>`;
const OWN = `<li><strong>Write your own night</strong> (paid plan): write your own moment and hear it read softly as you fall asleep.</li>`;
const L = { ...FEAT.en, own: OWN };
const HONEST = `<p class="muted">A practice for your own mind, not a promise of any result. It does not replace work, money advice, health care or other people's own choices.</p>`;
const NO_LINK = (who) => `<p class="muted">${who} named here only to explain a public teaching. Peace Be Still has no link with ${who.startsWith("Abraham") ? "Esther Hicks, Abraham-Hicks Publications" : "his estate"} or any publisher of the work, and is not endorsed by them.${who.startsWith("Abraham") ? " Abraham-Hicks is a trademark of its owner." : ""}</p>`;
// The last section: how Peace Be Still does this exact method, the features that matter, price, the two-store download.
const doIt = (heading, how, keys, extra = "") => [heading, `<p>${how}</p>\n${extra}<ul>\n${keys.map((k) => L[k]).join("\n")}\n</ul>\n${PRICE}\n${GET}`];
const NEV = "Neville Goddard is";
const AH = "Abraham-Hicks is";
const SRC = {
  nev: ["Neville Goddard, Wikipedia (read 29 Nov 2026)", "https://en.wikipedia.org/wiki/Neville_Goddard"],
  ah: ["Abraham-Hicks Publications, the teaching's own site (read 29 Nov 2026)", "https://www.abraham-hicks.com/"],
  esther: ["Esther Hicks, Wikipedia (read 29 Nov 2026)", "https://en.wikipedia.org/wiki/Esther_Hicks"],
  n369: ["HowStuffWorks: the 369 method (read 29 Nov 2026)", "https://science.howstuffworks.com/science-vs-myth/extrasensory-perceptions/369-method.htm"],
  whisper: ["Bustle: the whisper method (read 29 Nov 2026)", "https://www.bustle.com/life/whisper-method-manifestation-technique"],
  kjv: ["King James Version (public domain in the US), quoted word for word from the stored text", "https://ebible.org/kjv/"],
};

const NEV_REL = ["/questions/what-is-the-law-of-assumption/", "/questions/sats-method/", "/questions/neville-goddard-revision/", "/questions/ladder-method/", "/questions/neville-goddard-techniques/", "/questions/law-of-assumption-sleep-meditation/", "/mindset/"];
const AH_REL = ["/questions/abraham-hicks/", "/questions/abraham-hicks-meditation/", "/questions/emotional-guidance-scale/", "/questions/rampage-of-appreciation/", "/questions/focus-wheel/", "/mindset/"];
const METH_REL = ["/questions/369-method/", "/questions/whisper-method/", "/questions/manifest-a-specific-person/", "/questions/sock-method/", "/questions/lotus-method/", "/questions/how-to-manifest/", "/mindset/"];
const rel = (list, self) => list.filter((r) => r !== `/questions/${self}/`).slice(0, 6);

export const TEACHERS = [
  // ---------- Neville Goddard and the law of assumption
  mind("what-is-the-law-of-assumption", {
    group: G.nev, indexLabel: "What is the law of assumption?", indexNote: "Neville Goddard's idea in plain words, and how to practise it.",
    title: "What is the law of assumption? Meaning and how to practise",
    description: "The law of assumption, taught by Neville Goddard: assume the feeling of your wish fulfilled and live from it. What it means, how it differs, how to start.",
    h1: "What is the law of assumption? The meaning, in plain words",
    definition: "The law of assumption is the idea, taught by the lecturer Neville Goddard (1905-1972), that what you assume to be true about yourself and your life, and keep assuming, shapes what you experience. The practice is to imagine a scene that would follow your wish being fulfilled, feel it as real now, and keep living from that feeling.",
    quick: "Pick one wish, picture a short scene that would happen after it came true, feel it in the first person as if it is happening now, replay it as you fall asleep, and go about your day as the person it already happened to.",
    bestFor: "people who have heard of the law of assumption and want a calm, simple way to start.",
    sections: [
      ["What does the law of assumption mean?", `<p>Neville put it in one line that people still quote: <q>assume the feeling of your wish fulfilled</q>. The weight is on <strong>feeling</strong>, not effort. You are not asking for something; you are imagining from the point of view of someone who already has it.</p>
<ul>
<li><strong>Living in the end:</strong> think from the wish fulfilled, not about it.</li>
<li><strong>Persistence:</strong> keep the assumption when nothing has changed yet.</li>
<li><strong>The drowsy state:</strong> Neville taught that the minutes before sleep are the best time to impress an assumption (the SATS method).</li>
</ul>`],
      ["Law of assumption vs law of attraction", `<p>They are close cousins, and people mix them up. The law of attraction, as taught by Abraham-Hicks and The Secret, talks about matching the vibration of what you want. The law of assumption talks about one inner act: assuming you already have it, and persisting. Many people practise both.</p>
<table><thead><tr><th></th><th>Law of assumption</th><th>Law of attraction</th></tr></thead><tbody>
<tr><td>Main teacher</td><td>Neville Goddard</td><td>Abraham-Hicks, The Secret</td></tr>
<tr><td>Core act</td><td>Assume the wish is already fulfilled</td><td>Feel good and match what you want</td></tr>
<tr><td>Favourite time</td><td>Just before sleep</td><td>Any time you can feel better</td></tr>
</tbody></table>`],
      ["How to practise it tonight", `<ol>
<li>Write the wish in one sentence, as already true.</li>
<li>Write the scene: a friend congratulating you, a key in a new door. Keep it short.</li>
<li>Lie down, relax until you are drowsy, and replay the scene in the first person.</li>
<li>Fall asleep in it. In the morning, say one line that agrees with it.</li>
</ol>
${HONEST}`],
      doIt("Practise the law of assumption with Peace Be Still", "Peace Be Still's Mindset door is built for exactly this practice: whispered night scenes such as Living in the End, The Drowsy Moment and It Is Done, a morning line to say out loud, and a journal for your scene. You can listen while you lie down, drift or rest.", ["nights", "own", "words", "journal"], NO_LINK(NEV)),
    ],
    faq: [
      ["Who created the law of assumption?", "It is the name people give to the teaching of Neville Goddard, a lecturer and author who taught in the United States from the 1930s to the 1970s."],
      ["Is the law of assumption the same as the law of attraction?", "No. The law of attraction is about matching what you want with how you feel; the law of assumption is about assuming you already have it and persisting in that assumption. Many people use both."],
      ["Is there an app for the law of assumption?", "Peace Be Still has whispered Imagination Nights for living in the end, the drowsy state and revision, a daily line to say out loud and a private journal, on the App Store and Google Play."],
    ],
    sources: [SRC.nev],
    related: rel(NEV_REL, "what-is-the-law-of-assumption"),
  }),
  mind("sats-method", {
    group: G.nev, indexLabel: "The SATS method", indexNote: "Neville Goddard's state akin to sleep, step by step.",
    title: "SATS method: the state akin to sleep, step by step",
    description: "SATS, the state akin to sleep, is Neville Goddard's method of replaying one short scene of your wish fulfilled as you drift off. How to do it, step by step.",
    h1: "The SATS method: the state akin to sleep, step by step",
    definition: "SATS stands for the state akin to sleep, the drowsy, relaxed state just before you fall asleep. Neville Goddard taught that this is when an assumption sinks in most easily, so the SATS method is to relax into that state and loop one short scene that implies your wish is already fulfilled.",
    quick: "Lie down, relax your body until you feel heavy and drowsy, loop a three-second scene that would happen after your wish came true (a hug, a handshake, a line like \"I can't believe it happened\"), and fall asleep inside it.",
    bestFor: "people who manifest and like to practise at night, in bed, with little effort.",
    sections: [
      ["How to do the SATS method", `<ol>
<li><strong>Choose the scene.</strong> Something that happens after the wish: someone saying congratulations, holding the keys. Short enough to loop.</li>
<li><strong>Relax.</strong> Lie down, slow your breathing, let your body get heavy.</li>
<li><strong>Loop it.</strong> Replay the same few seconds in the first person, as if you are there.</li>
<li><strong>Feel it.</strong> Let the relief or joy be real. It does not need to be vivid.</li>
<li><strong>Fall asleep in it.</strong> If you drift off mid-scene, good.</li>
</ol>`],
      ["Common SATS questions", `<ul>
<li><strong>What if I fall asleep straight away?</strong> Fine: start the scene earlier, or sit up a little.</li>
<li><strong>How long?</strong> Many do it for a few minutes each night until it feels natural, then stop.</li>
<li><strong>What if my mind wanders?</strong> Come back to the scene gently. A whispered guide helps.</li>
</ul>
${HONEST}`],
      doIt("Do SATS every night with Peace Be Still", "Peace Be Still's Imagination Nights are made for SATS: The Drowsy Moment walks you into the state akin to sleep, a scene is read softly, then it goes quiet on a dark screen and fades out with a sleep timer. Just press play and listen as you drift.", ["nights", "own", "journal"], NO_LINK(NEV)),
    ],
    faq: [
      ["What does SATS stand for?", "The state akin to sleep: the drowsy, relaxed state just before sleep, named by Neville Goddard."],
      ["Can I do SATS during the day?", "Yes. Any time you can lie down and get drowsy, such as a nap, works the same way."],
      ["Is there a SATS meditation app?", "Peace Be Still has whispered SATS-style night sessions, including The Drowsy Moment, with a sleep timer, on the App Store and Google Play."],
    ],
    sources: [SRC.nev],
    related: rel(NEV_REL, "sats-method"),
  }),
  mind("neville-goddard-revision", {
    group: G.nev, indexLabel: "Neville Goddard revision", indexNote: "Rewriting a day as you wish it had gone, at bedtime.",
    title: "Neville Goddard revision: how to revise your day",
    description: "Revision is Neville Goddard's technique of replaying a day's moment the way you wish it had gone, before sleep. How to do it, with an example.",
    h1: "Neville Goddard's revision technique: how to revise your day",
    definition: "Revision is a technique taught by Neville Goddard: at the end of the day, you replay a moment that did not go as you hoped, but this time imagine it going the way you wanted, and feel it as real. The idea is to stop carrying the old version into tomorrow.",
    quick: "Before sleep, pick one moment from today, replay it as you wish it had happened (the kind reply, the good news), feel the relief, and let it be the version you fall asleep with.",
    bestFor: "people who replay arguments or bad news at night and want a gentler habit.",
    sections: [
      ["How to revise a moment", `<ol>
<li>Pick one moment from today that still stings.</li>
<li>Replay the start exactly as it was.</li>
<li>Change what happened next: the reply you hoped for, the result you wanted.</li>
<li>Stay with the new version until it feels calm.</li>
</ol>
<p>Example: your boss criticised a report. In revision, you hear "This is strong, thank you" and feel yourself relax.</p>`],
      ["Revising older memories", `<p>Some people use revision on older memories too. Keep it gentle. If a memory is painful or traumatic, a licensed counsellor is the right person to work through it with.</p>
${HONEST}`],
      doIt("Revise with Peace Be Still at night", "Peace Be Still has two revision nights, Rewriting Today and Revising an Old Memory: a short teaching, the scene read softly, then quiet, so you can listen while you rest and rewrite the day.", ["nights", "own", "journal"], NO_LINK(NEV)),
    ],
    faq: [
      ["What is revision in the law of assumption?", "Replaying a moment the way you wish it had gone, and feeling the new version as real, usually before sleep."],
      ["How often should I revise?", "Neville suggested making it a nightly habit, reviewing the day before sleep."],
      ["Is there a guided revision meditation?", "Peace Be Still has whispered revision nights, Rewriting Today and Revising an Old Memory, on the App Store and Google Play."],
    ],
    sources: [SRC.nev],
    related: rel(NEV_REL, "neville-goddard-revision"),
  }),
  mind("ladder-method", {
    group: G.nev, indexLabel: "The ladder method", indexNote: "Neville Goddard's ladder experiment, explained.",
    title: "The ladder method: Neville Goddard's ladder experiment",
    description: "The ladder method, from Neville Goddard: picture climbing a ladder while telling yourself you are not. What it shows about imagination, and how people use it.",
    h1: "The ladder method: what Neville Goddard's ladder experiment shows",
    definition: "The ladder method comes from an experiment Neville Goddard described: you sit quietly and vividly imagine climbing a ladder, while telling yourself \"I am not climbing a ladder\". People use it to show themselves that a vivid image can stick more than words, and then point the same imagination at a scene they hope for.",
    quick: "Sit or lie down, picture each rung of a ladder in the first person, feel your hands and feet on it, keep saying you are not climbing, and notice which one feels real. Then use the same vividness on one scene of your wish fulfilled.",
    bestFor: "people who doubt their imagination and want a simple test before SATS or scripting.",
    sections: [
      ["How to do the ladder method", `<ol>
<li>Get comfortable and close your eyes.</li>
<li>Picture a ladder in front of you. Feel the cold rungs in your hands.</li>
<li>Climb slowly, one rung at a time, in the first person.</li>
<li>As you climb, say to yourself, "I am not climbing a ladder".</li>
<li>Notice what your mind holds onto: the picture or the words.</li>
</ol>`],
      ["What people take from it", `<p>Most people find the picture wins. The lesson they draw is to spend less effort on repeating words they do not feel, and more on one vivid scene that feels true.</p>
${HONEST}`],
      doIt("Build that vivid scene with Peace Be Still", "After the ladder, the next step is one vivid scene. Peace Be Still's Imagination Nights read a first-person scene softly, step by step, so you can listen and picture it, then rest in it.", ["nights", "own", "words"], NO_LINK(NEV)),
    ],
    faq: [
      ["Who created the ladder method?", "It comes from an experiment Neville Goddard described in his lectures and books."],
      ["What is the point of the ladder method?", "To show yourself that a vivid, felt image holds more than words you do not believe, before you picture your wish."],
      ["Can an app help with the ladder method?", "Peace Be Still's whispered Imagination Nights guide you through first-person scenes at bedtime, on the App Store and Google Play."],
    ],
    sources: [SRC.nev],
    related: rel(NEV_REL, "ladder-method"),
  }),
  mind("neville-goddard-techniques", {
    group: G.nev, indexLabel: "Neville Goddard techniques", indexNote: "Every Neville method in one place: SATS, revision, ladder and more.",
    title: "Neville Goddard techniques: every method, explained",
    description: "Neville Goddard's techniques in one place: living in the end, SATS, revision, the ladder, the friend who congratulates you, thank you already. How each works.",
    h1: "Neville Goddard's techniques: every method in one place",
    definition: "Neville Goddard taught a handful of simple imagination techniques, all built on one idea: assume your wish is already fulfilled and feel it. The best known are living in the end, SATS (the state akin to sleep), revision, the ladder experiment, imagining a friend congratulating you, and saying thank you as if it is done.",
    quick: "Start with one: living in the end (a short scene after your wish), practised in the drowsy minutes before sleep. Add revision at night when a day goes wrong.",
    bestFor: "people who want to try the Neville method and pick the technique that suits them.",
    sections: [
      ["The techniques, one by one", `<ul>
<li><strong>Living in the end:</strong> think from the wish fulfilled, not about it.</li>
<li><strong>SATS:</strong> loop a short scene in the drowsy state before sleep.</li>
<li><strong>Revision:</strong> replay a hard moment the way you wish it had gone.</li>
<li><strong>The ladder:</strong> a test that shows a felt image beats words.</li>
<li><strong>The friend who congratulates you:</strong> imagine a friend hearing your news and being glad.</li>
<li><strong>Thank you, already:</strong> feel grateful as if it has happened.</li>
<li><strong>"It is done":</strong> one short line, repeated drowsily until it feels true.</li>
</ul>`],
      ["Which technique should I start with?", `<p>If you fall asleep easily, SATS. If you lie awake replaying the day, revision. If you doubt you can imagine, the ladder first.</p>
${HONEST}`],
      doIt("Every Neville technique, as a night in Peace Be Still", "Peace Be Still has an Imagination Night for each: Living in the End, The Drowsy Moment, Rewriting Today, The Friend Who Congratulates You, Thank You, Already, and It Is Done. Press play, listen and rest.", ["nights", "own", "words", "journal"], NO_LINK(NEV)),
    ],
    faq: [
      ["What is the Neville Goddard method?", "Assuming your wish is already fulfilled and feeling it, often in the drowsy state before sleep, and persisting in that assumption."],
      ["What is the most popular Neville technique?", "SATS and living in the end, usually practised together at bedtime."],
      ["Is there an app with Neville Goddard techniques?", "Peace Be Still has whispered nights for living in the end, SATS, revision, the congratulating friend, thank you already and it is done, on the App Store and Google Play. It is not linked with Neville Goddard's estate."],
    ],
    sources: [SRC.nev],
    related: rel(NEV_REL, "neville-goddard-techniques"),
  }),

  // ---------- Abraham-Hicks
  mind("abraham-hicks", {
    group: G.hicks, indexLabel: "Abraham-Hicks teachings explained", indexNote: "The vortex, the emotional scale and the main ideas, in plain words.",
    title: "Abraham-Hicks teachings explained in plain words",
    description: "Abraham-Hicks in plain words: who Esther Hicks is, the law of attraction as they teach it, the vortex, the emotional guidance scale and how people practise.",
    h1: "Abraham-Hicks: the teachings, explained in plain words",
    definition: "Abraham-Hicks is the name of the teachings Esther Hicks presents, which she says come from a group of non-physical teachers she calls Abraham. With her late husband Jerry Hicks she wrote books such as Ask and It Is Given. The core idea is the law of attraction: that feeling good lines you up with what you want.",
    quick: "The everyday practice is simple: notice how you feel, reach for a slightly better feeling, appreciate what is already good, and let go of the struggle, often with a short quiet meditation each day.",
    bestFor: "people who listen to Abraham-Hicks and want a calm daily routine around it.",
    sections: [
      ["The main ideas", `<ul>
<li><strong>The law of attraction:</strong> like draws like, so how you feel matters.</li>
<li><strong>Your emotions are a guide:</strong> feeling better means you are moving toward what you want.</li>
<li><strong>The vortex:</strong> their picture of everything you have asked for, waiting for you to feel good enough to let it in.</li>
<li><strong>Allowing:</strong> less pushing, more relief.</li>
</ul>`],
      ["The practices people use", `<ul>
<li><strong>Daily meditation</strong> of about 15 minutes to quiet thought.</li>
<li><strong>The emotional guidance scale:</strong> reach for the next better feeling.</li>
<li><strong>The rampage of appreciation:</strong> list what you appreciate until it builds.</li>
<li><strong>The focus wheel:</strong> surround a wish with statements you already believe.</li>
</ul>
${HONEST}`],
      doIt("A calm daily Abraham-Hicks routine with Peace Be Still", "Peace Be Still gives you the daily pieces: a morning line to say out loud to start the day feeling good, whispered night sessions for quiet meditation and picturing what you want, a calm chat for when you feel off, and a journal for appreciation lists. You can listen while you rest or go about your day.", ["words", "nights", "chat", "journal"], NO_LINK(AH)),
    ],
    faq: [
      ["Who is Abraham in Abraham-Hicks?", "Esther Hicks says Abraham is a group of non-physical teachers whose ideas she speaks; the books and talks are published as Abraham-Hicks."],
      ["What is the vortex in Abraham-Hicks?", "Their name for everything you have ever asked for, held ready until you feel good enough to allow it in."],
      ["Is there an app for Abraham-Hicks practices?", "Peace Be Still is not linked with Abraham-Hicks, but it gives you a daily morning line, whispered night meditations, a calm chat and a journal for the same habits, on the App Store and Google Play."],
    ],
    sources: [SRC.ah, SRC.esther],
    related: rel(AH_REL, "abraham-hicks"),
  }),
  mind("abraham-hicks-meditation", {
    group: G.hicks, indexLabel: "Abraham-Hicks meditation", indexNote: "The 15-minute daily practice, morning and night.",
    title: "Abraham-Hicks meditation: the 15-minute daily practice",
    description: "Abraham-Hicks meditation: about 15 minutes a day of quiet to slow thought and feel better. How to do it in the morning or at night, and how to keep it up.",
    h1: "Abraham-Hicks meditation: how the daily practice works",
    definition: "The meditation Abraham-Hicks teaches is simple: sit quietly for about 15 minutes a day and let your thoughts slow, often by following your breath or a soft sound. The aim is not to think about what you want, but to stop resisting, feel better, and let good feeling build. Many people also look for their guided meditations on general well-being.",
    quick: "Set a 15-minute timer, sit or lie comfortably, follow your breath or a gentle sound, let thoughts pass without chasing them, and end with one line you appreciate.",
    bestFor: "people who want a short daily meditation that fits the law of attraction.",
    sections: [
      ["Morning or night?", `<ul>
<li><strong>Morning:</strong> before your day picks up speed, so you start feeling good.</li>
<li><strong>Night:</strong> to let go of the day and fall asleep calm, picturing what you want.</li>
</ul>
<p>Either works. Consistency matters more than the time.</p>`],
      ["How to keep it up", `<ul>
<li>Same time and place each day.</li>
<li>A soft sound to follow helps more than silence for many people.</li>
<li>If you miss a day, start again, no catching up.</li>
</ul>
${HONEST}`],
      doIt("Your daily meditation, morning and night, in Peace Be Still", "Peace Be Still gives you a morning line to start feeling good and whispered night sessions to quiet your mind and picture what you want, on a dark screen with a sleep timer. Press play and listen while you rest.", ["words", "nights", "own", "journal"], NO_LINK(AH)),
    ],
    faq: [
      ["How long is Abraham-Hicks meditation?", "About 15 minutes a day is the length they usually suggest."],
      ["What do you think about during it?", "Ideally nothing in particular: you let thoughts slow, rather than thinking about what you want."],
      ["Is there an app for a law of attraction meditation?", "Peace Be Still has whispered night sessions and a daily morning line, on the App Store and Google Play. It is not linked with Abraham-Hicks."],
    ],
    sources: [SRC.ah],
    related: rel(AH_REL, "abraham-hicks-meditation"),
  }),
  mind("emotional-guidance-scale", {
    group: G.hicks, indexLabel: "The emotional guidance scale", indexNote: "How to move up one feeling at a time.",
    title: "Emotional guidance scale: how to move up one step at a time",
    description: "The emotional guidance scale from Abraham-Hicks runs from joy and appreciation down to fear and powerlessness. How to use it: reach for the next better feeling.",
    h1: "The emotional guidance scale: how to use it, one step at a time",
    definition: "The emotional guidance scale is a list of 22 feelings in the Abraham-Hicks book Ask and It Is Given, from joy, appreciation and freedom at the top, through hope, boredom and frustration in the middle, to fear, grief and powerlessness at the bottom. The idea is not to leap to joy, but to reach for a feeling one step better than the one you have.",
    quick: "Name how you feel right now, find a thought that feels slightly better (from despair to anger, from worry to hope), stay there a moment, then reach again.",
    bestFor: "people who feel stuck and find positive thinking too big a jump.",
    sections: [
      ["How to use the scale", `<ol>
<li><strong>Name it.</strong> Where are you, honestly? Worry, frustration, overwhelm?</li>
<li><strong>Reach one step.</strong> A thought that feels a little better, even if it is not happy.</li>
<li><strong>Stay.</strong> Let that better feeling settle.</li>
<li><strong>Reach again,</strong> later or tomorrow.</li>
</ol>`],
      ["Why small steps work", `<p>Jumping from worry to "everything is perfect" usually rings false. A small step feels believable, and many small steps add up.</p>
<p class="muted">The scale is not medical care. If low feelings are getting in the way of your days, a doctor or a licensed counsellor can help. If you are thinking about hurting yourself, call or text <a href="tel:988">988</a> (United States), any time.</p>
${HONEST}`],
      doIt("Move up the scale with Peace Be Still", "When you feel low, Peace Be Still's Mindset chat gives you a short, calm answer that helps you find the next better thought, and the morning line gives you one believable sentence to say out loud.", ["chat", "words", "nights", "journal"], NO_LINK(AH)),
    ],
    faq: [
      ["How many levels are on the emotional guidance scale?", "22, from joy, appreciation and freedom at the top to fear, grief and powerlessness at the bottom."],
      ["Where does the emotional guidance scale come from?", "The Abraham-Hicks book Ask and It Is Given, by Esther and Jerry Hicks."],
      ["Is there an app to help me feel better step by step?", "Peace Be Still has a calm Mindset chat, marked AI, plus a daily line and whispered night sessions, on the App Store and Google Play."],
    ],
    sources: [SRC.ah],
    related: rel(AH_REL, "emotional-guidance-scale"),
  }),
  mind("rampage-of-appreciation", {
    group: G.hicks, indexLabel: "The rampage of appreciation", indexNote: "The morning list that builds good feeling.",
    title: "Rampage of appreciation: how to do a morning rampage",
    description: "A rampage of appreciation is an Abraham-Hicks practice: list things you appreciate, one after another, until the good feeling builds. How to do a morning one.",
    h1: "The rampage of appreciation: how to do a morning rampage",
    definition: "A rampage of appreciation is a practice from Abraham-Hicks: you name one thing you appreciate, then another, then another, quickly and out loud or on paper, until the good feeling builds on itself. Many people do it first thing in the morning, which is why it is often called a morning rampage.",
    quick: "Start small (the coffee, the light, a warm bed), say each one out loud or write it, keep going for a minute or two, and let each one lead to the next.",
    bestFor: "people who want a fast, upbeat start to the day.",
    sections: [
      ["How to do a rampage", `<ol>
<li>Start with something easy and close: your pillow, the morning light.</li>
<li>Say why you appreciate it, in one line.</li>
<li>Move to the next thing straight away.</li>
<li>Keep going until it feels like momentum, about a minute or two.</li>
</ol>
<p>Example: "I love this coffee. I love that I slept. I love that the sun is out. I love that my friend texted me yesterday..."</p>`],
      ["Tips", `<ul>
<li>Out loud works better than in your head for many people.</li>
<li>If it feels forced, go smaller and more specific.</li>
</ul>
${HONEST}`],
      doIt("Start your morning rampage with Peace Be Still", "Peace Be Still's Morning Word gives you one line to say out loud to start the rampage, and the journal keeps your appreciation lists on your phone.", ["words", "journal", "nights"], NO_LINK(AH)),
    ],
    faq: [
      ["What is a morning rampage?", "A rampage of appreciation done right after waking: naming one good thing after another until the feeling builds."],
      ["How long should a rampage of appreciation be?", "A minute or two is enough for most people; some go longer."],
      ["Is there an app for a morning rampage?", "Peace Be Still has a daily morning line to say out loud and a private journal for your lists, on the App Store and Google Play."],
    ],
    sources: [SRC.ah],
    related: rel(AH_REL, "rampage-of-appreciation"),
  }),
  mind("focus-wheel", {
    group: G.hicks, indexLabel: "The focus wheel", indexNote: "Surround one wish with statements you already believe.",
    title: "Focus wheel: how the Abraham-Hicks process works",
    description: "The focus wheel is an Abraham-Hicks process: write a wish in the middle of a circle and surround it with 12 statements you already believe. How to make one.",
    h1: "The focus wheel: how to make one",
    definition: "The focus wheel is a process from the Abraham-Hicks book Ask and It Is Given. You draw a circle, write a wish in the middle, then write 12 statements around it that you already believe and that lean toward the wish. Going round the wheel moves you from doubt to a feeling closer to belief.",
    quick: "Write the wish in the centre, then 12 true, believable statements around it (\"I have done hard things before\"), starting easy and getting closer to the wish, and read the centre again at the end.",
    bestFor: "people who want to manifest something but do not fully believe it yet.",
    sections: [
      ["How to make a focus wheel", `<ol>
<li>Draw a big circle with a small one in the middle.</li>
<li>In the middle, write the wish as true: "I have a job I love".</li>
<li>Around the edge, write 12 statements you already believe: "I know what I am good at", "People have hired me before".</li>
<li>Read them in order, then read the middle again. Notice if it feels closer.</li>
</ol>`],
      ["If a statement feels false", `<p>Cross it out and write a softer one. The wheel works only with lines you can say honestly.</p>
${HONEST}`],
      doIt("Keep your focus wheel lines with Peace Be Still", "Write your wheel in Peace Be Still's journal, say one line out loud each morning with Morning Word, and picture the centre of the wheel at night in an Imagination Night.", ["journal", "words", "nights"], NO_LINK(AH)),
    ],
    faq: [
      ["How many statements go on a focus wheel?", "Twelve, around the wish in the centre."],
      ["Where does the focus wheel come from?", "The Abraham-Hicks book Ask and It Is Given."],
      ["Can I do a focus wheel on my phone?", "Yes: Peace Be Still's journal keeps your lines on your phone, with a daily line and night sessions, on the App Store and Google Play."],
    ],
    sources: [SRC.ah],
    related: rel(AH_REL, "focus-wheel"),
  }),

  // ---------- Methods
  mind("369-method", {
    group: G.meth, indexLabel: "The 369 method", indexNote: "Write it 3, 6 and 9 times a day; where it comes from.",
    title: "369 method: how to do it, and where it comes from",
    description: "The 369 method: write what you want 3 times in the morning, 6 in the afternoon and 9 at night. How to do it, examples, and the truth about the Tesla link.",
    h1: "The 369 method: how to do it, with examples",
    definition: "The 369 method is a manifesting practice that spread on TikTok around 2020: you write one line about what you want 3 times in the morning, 6 times in the afternoon and 9 times at night, for a set number of days. It is often linked to the inventor Nikola Tesla, but there is no reliable record that Tesla taught it.",
    quick: "Write one short present-tense line (\"I am so happy now that I...\"), 3 times after waking, 6 in the afternoon, 9 before bed, for 33 or 45 days, and feel it as true while you write.",
    bestFor: "people who like a structured, written routine.",
    sections: [
      ["How to do the 369 method", `<ol>
<li>Pick one wish and write it as one present-tense line.</li>
<li>Morning: write it 3 times.</li>
<li>Afternoon: write it 6 times.</li>
<li>Night: write it 9 times, then rest with the feeling.</li>
<li>Repeat for 33 or 45 days, as most versions say.</li>
</ol>`],
      ["Examples", `<ul>
<li>"I am so grateful I start my new job in March."</li>
<li>"I am calm and confident when I speak."</li>
<li>"I love coming home to my own apartment."</li>
</ul>
${HONEST}`],
      doIt("Do the 369 method with Peace Be Still", "Write your 3, 6 and 9 lines in Peace Be Still's private journal, say your line out loud with Morning Word, and end the night inside the scene with an Imagination Night, listening as you fall asleep.", ["journal", "words", "nights", "own"]),
    ],
    faq: [
      ["Did Nikola Tesla create the 369 method?", "There is no reliable record of it. Tesla is quoted online about 3, 6 and 9, but the method itself spread on social media around 2020."],
      ["How many days do you do the 369 method?", "Most versions say 33 or 45 days."],
      ["Is there a 369 method app?", "Peace Be Still has a private journal for your lines, a daily line to say out loud and night sessions, on the App Store and Google Play."],
    ],
    sources: [SRC.n369],
    related: rel(METH_REL, "369-method"),
  }),
  mind("whisper-method", {
    group: G.meth, indexLabel: "The whisper method", indexNote: "Picturing a calm message to someone, and where the line is.",
    title: "Whisper method: how it works and how to do it kindly",
    description: "The whisper method: relax, picture someone and imagine whispering a kind message to them. How people do it, and the honest line: their choices stay theirs.",
    h1: "The whisper method: how it works",
    definition: "The whisper method is a manifesting trend from TikTok: you relax, picture a person (or a goal) and imagine whispering a short message into their ear, usually three times, then let it go. Most people use it for a specific person. It is a practice for your own feelings: it cannot make anyone think or do anything.",
    quick: "Relax, picture the person in a calm, happy moment, imagine whispering one kind line (\"you feel good around me\"), repeat it three times, and then let it go and get on with your day.",
    bestFor: "people who want to picture a relationship going well, gently.",
    sections: [
      ["How to do it", `<ol>
<li>Sit or lie somewhere quiet and relax.</li>
<li>Picture the person, or picture yourself in the life you want.</li>
<li>Imagine leaning in and whispering one short, kind line.</li>
<li>Say it three times, then let it go.</li>
</ol>`],
      ["The honest line", `<p>Other people's choices are their own. The healthy use of the whisper method is to feel calmer and more open yourself, not to control anyone. If someone has said no or asked for space, respect it.</p>
${HONEST}`],
      doIt("Picture it calmly with Peace Be Still", "Peace Be Still's Imagination Nights include scenes such as Someone Glad to See You and The Talk That Went Well, read softly so you can listen, picture and let go, plus a calm chat when you are overthinking.", ["nights", "own", "chat", "journal"]),
    ],
    faq: [
      ["What is the whisper method?", "A manifesting trend: picture someone and imagine whispering a short message into their ear three times, then let it go."],
      ["Does the whisper method make someone think about you?", "No one can promise that. It is a practice for your own feelings; other people's choices stay their own."],
      ["Is there an app for the whisper method?", "Peace Be Still has whispered night scenes for picturing relationships going well, on the App Store and Google Play."],
    ],
    sources: [SRC.whisper],
    related: rel(METH_REL, "whisper-method"),
  }),
  mind("manifest-a-specific-person", {
    group: G.meth, indexLabel: "How to manifest a specific person", indexNote: "Picturing a relationship, honestly: their choices are theirs.",
    title: "How to manifest a specific person: an honest guide",
    description: "How people manifest a specific person: SATS, scripting, the whisper method and living in the end, and the honest line that their choices stay their own.",
    h1: "How to manifest a specific person, honestly",
    definition: "Manifesting a specific person (often called SP) means using manifesting practices, like SATS, scripting or the whisper method, to picture a relationship with one person going well. These practices work on your own feelings and choices. No method can make another person feel or do anything; their choices are their own.",
    quick: "Picture one calm scene with them (a warm hello, a good talk), feel it as real before sleep, write it in your journal, then live your own life well: be someone you would want to be with, and respect what they choose.",
    bestFor: "people thinking about one person a lot who want a calmer way to hold that hope.",
    sections: [
      ["The methods people use", `<ul>
<li><strong>SATS:</strong> a short scene with them, looped as you fall asleep.</li>
<li><strong>Scripting:</strong> writing the relationship as if it is already happening.</li>
<li><strong>The whisper method:</strong> imagining a kind message to them.</li>
<li><strong>Living in the end:</strong> thinking from the hope fulfilled, then letting it go.</li>
</ul>`],
      ["The healthy way to do it", `<ul>
<li>Respect a no, a block or a request for space. Never contact someone who asked you not to.</li>
<li>Keep living your own life: friends, work, rest.</li>
<li>If thinking about one person is taking over your days, talk to someone you trust or a counsellor.</li>
</ul>
${HONEST}`],
      doIt("Picture it calmly with Peace Be Still", "Peace Be Still has whispered nights such as Someone Glad to See You, The Talk That Went Well and A Friend Who Gets You, so you can listen and picture as you fall asleep, plus Write your own night for your own scene and a calm chat when you are overthinking.", ["nights", "own", "chat", "journal"]),
    ],
    faq: [
      ["Can you manifest a specific person?", "You can picture a relationship going well and change how you feel and act. No method can make another person choose you."],
      ["What is the best method to manifest a specific person?", "Most people start with SATS: a short, warm scene with them, looped as they fall asleep."],
      ["Is there an app to help?", "Peace Be Still has whispered relationship scenes for bedtime, a private journal and a calm chat, on the App Store and Google Play."],
    ],
    sources: [],
    related: rel(METH_REL, "manifest-a-specific-person"),
  }),
  mind("sock-method", {
    group: G.meth, indexLabel: "The sock method", indexNote: "The social-media trend, and the part that works for any method.",
    title: "Sock method manifestation: what it is and how to do it",
    description: "The sock method is a manifesting trend from social media. Versions differ; most write one wish, keep it close and feel it as done. Here is a simple way.",
    h1: "The sock method: what it is and how to do it",
    definition: "The sock method is a manifesting trend shared on social media. Versions differ, but most come down to writing one wish on a slip of paper, keeping it close to you (in a sock) so it stays on your mind, and feeling it as already done until you let it go.",
    quick: "Write one wish as already true, keep it somewhere close, read it once in the morning and once at night, picture it as done, and then go about your day.",
    bestFor: "people who like a small physical ritual to remember their wish.",
    sections: [
      ["How to do it", `<ol>
<li>Write one wish in the present tense.</li>
<li>Fold it and keep it close: a sock, a pocket, a drawer by the bed.</li>
<li>Read it once in the morning and once at night.</li>
<li>Picture it as done for a minute, then let it go.</li>
</ol>`],
      ["What every method shares", `<p>The sock, the lotus and the 369 methods all share the same core: one clear wish, said or written as true, felt for a moment each day. The ritual is there to help you remember.</p>
${HONEST}`],
      doIt("Do the sock method with Peace Be Still", "Keep your wish in Peace Be Still's journal, say it out loud each morning with Morning Word, and at night listen to an Imagination Night while you rest with it.", ["journal", "words", "nights", "own"]),
    ],
    faq: [
      ["What is the sock method manifestation?", "A social-media manifesting ritual: write one wish, keep it close (in a sock), and feel it as done each day. Versions differ."],
      ["How long do you do the sock method?", "Most versions say until the wish feels settled, then let it go."],
      ["Can an app help with the sock method?", "Peace Be Still keeps your wish in a private journal with a daily line and night sessions, on the App Store and Google Play."],
    ],
    sources: [],
    related: rel(METH_REL, "sock-method"),
  }),
  mind("lotus-method", {
    group: G.meth, indexLabel: "The lotus method", indexNote: "The calm, open-hands manifesting trend.",
    title: "Lotus method manifestation: what it is and how to do it",
    description: "The lotus method is a manifesting trend from social media built on calm and letting go. Versions differ; here is a simple version you can do in minutes.",
    h1: "The lotus method: what it is and how to do it",
    definition: "The lotus method is a manifesting trend shared on social media. Versions differ, but most are built on the picture of a lotus opening: you sit calmly, picture your wish opening like a flower, feel it as already done, and then let it go instead of gripping it.",
    quick: "Sit comfortably, breathe slowly, picture your wish opening like a lotus, feel it as done, rest there for a few minutes, then let it go.",
    bestFor: "people who prefer a calm, letting-go style of manifesting over writing lists.",
    sections: [
      ["How to do it", `<ol>
<li>Sit or lie down and breathe slowly.</li>
<li>Picture a closed flower, then picture it opening as your wish comes true.</li>
<li>Feel the moment it is done.</li>
<li>Rest there, then let it go.</li>
</ol>`],
      ["Why calm matters", `<p>Most manifesting teachers say gripping and worry get in the way. The lotus picture is a reminder to hold the wish with open hands.</p>
${HONEST}`],
      doIt("Do the lotus method with Peace Be Still", "Peace Be Still's Imagination Nights are calm, whispered sessions for picturing your wish as done and letting go, on a dark screen with a sleep timer. Press play and listen.", ["nights", "own", "words", "journal"]),
    ],
    faq: [
      ["What is the lotus method manifestation?", "A social-media manifesting ritual built on calm: picture your wish opening like a lotus, feel it as done, and let it go. Versions differ."],
      ["How long does the lotus method take?", "A few minutes is enough for most versions."],
      ["Is there an app for the lotus method?", "Peace Be Still has calm whispered sessions for picturing and letting go, on the App Store and Google Play."],
    ],
    sources: [],
    related: rel(METH_REL, "lotus-method"),
  }),
  mind("o-method-manifestation", {
    group: G.meth, indexLabel: "The O method (for adults)", indexNote: "What it is, in plain words, and a calmer way to do the same.",
    title: "O method manifestation: what it is (for adults)",
    description: "The O method is an adult manifesting trend that pairs a wish with a moment of deep release. What it is in plain words, and a calmer everyday way to do the same.",
    h1: "The O method: what it is, in plain words",
    definition: "The O method is an adult manifesting trend on social media. It pairs holding one wish in mind with the moment of deepest physical release, on the idea that the mind is most open then. The same idea, a wish held in a deeply relaxed, open state, is at the heart of calmer methods like SATS.",
    quick: "If you want the same open state without the ritual, try SATS: relax deeply as you fall asleep and hold one short scene of your wish fulfilled.",
    bestFor: "adults who have heard of the O method and want to understand it, or a calmer alternative.",
    sections: [
      ["What the O method is", `<p>This page is for adults. The idea is to hold one clear wish, as already done, at a moment of deep release and relaxation, then let it go. People who teach it say the point is the open, relaxed state, not the act itself.</p>`],
      ["The calmer way to the same state", `<p>The state akin to sleep (SATS) gives the same deep relaxation every night: lie down, let your body get heavy, and loop one short scene of your wish fulfilled as you drift off.</p>
${HONEST}`],
      doIt("Reach that open state with Peace Be Still", "Peace Be Still's Imagination Nights walk you into deep relaxation and read a scene of your wish fulfilled softly, so you can listen and let it sink in, on a dark screen with a sleep timer.", ["nights", "own", "journal"]),
    ],
    faq: [
      ["What is the O method in manifesting?", "An adult social-media trend: holding a wish in mind at a moment of deep release, on the idea that the mind is most open then."],
      ["Is there a calmer alternative to the O method?", "SATS, the state akin to sleep: hold one short scene of your wish as you fall asleep."],
      ["Is there an app for deep-relaxation manifesting?", "Peace Be Still has whispered Imagination Nights for deep relaxation and picturing, on the App Store and Google Play."],
    ],
    sources: [],
    related: rel(METH_REL, "o-method-manifestation"),
  }),
];

// The two Neville pages that bring in the Word: he lectured from the Bible, so these are bridge pages
// (mindset.test.mjs: a stored KJV verse and the full Weave scripture in line on each).
export const TEACHER_BRIDGE = [
  mind("neville-goddard", {
    group: G.nev, indexLabel: "Who was Neville Goddard?", indexNote: "His life, his books and his teaching, in plain words.",
    title: "Neville Goddard: who he was and what he taught",
    description: "Who was Neville Goddard? The Barbados-born lecturer (1905-1972) behind the law of assumption: his life, his books, his methods and how he read the Bible.",
    h1: "Neville Goddard: who he was and what he taught",
    definition: "Neville Goddard (1905-1972) was a lecturer and author, born in Barbados, who taught in New York and Los Angeles. He taught that imagination creates experience: assume the feeling of your wish fulfilled and persist in it. He read the Bible as a book about the human imagination, and his ideas are now known as the law of assumption.",
    quick: "His teaching in one line: imagine from the wish fulfilled, feel it as real, especially in the drowsy state before sleep, and persist until it shows up in your life.",
    bestFor: "people who keep hearing \"Neville\" and want the man and his ideas in one place.",
    sections: [
      ["His life, briefly", `<p>Neville was born in Barbados in 1905, one of ten children, and moved to New York at 17. He studied with a teacher he called Abdullah, and lectured for decades, mostly in New York and Los Angeles, until his death in 1972. Most people just call him Neville.</p>`],
      ["How Neville read the Bible", `<p>Neville lectured from the Bible, reading its stories as lessons about imagination and assumption. He often pointed to verses like these:</p>
${V("MAR 11:24")}
${V("ROM 4:17")}
<p>Christians read these verses differently, as about trusting God. Both readings are below in our manifesting and the Bible pages.</p>`],
      ["His methods", `<ul>
<li><strong>Living in the end</strong>, <strong>SATS</strong> (the state akin to sleep), <strong>revision</strong>, the <strong>ladder</strong>, the <strong>friend who congratulates you</strong>, and <strong>"it is done"</strong>.</li>
</ul>
${HONEST}`],
      doIt("Practise Neville's methods with Peace Be Still", "Peace Be Still has an Imagination Night for each of his methods, from Living in the End to It Is Done.", ["nights", "own", "words", "journal"], `<p>${BRIDGE_LINE}</p>\n${NO_LINK(NEV)}`),
    ],
    faq: [
      ["Who was Neville Goddard?", "A Barbados-born lecturer and author (1905-1972) who taught that imagination creates experience; his teaching is known as the law of assumption."],
      ["What is Neville Goddard's most famous book?", "Feeling Is the Secret (1944) is the most read, with The Power of Awareness and At Your Command."],
      ["Is there an app with Neville Goddard's methods?", "Peace Be Still has whispered nights for SATS, living in the end and revision, and can add a King James verse if you want it. It is not linked with Neville Goddard's estate."],
    ],
    sources: [SRC.nev, SRC.kjv],
    related: ["/questions/neville-goddard-books/", "/questions/what-is-the-law-of-assumption/", "/questions/neville-goddard-techniques/", "/questions/manifesting-and-the-bible/", "/questions/sats-method/", "/mindset/"],
  }),
  mind("neville-goddard-books", {
    group: G.nev, indexLabel: "Neville Goddard books", indexNote: "Which to read first, and what each one teaches.",
    title: "Neville Goddard books: which to read first",
    description: "Neville Goddard's books in order: At Your Command, Feeling Is the Secret, The Power of Awareness, The Law and the Promise and more. Which to read first.",
    h1: "Neville Goddard's books: which to read first",
    definition: "Neville Goddard wrote about ten short books between 1939 and 1966. The best known are At Your Command (1939), Your Faith Is Your Fortune (1941), Feeling Is the Secret (1944), The Power of Awareness (1952) and The Law and the Promise (1961). Most are short enough to read in an evening.",
    quick: "Start with Feeling Is the Secret (short and practical), then The Power of Awareness, then The Law and the Promise for real stories from his students.",
    bestFor: "people who want to read Neville in a sensible order.",
    sections: [
      ["The main books, in order", `<ul>
<li><strong>At Your Command</strong> (1939): his first, short and direct.</li>
<li><strong>Your Faith Is Your Fortune</strong> (1941): his reading of the Bible as imagination.</li>
<li><strong>Feeling Is the Secret</strong> (1944): the drowsy state and feeling, the most read.</li>
<li><strong>Prayer: The Art of Believing</strong> (1945).</li>
<li><strong>The Power of Awareness</strong> (1952): assumption and persistence.</li>
<li><strong>The Law and the Promise</strong> (1961): stories from people who used his methods.</li>
</ul>`],
      ["Where the Bible comes in", `<p>Neville built his books on scripture. One verse he returned to:</p>
${V("HEB 11:1")}
${HONEST}`],
      doIt("Put his books into practice with Peace Be Still", "Reading is the start; practice is nightly. Peace Be Still turns his methods into whispered Imagination Nights, with a morning line and a private journal.", ["nights", "own", "words", "journal"], `<p>${BRIDGE_LINE}</p>\n${NO_LINK(NEV)}`),
    ],
    faq: [
      ["Which Neville Goddard book should I read first?", "Feeling Is the Secret: it is short and practical."],
      ["How many books did Neville Goddard write?", "About ten short books, from At Your Command (1939) to Resurrection (1966), plus many published lectures."],
      ["Is there an app to practise Neville's books?", "Peace Be Still has whispered nights for his methods and an optional King James verse, on the App Store and Google Play."],
    ],
    sources: [SRC.nev, SRC.kjv],
    related: ["/questions/neville-goddard/", "/questions/what-is-the-law-of-assumption/", "/questions/neville-goddard-techniques/", "/questions/manifesting-and-the-bible/", "/mindset/"],
  }),
];

// ---------- God's Word: affirmations and declarations (no manifesting words).
const FAITH_APP = (lead) => ["Say it every morning with Peace Be Still", `<p>${lead}</p>
<ul>
<li><strong>Morning Word:</strong> a daily declaration tied to a King James verse, free every day.</li>
<li><strong>The whole King James Bible</strong> to read, with nearly every chapter read aloud, so you can listen while you get ready.</li>
<li><strong>Bible chat:</strong> ask a question and get a short answer with the verse, marked AI every time; free is one chat a day of up to ${F.free} messages (ages 13 to 17: one AI answer a day).</li>
</ul>
${PRICE}
<p><strong><a href="#get-the-app">Download Peace Be Still free on the App Store or Google Play</a></strong>.</p>`];
const FAITH_REL = ["/questions/bible-affirmations/", "/questions/christian-affirmations/", "/questions/faith-declarations/", "/questions/daily-bible-declarations/"];

export const FAITH_WORDS = [
  faith("bible-affirmations", {
    indexLabel: "Bible affirmations", indexNote: "Affirmations taken straight from King James verses.",
    title: "Bible affirmations: 12 to say out loud, from the KJV",
    description: "Bible affirmations: 12 short lines to say out loud, each taken from a King James verse word for word, and how to make your own from scripture.",
    h1: "Bible affirmations: 12 to say out loud, each from a verse",
    definition: "A Bible affirmation is a short, first-person sentence that says what a verse already says, with the verse beside it. It is not a wish you invent; it agrees with God's Word. For example, from Philippians 4:13: \"I can do all things through Christ which strengtheneth me.\"",
    quick: "Take one verse, keep its meaning, put it in the first person, say it out loud in the morning, and keep the reference with it.",
    bestFor: "anyone who wants affirmations rooted in scripture, not in self-talk alone.",
    sections: [
      ["12 Bible affirmations", `<ol>
<li>I can do all things through Christ. ${V("PHI 4:13")}</li>
<li>I will not fear, for God is with me. ${V("ISA 41:10")}</li>
<li>I am fearfully and wonderfully made. ${V("PSA 139:14")}</li>
<li>God has given me power, love and a sound mind. ${V("2TI 1:7")}</li>
<li>I am more than a conqueror. ${V("ROM 8:37")}</li>
<li>I am a new creature. ${V("2CO 5:17")}</li>
</ol>`],
      ["Six more for hard days", `<ol start="7">
<li>His mercies are new this morning. ${V("LAM 3:22-23")}</li>
<li>I cast my care on him. ${V("1PE 5:7")}</li>
<li>I will renew my strength as I wait. ${V("ISA 40:31")}</li>
<li>All things work together for good. ${V("ROM 8:28")}</li>
<li>God will supply what I need. ${V("PHI 4:19")}</li>
<li>This is the day the Lord has made. ${V("PSA 118:24")}</li>
</ol>`],
      FAITH_APP("Peace Be Still gives you one declaration each morning, tied to a King James verse word for word."),
    ],
    faq: [
      ["Are affirmations biblical?", "Saying what scripture says, out loud, is biblical: the Psalms are full of it. A Bible affirmation stays with what the verse says."],
      ["What is a good Bible affirmation for the morning?", `Psalm 118:24: ${Q("PSA 118:24")}`],
      ["Is there an app with Bible affirmations?", "Peace Be Still's Morning Word gives a daily declaration tied to a KJV verse, free every day, on the App Store and Google Play."],
    ],
    sources: [SRC.kjv],
    related: FAITH_REL.filter((r) => r !== "/questions/bible-affirmations/"),
  }),
  faith("christian-affirmations", {
    indexLabel: "Christian affirmations", indexNote: "Daily affirmations for Christians, each tied to a verse.",
    title: "Christian affirmations for every day, with the verse",
    description: "Christian affirmations for daily life: identity, fear, work and rest, each tied to a King James verse, and the difference from ordinary positive thinking.",
    h1: "Christian affirmations for every day",
    definition: "Christian affirmations are short sentences you say about yourself and your day that agree with what the Bible says, rather than what you hope is true. The difference from ordinary positive thinking is the source: each one rests on a verse.",
    quick: "Pick one for the day (identity, fear, work or rest), say it out loud with its verse, and come back to it when the day gets hard.",
    bestFor: "Christians who want a daily habit of speaking truth over themselves.",
    sections: [
      ["Who I am", `<p>"I am God's workmanship."</p>${V("EPH 2:10")}
<p>"Greater is he that is in me."</p>${V("1JO 4:4")}`],
      ["When I am afraid", `<p>"I am strong and of good courage."</p>${V("JOS 1:9")}
<p>"He will not fail me."</p>${V("DEU 31:6")}`],
      ["For work and rest", `<p>"I seek his kingdom first."</p>${V("MAT 6:33")}
<p>"I can be still."</p>${V("PSA 46:10")}`],
      FAITH_APP("Peace Be Still gives you a new declaration each morning, with its King James verse."),
    ],
    faq: [
      ["What is the difference between Christian affirmations and positive affirmations?", "Christian affirmations rest on a Bible verse; positive affirmations rest on what you hope or choose to believe."],
      ["Can Christians use affirmations?", "Many do, as long as each one agrees with scripture rather than inventing promises."],
      ["Is there a Christian affirmations app?", "Peace Be Still's Morning Word gives a daily declaration tied to a KJV verse, on the App Store and Google Play."],
    ],
    sources: [SRC.kjv],
    related: FAITH_REL.filter((r) => r !== "/questions/christian-affirmations/"),
  }),
  faith("faith-declarations", {
    indexLabel: "Faith declarations", indexNote: "Declarations to speak in faith, each tied to a verse.",
    title: "Faith declarations to speak over your day, from the KJV",
    description: "Faith declarations to say out loud over your day, your family and your work, each tied to a King James verse, and how to speak them without inventing promises.",
    h1: "Faith declarations to speak over your day",
    definition: "A faith declaration is a sentence you speak out loud that agrees with a promise or truth in scripture, said in faith that God keeps his Word. The line to keep is that you declare what the Bible says, not what you want it to say.",
    quick: "Choose a verse, turn it into one first-person declaration, speak it out loud in the morning and over your family, and keep the reference beside it.",
    bestFor: "people who want to start the day speaking scripture out loud.",
    sections: [
      ["Over your day", `<p>"The Lord is my shepherd; I shall not want."</p>${V("PSA 23:1")}
<p>"He is able to do exceeding abundantly above all I ask."</p>${V("EPH 3:20")}`],
      ["Over your home and family", `<p>"His angels keep me in all my ways."</p>${V("PSA 91:11")}
<p>"No weapon formed against me shall prosper."</p>${V("ISA 54:17")}`],
      ["Speaking with care", `<p>Scripture takes words seriously:</p>${V("PRO 18:21")}
<p>Declare what the verse says, and leave the how and when with God.</p>`],
      FAITH_APP("Peace Be Still gives you one declaration each morning, tied to a King James verse word for word."),
    ],
    faq: [
      ["What is a faith declaration?", "A sentence spoken out loud that agrees with a promise or truth in scripture."],
      ["What is a powerful declaration for the morning?", `Psalm 23:1: ${Q("PSA 23:1")}`],
      ["Is there an app with daily declarations?", "Peace Be Still's Morning Word gives a daily declaration with its KJV verse, free, on the App Store and Google Play."],
    ],
    sources: [SRC.kjv],
    related: FAITH_REL.filter((r) => r !== "/questions/faith-declarations/"),
  }),
];

export const TEACHER_PAGES = [...TEACHERS, ...TEACHER_BRIDGE];
export const TEACHER_PATHS = TEACHER_PAGES.map((p) => p.path);
