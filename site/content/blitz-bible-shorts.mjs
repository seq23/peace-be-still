// Bible Shorts cancel page and priority Bible story & feelings question pages (2 Dec 2026).
// Scripture is quoted word for word via scripture.mjs (KJV in English, Reina-Valera 1909 in Spanish).
// Competitor facts on the cancel page are from each app's US App Store or Google Play listing, read 30 Nov 2026.
import { V, Q, F, bg, RV_SRC, KJV_SRC, MI_REFUGIO_ES } from "./blitz-common.mjs";

const D = { published: "2026-12-02", updated: "2026-12-02", publishedText: "2 Dec 2026", updatedText: "2 Dec 2026" };
const DES = { published: "2026-12-02", updated: "2026-12-02", publishedText: "2 dic 2026", updatedText: "2 dic 2026" };
const es = "es";
const vEs = (r) => V(r, es);
const qEs = (r) => Q(r, es);
const fEs = (r, t) => F(r, t, es);
const rv = (search, label) => bg(search, label, "RVES");
const APPLE_CANCEL = ["Apple Support: Cancel a subscription from Apple", "https://support.apple.com/en-us/118428"];
const PLAY_CANCEL = ["Google Play Help: Cancel, pause, or change a subscription", "https://support.google.com/googleplay/answer/7018481"];
const APPLE_REFUND = ["Apple: Request a refund", "https://reportaproblem.apple.com/"];
const PLAY_REFUND = ["Google Play Help: Google Play refund policies", "https://support.google.com/googleplay/answer/2479637"];

export const BIBLE_SHORTS_PAGES = [
  {
    ...D, lang: "en", door: "neutral", group: "Cancelling a subscription", path: "/questions/how-to-cancel-bible-shorts-subscription/",
    title: "How to cancel a Bible Shorts subscription · Peace Be Still",
    description: "Cancel a Bible Shorts subscription on iPhone or Android using Apple's and Google's own steps, plus refund links. Deleting the app does not cancel it.",
    h1: "How to cancel a Bible Shorts subscription on iPhone or Android",
    indexLabel: "How to cancel a Bible Shorts subscription",
    indexNote: "Apple and Google Play steps to stop a Bible Shorts renewal, plus refunds.",
    definition: "To cancel a Bible Shorts subscription, cancel it where you subscribed: in iPhone Settings under Subscriptions if you paid through the App Store, or in the Google Play app if you paid on Android. Deleting the app does not cancel the subscription. Once cancelled, it stops renewing at the end of the period you already paid for.",
    quick: "iPhone: Settings › your name › Subscriptions › Bible Shorts › Cancel Subscription. Android: Google Play › profile icon › Payments & subscriptions › Subscriptions › Bible Shorts › Cancel subscription.",
    bestFor: "anyone who subscribed to a Bible Shorts app and wants to stop the next weekly, monthly or yearly charge.",
    sections: [
      ["How do I cancel Bible Shorts on an iPhone or iPad?", `<p>These are Apple's own steps (Apple Support, “Cancel a subscription from Apple”):</p>
<ol>
<li>Open the Settings app and tap your name.</li>
<li>Tap Subscriptions.</li>
<li>Tap the Bible Shorts subscription (note that more than one app uses the name “Bible Shorts”, so check the app icon and name).</li>
<li>Tap Cancel Subscription. You may need to scroll down to see it.</li>
<li>If there is no Cancel button, or you see an expiration message in red text, the subscription is already cancelled.</li>
</ol>`],
      ["How do I cancel Bible Shorts on Android?", `<p>These are Google's own steps (Google Play Help, “Cancel, pause, or change a subscription on Google Play”):</p>
<ol>
<li>Open the Google Play Store app on your Android phone.</li>
<li>Tap your profile icon, then Payments &amp; subscriptions, then Subscriptions.</li>
<li>Select the Bible Shorts subscription you want to cancel.</li>
<li>Tap Cancel subscription and follow the prompts.</li>
</ol>
<p>Google notes that uninstalling an app does not cancel your subscription.</p>`],
      ["Which Bible Shorts app am I billed for?", `<p>Four separate apps from four different makers use the name “Bible Shorts” on the US App Store and Google Play (checked 30 Nov 2026): Bible Shorts: Watch &amp; Study on iOS (Beijing Parabola Technology Co., Ltd.), Bible Shorts: Watch &amp; Study on Android (Peak APPSTD), Bible Shorts: Animated Stories on iOS (Joseph Citrola) and Bible Shorts on Android (Social Media Apps &amp; Games GmbH). All store-billed subscriptions are cancelled in iPhone Settings or Google Play using the steps above. See our <a href="/compare/peace-be-still-vs-bible-shorts/">side-by-side guide to all four Bible Shorts apps</a>.</p>
<p class="muted">Bible Shorts and every other app name here belong to their owners; Peace Be Still has no link with them.</p>`],
      ["What if I am in an intro week or free trial?", `<p>Cancel at least 24 hours before the introductory week or trial ends, as Apple advises, so it does not renew at the full weekly or yearly rate. On iPhone and Android, you can normally keep using what you paid for until the end of the current period.</p>`],
      ["Can I ask for a refund?", `<p>Cancelling stops future renewals; it does not refund a charge already made. For an App Store charge, sign in at <a rel="nofollow noopener" href="https://reportaproblem.apple.com/">reportaproblem.apple.com</a>, choose “Request a refund” and select the purchase; Apple decides each request. For a Google Play charge, use Google Play's refund request process.</p>`],
      ["Looking for a Bible app with a free version that stays free?", `<p>Peace Be Still, {{stores.tag}}, has no trial and no weekly plan. Its free version stays free for good: the whole King James Bible to read, nearly every chapter read aloud, today's story, one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day), a morning word, basic 7-day plans, a journal, and your first sleep night then one a week. If you ever choose the paid plan, it is $7.99 a month or $39.99 a year, with the price shown before you tap and a cancel link on the paid screen.</p>`],
    ],
    faq: [
      ["Does deleting the Bible Shorts app cancel my subscription?", "No. Apple or Google Play bills the subscription, so it keeps renewing until you cancel it in iPhone Settings or Google Play."],
      ["Why can't I find Bible Shorts under Subscriptions?", "Check that you are signed in to the same Apple ID or Google account you used when you subscribed. If you subscribed on a website rather than in the App Store or Google Play, cancel it on that website. On iPhone, no Cancel button means it is already cancelled."],
      ["When should I cancel a weekly or intro offer?", "At least 24 hours before the current week or trial ends, as Apple advises, so the next weekly charge does not go through."],
      ["Is Peace Be Still affiliated with Bible Shorts?", "No. Bible Shorts and every other app name here belong to their owners; Peace Be Still has no link with them."],
    ],
    sources: [
      APPLE_CANCEL,
      PLAY_CANCEL,
      APPLE_REFUND,
      PLAY_REFUND,
      ["Bible Shorts: Watch & Study (iOS): App Store listing (US), checked 30 Nov 2026", "https://apps.apple.com/us/app/bible-shorts-watch-study/id6795921981", "nofollow"],
    ],
    notAffiliated: "Bible Shorts, Beijing Parabola Technology Co., Ltd., Peak APPSTD, Joseph Citrola, Social Media Apps & Games GmbH",
    related: ["/compare/peace-be-still-vs-bible-shorts/", "/questions/how-to-cancel-bible-app-subscription/", "/free-bible-chat/", "/questions/short-bible-stories/"],
  },
  {
    ...DES, lang: es, door: "faith", group: "Historias de la Biblia", path: "/es/preguntas/historias-de-la-biblia/",
    videos: [
      { id: "mr-core-001-peace-be-still", posterId: "mr-core-001-peace-be-still", title: "Calla, enmudece", passageRef: "Marcos 4:35–41 · RV1909", durationIso: "PT54S", description: "Historia bíblica animada de Jesús calmando la tempestad con Marcos 4:39 (Reina-Valera 1909)." },
      { id: "mr-core-002-red-sea", posterId: "mr-core-002-red-sea", title: "Moisés y el mar Rojo", passageRef: "Éxodo 14:5–31 · RV1909", durationIso: "PT53S", description: "Historia bíblica animada de Moisés y el mar Rojo con Éxodo 14 (Reina-Valera 1909)." },
      { id: "mr-core-005-david-goliath", posterId: "mr-core-005-david-goliath", title: "David y Goliath", passageRef: "1 Samuel 17:4–50 · RV1909", durationIso: "PT54S", description: "Historia bíblica animada de David y Goliath con 1 Samuel 17 (Reina-Valera 1909)." },
    ],
    title: "Historias de la Biblia: 10 relatos cortos · Peace Be Still",
    description: "Diez historias de la Biblia cortas para leer o escuchar hoy, con sus capítulos y versículos de la Reina-Valera 1909 palabra por palabra.",
    h1: "Historias de la Biblia: 10 relatos cortos para leer o escuchar hoy",
    indexLabel: "Historias de la Biblia",
    indexNote: "Diez relatos bíblicos con su pasaje en Reina-Valera 1909 y tiempo de lectura.",
    definition: "Las historias de la Biblia son relatos reales de las Escrituras sobre personas comunes delante de Dios: el temor en la tormenta, el perdón entre hermanos, el cansancio de Elías y el regreso del hijo pródigo. Leer una historia completa directamente en la Biblia toma solo unos minutos y deja el mensaje claro, sin adornos.",
    quick: "Empieza con Jesús calmando la tempestad (Marcos 4:35-41) o el hijo pródigo (Lucas 15:11-32). Cada relato se lee en voz alta en unos cinco minutos en la Reina-Valera 1909.",
    bestFor: "quien busca historias de la Biblia en español, fieles al texto y listas para leer o escuchar en pocos minutos.",
    sections: [
      ["¿Cuáles son diez historias de la Biblia buenas para leer hoy?", `<p>Cada historia incluye su pasaje exacto para que puedas leerla completa:</p>
<table class="t"><thead><tr><th>Historia</th><th>Pasaje</th><th>De qué trata</th></tr></thead><tbody>
<tr><td>Jesús calma la tempestad</td><td>Marcos 4:35-41</td><td>Paz en medio del miedo</td></tr>
<tr><td>El hijo pródigo</td><td>Lucas 15:11-32</td><td>Un padre que sale corriendo a recibir al que vuelve</td></tr>
<tr><td>Rut y Noemí</td><td>Rut 1:1-22</td><td>Fidelidad después de la pérdida</td></tr>
<tr><td>Elías bajo el enebro</td><td>1 Reyes 19:1-15</td><td>Cansancio, descanso y la voz apacible de Dios</td></tr>
<tr><td>Daniel en el foso de los leones</td><td>Daniel 6:10-23</td><td>Oración constante en medio de la prueba</td></tr>
<tr><td>José perdona a sus hermanos</td><td>Génesis 45:1-15</td><td>Sanar una herida familiar con perdón</td></tr>
<tr><td>La mujer junto al pozo</td><td>Juan 4:5-30</td><td>Ser conocida por completo y recibida con gracia</td></tr>
<tr><td>El buen samaritano</td><td>Lucas 10:25-37</td><td>Misericordia práctica con el prójimo</td></tr>
<tr><td>Agar en el desierto</td><td>Génesis 16:7-14</td><td>El Dios que ve a quien se siente sola</td></tr>
<tr><td>El camino a Emaús</td><td>Lucas 24:13-35</td><td>Esperanza cuando todo parecía perdido</td></tr>
</tbody></table>`],
      ["¿Qué versículo resume la calma en la tormenta?", `<p>En Marcos 4, los discípulos despiertan a Jesús con miedo mientras la barca se llena de agua. Una sola palabra suya trae quietud:</p>
${vEs("MAR 4:39")}
<p>Y cuando alguien se siente cansado y sin fuerzas, el mismo Evangelio guarda esta invitación:</p>
${vEs("MAT 11:28")}`],
      ["¿Cómo escuchar historias bíblicas en español?", `<p>Muchas personas prefieren escuchar una historia corta antes de dormir o camino al trabajo. Conviene elegir relatos que nombren el libro, el capítulo y el versículo, y que citen una traducción conocida palabra por palabra. Aquí citamos la Reina-Valera 1909, que es de dominio público en Estados Unidos.</p>
<p class="muted">Los versículos se citan tal como están en la Reina-Valera 1909, con su ortografía original (“á”, “fué”).</p>`],
      ["Mi Refugio: 60 historias de la Biblia con audio en Peace Be Still", `${MI_REFUGIO_ES}
<p>Dentro de <strong>Mi Refugio</strong> hay <strong>60 historias de la Biblia en español con audio y texto</strong>, acompañadas por la Reina-Valera 1909 palabra por palabra. La versión gratis, que siempre sigue gratis, incluye la Biblia completa para leer, la historia del día, un chat al día de hasta 5 mensajes (de 13 a 17 años: una respuesta de la IA al día), tu primera noche para dormir y después una por semana. El plan pagado ($7.99 al mes o $39.99 al año, sin prueba y sin plan semanal) abre todas las historias anteriores y una sesión para dormir cada noche.</p>`],
    ],
    faq: [
      ["¿Cuáles son las historias más conocidas de la Biblia?", "Entre las más leídas están Jesús calmando la tempestad (Marcos 4:35-41), el hijo pródigo (Lucas 15:11-32), David y Goliat (1 Samuel 17), Daniel en el foso de los leones (Daniel 6) y Rut y Noemí (Rut 1)."],
      ["¿Qué historias de la Biblia son buenas para antes de dormir?", "Las que terminan en paz y confianza: Jesús calmando la tempestad (Marcos 4:35-41), la oveja perdida (Lucas 15:1-7), Samuel escuchando su nombre de noche (1 Samuel 3:1-10) y el camino a Emaús (Lucas 24:13-35)."],
      ["¿Hay una app con historias de la Biblia en español y audio?", "Sí. Mi Refugio dentro de Peace Be Still, {{stores.short}}, tiene 60 historias bíblicas en español con audio y texto, con la Reina-Valera 1909 palabra por palabra, sin anuncios y sin prueba gratuita."],
    ],
    sources: [RV_SRC, rv("Marcos 4:39", "Marcos 4:39 (RVES), Bible Gateway"), rv("Mateo 11:28", "Mateo 11:28 (RVES), Bible Gateway")],
    related: ["/es/chat-biblico-gratis/", "/es/preguntas/salmos-para-dormir/", "/es/preguntas/oracion-para-dormir/", "/es/preguntas/devocional-diario/"],
  },
  {
    ...D, lang: "en", door: "faith", group: "Bible stories", path: "/questions/short-bible-stories/",
    videos: [
      { id: "hh-core-001-peace-be-still", posterId: "hh-core-001-peace-be-still", title: "Peace, Be Still", passageRef: "Mark 4:35–41 · KJV", durationIso: "PT55S", description: "Animated 1-minute Bible Story Short of Jesus calming the storm with Mark 4:39 (KJV)." },
      { id: "hh-core-002-red-sea", posterId: "hh-core-002-red-sea", title: "Stand Still and See", passageRef: "Exodus 14:5–31 · KJV", durationIso: "PT54S", description: "Animated 1-minute Bible Story Short of Moses and the parting of the Red Sea (Exodus 14, KJV)." },
      { id: "hh-core-005-david-goliath", posterId: "hh-core-005-david-goliath", title: "David and the Giant", passageRef: "1 Samuel 17:4–50 · KJV", durationIso: "PT50S", description: "Animated 1-minute Bible Story Short of David and Goliath with 1 Samuel 17 (KJV)." },
    ],
    title: "Short Bible stories: 10 in 5 minutes · Peace Be Still",
    description: "Ten short Bible stories you can read or hear in two to five minutes, with exact KJV chapters and verses, plus how to listen free.",
    h1: "Short Bible stories: 10 you can read or hear in five minutes",
    indexLabel: "Short Bible stories",
    indexNote: "Ten brief Bible passages (2 to 5 minutes each) with KJV references.",
    definition: "Short Bible stories are complete moments from scripture that take two to five minutes to read or hear from start to finish: Jesus calming the storm, the lost sheep, Zacchaeus in the sycomore tree, the widow's mite and Elijah's still small voice. Reading one short passage each day keeps scripture close without needing an hour.",
    quick: "Pick one passage under ten verses — Mark 4:35-41 (Jesus calms the storm) or Luke 15:1-7 (the lost sheep) — read it slowly once, and carry one verse with you.",
    bestFor: "busy adults who want a complete Bible story in under five minutes, with exact scripture.",
    sections: [
      ["Which Bible stories take five minutes or less?", `<table class="t"><thead><tr><th>Story</th><th>Passage</th><th>Time aloud</th><th>Theme</th></tr></thead><tbody>
<tr><td>Jesus calms the storm</td><td>Mark 4:35-41</td><td>2 minutes</td><td>Peace in fear</td></tr>
<tr><td>The lost sheep</td><td>Luke 15:1-7</td><td>2 minutes</td><td>God searching for one</td></tr>
<tr><td>Zacchaeus in the tree</td><td>Luke 19:1-10</td><td>2 minutes</td><td>Being noticed and changed</td></tr>
<tr><td>The widow's two mites</td><td>Mark 12:41-44</td><td>1 minute</td><td>Quiet faithfulness</td></tr>
<tr><td>Mary and Martha</td><td>Luke 10:38-42</td><td>2 minutes</td><td>Slowing down to listen</td></tr>
<tr><td>Samuel hears his name</td><td>1 Samuel 3:1-10</td><td>3 minutes</td><td>Listening in the dark</td></tr>
<tr><td>Hagar in the wilderness</td><td>Genesis 16:7-14</td><td>2 minutes</td><td>The God who sees you</td></tr>
<tr><td>Elijah and the still small voice</td><td>1 Kings 19:1-15</td><td>5 minutes</td><td>Rest after burnout</td></tr>
<tr><td>The Ethiopian on the desert road</td><td>Acts 8:26-40</td><td>4 minutes</td><td>An open door to the Word</td></tr>
<tr><td>The good Samaritan</td><td>Luke 10:25-37</td><td>3 minutes</td><td>Mercy in action</td></tr>
</tbody></table>`],
      ["Why does one short story stay with you longer than a skim?", `<p>A short passage lets you pause on the actual words instead of rushing through a chapter. In Mark 4, the whole story turns on one quiet sentence:</p>
${V("MAR 4:39")}
<p>And in Luke 15, Jesus sums up the shepherd's joy in a single verse:</p>
${V("LUK 15:6")}`],
      ["Where can I listen to short Bible stories without a weekly plan?", `<p>Peace Be Still, {{stores.tag}}, gives you today's Bible story to read or hear in the free version, along with the whole King James Bible and nearly every chapter read aloud. Its library holds 60 plain English stories, 80 stories in Hush Harbor told in a Black church voice (20 of them Black favourites), and 60 Spanish stories with audio in Mi Refugio — all text and audio, with the King James or Reina-Valera 1909 passage beside each one. No ads, no trial and no weekly plan; the paid plan ($7.99 a month or $39.99 a year) opens every past story.</p>`],
    ],
    faq: [
      ["What is the shortest complete Bible story to read at night?", "Mark 4:35-41 (Jesus calms the storm) and Luke 15:1-7 (the lost sheep) each take about two minutes to read aloud and end in peace."],
      ["Can I listen to short Bible stories free?", "Yes. Peace Be Still's free version stays free for good and includes today's story to read or hear, plus nearly every chapter of the King James Bible read aloud."],
      ["How does Peace Be Still compare to Bible Shorts?", "Peace Be Still has no trial and no weekly plan ($7.99 a month or $39.99 a year, plus a free version forever), whispered Psalms for sleep, exact KJV text, Hush Harbor and Mi Refugio. See our full Peace Be Still vs Bible Shorts comparison."],
    ],
    sources: [KJV_SRC, bg("Mark 4:35-41", "Mark 4:35-41 (KJV), Bible Gateway"), bg("Luke 15:1-7", "Luke 15:1-7 (KJV), Bible Gateway")],
    related: ["/questions/bible-stories-for-adults/", "/questions/bible-stories-for-sleep/", "/compare/peace-be-still-vs-bible-shorts/", "/questions/bedtime-bible-stories/"],
  },
  {
    ...D, lang: "en", door: "faith", group: "Bible stories", path: "/questions/bible-stories-for-sleep/",
    title: "Bible stories for sleep: calm KJV nights · Peace Be Still",
    description: "Calm Bible sleep stories for adults to listen to at night, with exact KJV verses of rest, dim-screen audio tips and whispered Psalms.",
    h1: "Bible stories for sleep: calm passages to listen to at night",
    indexLabel: "Bible stories for sleep",
    indexNote: "Gentle Bible sleep stories for adults, with KJV verses and sleep-timer tips.",
    definition: "Bible stories for sleep (or Bible sleep stories) are quiet passages from scripture read slowly at bedtime so your eyes can stay closed and your mind can rest on God's Word. The calmest choices for adults are Jesus calming the storm, Elijah resting under the juniper tree, the road to Emmaus, Ruth and Naomi, and the Psalms of rest.",
    quick: "Choose one quiet story read slowly (no battles, no loud music), set a 30-minute sleep timer so it fades out, keep your screen dim, and close on Psalm 4:8.",
    bestFor: "adults who want Bible sleep stories read calmly at night, without bright screens, ads or autoplay.",
    sections: [
      ["Which Bible sleep stories work best for adults?", `<p>Skip loud battles at midnight and choose stories that move from weariness or fear into quiet trust:</p>
<ul>
<li><strong>Jesus calms the storm (Mark 4:35-41):</strong> four minutes from wind and waves to ${F("MAR 4:39", "a great calm")}.</li>
<li><strong>Elijah under the juniper tree (1 Kings 19:1-15):</strong> an exhausted prophet is given sleep, bread and water before God speaks in a still small voice.</li>
<li><strong>The road to Emmaus (Luke 24:13-35):</strong> two tired disciples walking at evening while Jesus walks beside them.</li>
<li><strong>Samuel at night (1 Samuel 3:1-10):</strong> a quiet house, a lamp still burning, and a gentle call in the dark.</li>
<li><strong>Ruth and Naomi (Ruth 1-2):</strong> loyalty, harvest fields and quiet provision after grief.</li>
</ul>
${V("PSA 4:8")}`],
      ["How do I set up Bible sleep stories so nothing wakes me up?", `<ol>
<li><strong>Turn off autoplay.</strong> A bright ad or a loud next video twenty minutes in undoes the whole evening.</li>
<li><strong>Dim or lock the screen.</strong> Audio keeps playing while the room stays dark.</li>
<li><strong>Use a sleep timer.</strong> Fifteen to thirty minutes with a gentle fade-out lets you drift off naturally.</li>
<li><strong>Stick with one familiar voice and passage.</strong> Repetition tells your body the day is done.</li>
</ol>
<p class="muted">Listening to scripture at night is a peaceful faith habit, not medical treatment; it does not guarantee sleep. If poor sleep lasts for weeks, talk with a doctor.</p>`],
      ["How does Peace Be Still handle Bible stories and sleep?", `<p>Peace Be Still, {{stores.tag}}, was built for the end of the day. Its <strong>Psalm Nights</strong> journey reads King James Psalms in a whisper on an always-dark screen that dims after fifteen seconds, with a sleep timer that fades out and nothing playing afterwards. Alongside Psalm Nights, you get a daily Bible story to read or hear free (text and audio) and nearly every chapter of the King James Bible read aloud. Your first sleep night is free, then one a week for good; a paid plan ($7.99 a month or $39.99 a year, no trial, no weekly plan) opens a sleep night every night and every past story.</p>`],
    ],
    faq: [
      ["What is the best Bible story to fall asleep to?", "Mark 4:35-41 (Jesus calms the storm) and 1 Kings 19:1-15 (Elijah resting under the juniper tree) are two of the calmest stories for adults at bedtime, paired with Psalm 4:8."],
      ["Are Bible sleep stories better than watching videos in bed?", "For many people, yes: audio lets you close your eyes and keep the room dark, without a bright screen or autoplay waking you back up."],
      ["Does Peace Be Still have ads during sleep audio?", "No. Peace Be Still has no ads on the free or paid version, ever."],
    ],
    sources: [KJV_SRC, bg("Psalm 4:8", "Psalm 4:8 (KJV), Bible Gateway"), bg("Mark 4:35-41", "Mark 4:35-41 (KJV), Bible Gateway")],
    related: ["/questions/bedtime-bible-stories/", "/questions/bible-stories-for-adults/", "/questions/whispered-bible-for-sleep/", "/questions/psalms-for-sleep/"],
  },
  {
    ...D, lang: "en", door: "faith", group: "Bible stories", path: "/questions/christian-short-films/",
    title: "Christian short films: what to watch and check · Peace Be Still",
    description: "How to find faithful Christian short films, three checks for scripture accuracy, and an eyes-closed audio option for quiet nights.",
    h1: "Christian short films: how to pick faithful ones and check scripture",
    indexLabel: "Christian short films",
    indexNote: "How to choose faithful Christian short films and check their scripture.",
    definition: "Christian short films are brief stories — usually three to twenty minutes — told through film to explore faith, forgiveness, prayer or a Bible passage. The best ones stay honest about where scripture ends and drama begins, never putting invented words into the mouth of God or Jesus as if they were Bible verses.",
    quick: "Check three things before sharing any Christian short film: does it name the book, chapter and verse; does it keep scripture separate from dramatised dialogue; and is it free of surprise paywalls or ads.",
    bestFor: "believers looking for short Christian stories to watch, or wanting a quieter eyes-closed alternative at night.",
    sections: [
      ["What makes a Christian short film worth watching?", `<ol>
<li><strong>Clear scripture references.</strong> If a short film retells a Bible story, you should be able to open your Bible to the exact chapter and read the passage yourself.</li>
<li><strong>Honesty about drama vs scripture.</strong> A film may show a quiet scene, but it should never pass invented lines off as the words of God or Jesus.</li>
<li><strong>Respect for the real weight of the story.</strong> Bible stories about grief, courage or forgiveness work best when they stay grounded rather than rushing to an easy slogan.</li>
</ol>
${V("2TI 3:16")}`],
      ["When is audio better than a screen?", `<p>Short films work well in the daytime or with a small group. Late at night, a bright phone screen and an endless feed of clips often keep your mind wired. Many believers switch to audio after dark: listening to a chapter of the Bible, a narrated Bible story or a whispered psalm with the screen dimmed.</p>`],
      ["Where Peace Be Still fits", `<p>Peace Be Still, {{stores.tag}}, is built for quiet nights: Bible reading, audio, and Story Shorts, Bible stories told in about a minute each. The first three are free, plus today's story when it has one. It gives you the whole King James Bible to read, nearly every chapter read aloud for free, daily narrated Bible stories (including Hush Harbor in a Black church voice and Mi Refugio in Spanish) and whispered Psalms for sleep on a dark screen that dims. Every verse is quoted word for word from a stored copy, with no ads, no trial and no weekly plan.</p>`],
    ],
    faq: [
      ["Are short Bible videos always word-for-word scripture?", "No. Many short Bible videos paraphrase or add dramatic dialogue. Always check the book, chapter and verse in a printed or stored Bible."],
      ["Does Peace Be Still have videos?", "Yes. Story Shorts are Bible stories told in about a minute, with King James scripture. The first three are free, plus today's story when it has one. Members can watch them all."],
      ["What is a good Bible passage to read alongside a short faith film?", "Start with the passage the story is drawn from, such as Luke 15:11-32 (the prodigal son) or Mark 4:35-41 (Jesus calming the storm), so you hear scripture in its own words."],
    ],
    sources: [KJV_SRC, bg("2 Timothy 3:16", "2 Timothy 3:16 (KJV), Bible Gateway")],
    related: ["/questions/short-bible-stories/", "/questions/bible-stories-for-adults/", "/questions/bible-stories-for-sleep/", "/compare/peace-be-still-vs-bible-shorts/"],
  },
  {
    ...D, lang: "en", door: "faith", group: "Sleep, prayer and Bible verses", path: "/questions/when-worry-wont-let-you-sleep/",
    title: "When worry won't let you sleep: KJV verses · Peace Be Still",
    description: "What to read and pray at 2 a.m. when worry won't let you sleep: exact KJV verses (1 Peter 5:7, Psalm 4:8, Philippians 4:6-7) and whispered Psalms.",
    h1: "When worry won't let you sleep: KJV verses and a quiet night step",
    indexLabel: "When worry won't let you sleep",
    indexNote: "Exact KJV verses and a quiet, eyes-closed step for 2 a.m. worry.",
    definition: "When worry won't let you sleep, the goal at 2 a.m. is not to solve tomorrow's problem in the dark; it is to hand the care over to God for the night. Scripture meets racing thoughts with plain words: cast your care on him (1 Peter 5:7), bring your requests in prayer (Philippians 4:6-7) and lie down in peace (Psalm 4:8).",
    quick: "Name the one thing keeping you awake in a single sentence to God, read 1 Peter 5:7 and Psalm 4:8 slowly, dim the screen and listen to one whispered psalm with a sleep timer.",
    bestFor: "anyone lying awake with racing thoughts who wants exact KJV scripture and a calm way to put the night down.",
    sections: [
      ["What does the Bible say when worry keeps you awake?", `<p>Three King James passages speak directly to a restless mind at night:</p>
${V("1PE 5:7")}
${V("PHI 4:6-7")}
${V("PSA 4:8")}`],
      ["What can I do right now at 2 a.m.?", `<ol>
<li><strong>Put the worry in one plain sentence.</strong> “Lord, I cannot fix this tonight. I am handing it to you until morning.”</li>
<li><strong>Read one verse twice, slowly.</strong> Do not scroll through twenty tabs; stay with Psalm 4:8 or 1 Peter 5:7.</li>
<li><strong>Close your eyes and listen.</strong> A slow, whispered psalm on a dark screen gives your mind somewhere steady to rest without bright light.</li>
</ol>
<p class="muted">Scripture and prayer are a faith practice, not medical care, and do not guarantee sleep. If worry or poor sleep lasts for weeks, talk with a doctor; if you feel unsafe or are thinking of harming yourself, call or text 988 in the US.</p>`],
      ["Whispered Psalms for restless nights in Peace Be Still", `<p>Peace Be Still, {{stores.tag}}, was made for nights like this. Its <strong>Psalm Nights</strong> journey reads King James Psalms in a soft whisper on an always-dark screen that dims after fifteen seconds, with a sleep timer that fades out and no ads. You can also talk through what is on your heart in Bible chat (one free chat a day of up to 5 messages; ages 13 to 17: one AI answer a day), where every verse is pasted word for word from a stored King James Bible.</p>`],
    ],
    faq: [
      ["What is the best Bible verse when worry won't let you sleep?", `1 Peter 5:7 (${Q("1PE 5:7")}) paired with Psalm 4:8 (${Q("PSA 4:8")}).`],
      ["Should I keep trying to pray until I feel calm?", "No. A short, honest prayer handing the night to God is enough. Then let a whispered psalm or quiet rest take over."],
      ["Does Peace Be Still have a free version for late nights?", "Yes. Your first sleep night is free, then one a week for good, along with the whole King James Bible, nearly every chapter read aloud, today's story and one chat a day."],
    ],
    sources: [KJV_SRC, bg("1 Peter 5:7", "1 Peter 5:7 (KJV), Bible Gateway"), bg("Philippians 4:6-7", "Philippians 4:6-7 (KJV), Bible Gateway"), ["988 Suicide & Crisis Lifeline", "https://988lifeline.org/"]],
    related: ["/questions/bible-verses-for-sleep-and-anxiety/", "/questions/psalms-for-sleep/", "/questions/whispered-bible-for-sleep/", "/questions/when-god-feels-quiet/"],
  },
  {
    ...D, lang: "en", door: "faith", group: "Bible verses and prayers for hard days", path: "/questions/when-god-feels-quiet/",
    title: "When God feels quiet: KJV verses for silence · Peace Be Still",
    description: "What the Bible says when God feels quiet or distant: David's honest psalms, Elijah's still small voice (1 Kings 19:12), Isaiah 41:10 and whispered nights.",
    h1: "When God feels quiet: KJV verses for seasons of silence",
    indexLabel: "When God feels quiet",
    indexNote: "Honest KJV psalms and passages when prayer feels silent.",
    definition: "When God feels quiet, you are standing where David, Elijah and Job all stood. Scripture does not ask you to pretend you feel close when you do not; the Psalms give you honest words to pray in the silence, while reminding you that God's nearness does not depend on your feelings.",
    quick: "Pray Psalm 13 honestly, read 1 Kings 19:11-12 (the still small voice) and Isaiah 41:10, and let a whispered psalm play softly at bedtime without forcing a feeling.",
    bestFor: "believers walking through a dry or quiet season who want honest scripture rather than clichés.",
    sections: [
      ["Does the Bible have prayers for when God feels silent?", `<p>Yes. David began Psalm 13 by asking the exact question many believers are afraid to say out loud:</p>
${V("PSA 13:1-2")}
<p>And when Elijah was exhausted and alone in the wilderness, God was not in the wind, the earthquake or the fire:</p>
${V("1KI 19:12")}
<p>When your feelings are numb, scripture anchors you to God's promise rather than your mood:</p>
${V("ISA 41:10")}`],
      ["How do I pray when I don't feel anything?", `<ol>
<li><strong>Borrow a psalm.</strong> Praying Psalm 13 or Psalm 42 word for word takes the pressure off finding your own words.</li>
<li><strong>Keep it short and true.</strong> “Lord, you feel far tonight, and I am still here.”</li>
<li><strong>Stay in the Word quietly at night.</strong> Listening to a whispered psalm with the screen dark keeps you near scripture even when you are too tired to study.</li>
</ol>`],
      ["A quiet place for dry nights in Peace Be Still", `<p>Peace Be Still, {{stores.tag}}, keeps nights simple: whispered King James Psalms in <strong>Psalm Nights</strong> on an always-dark screen that dims, the whole King James Bible with nearly every chapter read aloud free, and a Bible chat that answers with exact stored KJV verses (one free chat a day of up to 5 messages; ages 13 to 17: one AI answer a day). No ads, no trial and no streak that scolds you.</p>`],
    ],
    faq: [
      ["Is it a sin to feel like God is quiet?", "No. The Psalms are full of faithful believers asking God why he seems far away (Psalm 13:1, Psalm 42:9). Bringing that honesty to God is itself prayer."],
      ["Which Bible story is about God speaking quietly?", "Elijah on Mount Horeb in 1 Kings 19:1-15, where God meets an exhausted prophet not in wind or fire, but in a still small voice (1 Kings 19:12)."],
      ["What verse helps when God feels distant?", `Isaiah 41:10 (${Q("ISA 41:10")}) and Psalm 13:5-6 remind you that God's mercy holds even when your feelings are quiet.`],
    ],
    sources: [KJV_SRC, bg("Psalm 13", "Psalm 13 (KJV), Bible Gateway"), bg("1 Kings 19:12", "1 Kings 19:12 (KJV), Bible Gateway"), bg("Isaiah 41:10", "Isaiah 41:10 (KJV), Bible Gateway")],
    related: ["/questions/when-worry-wont-let-you-sleep/", "/questions/feeling-invisible-bible-verses/", "/questions/whispered-bible-for-sleep/", "/questions/bible-stories-for-adults/"],
  },
  {
    ...D, lang: "en", door: "faith", group: "Bible verses and prayers for hard days", path: "/questions/feeling-invisible-bible-verses/",
    title: "Feeling invisible: KJV verses that God sees · Peace Be Still",
    description: "KJV Bible verses for feeling invisible or overlooked: Hagar's Genesis 16:13, Psalm 139:1-3 and Luke 12:7, plus a quiet whispered night practice.",
    h1: "Feeling invisible? KJV Bible verses about the God who sees you",
    indexLabel: "Feeling invisible: Bible verses",
    indexNote: "Hagar (Genesis 16:13), Psalm 139 and Luke 12:7 in KJV, for lonely nights.",
    definition: "When you feel invisible, overlooked or forgotten by people, scripture tells the story of Hagar — a mistreated woman alone in the wilderness — who gave God a name no one else in the Bible used: “Thou God seest me” (Genesis 16:13). From Genesis to the Gospels, the Bible says God knows your name, your tears and your ordinary days.",
    quick: "Read Genesis 16:13, Psalm 139:1-3 and Luke 12:7 word for word in the King James Version, and end the night with a whispered psalm or Hagar's story read aloud.",
    bestFor: "anyone feeling unseen, lonely or overlooked who wants exact scripture to hold onto tonight.",
    sections: [
      ["What Bible verses speak to feeling invisible?", `<p>Alone by a spring in the desert, Hagar met the Lord and named him the God who sees:</p>
${V("GEN 16:13")}
<p>David wrote that nothing about your sitting down, your rising up or your unspoken thoughts is hidden from God:</p>
${V("PSA 139:1-3")}
<p>And Jesus spoke plainly about how closely the Father pays attention to you:</p>
${V("LUK 12:7")}`],
      ["Why Hagar's story matters when nobody notices you", `<p>Hagar was not a king or a prophet. She was a runaway Egyptian servant carrying a child in the desert, and God came looking for her by name. In the Black church tradition, Hagar's story has been treasured for generations as proof that the people the world overlooks are never invisible to God.</p>`],
      ["Hear Hagar's story and whispered Psalms in Peace Be Still", `<p>Peace Be Still, {{stores.tag}}, tells Hagar's story in <strong>Hush Harbor · Black Bible Chat &amp; Stories</strong> (80 Bible stories told in a Black church voice, 20 of them Black favourites, text and audio) alongside <strong>Psalm Nights</strong>, where King James Psalms are whispered on an always-dark screen that dims at bedtime. The free version stays free for good: the whole King James Bible, nearly every chapter read aloud, today's story, one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day) and your first sleep night then one a week.</p>`],
    ],
    faq: [
      ["Where does the Bible say 'Thou God seest me'?", "Genesis 16:13 (KJV), spoken by Hagar in the wilderness after the Lord met her by a fountain of water."],
      ["What Psalm is best when you feel unseen or alone?", `Psalm 139:1-3 (${Q("PSA 139:1-3")}) is one of the clearest passages on being fully known and seen by God.`],
      ["Does Peace Be Still include Hagar's story?", "Yes. Hagar is one of the 20 Black favourites inside Hush Harbor · Black Bible Chat & Stories (80 stories total, text and audio), with the exact King James passage beside it."],
    ],
    sources: [KJV_SRC, bg("Genesis 16:13", "Genesis 16:13 (KJV), Bible Gateway"), bg("Psalm 139:1-3", "Psalm 139:1-3 (KJV), Bible Gateway"), bg("Luke 12:7", "Luke 12:7 (KJV), Bible Gateway")],
    related: ["/questions/when-god-feels-quiet/", "/questions/when-worry-wont-let-you-sleep/", "/black-bible-chat/", "/questions/bible-stories-for-adults/"],
  },
];
