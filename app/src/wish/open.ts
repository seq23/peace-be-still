// Whether "My wish" is shown at all. A language stays out until a native reader has passed its copy: that phone keeps
// the screens it had, and anything already saved for her stays on the phone untouched.
import { journeyLanguage, type Settings } from '../model';

const WAITING_FOR_A_READER: Settings['language'][] = ['es'];

export const wishOpen = (settings: Settings) => !WAITING_FOR_A_READER.includes(journeyLanguage(settings));
