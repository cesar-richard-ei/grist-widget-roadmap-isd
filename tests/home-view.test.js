/** Vue d'accueil par profil (P-UX-2). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultScope, firstChoicePrefs, initialView, profileOf, SCOPES } from '../widget/js/core/home-view.js';
import { DEFAULT_PREFS } from '../widget/js/core/filters.js';
import { TABS } from '../widget/js/ui/kit.js';

const de = { role: 'DE', roleText: 'DE' };
const ds = { role: 'DS', roleText: 'DS' };
const da = { role: 'DA', roleText: 'DA' };
const po = { role: 'PO', roleText: 'PO Data' };
const mg = { role: null, roleText: 'Management' };
const other = { role: null, roleText: 'Stagiaire' };

test('profil : rôle ISD, Management, sinon aucun', () => {
  assert.deepEqual([de, po, mg, other, null, undefined].map(profileOf), ['DE', 'PO', 'Management', null, null, null]);
});

test('périmètre proposé par profil ; onglets', () => {
  // Périmètre : Mes chantiers pour tous les profils, sauf le Management (tout) ; plus de périmètre « Mes tâches »
  assert.deepEqual([de, da, po, mg, null].map(defaultScope), [
    'chantiers',
    'chantiers',
    'chantiers',
    'all',
    'chantiers',
  ]);
  assert.deepEqual(SCOPES, ['all', 'chantiers']);
  // « Mes tâches » est le premier onglet
  assert.equal(TABS[0], 'mytasks');
});

test('onglet à l’ouverture : paramètre vue=, sinon Gantt (dernière vue jamais restaurée)', () => {
  assert.equal(initialView('', TABS), 'gantt');
  assert.equal(initialView('?vue=kanban', TABS), 'kanban');
  assert.equal(initialView('?edition=essai&vue=team', TABS), 'team');
  assert.equal(initialView('?vue=inconnue', TABS), 'gantt');
  assert.equal(initialView('?vue=', TABS), 'gantt');
  assert.equal(initialView(null, TABS), 'gantt');
  assert.equal(DEFAULT_PREFS.view, 'gantt');
});

test('premier choix : le PO ouvre le Gantt au niveau des tâches, une seule fois', () => {
  const first = { me: null, mePrompted: false };
  for (const p of [de, ds, da, mg, other]) assert.deepEqual(firstChoicePrefs(first, p), {});
  assert.deepEqual(firstChoicePrefs(first, po), { ganttLevel: 'tache' });
  assert.deepEqual(firstChoicePrefs({ me: 3, mePrompted: true }, po), {});
  assert.deepEqual(firstChoicePrefs({ me: null, mePrompted: true }, po), {});
});

test('onglet Portfolio retiré : vue « portfolio » enregistrée → Gantt, ?vue=portfolio → Gantt', async () => {
  const { loadPrefs } = await import('../widget/js/core/filters.js');
  assert.equal(TABS.includes('portfolio'), false);
  const load = (v) => loadPrefs({ getItem: () => JSON.stringify(v) });
  const p = load({ view: 'portfolio', portfolioTab: 'load', portfolioMonths: 18 });
  assert.equal(p.view, 'gantt');
  for (const k of ['portfolioTab', 'portfolioStart', 'portfolioMonths']) assert.equal(k in p, false, k);
  assert.equal(initialView('?vue=portfolio', TABS), 'gantt');
  // Les autres vues enregistrées restent
  assert.equal(load({ view: 'stats' }).view, 'stats');
});

test('vue d’accueil : plus de préférence, une valeur enregistrée est abandonnée et le widget s’ouvre sur le Gantt', async () => {
  const { loadPrefs } = await import('../widget/js/core/filters.js');
  const p = loadPrefs({ getItem: () => JSON.stringify({ homeView: 'synthesis', homeViewV: 2, view: 'table' }) });
  assert.equal('homeView' in p || 'homeViewV' in p, false);
  assert.equal('homeView' in DEFAULT_PREFS, false);
  assert.equal(initialView('', TABS), 'gantt');
});
