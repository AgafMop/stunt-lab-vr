import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spoken, LINES } from '../src/game/script.js';

// 2026-11-20 pilot, judged by ear: plain Hebrew beats niqqud (niqqud made the voice drop/swap words); only "באמפר"
// needs help — the Latin "Bumper" — and קמ״ש is spelled out.
test('plain text goes out as is; Bumper in Latin letters; קמ״ש spelled out', () => {
  assert.equal(spoken({ text: 'הרכב עוצר פי שלושה עד ארבעה.' }), 'הרכב עוצר פי שלושה עד ארבעה.');
  assert.equal(spoken({ text: 'באמפר יבדוק.' }), 'Bumper יבדוק.');
  assert.equal(spoken({ text: '50 קמ״ש' }), '50 קילומטר לשעה');
  assert.equal(spoken({ text: 'ובאמפר בא' }), 'וBumper בא');                     // a prefix letter stays
});

test('what the voice says is what the subtitle says (a `say` changes the sound, not the words)', () => {
  const bare = s => s.replace(/[\u0591-\u05C7]/g, '').replace(/[^\u05D0-\u05EA]/g, '').replace(/([יו])\1/g, '$1');        // שניים = שְׁנַיִם
  const bySound = new Set(['strip_action', 'main_keep', 'graph_x4']);               // Clapper / Action, מעאוות, Wow: spelled for the ear
  for (const [id, l] of Object.entries(LINES)) if (l.say && !bySound.has(id)) assert.equal(bare(spoken(l)), bare(spoken({ text: l.text })), id);
});

test('a word inside a longer word is left alone', () => {
  assert.equal(spoken({ text: 'באמפרים' }), 'באמפרים');
});

test('every line still produces text (no regexp ate a line)', () => {
  const letters = s => s.replace(/Bumper/g, 'בבבבב').replace(/[^\u05D0-\u05EA]/g, '').length;
  for (const [id, l] of Object.entries(LINES)) assert.ok(letters(spoken(l)) >= letters(l.say ?? l.text) * 0.9, id);
});
