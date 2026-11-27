import test from 'node:test';
import assert from 'node:assert/strict';
import { splitByWeights, toCents } from '../src/domain/money.js';
import { computeBalances, settle } from '../src/domain/balances.js';

test('splitByWeights : somme exacte malgre les arrondis', () => {
  const parts = splitByWeights(1000, [1, 1, 1]); // 10.00 / 3
  assert.equal(parts.reduce((a, b) => a + b, 0), 1000);
  assert.deepEqual(parts.sort((a, b) => b - a), [334, 333, 333]);
});

test('splitByWeights : parts ponderees', () => {
  const parts = splitByWeights(1000, [3, 1]); // 75% / 25%
  assert.deepEqual(parts, [750, 250]);
});

function groupFixture() {
  return {
    members: [
      { id: 'a', name: 'Axel' },
      { id: 'b', name: 'Marie' },
      { id: 'c', name: 'Leo' },
    ],
    expenses: [
      {
        id: 'e1',
        paidBy: 'a',
        amountCents: toCents(30), // Axel paie 30, partage egal entre les 3
        shares: [
          { memberId: 'a', cents: 1000 },
          { memberId: 'b', cents: 1000 },
          { memberId: 'c', cents: 1000 },
        ],
      },
    ],
  };
}

test('computeBalances : le payeur est crediteur', () => {
  const b = computeBalances(groupFixture());
  const byId = Object.fromEntries(b.map((x) => [x.memberId, x.netCents]));
  assert.equal(byId.a, 2000); // a avance 30, doit 10 => +20
  assert.equal(byId.b, -1000);
  assert.equal(byId.c, -1000);
  assert.equal(b.reduce((s, x) => s + x.netCents, 0), 0); // somme nulle
});

test('settle : regle tout le monde en virements minimaux', () => {
  const transfers = settle(groupFixture());
  assert.equal(transfers.length, 2);
  for (const t of transfers) {
    assert.equal(t.toId, 'a');
    assert.equal(t.amountCents, 1000);
  }
});
