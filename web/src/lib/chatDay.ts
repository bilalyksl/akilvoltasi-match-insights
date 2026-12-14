/** Chat days follow Turkey's civil clock regardless of the viewer's timezone. */
export function chatDayStart(now=Date.now()): number {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const part=(type:string)=>parts.find(p=>p.type===type)!.value;
  return Date.parse(`${part('year')}-${part('month')}-${part('day')}T00:00:00+03:00`);
}
