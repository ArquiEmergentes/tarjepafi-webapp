import { DestroyRef } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { CursorPage } from '../infrastructure/cursor-page';
import { PollingService } from './polling.service';

/** DestroyRef manual para simular que la pantalla se cierra. */
function fakeDestroyRef() {
  const callbacks: (() => void)[] = [];
  const ref: DestroyRef = {
    onDestroy: (cb: () => void) => {
      callbacks.push(cb);
      return () => undefined;
    },
    destroyed: false,
  } as unknown as DestroyRef;
  return { ref, destroy: () => callbacks.forEach((cb) => cb()) };
}

describe('PollingService', () => {
  const service = new PollingService();

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('pide la primera página sin after y luego continúa con el último nextCursor', () => {
    const { ref } = fakeDestroyRef();
    const calls: (string | null)[] = [];
    const pages: CursorPage<number>[] = [
      { items: [3, 2, 1], nextCursor: '3' },
      { items: [], nextCursor: '3' },
      { items: [4], nextCursor: '4' },
    ];
    const received: number[][] = [];
    service
      .cursor<number>((after) => {
        calls.push(after);
        return of(pages[calls.length - 1] ?? { items: [], nextCursor: '4' });
      }, { intervalMs: 2000, destroyRef: ref })
      .subscribe((p) => received.push(p.items));

    vi.advanceTimersByTime(0);
    vi.advanceTimersByTime(2000);
    vi.advanceTimersByTime(2000);
    vi.advanceTimersByTime(2000);

    expect(calls).toEqual([null, '3', '3', '4']);
    expect(received).toEqual([[3, 2, 1], [], [4], []]);
  });

  it('puede empezar desde un cursor conocido', () => {
    const { ref } = fakeDestroyRef();
    const calls: (string | null)[] = [];
    service
      .cursor<number>((after) => {
        calls.push(after);
        return of({ items: [], nextCursor: after });
      }, { intervalMs: 2000, after: '120', destroyRef: ref })
      .subscribe();
    vi.advanceTimersByTime(0);
    expect(calls).toEqual(['120']);
  });

  it('se detiene al salir de la pantalla', () => {
    const { ref, destroy } = fakeDestroyRef();
    let calls = 0;
    service.every(() => { calls++; return of(calls); }, { intervalMs: 5000, destroyRef: ref }).subscribe();
    vi.advanceTimersByTime(0);
    vi.advanceTimersByTime(5000);
    expect(calls).toBe(2);
    destroy();
    vi.advanceTimersByTime(20000);
    expect(calls).toBe(2);
  });

  it('un error no detiene el polling y se informa', () => {
    const { ref } = fakeDestroyRef();
    const errors: unknown[] = [];
    let calls = 0;
    const fetch = (): Observable<number> => (++calls === 1 ? throwError(() => new Error('red')) : of(calls));
    const values: number[] = [];
    service.every(fetch, { intervalMs: 5000, destroyRef: ref, onError: (e) => errors.push(e) }).subscribe((v) => values.push(v));
    vi.advanceTimersByTime(0);
    vi.advanceTimersByTime(5000);
    expect(errors).toHaveLength(1);
    expect(values).toEqual([2]);
  });

  it('no solapa consultas: si una tarda más que el intervalo, no lanza otra', () => {
    const { ref } = fakeDestroyRef();
    let started = 0;
    const slow = () => new Observable<number>((sub) => {
      started++;
      const t = setTimeout(() => { sub.next(started); sub.complete(); }, 7000);
      return () => clearTimeout(t);
    });
    service.every(slow, { intervalMs: 2000, destroyRef: ref }).subscribe();
    vi.advanceTimersByTime(6000);
    expect(started).toBe(1);
  });
});
