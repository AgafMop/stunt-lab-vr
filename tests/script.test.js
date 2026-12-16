// The script's texts: no recording left for a line whose words changed or went, feedback for every wrong answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { LINES, TASKS, WHY, LAWS, VOICE_AVAILABLE } from '../src/game/script.js';

test('recordings and lines match both ways', () => {
  for (const id of VOICE_AVAILABLE) { assert.ok(LINES[id], `${id}: recorded, but not in the script`); assert.ok(existsSync(`assets/voice/${id}.mp3`), id); }
  for (const f of readdirSync('assets/voice')) assert.ok(LINES[f.replace('.mp3', '')], `${f}: a recording without a line`);
});
test('every line, task and explanation the chapters use exists', () => {
  const src = readdirSync('src/chapters').map(f => readFileSync(`src/chapters/${f}`, 'utf8')).join('\n');
  for (const [, id] of src.matchAll(/scope\.say\('(\w+)'\)/g)) assert.ok(LINES[id], `line ${id}`);
  for (const [, id] of src.matchAll(/task\?\.set\('(\w+)'\)/g)) assert.ok(TASKS[id], `task ${id}`);
  for (const [, id] of src.matchAll(/WHY\.(\w+)/g)) assert.ok(WHY[id], `explanation ${id}`);
});
test('the three laws: a definition and a conclusion each, with the exact science words', () => {
  assert.deepEqual(Object.keys(LAWS), ['first', 'second', 'third']);
  for (const l of Object.values(LAWS)) assert.ok(l.title && l.text && l.conclusion && l.short);
  assert.match(LAWS.first.text, /הכוח השקול/); assert.match(LAWS.second.text, /מסה/); assert.match(LAWS.third.text, /שווה בגודלו והפוך בכיוונו/);
});
