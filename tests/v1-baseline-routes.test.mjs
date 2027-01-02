import test from 'node:test';
import assert from 'node:assert/strict';
import { loadHabitat } from '../playtest/habitat-rules.mjs';
import { routeFixture, runTrace, runMatrix } from '../scripts/v1-baseline-routes.mjs';

test('seeded G3 fixtures validate and use the authored meadow dam preview', () => {
  for (const [home, day, target] of [['lodge', 1, 0], ['meadow', 4, 1], ['meadow', 4, 2], ['bend', 7, 0]]) {
    const state = routeFixture(home, day, target);
    assert.ok(loadHabitat(JSON.stringify(state)), `${home}/${day}/${target} fixture validates`);
    if (home === 'meadow') {
      assert.equal(state.placedDam.sections.every(section => section.target === target), true);
      assert.equal(state.placedDam.sections.every(section => section.level === target), true);
    }
  }
});

test('matched and closest-stocked routes complete via fixed-step movement and real actions', () => {
  const result = runMatrix();
  assert.equal(result.fixedStepSeconds, 0.05);
  assert.equal(result.rows.length, 21);
  assert.ok(result.rows.every(row => row.status === 'completed'), 'blocked routes remain visible and cannot silently count as a benefit');
  assert.ok(result.rows.every(row => row.validAfter));
  for (const row of result.rows) {
    assert.ok(row.steps > 0);
    assert.ok(row.totalDistance > 0);
    assert.equal(row.sourceStockAtStart, row.sourcePatch === 'aspen' ? 6 : 5);
    assert.equal(row.sourceStockAfter, 0, 'felling depletes the source in this one trip');
    assert.equal(row.foodAfterDelivery, 7);
    assert.equal(row.foodAfterRest, 5);
    assert.equal(typeof row.homeProtected, 'boolean');
    assert.equal(typeof row.homeFlooded, 'boolean');
    assert.ok(Number.isFinite(row.walking) && Number.isFinite(row.swimming));
  }
  const matched = result.rows.filter(row => row.routeClass === 'matched-alder');
  assert.ok(matched.every(row => row.sourcePatch === 'alder'));
  assert.equal(result.breakEven.timeTrips, null, 'construction travel was not measured');
  assert.equal(result.breakEven.materialTrips, null, 'recurring supply regrowth was not modeled');
  assert.deepEqual(result.crossingProbes.map(p => [p.target, p.crossingTrial, p.reached]), [
    [1, false, true], [1, true, false], [2, false, true], [2, true, false],
  ]);
  assert.ok(result.crossingProbes.every(p => p.validAfter));
  assert.ok(runTrace('lodge', 1).validAfter);
});
