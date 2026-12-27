import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scan} from '../scripts/scan.js';

const spec = JSON.parse(readFileSync('examples/changes.json','utf8'));
const notes = readFileSync('examples/notes.md','utf8');
const run = name => scan('examples/' + name + '/tsconfig.json', spec, notes);
const client = run('client');
const [send, read, erase] = client.results;
const lazy = run('lazy');
const uses = file => send.evidence.filter(e => e.file === file + '.ts').map(e => [e.line,e.use]);

test('fixtures compile', () => {
  assert.deepEqual(client.diagnostics, []);
  assert.deepEqual(lazy.diagnostics, []);
  assert.deepEqual(client.uncertain, []);
});
test('direct removal', () => {
  assert.equal(send.status, 'confirmed');
  assert.deepEqual(uses('direct'), [[1,'import'],[2,'call']]);
});
test('renamed import', () => assert.deepEqual(uses('alias'), [[1,'import'],[2,'call']]));
test('barrel', () => {
  assert.deepEqual(uses('barrel'), [[1,'re-export']]);
  assert.deepEqual(uses('consumer'), [[1,'import'],[2,'call']]);
});
test('call evidence keeps the local spelling through imports and barrels', () => {
  const calls = send.evidence.filter(item => item.use === 'call');
  assert.deepEqual(Object.fromEntries(calls.map(item => [item.file, item.callee])), {
    'alias.ts': 'deliver', 'consumer.ts': 'post', 'direct.ts': 'send', 'namespace.ts': 'sdk.send'
  });
});
test('namespace', () => assert.deepEqual(uses('namespace'), [[2,'call']]));
test('unused binding', () => assert.deepEqual(uses('unused'), [[1,'import']]));
test('shadowed parameter', () => assert.deepEqual(uses('shadow'), [[1,'import']]));
test('local namesake', () => assert.deepEqual(uses('local'), []));
test('unrelated module', () => assert.ok(run('unrelated').results.every(r => r.status === 'no usage found')));
test('behavior change', () => {
  assert.equal(read.status,'review');
  assert.equal(read.evidence[1].use,'call');
});
test('absent export usage', () => assert.equal(erase.status,'no usage found'));
for (const file of ['computed.ts','lazy.ts']) {
  test(file, () => {
    assert.ok(lazy.uncertain.some(item => item.file === file));
    assert.ok(lazy.results.every(r => r.status === 'uncertain' && !r.evidence.length));
  });
}
test('reject missing excerpt', () => assert.throws(() => scan('unused',spec,''), /excerpt/));
