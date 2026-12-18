import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyLinks, dependencyPath, DEP_VIEW_WIDTH } from '../widget/js/core/gantt-data.js';

const scale = { start: 0, end: 99, days: 100 };
const row = (taskId, start, end, extra = {}) => ({
  node: { taskId, start, end, ref: { table: 'Tasks', id: taskId }, ...extra },
});

test('lien de la fin de la tâche visée au début de la tâche qui en dépend', () => {
  const model = { tasks: new Map([[2, { dependDe: [1] }]]), chantiers: new Map() };
  const links = dependencyLinks(model, [row(1, 10, 19), row(2, 30, 39)], scale);
  assert.deepEqual(links, [{ from: 0, to: 1, x1: 20, x2: 30 }]);
});

test('une dépendance dont la source est masquée ou hors fenêtre ne trace rien', () => {
  const model = { tasks: new Map([[2, { dependDe: [1, 9] }]]), chantiers: new Map() };
  assert.deepEqual(dependencyLinks(model, [row(2, 30, 39)], scale), []);
  assert.deepEqual(dependencyLinks(model, [row(1, 200, 210), row(2, 30, 39)], scale), []);
});

test('dépendance d’un chantier vers une tâche', () => {
  const model = { tasks: new Map(), chantiers: new Map([[5, { dependDe: [1] }]]) };
  const ch = { node: { taskId: null, start: 40, end: 60, ref: { table: 'Chantiers', id: 5 } } };
  assert.deepEqual(dependencyLinks(model, [row(1, 10, 19), ch], scale), [{ from: 0, to: 1, x1: 20, x2: 40 }]);
});

test('tracé : direct si la cible est après, contourné si elle est avant', () => {
  const u = DEP_VIEW_WIDTH / 100;
  const direct = dependencyPath({ from: 0, to: 1, x1: 20, x2: 30 }, 32);
  assert.match(direct.line, /^M200 16H206V48H300$/);
  assert.ok(direct.head.startsWith(`M${30 * u - 5} `));
  const back = dependencyPath({ from: 0, to: 2, x1: 50, x2: 10 }, 32);
  assert.match(back.line, /^M500 16H506V32H94V80H100$/);
});
