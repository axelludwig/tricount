import { randomUUID } from 'node:crypto';

/** Identifiant court et lisible, unique en pratique. */
export function newId(prefix = '') {
  const id = randomUUID().replace(/-/g, '').slice(0, 12);
  return prefix ? `${prefix}_${id}` : id;
}
