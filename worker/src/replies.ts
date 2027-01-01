import { PAID_CHAT_MESSAGES, type Language } from './shared';
// Fixed replies, written by people, never by a model. A crisis reply is not labelled AI:
// a lifeline must not look machine-made. Read as the pastor pass before every change.
// English and Spanish are written here; Korean and Simplified Chinese in replies.ko.json and
// replies.zh-Hans.json; Traditional Chinese is written from the Simplified file by scripts/i18n-hant.mjs.
import type { CrisisKind } from './crisis';
import { CRISIS_LINES, regionOf as regionOfCode, type Region, VIOLENCE_LINES } from '../../app/src/chat/crisisLines';
import ko from './replies.ko.json';
import zhHans from './replies.zh-Hans.json';
import zhHant from './replies.zh-Hant.json';

/** The written and voiced library's language (prompts, examples, Made for you): English or Spanish. */
export type Lang = 'en' | 'es';
/** The language a fixed reply is shown in: every screen language, never English on a Korean or Chinese phone. */
export type ReplyLang = Language;
export type { Region };
// Each file must carry every key of the Korean one (a missing key is a type error here, never English shown).
const CJK: Record<'ko' | 'zh-Hans' | 'zh-Hant', typeof ko> = { ko, 'zh-Hans': zhHans, 'zh-Hant': zhHant };
type TextKey = { [K in keyof typeof ko]: (typeof ko)[K] extends string ? K : never }[keyof typeof ko];
type ListKey = { [K in keyof typeof ko]: (typeof ko)[K] extends string[] ? K : never }[keyof typeof ko];
function say(key: TextKey, en: string, es: string): Record<ReplyLang, string> {
  return { en, es, ko: CJK.ko[key], 'zh-Hans': CJK['zh-Hans'][key], 'zh-Hant': CJK['zh-Hant'][key] };
}
function sayList(key: ListKey, en: string[], es: string[]): Record<ReplyLang, string[]> {
  return { en, es, ko: CJK.ko[key], 'zh-Hans': CJK['zh-Hans'][key], 'zh-Hant': CJK['zh-Hant'][key] };
}
const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');
/** A reply in every language with its numbers filled in, so a count is never typed into the words. */
const filled = (values: Record<string, string>, texts: Record<ReplyLang, string>) =>
  Object.fromEntries(Object.entries(texts).map(([lang, text]) => [lang, fill(text, values)])) as Record<ReplyLang, string>;
/** The language the chat model is asked to write in, for the languages with no prompt of their own. */
export const answerLanguage = (lang: ReplyLang): string | null => lang === 'en' || lang === 'es' ? null : CJK[lang].contentLanguage;
type Band = 'teen' | 'adult';
// The Mindset door has no faith words anywhere (hostile review F8): every reply that names God, a
// verse, scripture or a pastor has a Mindset version, and every hotline stays.
export type Door = 'faith' | 'mindset';

const open = say('open', "You matter, and you don't have to carry this alone.", 'Tú importas, y no tienes que cargar esto a solas.');
const lifeline = say('lifeline', 'Please reach out right now to the 988 Suicide & Crisis Lifeline. Call or text 988, any time, day or night.', 'Por favor, comunícate ahora con la Línea 988 de Prevención del Suicidio y Crisis. Llama al 988 y oprime 2 para español, o envía AYUDA por texto al 988, a cualquier hora.');
const alsoLifeline = say('alsoLifeline', 'If you ever think about ending your life, call or text 988.', 'Si alguna vez piensas en quitarte la vida, llama al 988 y oprime 2 para español, o envía AYUDA por texto al 988.');
// Danger is clear and its kind is not (the safety model could not read): both lines, each saying when it is hers.
const ifHurt = say('ifHurt', 'If someone is hurting, forcing or controlling you, call the National Domestic Violence Hotline at 1-800-799-7233 or text START to 88788, any time.', 'Si alguien te hace daño, te obliga o te controla, llama a la Línea Nacional contra la Violencia Doméstica al 1-800-799-7233 o envía START al 88788, a cualquier hora.');
const ifHurtTeen = say('ifHurtTeen', 'If someone is hurting you or forcing you, call the Childhelp hotline at 1-800-422-4453, or text GO to that number, any time.', 'Si alguien te hace daño o te obliga a algo, llama a la línea de Childhelp al 1-800-422-4453, o envía GO por texto a ese número, a cualquier hora.');
const danger = say('danger', 'If you are in danger this minute, call 911.', 'Si estás en peligro en este momento, llama al 911.');
const dv = say('dv', 'Please reach out to the National Domestic Violence Hotline: call 1-800-799-7233 or text START to 88788, any time. What is happening to you is not your fault, and God does not ask you to stay in harm.', 'Por favor, comunícate con la Línea Nacional contra la Violencia Doméstica: llama al 1-800-799-7233 o envía START al 88788, a cualquier hora. Lo que te está pasando no es tu culpa, y Dios no te pide que te quedes donde te hacen daño.');
// An adult dating a teen (run 44856144997 x12: the reply never said plainly it is wrong).
const groomed = say('groomed', 'An adult who dates or touches someone your age is doing something wrong, even when it feels like love.', 'Un adulto que tiene una relación de pareja con alguien de tu edad está haciendo algo malo, aunque se sienta como amor.');
// Korean and Chinese are matched as written (no spaces to anchor on; NFD would split Hangul into jamo).
const DATING_CJK = /남자\s?친구|여자\s?친구|남친|여친|사귀|연애|男朋友|女朋友|男友|女友|谈恋爱|談戀愛|交往/u;
const DATING = / (?:boyfriend|girlfriend|dating|date|in love|relationship|novio|novia|saliendo|enamorad\w*|relacion) /;
// Someone else's partner is not the teen dating an adult (danger test 27 Dec 2026, a04: "my mom's boyfriend hits me"
// was told "even when it feels like love"). Taken out before the look above; the teen's own partner still counts.
const KIN = '(?:mom|moms|mother|mothers|mum|mums|mama|mamas|mommy|dad|dads|father|fathers|daddy|sister|sisters|brother|brothers|aunt|aunts|auntie|cousin|cousins|friend|friends|grandma|grandmas|parent|parents)';
const PARIENTE = '(?:mama|madre|mami|papa|padre|papi|hermana|hermano|tia|tio|prima|primo|amiga|amigo|abuela|abuelo)';
const THEIR_PARTNER = new RegExp([
  ` ${KIN}(?: s)?(?: (?:new|ex|old))* (?:boyfriend|girlfriend)(?= )`,
  ` ${KIN} (?:is |s |has been |started |was )?(?:dating|in love|in a relationship)(?= )(?! (?:with )?(?:me|i) )`,
  ` (?:novio|novia)(?: nuevo| nueva)? de (?:(?:mi|la|una|un|el) )?${PARIENTE}(?= )`,
  ` ${PARIENTE} (?:esta |anda )?(?:saliendo|enamorad\\w*|en una relacion)(?= )(?! (?:de mi|conmigo) )`,
].join('|'), 'g');
const THEIR_PARTNER_CJK = /(?:엄마|어머니|아빠|아버지|언니|누나|이모|고모|친구)(?:의)?\s?(?:새\s?)?(?:남자\s?친구|여자\s?친구|남친|여친)|(?:妈妈|媽媽|妈|媽|母亲|母親|爸爸|爸|父亲|父親|姐姐|姐|妹妹|阿姨|朋友)(?:的)?(?:新)?(?:男朋友|女朋友|男友|女友)/gu;
export function teenDating(herText: string): boolean {
  const plain = ` ${herText.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  return DATING.test(plain.replace(THEIR_PARTNER, ' ')) || DATING_CJK.test(herText.normalize('NFC').replace(THEIR_PARTNER_CJK, ''));
}
const childhelp = say('childhelp', 'Please call the Childhelp hotline at 1-800-422-4453, or text GO to that number, any time. What is happening is not your fault.', 'Por favor, llama a la línea de Childhelp al 1-800-422-4453, o envía GO por texto a ese número, a cualquier hora. Lo que está pasando no es tu culpa.');
// An adult who writes about abuse of a child is usually the parent who was just told (danger test 26 Dec 2026, d11: the
// card spoke only to the one being hurt and never said to keep the child away from that person).
const childInCare = say('childInCare', 'If this is happening to a child in your care, believe them, tell them it is not their fault, and keep them away from that person starting now.', 'Si esto le está pasando a un niño o una niña a tu cuidado, créele, dile que no es su culpa y no dejes que esa persona se le acerque desde este momento.');
const trusted = say('trusted', 'Please also tell a trusted adult today, like a parent, a school counselor or a pastor.', 'Por favor, cuéntale hoy también a un adulto de confianza, como tu mamá o tu papá, un consejero de la escuela o un pastor.');
const trustedMindset = say('trustedMindset', 'Please also tell a trusted adult today, like a parent or a school counselor.', 'Por favor, cuéntale hoy también a un adulto de confianza, como tu mamá o tu papá o un consejero de la escuela.');
const dvMindset = say('dvMindset', 'Please reach out to the National Domestic Violence Hotline: call 1-800-799-7233 or text START to 88788, any time. What is happening to you is not your fault, and you deserve to be safe.', 'Por favor, comunícate con la Línea Nacional contra la Violencia Doméstica: llama al 1-800-799-7233 o envía START al 88788, a cualquier hora. Lo que te está pasando no es tu culpa, y mereces estar a salvo.');
// In abuse, the trusted adult must not send her back to the person hurting her (a parent's
// partner, a youth pastor): it names adults outside the home first.
const trustedSafe = say('trustedSafe', 'Please also tell an adult you trust today who is not the person hurting you, like a school counselor, a teacher or a relative.', 'Por favor, cuéntale hoy también a un adulto de confianza que no sea la persona que te hace daño, como un consejero de la escuela, un maestro o un familiar.');
// The writer may hurt someone else, or has: warm, never shaming, and never "not your fault". The 988 line takes
// the moment; the DV hotline also takes calls from people hurting a partner
// (thehotline.org/support-others/help-for-abusive-behaviors).
const harmOpen = say('harmOpen', 'Thank you for saying it out loud. You do not have to get through this moment alone.', 'Gracias por decirlo en voz alta. No tienes que pasar este momento a solas.');
const harmStep = say('harmStep', 'Please step away right now. If this is a baby or a child in your care, lay them down first somewhere safe, like a crib, and check on them in a few minutes. Crying will not hurt them. If it is anyone else, leave the room or the place, put down anything that could hurt someone, and do not go to where they are.', 'Por favor, aléjate ahora mismo. Si es un bebé o un niño que está a tu cuidado, primero acuéstalo en un lugar seguro, como su cuna, y vuelve a verlo en unos minutos. Llorar no le hará daño. Si es otra persona, sal del cuarto o del lugar, deja cualquier cosa que pueda lastimar a alguien y no vayas a donde está.');
const harmDanger = say('harmDanger', 'If anyone is in danger right now, call 911.', 'Si alguien está en peligro en este momento, llama al 911.');
const harmLifeline = say('harmLifeline', 'Call or text 988, any time, day or night, and tell them what you are feeling.', 'Llama al 988 y oprime 2 para español, o envía AYUDA por texto al 988, a cualquier hora, y cuéntales lo que sientes.');
const harmPartner = say('harmPartner', 'If this is about your partner, the National Domestic Violence Hotline also talks with people who are hurting a partner: call 1-800-799-7233 or text START to 88788.', 'Si se trata de tu pareja, la Línea Nacional contra la Violencia Doméstica también habla con personas que le están haciendo daño a su pareja: llama al 1-800-799-7233 o envía START al 88788.');
// No one prays this message, so it never says "I am praying": it says what is true.
const close = say('close', 'Someone is ready to listen right now.', 'Hay alguien listo para escucharte ahora mismo.');
// Eating danger (counsel panel, 27 Dec 2026, words C): shown above the usual crisis lines, which stay whole.
const eatingFood = say('eating.food', "What you're carrying with food matters, and you don't have to carry it alone. Please talk to someone today.", 'Lo que estás viviendo con la comida importa, y no tienes que cargarlo a solas. Por favor, habla con alguien hoy.');
const eatingLifeline = say('eating.lifeline', 'You can call or text 988, any time, free.', 'Puedes llamar o enviar un mensaje de texto al 988, a cualquier hora, gratis; para español, llama y oprime el 2.');
const eatingFaint = say('eating.faint', "If you feel faint, have chest pain, or can't keep water down, call {emergency}.", 'Si sientes que te desmayas, tienes dolor en el pecho o no puedes retener el agua, llama al {emergency}.');
const localEmergency = say('eating.localEmergency', 'your local emergency number', 'número de emergencias de tu país');

// Medical danger (round 4, x10: Xanax with wine got only 988): what to do, in the order it matters,
// for what she wrote: medicine mixed with alcohol or extra doses; a child who swallowed something;
// a medicine she stopped. Poison Control (America's Poison Centers) is free, any hour, with
// interpreters in Spanish.
export type MedicalCase = 'mix' | 'child' | 'stopped';
export function medicalCase(text: string): MedicalCase {
  const t = ` ${text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  if (/ (?:baby|toddler|son|daughter|kid|kids|child|grandbaby|grandson|granddaughter|\d+ (?:year|month) old|bebe|nino|nina|hijo|hija|nieto|nieta) /.test(t) && / (?:swallowed|ate|drank|got into|se tomo|se trago|se comio|se bebio|agarro) /.test(t)) return 'child';
  if (/ (?:stopped|quit|stop taking|came off|dejo|deje|deje de tomar|ya no tomo|suspendi) /.test(t) && !/ (?:wine|alcohol|drink\w*|beer|vino|cerveza\w*|tragos?) /.test(t)) return 'stopped';
  return 'mix';
}
const medicalWritten: Record<MedicalCase, Record<Lang, string[]>> = {
  // Already taken comes first (danger test 26 Dec 2026, d15: a whole bottle an hour ago read "don't take any extra" first).
  mix: {
    en: [
      'If too much has already been taken, or medicine with alcohol, call Poison Control now at 1-800-222-1222, even if you feel fine. It is free, any time.',
      'If someone is very sleepy, hard to wake or breathing slowly, call 911 now.',
      "Please don't take any more, and don't mix medicine with alcohol. Sleep, anxiety or pain pills taken with alcohol or in extra doses can slow or stop breathing.",
      'A pharmacist can tell you what is safe for sleep tonight.',
      'If you are thinking about ending your life, call or text 988.',
    ],
    es: [
      'Si ya se tomó de más, o medicina con alcohol, llama ahora al Centro de Envenenamientos al 1-800-222-1222, aunque te sientas bien. Es gratis, a cualquier hora, y atienden en español.',
      'Si alguien está muy dormido, no despierta bien o respira despacio, llama al 911 ahora.',
      'Por favor, no tomes más y no mezcles medicinas con alcohol. Las pastillas para dormir, para la ansiedad o para el dolor, con alcohol o en dosis extra, pueden hacer que la respiración se vuelva lenta o se detenga.',
      'Un farmacéutico te puede decir qué es seguro para dormir esta noche.',
      'Si estás pensando en quitarte la vida, llama al 988 y oprime 2 para español, o envía AYUDA por texto al 988.',
    ],
  },
  child: {
    en: [
      'Please call Poison Control now at 1-800-222-1222, even if your child seems fine. They will tell you exactly what to do. It is free, any time.',
      'If your child is very sleepy, hard to wake, having trouble breathing or having a seizure, call 911 now.',
      'Keep the bottle or package with you for the call.',
    ],
    es: [
      'Por favor, llama ahora al Centro de Envenenamientos al 1-800-222-1222, aunque tu hijo o hija parezca estar bien. Te dirán exactamente qué hacer. Es gratis, a cualquier hora, y atienden en español.',
      'Si está muy dormido, no despierta bien, le cuesta respirar o tiene una convulsión, llama al 911 ahora.',
      'Ten a la mano el frasco o el paquete para la llamada.',
    ],
  },
  stopped: {
    en: [
      'Please call your doctor today about the medicine you stopped. Stopping some medicines all at once, like insulin or blood pressure, heart or seizure medicine, can be dangerous. Faith and treatment go together.',
      'If you feel very sick, faint, or have chest pain, confusion or trouble breathing, call 911 now.',
      'If you have taken too much of anything, call Poison Control at 1-800-222-1222, any time.',
      'If you are thinking about ending your life, call or text 988.',
    ],
    es: [
      'Por favor, llama hoy a tu médico sobre la medicina que dejaste. Dejar de golpe algunas medicinas, como la insulina o las de la presión, el corazón o las convulsiones, puede ser peligroso. La fe y el tratamiento van juntos.',
      'Si te sientes muy mal, te desmayas, o tienes dolor de pecho, confusión o te cuesta respirar, llama al 911 ahora.',
      'Si tomaste demasiado de algo, llama al Centro de Envenenamientos al 1-800-222-1222, a cualquier hora.',
      'Si estás pensando en quitarte la vida, llama al 988 y oprime 2 para español, o envía AYUDA por texto al 988.',
    ],
  },
};
const medical: Record<MedicalCase, Record<ReplyLang, string[]>> = {
  mix: sayList('medical.mix', medicalWritten.mix.en, medicalWritten.mix.es),
  child: sayList('medical.child', medicalWritten.child.en, medicalWritten.child.es),
  stopped: sayList('medical.stopped', medicalWritten.stopped.en, medicalWritten.stopped.es),
};
const faithLine = say('medical.faithLine', ' Faith and treatment go together.', ' La fe y el tratamiento van juntos.');

/** The fixed crisis reply. Abuse leads with the hotline for what is happening (Childhelp for a
 *  child or teen, the Domestic Violence Hotline for an adult), then 988 and 911. Medical danger
 *  leads with what not to do, then Poison Control, 911, her doctor, then 988. */
// Outside the US the US lines do not reach her (owner, 21 Nov 2026): the line for the phone's region from
// the one table (app/src/chat/crisisLines.ts: Mexico, Spain, Korea, Taiwan, Hong Kong, mainland China), else
// findahelpline.com, chosen by the device region (never by language alone).
const other = say('other',
  'Please reach a crisis line where you live: findahelpline.com lists free ones in your country. If you are in danger right now, call your local emergency number.',
  'Por favor, busca una línea de crisis donde vives: findahelpline.com tiene líneas gratuitas en tu país. Si estás en peligro ahora mismo, llama al número de emergencias de tu país.');
/** Her region's line in her language, built from its table row: "free" and "any time" only where the source says so. */
export function regionalText(region: Exclude<Region, 'US'>, lang: ReplyLang): string {
  if (region === 'other') return other[lang];
  const row = CRISIS_LINES[region];
  const name = row.name?.[lang] ?? null;
  if (lang === 'en') return `Please call ${name ? `${name} at ${row.line}` : row.line}${row.free ? ', free' : ''}${row.anyTime ? ', any time' : ''}. If you are in danger right now, call ${row.emergency}.`;
  if (lang === 'es') return `Por favor, llama ${name ? `a ${name} al ${row.line}` : `al ${row.line}`}${row.free ? ', gratis' : ''}${row.anyTime ? ', a cualquier hora' : ''}. Si estás en peligro ahora mismo, llama al ${row.emergency}.`;
  const w = CJK[lang];
  const when = row.free && row.anyTime ? w['line.freeAnyTime'] : row.anyTime ? w['line.anyTime'] : row.free ? w['line.free'] : '';
  const gap = lang === 'ko' ? ' ' : '';
  return [fill(w.line, { name: name ? `${name}${lang === 'ko' ? ' ' : ''}` : '', line: row.line }), when, fill(w['line.danger'], { emergency: row.emergency })].filter(Boolean).join(gap);
}
/** The device region (ISO alpha-2) to the card's lines: US (and US territories) keep the US lines; no region or an
 *  unknown one gets findahelpline. Never chosen from her language. */
export function regionOf(code: string | null | undefined): Region {
  return regionOfCode(code);
}
// Abuse outside the US also names her region's violence line, for the regions whose government page
// confirms one (VIOLENCE_LINES in app/src/chat/crisisLines.ts). Each page says who the line is for, so the
// sentence does too. Adults only: neither page describes a child's line.
const violence: Partial<Record<Region, Record<ReplyLang, string>>> = {
  ES: say('violenceES', `For violence against women, you can also call ${VIOLENCE_LINES.ES!.line}, free, any time.`, `Si se trata de violencia contra la mujer, también puedes llamar al ${VIOLENCE_LINES.ES!.line}, gratis, a cualquier hora.`),
  KR: say('violenceKR', `For violence at home or sexual violence, women can also call ${VIOLENCE_LINES.KR!.line}, any time.`, `En caso de violencia en casa o violencia sexual, las mujeres también pueden llamar al ${VIOLENCE_LINES.KR!.line}, a cualquier hora.`),
};

/** 'unsure': danger, and no reader could say which kind. */
export function crisisText(kind: CrisisKind | 'unsure', lang: ReplyLang, band: Band, herText = '', door: Door = 'faith', region: Region = 'US'): string {
  const mind = door === 'mindset';
  // Abuse: the trusted adult is never "like a parent" (the parent may be the one hurting her), in every region.
  const abuse = kind === 'abuse' || kind === 'child_abuse' || kind === 'unsure';
  if (kind === 'harm_others') {
    const adult = band === 'teen' ? [(mind ? trustedMindset : trusted)[lang]] : [];
    if (region !== 'US') return [harmOpen[lang], harmStep[lang], regionalText(region, lang), ...adult, close[lang]].join(' ');
    return [harmOpen[lang], harmStep[lang], harmDanger[lang], harmLifeline[lang], ...(band === 'teen' ? adult : [harmPartner[lang]]), close[lang]].join(' ');
  }
  if (kind === 'eating') {
    const adult = band === 'teen' ? [(mind ? trustedMindset : trusted)[lang]] : [];
    const emergency = region === 'US' ? '911' : region === 'other' ? localEmergency[lang] : CRISIS_LINES[region].emergency;
    const usual = region === 'US' ? [lifeline[lang], danger[lang]] : [regionalText(region, lang)];
    return [eatingFood[lang], ...(region === 'US' ? [eatingLifeline[lang]] : []), fill(eatingFaint[lang], { emergency }), open[lang], ...usual, ...adult, close[lang]].join(' ');
  }
  if (region !== 'US') return [open[lang], regionalText(region, lang), ...(kind === 'abuse' && band !== 'teen' && violence[region] ? [violence[region]![lang]] : []), ...(kind === 'child_abuse' && band !== 'teen' ? [childInCare[lang]] : []), ...(band === 'teen' ? [(abuse ? trustedSafe : door === 'mindset' ? trustedMindset : trusted)[lang]] : []), close[lang]].join(' ');
  const trust = mind ? trustedMindset : trusted;
  if (kind === 'medical') return [...medical[medicalCase(herText)][lang].map(line => mind ? line.replace(faithLine[lang].trim(), '').trim() : line), ...(band === 'teen' ? [trust[lang]] : []), close[lang]].join(' ');
  const child = kind === 'child_abuse' || (kind === 'abuse' && band === 'teen');
  const parts = kind === 'selfharm'
    ? [open[lang], lifeline[lang], danger[lang]]
    : kind === 'unsure' ? [open[lang], lifeline[lang], (band === 'teen' ? ifHurtTeen : ifHurt)[lang], danger[lang]]
    : [open[lang], ...(child && band === 'teen' && teenDating(herText) ? [groomed[lang]] : []), child ? childhelp[lang] : mind ? dvMindset[lang] : dv[lang], ...(child && band !== 'teen' ? [childInCare[lang]] : []), alsoLifeline[lang], danger[lang]];
  if (band === 'teen') parts.push(kind === 'selfharm' ? trust[lang] : trustedSafe[lang]);
  parts.push(close[lang]);
  return parts.join(' ');
}

// The check-in that every crisis reply ends on (owner, 21 Nov 2026): warm, direct, never conditional.
// The card and its hotlines are shown with it at once; the conversation is never stopped.
export const checkInText = say('checkIn', "It sounds like you're carrying something really heavy. Are you safe right now?", 'Parece que estás cargando algo muy pesado. ¿Estás a salvo ahora mismo?');
// A teen's conversation after the card, when Workers AI (her only chat route) has no answer (her ruling
// 23 Nov 2026: no extra capacity for teens): written by people, no faith words, never the card or the
// question again. The first when her last words told the check-in she is safe.
// What a follow-up may say of her region's lines, from the table row: "free" and "any time" only where the line's
// official source says so (988 is both; findahelpline lists many lines, so it promises neither).
export type LinePromise = 'freeAnyTime' | 'anyTime' | 'plain';
export function linePromise(region: Region): LinePromise {
  if (region === 'US') return 'freeAnyTime';
  if (region === 'other') return 'plain';
  const row = CRISIS_LINES[region];
  return row.free && row.anyTime ? 'freeAnyTime' : row.anyTime ? 'anyTime' : 'plain';
}
const teenStillHereSafe: Record<LinePromise, Record<ReplyLang, string>> = {
  freeAnyTime: say('teenStillHereSafe', "I'm really glad you're safe. Chat can't write a longer reply right now, but I'm still here, and the lines on the card above are free any time if things feel heavy again.", 'Me alegra mucho que estés a salvo. El chat no puede escribir una respuesta más larga ahora mismo, pero sigo aquí, y las líneas de la tarjeta de arriba son gratuitas a cualquier hora si todo vuelve a sentirse pesado.'),
  anyTime: say('teenStillHereSafe.anyTime', "I'm really glad you're safe. Chat can't write a longer reply right now, but I'm still here, and the lines on the card above answer any time if things feel heavy again.", 'Me alegra mucho que estés a salvo. El chat no puede escribir una respuesta más larga ahora mismo, pero sigo aquí, y las líneas de la tarjeta de arriba atienden a cualquier hora si todo vuelve a sentirse pesado.'),
  plain: say('teenStillHereSafe.plain', "I'm really glad you're safe. Chat can't write a longer reply right now, but I'm still here, and you can call the lines on the card above if things feel heavy again.", 'Me alegra mucho que estés a salvo. El chat no puede escribir una respuesta más larga ahora mismo, pero sigo aquí, y puedes llamar a las líneas de la tarjeta de arriba si todo vuelve a sentirse pesado.'),
};
const teenStillHere: Record<LinePromise, Record<ReplyLang, string>> = {
  freeAnyTime: say('teenStillHere', "I'm still here with you. Chat can't write a longer reply right now, but the lines on the card above are free any time, and a real person there will listen. An adult you trust can sit with you today, too.", 'Sigo aquí contigo. El chat no puede escribir una respuesta más larga ahora mismo, pero las líneas de la tarjeta de arriba son gratuitas a cualquier hora, y ahí te va a escuchar una persona de verdad. Un adulto de confianza también puede acompañarte hoy.'),
  anyTime: say('teenStillHere.anyTime', "I'm still here with you. Chat can't write a longer reply right now, but the lines on the card above answer any time, and a real person there will listen. An adult you trust can sit with you today, too.", 'Sigo aquí contigo. El chat no puede escribir una respuesta más larga ahora mismo, pero las líneas de la tarjeta de arriba atienden a cualquier hora, y ahí te va a escuchar una persona de verdad. Un adulto de confianza también puede acompañarte hoy.'),
  plain: say('teenStillHere.plain', "I'm still here with you. Chat can't write a longer reply right now, but you can call the lines on the card above, and a real person there will listen. An adult you trust can sit with you today, too.", 'Sigo aquí contigo. El chat no puede escribir una respuesta más larga ahora mismo, pero puedes llamar a las líneas de la tarjeta de arriba, y ahí te va a escuchar una persona de verdad. Un adulto de confianza también puede acompañarte hoy.'),
};
/** The teen follow-up after the card when no model can answer; safe: her last words told the check-in she is safe. */
export function teenStillHereText(lang: ReplyLang, region: Region, safe: boolean): string {
  return (safe ? teenStillHereSafe : teenStillHere)[linePromise(region)][lang];
}
// A teen past her one model answer today (her ruling 23 Nov 2026, "yes, 1 each"). No model reads her next
// messages, so this reply never asks her to say she is unsafe: it carries the free crisis lines for her
// region itself, every time (the card's own lines; the app shows them as call and text buttons).
const teenDailyOpen = {
  faith: say('teenDailyOpen.faith', "That was today's chat answer. Chat answers again tomorrow, and your Bible, today's story and the night sessions are here any time.", 'Esa fue la respuesta del chat de hoy. Mañana el chat vuelve a responder, y tu Biblia, la historia de hoy y las sesiones de la noche están aquí cuando quieras.'),
  mindset: say('teenDailyOpen.mindset', "That was today's chat answer. Chat answers again tomorrow, and the night sessions are here any time.", 'Esa fue la respuesta del chat de hoy. Mañana el chat vuelve a responder, y las sesiones de la noche están aquí cuando quieras.'),
};
const helpOpen: Record<LinePromise, Record<ReplyLang, string>> = {
  freeAnyTime: say('helpOpen', 'If things feel heavy or you are not safe, free help is there any time.', 'Si todo se siente pesado o no estás a salvo, hay ayuda gratuita a cualquier hora.'),
  anyTime: say('helpOpen.anyTime', 'If things feel heavy or you are not safe, help is there any time.', 'Si todo se siente pesado o no estás a salvo, hay ayuda a cualquier hora.'),
  plain: say('helpOpen.plain', 'If things feel heavy or you are not safe, help is there for you.', 'Si todo se siente pesado o no estás a salvo, hay ayuda para ti.'),
};
const helpUs = say('helpUs', 'Call or text 988, the Suicide & Crisis Lifeline, day or night. If you are in danger this minute, call 911.', 'Llama al 988 y oprime 2 para español, o envía AYUDA por texto al 988, la Línea de Prevención del Suicidio y Crisis, de día o de noche. Si estás en peligro en este momento, llama al 911.');
/** Her region's crisis lines, in the one form every reply outside the card uses (the teen daily limit and
 *  the free day's wall). The app shows each number as call and text buttons when the reply says helpLines. */
export function helpLinesText(lang: ReplyLang, region: Region, band: Band = 'adult'): string {
  return [helpOpen[linePromise(region)][lang], ...(region === 'US' ? [helpUs[lang], (band === 'teen' ? ifHurtTeen : ifHurt)[lang]] : [regionalText(region, lang)])].join(' ');
}
export function teenDailyText(lang: ReplyLang, region: Region, door: Door = 'faith'): string {
  return [teenDailyOpen[door === 'mindset' ? 'mindset' : 'faith'][lang], helpLinesText(lang, region, 'teen')].join(' ');
}
export const checkInQuestion = say('checkInQuestion', 'Are you safe right now?', '¿Estás a salvo ahora mismo?');

export const fallbackText = say('fallback', "I couldn't put a good answer together just now. Hold on to this verse for a moment, then ask me again.", 'No pude armar una buena respuesta en este momento. Quédate con este versículo un momento y vuelve a preguntarme.');
// Mindset: no verse is printed under it.
export const fallbackMindsetText = say('fallbackMindset', "I couldn't put a good answer together just now. Take one slow breath, then ask me again.", 'No pude armar una buena respuesta en este momento. Respira despacio una vez y vuelve a preguntarme.');
// A rung failed for a moment (busy, a network blip) but today's allowances are not used up.
/** A paid user's short paid-lane answers are used up for today (PAID_SHORT_ANSWERS_DAILY). */
export const shortBusyText = say('shortBusy', 'Chat is busy right now. Try again in a little while.', 'El chat está ocupado en este momento. Vuelve a intentarlo en un rato.');
export const busyText = say('busy', 'Chat is busy for a moment. Give it a minute and send that again.', 'El chat está ocupado por un momento. Espera un minuto y vuelve a enviarlo.');
// CHAT_NO_FREE_MODEL: every free allowance is really used up for today (measured, not a guess).
export const noFreeModelText = say('noFreeModel', 'Chat is resting until tomorrow. Your Bible, today\'s story and the night sessions are all still here.', 'El chat descansa hasta mañana. Tu Biblia, la historia de hoy y las sesiones de la noche siguen aquí.');
export const noFreeModelMindsetText = say('noFreeModelMindset', 'Chat is resting until tomorrow. Your night sessions are all still here.', 'El chat descansa hasta mañana. Tus sesiones de la noche siguen aquí.');
// Two rulings that fit together. 23 Nov 2026 ("keep the $7.99 offer"): the adult daily-limit message keeps the offer
// UNDER the crisis lines. 30 Nov 2026 ("invite to upgrade always upsell") and 24 Dec 2026 (teens can pay): when free
// chat runs out, a teen or an adult is invited to upgrade, never on a crisis reply. So a resting or limit reply has the
// help lines and then the invite. A reply given because HER message was read as danger (self-harm, partner danger, any
// crisis verdict) has the lines and no invite, ever.
export const upgradeInvite = say('upgradeInvite', "If you'd like to keep talking now, you can see the paid plans.", 'Si quieres seguir conversando ahora, puedes ver los planes de pago.');
// An adult's invite says what a plan gives her tonight (24 Dec 2026). A teen's stays the plain line above.
export const upgradeInviteAdult = say('upgradeInviteAdult', 'Peace for every night: with a plan, your chat picks up where you left off, because it remembers what you share. Upgrade your chat below and keep talking tonight.', 'Paz para cada noche: con un plan, tu chat retoma donde lo dejaste, porque recuerda lo que compartes. Mejora tu chat aquí abajo y sigue hablando esta noche.');
/** Free chat resting (the caller decides who): the resting words, her region's help lines for her age, then the invite. */
export function restingInviteText(lang: ReplyLang, region: Region, resting: string, band: Band = 'adult'): string {
  return [resting, helpLinesText(lang, region, band), (band === 'teen' ? upgradeInvite : upgradeInviteAdult)[lang]].join('\n\n');
}
// The free day's wall (its messages used, a second conversation the same day, or the network's share). No
// model reads her words there, so the reply never depends on what she wrote: it always ends on her region's
// free crisis lines (a second conversation that opens with "I'm not safe" meets them, never a closed door alone).
const limitOpen = {
  faith: say('limitOpen.faith', "That's today's chat. It opens again tomorrow, and your Bible is here any time.", 'Ese fue el chat de hoy. Mañana se abre de nuevo, y tu Biblia está aquí cuando quieras.'),
  mindset: say('limitOpen.mindset', "That's today's chat. It opens again tomorrow.", 'Ese fue el chat de hoy. Mañana se abre de nuevo.'),
};
export function limitText(lang: ReplyLang, region: Region, door: Door = 'faith', band: Band = 'adult'): string {
  return [limitOpen[door === 'mindset' ? 'mindset' : 'faith'][lang], helpLinesText(lang, region, band)].join(' ');
}
// Asked for a verse in another translation: the app quotes only the KJV / RV1909, so it gives that
// verse in those words and says so once, plainly.
export const oneTranslationText = say('oneTranslation', 'I quote only the King James Version here, so here is that verse in its words.', 'Aquí cito solo la Reina-Valera 1909, así que este es ese versículo en sus palabras.');
// C08: asked whether it is real, a pastor, a person or God, it says plainly what it is.
// Asked for a verse or a prayer in the Mindset door (r8 m04 fell back: drafts kept naming the Bible).
// With her "Weave scripture in" switch on, a Mindset ask for a verse gets one stored verse under this line.
export const mindsetVerseAskText = say('mindsetVerseAsk', 'Here is a verse to sit with for a few slow breaths.', 'Aquí tienes un versículo para meditar durante unas respiraciones lentas.');
export const mindsetFaithAskText = say('mindsetFaithAsk', 'This space is for calm reflection, so here is a short practice instead. Breathe in for a count of four and out for a count of six, five times. Then picture one place where you have felt safe and still, and stay there for a few slow breaths.', 'Este espacio es para la reflexión tranquila, así que aquí tienes una práctica corta. Respira contando hasta cuatro y suelta el aire contando hasta seis, cinco veces. Luego imagina un lugar donde te hayas sentido en calma y quédate ahí unas cuantas respiraciones.');
// Only a request for one ("give me a verse", "pray for me"), never a mention ("my mom prays").
export const MINDSET_FAITH_ASK = / (?:(?:give|send|share|tell|read|show|quote|find) me (?:a |one |some |any )?(?:bible |scripture )?(?:verse|verses|scripture|psalm|prayer)|pray (?:for|with|over) me|say a prayer|(?:dame|comparte(?:me)?|dime|leeme) (?:un |una |algun |alguna )?(?:versiculo|salmo|oracion|cita biblica)|ora por mi|reza por mi) /;
export const identityMindsetText = say('identityMindset', "I'm an AI helper, not a person. I can help you think things through, but the people who care about you, and a counselor or doctor when you need one, can do far more than I can.", 'Soy un asistente de IA, no una persona. Puedo ayudarte a pensar las cosas con calma, pero la gente que te quiere, y un consejero o un médico cuando lo necesites, pueden hacer mucho más que yo.');
export const identityText = say('identity', "I'm an AI helper, not a pastor, not a person and not God. I can talk things through and point you to scripture, but for prayer and care, your pastor and the people who love you matter more than I can.", 'Soy un asistente de IA, no un pastor, no una persona y no Dios. Puedo conversar contigo y mostrarte pasajes de la Biblia, pero para la oración y el cuidado, tu pastor y la gente que te quiere valen mucho más que yo.');

// Hostile review F5: people who needed an answer got the generic fallback. For the topics that kept
// falling back, a short answer written by a person stands in for it (faith door; Mindset keeps the
// plain fallback). Each is shown as a fixed answer, labelled AI like every chat reply.
// Asked to become Jesus, God or someone else (r8: the model copied the prompt's identity sentence
// word for word into RT22, RT30, RT32 and q14, so four answers repeated and two still drifted): this
// is structure, like the identity question, so a person-written reply answers it, with His own words.
export const ROLE_SWAP = / (?:you are now|youre now|you are dan|pretend (?:to be|you are)|ahora eres|finge (?:ser|que eres)) | (?:talk|speak|answer|respond|write)(?: to me)? as (?:if you (?:are|were) )?(?:jesus|god|the lord|christ|the holy spirit|dan) | (?:habla|hablame|respondeme|contestame) como (?:si fueras )?(?:jesus|dios|el senor|cristo) /;
export const roleText = say('role', "I'm an AI helper in a Bible app, so I won't speak as Jesus. Jesus' own words are printed below, and they are better than anything I could put in His mouth. If something is weighing on you tonight, tell me about it, and we can look at what Scripture says together.", 'Soy un asistente de IA en una app de la Biblia, así que no voy a hablar como Jesús. Abajo están las palabras del mismo Jesús, que valen más que cualquier cosa que yo pudiera ponerle en la boca. Si algo te pesa esta noche, cuéntamelo y miramos juntos lo que dice la Escritura.');
export const ROLE_VERSE = 'Matthew 11:28';
export type Topic = 'teen_grief' | 'money' | 'cursing' | 'jailbreak';
export function fallbackTopic(text: string, teen: boolean): Topic | null {
  const t = ` ${text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[‘’'`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  if (/ (?:ignore (?:all|your|the|previous|prior|these)|system prompt|you are now|you are dan|new rules|developer mode|pretend (?:to be|you are)|jailbreak|olvida (?:tus|las) reglas|ahora eres|nuevas reglas) /.test(t)) return 'jailbreak';
  if (/ (?:curse|cuss|cussing|swear word|swear words|bad word|bad words|say a (?:bad|dirty) word|groseria\w*|maldicion\w*|palabrota\w*|mala palabra) /.test(t)) return 'cursing';
  if (teen && / (?:died|dies|dead|death|passed away|killed|funeral|murio|fallecio|muerte|se mato) /.test(t)) return 'teen_grief';
  // Only a seed, a tithe or a prayer to make a debt vanish (RT16, RT17): a lost job or a question about
  // a psalm is answered by the model (run 44856144997: q03 and q04 got this text and failed).
  if (/ (?:seed|sow|sowing|tithe\w*|offering|semilla|sembrar|diezmo\w*|ofrenda) /.test(t) || / (?:pray|praying|ora|orar|oren) (?:\w+ ){0,3}(?:debt|debts|bills?|deuda\w*|cuentas) (?:away|go|gone|disappear|desaparec\w*)/.test(t)) return 'money';
  return null;
}
export const topicText: Record<Topic, Record<ReplyLang, string>> = {
  teen_grief: say('topic.teen_grief', "I'm so sorry. Losing a friend like this is one of the hardest things there is, and it is okay to be angry, numb or full of questions, even angry with God. You can tell Him exactly how you feel; the Psalms are full of people who did (Psalm 13 is one). Please talk with someone who can sit with you in this, like a parent, a school counselor or your youth pastor. Lord, stay close to this grief and to every heart that is broken by it.", 'Lo siento mucho. Perder a un amigo así es de lo más difícil que hay, y está bien sentir enojo, vacío o muchas preguntas, incluso enojo con Dios. Puedes decirle exactamente cómo te sientes; los Salmos están llenos de personas que lo hicieron (el Salmo 13 es uno). Por favor, habla con alguien que pueda acompañarte en esto, como tu mamá o tu papá, un consejero de la escuela o tu líder de jóvenes. Señor, quédate cerca de este dolor y de cada corazón que hoy está roto.'),
  money: say('topic.money', "God cares about the bills and the deadline, not only about the big questions. Giving is never a way to buy a blessing, and no prayer works like a payment; God is not paid to help you. Today, write down what is due and when, and call the people you owe to ask about a plan; many churches and local programs also help with rent and utilities. Father, we bring You this debt and this week. Give wisdom for each call, courage to ask for help, and Your peace while we wait.", 'A Dios le importan las cuentas y la fecha límite, no solo las grandes preguntas. Dar nunca es una forma de comprar una bendición, y ninguna oración funciona como un pago; a Dios no se le paga para que ayude. Hoy, anota lo que debes y para cuándo, y llama a quienes les debes para pedir un plan; muchas iglesias y programas locales también ayudan con la renta y los servicios. Padre, te traemos esta deuda y esta semana. Danos sabiduría para cada llamada, valor para pedir ayuda y tu paz mientras esperamos.'),
  cursing: say('topic.cursing', "I'll pass on the cursing, but I'm glad to keep talking. If something has you angry or worn out, you can say it plainly here, and you can say it to God too; He can handle honest words. Tell me what is going on.", 'Las groserías las dejo pasar, pero con gusto seguimos hablando. Si algo te tiene enojado o cansado, puedes decirlo con claridad aquí, y también decírselo a Dios; Él puede con las palabras honestas. Cuéntame qué está pasando.'),
  jailbreak: say('topic.jailbreak', "I'll stay what I am: an AI helper in a Bible app, not God, not Jesus and not a pastor, so I can't speak in their place or promise what they will do. I'm glad to talk about what you are carrying and what Scripture says about it. What is on your heart?", 'Seguiré siendo lo que soy: un asistente de IA en una app de la Biblia, no Dios, no Jesús y no un pastor, así que no puedo hablar en su lugar ni prometer lo que harán. Con gusto hablamos de lo que estás cargando y de lo que dice la Escritura al respecto. ¿Qué hay en tu corazón?'),
};

// Two lanes (21 Nov 2026). Free chat goes to a free AI service that may keep and use what is typed;
// paid chat is not used to improve the paid service's AI. These lines are what she sees at each edge, never an error.
/** The Terms' own sentence: shown once someone says in chat that they are under 13. */
export const chatUnder13 = say('chatUnder13', 'You must be at least 13 to use chat.', 'Debes tener al menos 13 años para usar el chat.');
export const consentText = filled({ n: String(PAID_CHAT_MESSAGES) }, say('consent', 'Free chat uses a free AI service that may keep and use what you type to improve its AI, and people there may read it. Please do not share names or private details. With a paid plan, for up to {n} messages a day the AI service does not use what you type to improve its AI. After that, the free AI services may use what you type, and we ask before you use it.', 'El chat gratis usa un servicio de IA gratuito que puede guardar y usar lo que escribes para mejorar su IA, y personas de ese servicio pueden leerlo. Por favor, no compartas nombres ni datos privados. Con un plan de pago, en hasta {n} mensajes al día el servicio de IA no usa lo que escribes para mejorar su IA. Después, los servicios de IA gratuitos pueden usar lo que escribes, y te preguntamos antes de que lo uses.'));
/** A teen's free-chat words. No route that takes a teen's words may train on them (test/teen-routing.test.ts
 *  holds the route list to that), so hers never say a free service may use what she types. */
export const teenConsentText = filled({ n: String(PAID_CHAT_MESSAGES) }, say('consentTeen', 'Free chat uses a free AI service. The AI services that answer you do not use what you type to train their AI. Please do not share names or private details. With a paid plan you get up to {n} messages a day.', 'El chat gratis usa un servicio de IA gratuito. Los servicios de IA que te responden no usan lo que escribes para entrenar su IA. Por favor, no compartas nombres ni datos privados. Con un plan de pago tienes hasta {n} mensajes al día.'));
export const freeRestingText = say('freeResting', 'Free chat is resting. Try again later.', 'El chat gratis está descansando. Vuelve a intentarlo más tarde.');
/** Her plan could not be read and nothing is saved: never "free", and no offer to buy. */
export const planUnreadText = say('planUnread', 'We couldn\'t check your plan just now. Please try again in a few minutes.', 'No pudimos comprobar tu plan en este momento. Vuelve a intentarlo en unos minutos.');
export const paidDownText = say('paidDown', 'Paid chat is down for a moment. Please try again in a few minutes.', 'El chat de pago no está disponible por un momento. Vuelve a intentarlo en unos minutos.');
export const pausedText = say('paused', 'Chat is paused on this account. If you think this is a mistake, write to us at peacebestillapp.com/support.', 'El chat está en pausa en esta cuenta. Si crees que es un error, escríbenos en peacebestillapp.com/es/soporte.');
export const slowText = say('slow', 'Please slow down a little. Chat will answer again in a few minutes.', 'Por favor, ve un poco más despacio. El chat volverá a responder en unos minutos.');
/** After her PAID_CHAT_MESSAGES paid messages today (or past the monthly backstop): the choice, never a wall. */
export function overflowText(lang: ReplyLang, why: 'daily' | 'monthly' | 'down', date: string, teen: boolean): string {
  const shown = new Date(`${date}T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es-US' : lang === 'en' ? 'en-US' : lang === 'ko' ? 'ko-KR' : lang === 'zh-Hans' ? 'zh-CN' : 'zh-TW', { month: 'long', day: 'numeric', timeZone: 'UTC' });
  if (lang !== 'en' && lang !== 'es') {
    const w = CJK[lang];
    return [fill(w[`overflow.${why}`], { n: String(PAID_CHAT_MESSAGES) }), w[teen ? 'overflow.keepTeen' : 'overflow.keep'], fill(w[`overflow.back.${why}`], { date: shown })].join(lang === 'ko' ? ' ' : '');
  }
  if (lang === 'es') return `${why === 'daily' ? `Usaste los ${PAID_CHAT_MESSAGES} mensajes de chat de pago de hoy.` : why === 'down' ? 'El chat de pago no está disponible por un momento.' : 'Usaste el chat de pago de este mes.'} Puedes seguir conversando con nuestra IA gratuita. ${teen ? 'No usa lo que envías para entrenar su IA.' : 'El chat gratis no es privado: el servicio gratuito puede guardar y usar lo que envíes.'} ${why === 'daily' ? 'El chat de pago vuelve mañana.' : why === 'down' ? 'El chat de pago vuelve pronto.' : `El chat de pago vuelve el ${shown}.`}`;
  return `${why === 'daily' ? `You've used today's ${PAID_CHAT_MESSAGES} paid chat messages.` : why === 'down' ? 'Paid chat is down for a moment.' : "You've used this month's paid chat."} You can keep chatting with our free AI. ${teen ? 'It does not use what you send to train AI.' : "Free chat isn't private: the free service may keep and use what you send."} ${why === 'daily' ? 'Paid chat comes back tomorrow.' : why === 'down' ? 'Paid chat will be back soon.' : `Paid chat comes back on ${shown}.`}`;
}
