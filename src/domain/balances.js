import { toAmount } from './money.js';

/**
 * Calcule le solde net (en centimes) de chaque membre :
 *   net = (ce qu'il a avance) - (ce qu'il doit)
 * Positif => on lui doit de l'argent. Negatif => il doit de l'argent.
 *
 * Chaque depense porte deja ses parts calculees en centimes (expense.shares),
 * donc le calcul est une simple somme, sans re-arrondi.
 */
export function computeBalances(group) {
  const net = new Map(group.members.map((m) => [m.id, 0]));

  for (const e of group.expenses) {
    net.set(e.paidBy, (net.get(e.paidBy) ?? 0) + e.amountCents);
    for (const s of e.shares) {
      net.set(s.memberId, (net.get(s.memberId) ?? 0) - s.cents);
    }
  }

  return group.members.map((m) => ({
    memberId: m.id,
    name: m.name,
    netCents: net.get(m.id) ?? 0,
    net: toAmount(net.get(m.id) ?? 0),
  }));
}

/**
 * Minimise le nombre de virements : algorithme glouton qui apparie le plus
 * gros creancier avec le plus gros debiteur jusqu'a solder tout le monde.
 */
export function settle(group) {
  const balances = computeBalances(group);
  const creditors = balances
    .filter((b) => b.netCents > 0)
    .map((b) => ({ ...b, remaining: b.netCents }))
    .sort((a, b) => b.remaining - a.remaining);
  const debtors = balances
    .filter((b) => b.netCents < 0)
    .map((b) => ({ ...b, remaining: -b.netCents }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci];
    const d = debtors[di];
    const amount = Math.min(c.remaining, d.remaining);
    if (amount > 0) {
      transfers.push({
        fromId: d.memberId,
        fromName: d.name,
        toId: c.memberId,
        toName: c.name,
        amountCents: amount,
        amount: toAmount(amount),
      });
    }
    c.remaining -= amount;
    d.remaining -= amount;
    if (c.remaining === 0) ci++;
    if (d.remaining === 0) di++;
  }

  return transfers;
}
