// The one shape POST /api/own-night/scene speaks, shared by the app and the Worker (worker/src/ownNight.ts).
export type SceneRequest = { wish: string; who?: string; lang: 'en' | 'es'; region?: string };
export type SceneReply =
  | { kind: 'scene'; scene: string; remaining: number }
  | { kind: 'crisis'; crisis: 'selfharm' | 'abuse' | 'child_abuse' | 'medical'; text: string }
  | { kind: 'refused'; text: string }
  | { kind: 'paused'; text: string }
  /** She can write it herself: the model is down or unsure (busy), the app's paid AI is at its monthly cap (cap),
   *  or today's private messages are used (limit). Never a blank scene, never a charge to her count. */
  | { kind: 'unavailable'; reason: 'busy' | 'cap' | 'limit' };

/** The fixed reply to a wish that cannot become a night scene (harm, control of another person, sexual content, a
 *  minor): written by people, never by the model, the same words in the Worker and the preview. */
export const refusedText = {
  en: "I can't write that one as a night scene. Try a moment from your own life, just after what you hope for has happened.",
  es: 'No puedo escribir esa como escena para la noche. Prueba con un momento de tu propia vida, justo después de que pase lo que esperas.',
} as const;

// The story ("Hear from your future self") goes to the same route with form 'story'. `door` only ever narrows: a
// request without the Mindset door is refused.
export type StoryRequest = SceneRequest & { form: 'story'; door: 'mindset' };
/** Her edited story, read for crisis before it is kept or recorded. Nothing is written and no message is used. */
export type StoryCheckRequest = { form: 'story'; door: 'mindset'; text: string; lang: 'en' | 'es'; region?: string };
export type StoryReply =
  | { kind: 'story'; story: string; remaining: number }
  | { kind: 'clear' }
  | Extract<SceneReply, { kind: 'crisis' | 'paused' | 'unavailable' }>
  /** The words live in the app's strings (ownNight.story.refused, refusedHealth, refusedDied). */
  | { kind: 'refused'; why: 'other' | 'health' | 'died' };

/** Said at the start and end of every story, by people's writing, never the model's. */
export const storyOpening = {
  en: "This is a story about a day I hope for. I'm telling it as if it has already come. There's nothing to do, and nothing to get right. I can drift off anywhere in it.",
  es: 'Esta es una historia sobre un día que espero. La cuento como si ya hubiera llegado. No hay nada que hacer, ni nada que hacer bien. Puedo quedarme en el sueño en cualquier parte.',
} as const;
export const storyClosing = {
  en: "That's the whole story. I can leave it here, and come back to it another night. For now there is this pillow, and this quiet, and nothing left to finish. I can let the words go. Good night.",
  es: 'Esa es toda la historia. Puedo dejarla aquí y volver a ella otra noche. Por ahora está esta almohada, y este silencio, y nada por terminar. Puedo soltar las palabras. Buenas noches.',
} as const;
export const fullStory = (lang: 'en' | 'es', paragraphs: string[]) =>
  [storyOpening[lang], ...paragraphs.map(p => p.trim()), storyClosing[lang]].join('\n\n');
export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
