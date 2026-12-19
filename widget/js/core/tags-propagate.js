/**
 * Propagation des tags ajoutés à un chantier ou à une tâche vers leurs descendants (tâches du chantier, sous-tâches
 * à toute profondeur). Seuls les ajouts se propagent : un retrait ne touche jamais les enfants. Les éléments liés
 * par une dépendance ne sont pas des enfants.
 */
import { descendantsIn, taskLinksFromTable } from './chantier-form.js';
import { TAGS_MAX_COUNT, readTagsCell, tagKey } from './tags-edit.js';

/** Tags de `after` absents de `before` (comparaison sans accents ni casse, une fois chacun). */
export function addedTags(before, after) {
  const had = new Set((before ?? []).map(tagKey));
  const out = [];
  for (const t of after ?? []) {
    const k = tagKey(t);
    if (!had.has(k)) {
      had.add(k);
      out.push(t);
    }
  }
  return out;
}

/**
 * Lignes dérivées d'un lot : les descendants de l'élément reçoivent les tags ajoutés qu'ils n'ont pas.
 * Cellule illisible ou liste qui dépasserait la borne : descendant laissé tel quel et compté.
 * @param {object} raw table Tasks relue (colonnes id, Chantier, parentTask, tags)
 * @param {{table:'Tasks'|'Chantiers', id:number, added:string[]}} from
 * @returns {{also:{table:string, id:number, changes:{tags:string[]}, before:{tags:string[]}}[], skipped:number}}
 */
export function propagationRows(raw, { table, id, added }) {
  if (!added.length) return { also: [], skipped: 0 };
  const links = taskLinksFromTable(raw);
  const ids =
    table === 'Chantiers' ? links.filter((l) => l.chantierId === id).map((l) => l.id) : descendantsIn(links, id);
  const index = new Map((raw.id ?? []).map((v, i) => [v, i]));
  const also = [];
  let skipped = 0;
  for (const tid of ids) {
    if (table === 'Tasks' && tid === id) continue;
    const cell = readTagsCell(raw.tags?.[index.get(tid)]);
    if (!cell.ok) {
      skipped += 1;
      continue;
    }
    const missing = addedTags(cell.tags, [...cell.tags, ...added]).filter((t) => !cell.tags.includes(t));
    if (!missing.length) continue;
    const next = [...cell.tags, ...missing];
    if (next.length > TAGS_MAX_COUNT) {
      skipped += 1;
      continue;
    }
    also.push({ table: 'Tasks', id: tid, changes: { tags: next }, before: { tags: cell.tags } });
  }
  return { also, skipped };
}
