// Picture branch only (never merged). Run from app/ on the runner, before seed.mjs:
// 1. the phone build has no store key on CI, so the price screen would show "unavailable"; give it the web
//    preview's plans as live plans, so the cards and the real join button render. Nothing is ever tapped to buy.
// 2. let the seeding link take all five languages (the widget pictures only need en and es).
import { readFileSync, writeFileSync } from 'node:fs';

function patch(file, from, to) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(from)) throw new Error(`NAMED STOP SHOT_PATCH_MISSED: ${file}: ${from}`);
  writeFileSync(file, text.replace(from, to));
}

patch('src/purchases/provider.tsx', "const preview = Platform.OS === 'web' && process.env.EXPO_PUBLIC_PBS_PREVIEW === '1' ? previewStore : null;", 'const preview = previewStore;');
patch('app/paid/index.tsx', '({ live: null, preview: plansFrom(value) })', '({ live: plansFrom(value), preview: null })');
patch('../scripts/widget-shots/seed.mjs', '(en|es)-(shown|long|hidden|erased|faith)', '(en|es|ko|zh-Hans|zh-Hant)-(shown|long|hidden|erased|faith)');
patch('../scripts/widget-shots/seed.mjs', 'shot=([a-z-]+)/)', 'shot=([A-Za-z-]+)/)');
