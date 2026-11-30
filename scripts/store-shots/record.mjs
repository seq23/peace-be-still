// Saves the real chat answers of store-shot runs into chat/live.json, so later runs replay them (chatRetry.mjs
// recordedFor) instead of asking the live models again. Pass shots.json files oldest first; a newer clean answer wins.
// Usage: node scripts/store-shots/record.mjs <run-id>:<path to shots.json> [...]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fold, RECORDED_URL } from './chatRetry.mjs';

const args = process.argv.slice(2);
if (!args.length) { console.error('usage: record.mjs <run-id>:<shots.json> [...]'); process.exit(2); }
const path = fileURLToPath(RECORDED_URL);
const before = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
const runs = args.map(a => { const i = a.indexOf(':'); return { run: a.slice(0, i), log: JSON.parse(readFileSync(a.slice(i + 1), 'utf8')).log }; });
const after = fold(before, runs);
const changed = Object.keys(after).filter(k => JSON.stringify(after[k]) !== JSON.stringify(before[k]));
if (!changed.length) { console.error('NAMED STOP [NOTHING_RECORDED] no clean chat answer in those runs'); process.exit(1); }
writeFileSync(path, JSON.stringify(after, null, 2) + '\n');
console.log(`OUTPUT recorded ${changed.length} answer(s): ${changed.join(', ')}`);
