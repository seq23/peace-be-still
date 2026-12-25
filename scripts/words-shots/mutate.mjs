// TEMPORARY, never merged: break one piece of the made-for-you switch so its test can be seen to go red.
import { readFileSync, writeFileSync } from 'node:fs';

if (process.argv[2] === 'none') process.exit(0); // the control: unbroken code must pass
const M = {
  'zh-sleep-aid': ['src/i18n/zh-Hans.json', '无限圣经聊天，加上每晚睡前音频', '无限圣经聊天，加上每晚助眠音频'],
  'switch-on': ['src/madeForYou/switch.ts', 'offered: false', 'offered: true'],
  'nights-card': ['src/madeForYou/Entry.tsx', '!madeForYou.offered || ', ''],
  'form': ['src/madeForYou/Screen.tsx', 'const canAsk = madeForYou.offered && ', 'const canAsk = '],
  'upsell-words': ['src/purchases/PaidOffer.tsx', 'const on = madeForYou.offered;', 'const on = true;'],
  'price-line': ['app/paid/index.tsx', "key === 'paid.nights' && madeForYou.offered ? 'paid.nightsMadeForYou'", "key === 'paid.nights' ? 'paid.nightsMadeForYou'"],
  'no-list': ['src/madeForYou/Settings.tsx', 'shelf.ready?.length', 'shelf.ready.length'],
  'settings-link': ['src/madeForYou/Settings.tsx', 'hasSessions && step', 'false && step'],
  'old-link-unpaid': ['src/madeForYou/Screen.tsx', "!madeForYou.offered ? 'unavailable' : ", ''],
  'old-link-paid': ['src/madeForYou/Screen.tsx', "<Body>{copy('unavailable')}</Body>", 'null'],
  'closed-answer': ['src/madeForYou/Screen.tsx', "error.code === 'NOT_AVAILABLE'", "error.code === 'NEVER'"],
};
const [file, from, to] = M[process.argv[2]];
const text = readFileSync(file, 'utf8');
if (text.split(from).length !== 2) throw new Error(`mutation ${process.argv[2]}: "${from}" is not there exactly once in ${file}`);
writeFileSync(file, text.replace(from, to));
