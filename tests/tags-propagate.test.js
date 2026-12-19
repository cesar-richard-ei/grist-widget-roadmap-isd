/** Propagation des tags ajoutés à un chantier ou une tâche vers leurs descendants. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feuille } from './fixtures/feuille.js';
import { createFakeGrist, lookupOf } from './fixtures/fake-grist.js';
import { createGateway } from '../widget/js/core/grist-gateway.js';
import { EXPECTED_TYPES, WRITABLE, createWriter } from '../widget/js/core/grist-writer.js';
import { addedTags, propagationRows } from '../widget/js/core/tags-propagate.js';
import { runSave } from '../widget/js/core/task-session.js';

const META = Object.fromEntries(Object.entries(EXPECTED_TYPES).map(([k, type]) => [k, { type, isFormula: false }]));

const raw = (tags = {}) => {
  const t = feuille().tables.Tasks;
  return { ...t, tags: t.id.map((id) => tags[id] ?? null) };
};

test('addedTags : seuls les ajouts, sans accents ni casse, une fois chacun', () => {
  assert.deepEqual(addedTags(['ACCES'], ['acces', 'Été', 'ete', 'Autre']), ['Été', 'Autre']);
  assert.deepEqual(addedTags(null, ['a']), ['a']);
  assert.deepEqual(addedTags(['a', 'b'], ['a']), []);
});

test('chantier : toutes ses tâches et sous-tâches reçoivent le tag, celles qui l’ont déjà restent telles quelles', () => {
  const r = raw({ 1001: ['L', 'acces'], 1002: ['L', 'autre'] });
  const { also, skipped } = propagationRows(r, { table: 'Chantiers', id: 100, added: ['acces'] });
  assert.equal(skipped, 0);
  assert.deepEqual(
    also.map((x) => [x.id, x.changes.tags, x.before.tags]),
    [
      [1000, ['acces'], []],
      [1002, ['autre', 'acces'], ['autre']],
    ],
  );
});

test('tâche : ses sous-tâches seulement, pas la tâche elle-même ni ses voisines', () => {
  const { also } = propagationRows(raw(), { table: 'Tasks', id: 1000, added: ['x'] });
  assert.deepEqual(
    also.map((x) => x.id),
    [1001, 1002],
  );
});

test('cellule illisible ou liste pleine : descendant laissé tel quel et compté', () => {
  const full = ['L', ...Array.from({ length: 30 }, (_, i) => `t${i}`)];
  const r = raw({ 1000: 'texte libre', 1001: full });
  const { also, skipped } = propagationRows(r, { table: 'Chantiers', id: 100, added: ['x'] });
  assert.equal(skipped, 2);
  assert.deepEqual(
    also.map((x) => x.id),
    [1002],
  );
});

test('envoi : le tag posé sur le chantier part avec celui des tâches dans un seul lot', async () => {
  const tables = feuille().tables;
  for (const [name, ops] of Object.entries(WRITABLE))
    for (const c of new Set([...ops.update, ...ops.add])) tables[name][c] ??= tables[name].id.map(() => null);
  const g = createFakeGrist(tables);
  const gw = createGateway(g);
  const writer = createWriter({ docApi: g.docApi, mode: 'on', columns: META, lookup: lookupOf(g) });
  const fetchRow = (id) => gw.fetchRow('Chantiers', id);
  const base = await fetchRow(100);
  const r = await runSave({
    table: 'Chantiers',
    taskId: 100,
    base,
    changes: { tags: ['acces'] },
    before: { tags: [] },
    skipCheck: true,
    writer,
    fetchRow,
    readTable: (t) => g.docApi.fetchTable(t),
  });
  assert.equal(r.kind, 'saved');
  assert.deepEqual(g.batches.at(-1), [
    ['UpdateRecord', 'Chantiers', 100, { tags: ['L', 'acces'] }],
    [
      'BulkUpdateRecord',
      'Tasks',
      [1000, 1001, 1002],
      {
        tags: [
          ['L', 'acces'],
          ['L', 'acces'],
          ['L', 'acces'],
        ],
      },
    ],
  ]);
});
