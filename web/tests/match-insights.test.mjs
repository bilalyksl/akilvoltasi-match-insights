import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchInsights } from '../src/lib/matchInsights.ts';
const match = (overrides = {}) => ({room_id: 'a',game_mode:'classic',category:'bilim',score:200,correct_count:4,wrong_count:1,won:true,xp_earned:100,finished_at:'2026-09-10T12:00:00Z',...overrides});
test('empty and unanswered matches have no misleading accuracy or strongest category', () => {
  assert.equal(matchInsights([]).accuracy, null);
  assert.equal(matchInsights([match({correct_count:0,wrong_count:0})]).strongest, null);
});
test('accuracy weights answers, sorts recent first and does not mutate source', () => {
  const rows=[match(),match({room_id:'b',correct_count:0,wrong_count:1,won:false,xp_earned:0,finished_at:'2026-09-11T12:00:00Z'})];
  const summary=matchInsights(rows);
  assert.equal(summary.accuracy,67); assert.equal(summary.wins,1);assert.equal(summary.xp,100);
  assert.equal(summary.ordered[0].room_id,'b');assert.equal(rows[0].room_id,'a');
});
test('strongest category requires five answers and aggregates across modes', () => {
  const summary=matchInsights([match({category:'tarih',correct_count:1,wrong_count:0}), match(), match({game_mode:'risk_zinciri',correct_count:1,wrong_count:0})]);
  assert.deepEqual(summary.strongest,{category:'bilim',accuracy:83,answered:6});
});
