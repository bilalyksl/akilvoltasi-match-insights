import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRefreshScheduler } from '../src/lib/refreshScheduler.ts';
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

test('continuous leaderboard events are throttled without postponing forever', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  let requests = 0;
  const queue = createRefreshScheduler(async () => { requests++; }, 15_000);
  queue.request(); t.mock.timers.tick(0); await flush();
  for (let second = 1; second <= 60; second++) {
    queue.request(); t.mock.timers.tick(1000); await flush();
  }
  assert.equal(requests, 5); // Initial read plus four refreshes, despite 60 events.
  queue.stop();
});

test('in-flight refreshes never overlap and a mutation gets one trailing refresh', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  let requests = 0, release;
  const queue = createRefreshScheduler(async () => {
    requests++;
    if (requests === 1) await new Promise(resolve => { release = resolve; });
  }, 1000);
  queue.request(); t.mock.timers.tick(0); await flush();
  for (let i = 0; i < 100; i++) queue.request();
  t.mock.timers.tick(5000); await flush(); assert.equal(requests, 1);
  release(); await flush(); t.mock.timers.tick(0); await flush();
  assert.equal(requests, 2);
  queue.request(); queue.stop(); t.mock.timers.tick(5000); await flush();
  assert.equal(requests, 2);
});

test('a rejected request does not stop subsequent refreshes', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  let requests = 0;
  const queue = createRefreshScheduler(async () => { requests++; throw new Error('offline'); }, 1000);
  queue.request(); t.mock.timers.tick(0); await flush();
  queue.request(); t.mock.timers.tick(1000); await flush();
  assert.equal(requests, 2); queue.stop();
});
