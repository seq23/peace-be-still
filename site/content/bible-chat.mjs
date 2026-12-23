// The Bible Chat pages (panel 22 Dec 2026): the one cancel page, what it shares with the promo-code and free
// Bible chat pages, and the Spanish cancel page, which is built as a draft until a native reader passes it.
// Cancel steps come first; every price is beside its source and date; nothing promises a refund.
// The sign-up blocks are the empty <!-- signup --> markers: apply-cta.mjs fills them (parts.mjs signupHtml).
import { claimText, facts } from "./parts.mjs";

export const BC_READ = "22 Dec 2026";
const N = facts().free, PAID = facts().paid, { monthly, yearly } = facts();
export const BIBLE_CHAT = "https://apps.apple.com/us/app/bible-chat-daily-devotional/id6448849666";
const BC_SITE = "https://thebiblechat.com/";
const BC_TERMS = "https://thebiblechat.com/terms-and-conditions/";
const BC_PRIVACY = "https://thebiblechat.com/privacy-policy/";
const APPLE_CANCEL = "https://support.apple.com/en-us/118428";
const PLAY_CANCEL = "https://support.google.com/googleplay/answer/7018481";
const APPLE_REFUND = "https://reportaproblem.apple.com/";
const PLAY_REFUND = "https://support.google.com/googleplay/answer/2479637";
const out = (u, t) => `<a rel="nofollow noopener" href="${u}">${t}</a>`;
const listing = (t) => `<a class="src" rel="nofollow noopener" href="${BIBLE_CHAT}">${t}</a>`;

export const signup = (kind) => `<!-- signup:start ${kind} --><!-- signup:end -->`;

export const CARE = "Chat answers are AI, not a pastor, therapist or doctor. If you are thinking about harming yourself, call or text 988 (US).";
export const DISCLOSE = "We make Peace Be Still, so weigh our pick accordingly. We are not affiliated with Bible Chat or Book Vitals Inc.; names only identify the apps.";
export const legal = () => `<p class="fine">${DISCLOSE} ${CARE}</p>`;

export const freeChat = () => `<p><strong>Up to ${N} free Bible chat messages every day. That is up to ${N * 30} in a 30-day month. No trial. No ads.</strong></p>
<p class="fine">One chat a day. Ages 13 to 17: one AI answer a day. Free chat is shared, so on a very busy day it can run out until tomorrow. It goes to a free AI service that may keep and use what you type, so leave out names.</p>`;

// Screenshots of version 1.0.3, resized from the store set and never retouched.
const shot = (file, alt, caption, first = false, h = 533) => `<figure class="shot"><img src="/media/${file}.webp" width="300" height="${h}" alt="${alt}"${first ? "" : ' loading="lazy"'}><figcaption>${caption}</figcaption></figure>`;
export const SHOTS = {
  chat: (first, caption) => shot("app-screen-chat", `The Peace Be Still chat screen: an answer with its Bible verse, marked AI, not a pastor or a person, and 4 of ${N} messages left today`, caption || "Your free chat, with the verse shown and your messages counted.", first),
  story: (first, caption) => shot("app-screen-story", "A Peace Be Still story screen, In the Beginning, with its painting and the line that says it was retold with AI help", caption || "Today&rsquo;s story, free, with Black faces in the paintings.", first),
  stories: (first, caption) => shot("app-screen-stories", "The list of Hush Harbor stories in Peace Be Still", caption || "Hush Harbor stories. Today&rsquo;s is free; a plan opens the rest.", first),
};

export const painting = (id, alt, caption) => `<figure class="painting"><img src="/api/story-art/${id}.webp" width="1024" height="720" loading="lazy" alt="${alt}"><figcaption>${caption}</figcaption></figure>`;
export const HEM = () => painting("hh-core-010-hem-of-his-garment", "A Hush Harbor painting of a Black woman standing with her hands clasped, facing Jesus, with a crowd behind them", "“If I May Touch But His Clothes” (Mark 5:25-34). A Hush Harbor painting, made with AI.");
export const HAGAR = () => painting("hh-fav-01-hagar", "A Hush Harbor painting of Hagar, a Black woman, in the wilderness", "Hagar, from the Hush Harbor stories. A painting made with AI.");

export const VIDEO = {
  id: "hush-harbor-peace-be-still", title: "Peace, Be Still", inBody: true, durationIso: "PT50S",
  description: "A Hush Harbor video of Mark 4:35-41, King James, made with AI.",
  src: "/media/hush-harbor-peace-be-still.mp4", poster: "/media/hush-harbor-peace-be-still.webp",
};
// Nothing loads until she taps (preload="none"); no autoplay, no loop.
const VIDEO_WORDS = {
  lead: "Watch Bible stories with Black faces. Your first three Hush Harbor videos are free: Peace, Be Still, Stand Still and See, and Didn&rsquo;t My Lord Deliver Daniel.",
  cap: "Peace, Be Still · Mark 4:35-41, King James. A Hush Harbor video, made with AI. Your first three are free in the app.",
  fine: "About a minute each. Today&rsquo;s story is free too when it has a video. A plan opens them all.",
};
export const videoBlock = (words = VIDEO_WORDS) => `<p><strong>${words.lead}</strong></p>
<figure class="hh-video"><video controls preload="none" playsinline width="720" height="1280" poster="${VIDEO.poster}" aria-label="Peace, Be Still, a Hush Harbor video"><source src="${VIDEO.src}" type="video/mp4"></video><figcaption>${words.cap}</figcaption></figure>
<p class="fine">${words.fine}</p>`;
export const VIDEO_H = "Watch a Bible story with Black faces";

export const HUSH = ["See yourself in the story", `<p><strong>Hush Harbor · Black Bible Chat &amp; Stories.</strong> King James scripture, told in a Black church voice, with Black faces in the paintings.</p>
<blockquote><p>“He could have let her slip away healed and nameless. But he called her daughter.”</p><p class="fine">From the Hush Harbor story “If I May Touch But His Clothes”.</p></blockquote>
${HEM()}
<p>Today&rsquo;s story is free every day. A plan opens every past story. <a href="/black-bible-chat/">About Hush Harbor</a>.</p>`];

export const PRICE_LINE = `<p class="price-line"><strong>$4.99 a week is about $259 a year. Peace Be Still is ${yearly} for the whole year.</strong></p>
<p class="fine">Bible Chat also lists yearly plans at $39.99 and $59.99. US App Store prices, read ${BC_READ} (${listing("Bible Chat&rsquo;s App Store listing")}).</p>`;

const row = (label, theirs, ours) => `<tr><th scope="row">${label}</th><td data-app="Bible Chat">${theirs}</td><td data-app="Peace Be Still">${ours}</td></tr>`;
export const comparison = () => `${PRICE_LINE}
<table class="t cmp"><thead><tr><td></td><th scope="col">Bible Chat</th><th scope="col">Peace Be Still</th></tr></thead><tbody>
${row("Weekly", "$4.99 after its trial, about $259 over a year. Its list also shows $2.99 to $6.99.", "None")}
${row("Monthly", "Listed from $4.99 to $19.99", monthly)}
${row("Yearly", "$39.99 and $59.99", yearly)}
${row("Free trial that turns into a plan", "7 days", "None. Free stays free")}
${row("Free chat", `“A limited number of AI conversations” (${out(BC_SITE, "its site")}); we found no number there`, `Up to ${N} messages a day (ages 13 to 17: one AI answer a day)`)}
${row("Paid chat", "See its listing", claimText("en"))}
${row("Black church voice, Black faces", "Not mentioned in its App Store description", "Hush Harbor: a story every day, 80 paintings, 10 videos (first three free)")}
</tbody></table>`;

// The free page answers "what is free", so it gets its own short comparison rather than the cancel page's table.
export const freeCompare = () => `<p><strong>${out(BC_SITE, "Bible Chat&rsquo;s site")} promises &ldquo;A limited number of AI conversations&rdquo; and we found no number there (read ${BC_READ}). Our free version states one: up to ${N} messages a day (ages 13 to 17: one AI answer a day).</strong></p>
<ul>
<li><strong>Trial.</strong> ${listing("Bible Chat&rsquo;s listing")} offers 7 days, then $4.99 a week. We run no trial: the free version simply stays free.</li>
<li><strong>Over a year.</strong> That weekly plan adds up to about $259. Our yearly plan is ${yearly}, and Bible Chat also lists yearly plans at $39.99 and $59.99 (US App Store).</li>
<li><strong>Voice.</strong> Its App Store description does not mention a Black church voice. Ours has Hush Harbor: a story every day and 10 videos, the first three free.</li>
</ul>`;

// The cancel page's own middle: written for someone who is leaving, not for someone shopping for free chat.
const CANCEL_VIDEO = {
  lead: "Cancelling does not have to mean doing without. Peace Be Still plays three Hush Harbor videos at no charge (Black church voice, Black faces): Peace, Be Still, then Stand Still and See, then Didn&rsquo;t My Lord Deliver Daniel.",
  cap: "Press play on one of them now: the storm on the lake, from Mark 4 in the King James. This video was made with AI.",
  fine: "Each runs close to a minute. When the story of the day has a video, you can watch that at $0 as well; the full set comes with a plan.",
};
const CANCEL_HUSH = `<p>If what you wanted was a voice that sounds like home, try <a href="/black-bible-chat/">Hush Harbor · Black Bible Chat &amp; Stories</a>. You ask in your own words and get an AI answer with its King James verse, in a Black church voice. Its stories are read the same way, with Black faces in the paintings.</p>
${HEM()}
<p>One story opens each day without paying, and a paid plan unlocks the ones you missed.</p>`;
const CANCEL_CHAT = `<p><strong>You can keep asking after you cancel. Peace Be Still answers up to ${N} messages a day (ages 13 to 17: one AI answer a day) for $0. For an adult that is as many as ${N * 30} over 30 days, with no trial to remember and no ads.</strong></p>
<p class="fine">Those sit in one chat each day. Everyone draws on the same free supply, so a heavy day can use it up before tomorrow. Your words go to a free AI service that may keep and use them, so do not type anyone&rsquo;s name.</p>`;

const D = { published: "2026-11-18", updated: "2026-12-22", publishedText: "18 Nov 2026", updatedText: BC_READ };

export const CANCEL_PATH = "/questions/how-to-cancel-bible-chat-subscription/";
export const CANCEL_PAGE = {
  ...D, lang: "en", door: "neutral", group: "Cancelling a subscription", path: CANCEL_PATH, plainTitle: true,
  title: "How to Cancel Bible Chat (iPhone, Android) + Refund Steps",
  description: "Stop the next Bible Chat charge in about a minute: exact iPhone and Android steps, how to ask for a refund, and a free Bible chat with no trial.",
  h1: "How to cancel Bible Chat on iPhone or Android",
  indexLabel: "How to cancel Bible Chat",
  indexNote: "iPhone and Android steps, the free trial, refunds and charges after you cancelled.",
  definition: "<strong>Cancel where you paid. Deleting the app does not stop the charge.</strong>",
  videos: [VIDEO],
  notAffiliated: "Bible Chat (Book Vitals Inc.)",
  sections: [
    ["Cancel Bible Chat on iPhone or iPad", `<p class="fine">${out(APPLE_CANCEL, "Apple&rsquo;s own steps")}, read ${BC_READ}:</p>
<ol>
<li>In Settings, tap your name.</li>
<li>Tap Subscriptions.</li>
<li>Tap the Bible Chat subscription.</li>
<li>Tap Cancel Subscription. You might need to scroll down to find it.</li>
</ol>
<p>No Cancel button, or an expiration message in red text? It is already cancelled.</p>`],
    ["Cancel Bible Chat on Android", `<p class="fine">${out(PLAY_CANCEL, "Google Play&rsquo;s own steps")}, read ${BC_READ}:</p>
<ol>
<li>On your Android device, go to subscriptions in Google Play.</li>
<li>Select the Bible Chat subscription.</li>
<li>Tap Cancel subscription.</li>
<li>Follow the instructions.</li>
</ol>`],
    ["Paid by card on the web?", `<p>${out(BC_TERMS, "Bible Chat&rsquo;s terms")} say that when you pay through Stripe, you cancel from its app. If that fails, write to support@thebiblechat.com.</p>
<p><a class="jump" href="#signup-top">Looking for a free Bible chat with no trial? Ours is below.</a></p>`],
    ["Just charged? How to ask for a refund", `<p><strong>Cancelling stops the next charge. It does not refund the last one. Apple or Google decides.</strong></p>
<ul>
<li>Paid through Apple: sign in at ${out(APPLE_REFUND, "reportaproblem.apple.com")} and ask for a refund for the charge.</li>
<li>Paid through Google Play: follow ${out(PLAY_REFUND, "Google Play&rsquo;s refund policies")}.</li>
<li>Paid by card on the web: write to support@thebiblechat.com. Its terms say fees are otherwise non-refundable, unless the law says different.</li>
</ul>`],
    [null, `<section class="qa">${signup("top")}
${SHOTS.chat(true, `The chat you would move to: every answer shows its verse, and it counts down what is left of your ${N}.`)}
</section>`],
    ["Three videos to watch before you pay anyone", videoBlock(CANCEL_VIDEO)],
    ["Want it in a Black church voice?", CANCEL_HUSH],
    ["Something for the night you cancel", SHOTS.story(false, "A story to end the day on, retold with AI help. The one for today costs nothing.")],
    ["What you pay: Bible Chat and Peace Be Still", comparison()],
    ["Still want to talk it through? Ask here at no charge", CANCEL_CHAT],
    [null, `<section class="qa">${signup("middle")}
${SHOTS.stories(false, "The Hush Harbor shelf you would open: a new one is unlocked each day.")}
</section>`],
    ["Cancel a Bible Chat free trial", `<p>${listing("Bible Chat&rsquo;s listing")} states a free 7-day trial, then a weekly plan at $4.99 (read ${BC_READ}). Its ${out(BC_TERMS, "terms")} say you are billed unless you cancel at least 24 hours before the trial ends. Use the iPhone or Android steps above.</p>`],
    ["Cancel Bible Chat Premium or membership", `<p>Premium and membership are the same thing here: a subscription. Cancel it with the steps above, in the store where you paid. You can normally keep using what you paid for until that period ends.</p>`],
    ["Why is Bible Chat still charging me?", `<ul>
<li><strong>The app was deleted, not cancelled.</strong> Deleting it does not stop the subscription.</li>
<li><strong>It is on another account.</strong> Check every Apple Account or Google account you use.</li>
<li><strong>You paid on the web.</strong> That charge is not in your phone&rsquo;s subscription list.</li>
<li><strong>It renewed before you cancelled.</strong> ${out(BC_TERMS, "Its terms")} ask for at least 24 hours before the renewal.</li>
</ul>`],
    ["Delete your Bible Chat account", `<p>Cancel the subscription first: deleting an account or the app is not the same as cancelling. To have your data deleted, ${out(BC_PRIVACY, "Bible Chat&rsquo;s privacy policy")} says you can ask it to delete your personal information. Write to support@thebiblechat.com.</p>`],
    [null, `${signup("end")}
${legal()}`],
  ],
  faq: [
    ["Does deleting Bible Chat cancel my subscription?", "No. Deleting the app does not stop the charge. Cancel it in your iPhone&rsquo;s Settings or in Google Play, wherever you paid."],
    ["Can I get a refund from Bible Chat?", "You can ask, at the store that charged you. Cancelling does not refund the last charge. Apple or Google decides."],
    ["How do I cancel the Bible Chat free trial?", "Cancel it in the store where you started it, at least 24 hours before it ends."],
    ["Is there a free Bible chat with no trial?", `Peace Be Still, {{stores.short}}, has one: up to ${N} messages a day (ages 13 to 17: one AI answer a day), no trial and no ads.`],
  ],
  sources: [
    [`Bible Chat: Daily Devotional: App Store listing (US), read ${BC_READ}`, BIBLE_CHAT],
    [`Bible Chat: its site, read ${BC_READ}`, BC_SITE, "nofollow"],
    [`Bible Chat: terms and conditions, read ${BC_READ}`, BC_TERMS, "nofollow"],
    ["Apple Support: Cancel a subscription from Apple", APPLE_CANCEL],
    ["Google Play Help: Cancel, pause, or change a subscription", PLAY_CANCEL],
    ["Google Play Help: refund policies", PLAY_REFUND],
  ],
  relatedTitle: "Keep reading",
  related: ["/bible-chat-promo-code/", "/free-bible-chat/", "/compare/peace-be-still-vs-bible-chat/", "/bible-chat-alternative/"],
};

// The Spanish cancel page (panel: published once a native reader passes it, then this object moves into
// questions.mjs PAGES). Built to site/drafts/ only. Steps: Apple's es-MX and Google's es-419 help pages.
const APPLE_ES = "https://support.apple.com/es-mx/118428";
const PLAY_ES = "https://support.google.com/googleplay/answer/7018481?hl=es-419";
const esListing = `<a class="src" rel="nofollow noopener" href="${BIBLE_CHAT}">la ficha de Bible Chat en la App Store</a>`;
export const ES_CANCEL_DRAFT = {
  published: "2026-12-22", updated: "2026-12-22", publishedText: "22 dic 2026", updatedText: "22 dic 2026",
  lang: "es", door: "neutral", group: "Cancelar una suscripci\u00f3n", path: "/es/preguntas/como-cancelar-bible-chat/", plainTitle: true,
  title: "Cómo cancelar Bible Chat (iPhone, Android) y el reembolso",
  description: "Detén el próximo cobro de Bible Chat en un minuto: pasos en iPhone y Android, cómo pedir un reembolso y un chat bíblico gratis sin prueba.",
  h1: "Cómo cancelar Bible Chat en iPhone o Android",
  indexLabel: "Cómo cancelar Bible Chat",
  definition: "<strong>Cancela donde pagaste. Borrar la app no detiene el cobro.</strong>",
  notAffiliated: "Bible Chat (Book Vitals Inc.)",
  sections: [
    ["Cancelar Bible Chat en iPhone o iPad", `<p class="fine">${out(APPLE_ES, "Los pasos de Apple")}, leídos el 22 dic 2026:</p>
<ol>
<li>En Configuración, toca tu nombre.</li>
<li>Toca Suscripciones.</li>
<li>Toca la suscripción de Bible Chat.</li>
<li>Toca Cancelar suscripción. Es posible que debas desplazarte hacia abajo para ver el botón.</li>
</ol>
<p>¿No hay botón Cancelar, o ves un mensaje de vencimiento en texto rojo? Ya está cancelada.</p>`],
    ["Cancelar Bible Chat en Android", `<p class="fine">${out(PLAY_ES, "Los pasos de Google Play")}, leídos el 22 dic 2026:</p>
<ol>
<li>En tu dispositivo Android, ve a tus suscripciones en Google Play.</li>
<li>Selecciona la suscripción de Bible Chat.</li>
<li>Presiona Cancelar suscripción.</li>
<li>Sigue las instrucciones.</li>
</ol>`],
    ["¿Pagaste con tarjeta en la web?", `<p>${out(BC_TERMS, "Los términos de Bible Chat")} (en inglés) dicen que si pagaste con Stripe, cancelas desde su app. Si no funciona, escribe a support@thebiblechat.com.</p>`],
    ["¿Te acaban de cobrar? Cómo pedir un reembolso", `<p><strong>Cancelar detiene el próximo cobro. No devuelve el último. Apple o Google deciden.</strong></p>
<ul>
<li>Si pagaste por Apple: entra en ${out(APPLE_REFUND, "reportaproblem.apple.com")} y pide el reembolso de ese cobro.</li>
<li>Si pagaste por Google Play: sigue ${out(PLAY_REFUND + "?hl=es-419", "las políticas de reembolso de Google Play")}.</li>
<li>Si pagaste con tarjeta en la web: escribe a support@thebiblechat.com. Sus términos dicen que, por lo demás, los pagos no se reembolsan, salvo que la ley diga otra cosa.</li>
</ul>`],
    [null, `<section class="qa">${signup("top")}
${shot("app-screen-es-chat", "La pantalla del chat de Peace Be Still en español: una respuesta con su versículo de la Reina-Valera 1909, marcada IA, no es un pastor ni una persona", "Tu chat gratis, con el versículo a la vista.", true, 650)}
</section>`],
    ["Lo que pagas: Bible Chat y Peace Be Still", `<p class="price-line"><strong>$4.99 a la semana son unos $259 al año. Peace Be Still cuesta ${yearly} por todo el año.</strong></p>
<p class="fine">Bible Chat también lista planes anuales de $39.99 y $59.99. Precios de la App Store de EE. UU., leídos el 22 dic 2026 (${esListing}).</p>
<table class="t cmp"><thead><tr><td></td><th scope="col">Bible Chat</th><th scope="col">Peace Be Still</th></tr></thead><tbody>
${row("Semanal", "$4.99 después de su prueba. Su lista también muestra de $2.99 a $6.99.", "No hay")}
${row("Mensual", "De $4.99 a $19.99", monthly)}
${row("Anual", "$39.99 y $59.99", yearly)}
${row("Prueba gratis que se vuelve plan", "7 días", "No hay. Lo gratis sigue gratis")}
${row("Chat gratis", `Su sitio habla de un número limitado de conversaciones con IA; no hallamos la cifra`, `Hasta ${N} mensajes al día (de 13 a 17 años: una respuesta de IA)`)}
${row("Chat de pago", "Ver su ficha", claimText("es"))}
</tbody></table>`],
    [`Chat bíblico gratis: hasta ${N} mensajes cada día`, `<p><strong>Hasta ${N} mensajes gratis de chat bíblico cada día. Sin prueba. Sin anuncios.</strong> El chat en español responde con la Reina-Valera 1909.</p>
<p class="fine">Un chat al día. De 13 a 17 años: una respuesta de IA al día. El chat gratis es compartido, así que en un día muy ocupado puede acabarse hasta mañana. Va a un servicio de IA gratuito que puede guardar y usar lo que escribes, así que no pongas nombres.</p>`],
    [null, `<section class="qa">${signup("middle")}
${shot("app-screen-es-story", "Una historia de Peace Be Still en español, La hija de Jairo, con su pintura y el versículo de la Reina-Valera 1909", "La historia de hoy, gratis.", false, 650)}
</section>`],
    ["¿Por qué Bible Chat me sigue cobrando?", `<ul>
<li><strong>Borraste la app, pero no cancelaste.</strong></li>
<li><strong>Está en otra cuenta.</strong> Revisa cada Cuenta de Apple o de Google que uses.</li>
<li><strong>Pagaste en la web.</strong> Ese cobro no aparece en las suscripciones del teléfono.</li>
<li><strong>Se renovó antes de que cancelaras.</strong> ${out(BC_TERMS, "Sus términos")} piden al menos 24 horas antes de la renovación.</li>
</ul>`],
    [null, `${signup("end")}
<p class="fine">Nosotros hacemos Peace Be Still, así que toma nuestra recomendación con eso en mente. No estamos afiliados con Bible Chat ni con Book Vitals Inc.; los nombres solo identifican las apps. Las respuestas del chat son de IA, no de un pastor, terapeuta ni médico. Si estás pensando en hacerte daño, llama o envía un texto al 988 (EE. UU.).</p>`],
  ],
  faq: [
    ["¿Borrar Bible Chat cancela mi suscripción?", "No. Borrar la app no detiene el cobro. Cancélala en la Configuración del iPhone o en Google Play, donde hayas pagado."],
    ["¿Puedo pedir un reembolso de Bible Chat?", "Puedes pedirlo en la tienda que te cobró. Cancelar no devuelve el último cobro. Apple o Google deciden."],
  ],
  sources: [
    ["Bible Chat: ficha de la App Store (EE. UU.), leída el 22 dic 2026", BIBLE_CHAT],
    ["Bible Chat: términos y condiciones (en inglés), leídos el 22 dic 2026", BC_TERMS, "nofollow"],
    ["Soporte de Apple: cancela una suscripción de Apple", APPLE_ES],
    ["Ayuda de Google Play: cancela, pausa o cambia una suscripción", PLAY_ES],
  ],
  relatedTitle: "Sigue leyendo",
  related: ["/es/chat-biblico-gratis/"],
};
export const DRAFTS = [ES_CANCEL_DRAFT];
