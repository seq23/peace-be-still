// Coming back after a gap. Only the day she last saw her wish is kept, never how long she was gone, and the card
// that greets her shows once: the day is written down as soon as it is read, so a later open is an ordinary one.
export const AWAY_DAYS = 7;

/** Whole days from one 'YYYY-MM-DD' to another: counted on the calendar, so a clock change moves nothing. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);

export interface VisitStorage { read(): Promise<string | null>; write(text: string): Promise<void> }

export function createVisit(storage: VisitStorage) {
  /** The wish she has come back to, or null. */
  let back: string | null = null;
  let seen = '';
  let line: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();
  const publish = (next: string | null) => { back = next; listeners.forEach(listener => listener()); };

  async function note(wishId: string, day: string) {
    if (seen === `${wishId} ${day}`) return;
    // Not readable is "not known": no card, and today is written down all the same.
    const last = await storage.read().then(text => JSON.parse(text ?? 'null') as { wishId?: unknown; day?: unknown } | null).catch(() => null);
    const away = last?.wishId === wishId && typeof last.day === 'string' && daysBetween(last.day, day) >= AWAY_DAYS;
    publish(away ? wishId : null);
    seen = `${wishId} ${day}`;
    await storage.write(JSON.stringify({ wishId, day })).catch(() => undefined);
  }

  return {
    state: () => back,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    visit(wishId: string, day: string) {
      const run = line.then(() => note(wishId, day));
      line = run.catch(() => undefined);
      return run;
    },
    dismiss: () => publish(null),
  };
}
