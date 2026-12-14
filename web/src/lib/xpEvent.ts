import type { GameEvent } from '../types/engagement';
export function activeXPEvent(events: GameEvent[], now: number) {
  return events.filter(event => event.is_active !== false && event.xp_multiplier > 1 && Date.parse(event.starts_at) <= now && Date.parse(event.ends_at) > now)
    .sort((a, b) => b.xp_multiplier - a.xp_multiplier || Date.parse(b.ends_at) - Date.parse(a.ends_at))[0];
}
