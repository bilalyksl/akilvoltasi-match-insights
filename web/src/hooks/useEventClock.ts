import { useEffect, useState } from 'react';
import type { GameEvent } from '../types/engagement';
export function useEventClock(events: GameEvent[]) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const current = Date.now(); setNow(current);
      const next = events.flatMap(event => [Date.parse(event.starts_at), Date.parse(event.ends_at)]).filter(time => time > current).sort((a, b) => a - b)[0];
      if (next !== undefined) timer = setTimeout(update, Math.min(next - current + 20, 2147483647));
    };
    update(); window.addEventListener('focus', update); document.addEventListener('visibilitychange', update);
    return () => { clearTimeout(timer); window.removeEventListener('focus', update); document.removeEventListener('visibilitychange', update); };
  }, [events]);
  return now;
}
