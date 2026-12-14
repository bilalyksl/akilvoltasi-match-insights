/** Coalesces invalidations without starving updates under a continuous event stream. */
export function createRefreshScheduler(load: () => Promise<void>, minimumInterval: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false, dirty = false, stopped = false, lastStarted = -Infinity;
  const schedule = () => {
    if (stopped || running || timer !== undefined || !dirty) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (stopped) return;
      dirty = false;
      running = true;
      lastStarted = Date.now();
      void Promise.resolve().then(load).catch(() => {
        // Callers own error presentation. A failed refresh must not lock the queue.
      }).finally(() => { running = false; schedule(); });
    }, Math.max(0, minimumInterval - (Date.now() - lastStarted)));
  };
  return {
    request() { dirty = true; schedule(); },
    stop() { stopped = true; dirty = false; clearTimeout(timer); },
  };
}
