// scripts/deploy/link-signing.exp on GitHub, where CI is always set: the build tool must still be able to ask.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const helper = new URL('../deploy/link-signing.exp', import.meta.url).pathname;
const noExpect = spawnSync('expect', ['-v']).status !== 0 && 'expect is not on this machine';
// As eas-cli does it: with CI on it asks nothing and stops; otherwise it asks and needs a yes.
const tool = `if [ "$CI" = true ] || [ "$CI" = 1 ]; then echo 'Credentials are not set up. Run this command again in interactive mode.'; exit 1; fi
printf 'Reuse this distribution certificate? > (Y/n)'; IFS= read -rsn1 a; [ "$a" = y ]`;
const run = (script) => spawnSync('expect', [helper, 'bash', '-c', script], { encoding: 'utf8', env: { ...process.env, CI: 'true', LINK_SIGNING_TIMEOUT: '20' } });

test('the certificate question is asked and answered while GitHub has CI set', { skip: noExpect }, () => {
  const ran = run(tool);
  assert.equal(ran.status, 0, ran.stdout);
  assert.match(ran.stdout, /OUTPUT signing: answered yes to: Reuse this distribution certificate\?/);
});

test('a tool that still refuses to ask is named', { skip: noExpect }, () => {
  const ran = run(tool.replace('"$CI" = true', '"$CI" = false'));
  assert.equal(ran.status, 3);
  assert.match(ran.stdout, /NAMED STOP SIGNING_NOT_ASKED/);
});
