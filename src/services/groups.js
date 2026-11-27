import { getDb, persist } from '../db/store.js';
import { newId } from '../util/id.js';
import { AppError, notFound } from '../util/errors.js';
import { toCents, splitByWeights } from '../domain/money.js';
import { computeBalances, settle } from '../domain/balances.js';

/* ----------------------------- Groupes --------------------------------- */

export async function createGroup({ name, currency = 'EUR', members = [] }) {
  if (!name || !name.trim()) throw new AppError('Le nom du groupe est requis');
  const group = {
    id: newId('grp'),
    name: name.trim(),
    currency,
    createdAt: new Date().toISOString(),
    members: [],
    expenses: [],
  };
  getDb().groups[group.id] = group;
  for (const m of members) addMemberSync(group, m);
  await persist();
  return group;
}

export function listGroups() {
  return Object.values(getDb().groups).map((g) => ({
    id: g.id,
    name: g.name,
    currency: g.currency,
    members: g.members.length,
    expenses: g.expenses.length,
    createdAt: g.createdAt,
  }));
}

export function getGroup(groupId) {
  const g = getDb().groups[groupId];
  if (!g) throw notFound('Groupe');
  return g;
}

export async function deleteGroup(groupId) {
  getGroup(groupId);
  delete getDb().groups[groupId];
  await persist();
}

/* ----------------------------- Membres --------------------------------- */

function addMemberSync(group, name) {
  const clean = String(name || '').trim();
  if (!clean) throw new AppError('Le nom du membre est requis');
  if (group.members.some((m) => m.name.toLowerCase() === clean.toLowerCase())) {
    throw new AppError(`Le membre "${clean}" existe deja`, 409);
  }
  const member = { id: newId('mbr'), name: clean };
  group.members.push(member);
  return member;
}

export async function addMember(groupId, name) {
  const group = getGroup(groupId);
  const member = addMemberSync(group, name);
  await persist();
  return member;
}

export function findMemberByName(group, name) {
  const clean = String(name || '').trim().toLowerCase();
  return group.members.find((m) => m.name.toLowerCase() === clean);
}

export function resolveMember(group, ref) {
  if (!ref) return undefined;
  return group.members.find((m) => m.id === ref) || findMemberByName(group, ref);
}

/* ----------------------------- Depenses -------------------------------- */

/**
 * Construit la liste des parts (en centimes) a partir d'une specification :
 *   { type: 'equal', between?: [ref...] }         repartition egale
 *   { type: 'shares', shares: { ref: poids } }    parts ponderees
 *   { type: 'amounts', amounts: { ref: montant } } montants exacts
 */
function buildShares(group, totalCents, split) {
  const spec = split || { type: 'equal' };
  const ids = (refs) =>
    refs.map((r) => {
      const m = resolveMember(group, r);
      if (!m) throw new AppError(`Membre inconnu dans la repartition: "${r}"`);
      return m.id;
    });

  if (spec.type === 'amounts') {
    const entries = Object.entries(spec.amounts || {});
    if (!entries.length) throw new AppError('Repartition "amounts" vide');
    const shares = entries.map(([ref, amt]) => {
      const m = resolveMember(group, ref);
      if (!m) throw new AppError(`Membre inconnu: "${ref}"`);
      return { memberId: m.id, cents: toCents(amt) };
    });
    const sum = shares.reduce((a, s) => a + s.cents, 0);
    if (sum !== totalCents) {
      throw new AppError(
        `La somme des parts (${sum / 100}) doit egaler le montant (${totalCents / 100})`,
      );
    }
    return shares;
  }

  if (spec.type === 'shares') {
    const entries = Object.entries(spec.shares || {});
    if (!entries.length) throw new AppError('Repartition "shares" vide');
    const memberIds = ids(entries.map(([ref]) => ref));
    const weights = entries.map(([, w]) => Number(w));
    if (weights.some((w) => !Number.isFinite(w) || w <= 0)) {
      throw new AppError('Les parts doivent etre des nombres positifs');
    }
    const cents = splitByWeights(totalCents, weights);
    return memberIds.map((memberId, i) => ({ memberId, cents: cents[i] }));
  }

  // equal (defaut)
  const memberIds = spec.between && spec.between.length
    ? ids(spec.between)
    : group.members.map((m) => m.id);
  if (!memberIds.length) throw new AppError('Aucun membre pour la repartition');
  const cents = splitByWeights(totalCents, memberIds.map(() => 1));
  return memberIds.map((memberId, i) => ({ memberId, cents: cents[i] }));
}

export async function addExpense(groupId, input) {
  const group = getGroup(groupId);
  const { description, amount, paidBy, date, category, split } = input;

  if (!description || !description.trim()) throw new AppError('La description est requise');
  const totalCents = toCents(amount);
  if (totalCents <= 0) throw new AppError('Le montant doit etre positif');

  const payer = resolveMember(group, paidBy);
  if (!payer) throw new AppError(`Payeur inconnu: "${paidBy}"`);

  const shares = buildShares(group, totalCents, split);

  const expense = {
    id: newId('exp'),
    description: description.trim(),
    amountCents: totalCents,
    paidBy: payer.id,
    category: category || 'Autre',
    date: date || new Date().toISOString().slice(0, 10),
    shares,
    createdAt: new Date().toISOString(),
  };
  group.expenses.push(expense);
  await persist();
  return expense;
}

export async function deleteExpense(groupId, expenseId) {
  const group = getGroup(groupId);
  const idx = group.expenses.findIndex((e) => e.id === expenseId);
  if (idx === -1) throw notFound('Depense');
  const [removed] = group.expenses.splice(idx, 1);
  await persist();
  return removed;
}

/* ----------------------------- Vues ------------------------------------ */

export function getGroupSummary(groupId) {
  const group = getGroup(groupId);
  const balances = computeBalances(group);
  const totalCents = group.expenses.reduce((a, e) => a + e.amountCents, 0);
  return {
    group: {
      id: group.id,
      name: group.name,
      currency: group.currency,
      createdAt: group.createdAt,
    },
    members: group.members,
    expenses: group.expenses,
    totalCents,
    total: totalCents / 100,
    balances,
    settlement: settle(group),
  };
}
