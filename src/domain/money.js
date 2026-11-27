/**
 * Tout l'argent est manipule en centimes (entiers) pour eviter les erreurs
 * de virgule flottante. Conversion uniquement aux frontieres (API/UI).
 */

export function toCents(amount) {
  const n = typeof amount === 'string' ? Number(amount.replace(',', '.')) : Number(amount);
  if (!Number.isFinite(n)) throw new Error(`Montant invalide: ${amount}`);
  return Math.round(n * 100);
}

export function toAmount(cents) {
  return Math.round(cents) / 100;
}

/**
 * Repartit `totalCents` selon des poids entiers/positifs.
 * Le reste (du a l'arrondi) est distribue centime par centime aux premiers
 * participants, de facon deterministe, pour que la somme soit exacte.
 */
export function splitByWeights(totalCents, weights) {
  const sumW = weights.reduce((a, w) => a + w, 0);
  if (sumW <= 0) throw new Error('La somme des parts doit etre positive');

  const raw = weights.map((w) => (totalCents * w) / sumW);
  const floored = raw.map((x) => Math.floor(x));
  let remainder = totalCents - floored.reduce((a, b) => a + b, 0);

  // On attribue le reste aux parts dont la fraction perdue est la plus grande.
  const order = raw
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac);

  const result = floored.slice();
  for (let k = 0; k < order.length && remainder > 0; k++) {
    result[order[k].i] += 1;
    remainder -= 1;
  }
  return result;
}
