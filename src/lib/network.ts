import { useSyncExternalStore } from 'react';

// Tracks every Supabase request so the UI can show progress, a "slow connection" notice,
// and an offline notice, without each screen having to do it itself.

export const SLOW_AFTER_MS = 4000; // show "slow connection" after this long
export const TIMEOUT_MS = 30000; // give up on a request after this long

type State = { pending: number; offline: boolean; oldestStart: number | null };
let state: State = { pending: 0, offline: false, oldestStart: null };
const starts = new Map<number, number>();
let nextId = 1;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  const oldest = starts.size ? Math.min(...starts.values()) : null;
  state = { ...state, ...patch, pending: starts.size, oldestStart: oldest };
  listeners.forEach((l) => l());
}

export function useNetwork(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

// Drop-in replacement for fetch: counts in-flight requests, enforces a timeout, tracks offline status.
export const trackedFetch: typeof fetch = async (input, init) => {
  const id = nextId++;
  starts.set(id, Date.now());
  set({});
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, TIMEOUT_MS);
  const outer = init?.signal;
  if (outer) {
    if (outer.aborted) ctrl.abort();
    else outer.addEventListener('abort', () => ctrl.abort());
  }
  try {
    const res = await fetch(input, { ...init, signal: ctrl.signal });
    if (state.offline) set({ offline: false });
    return res;
  } catch (e) {
    if (timedOut) {
      set({ offline: true });
      throw new Error('request_timeout');
    }
    if (!outer?.aborted) set({ offline: true });
    throw e;
  } finally {
    clearTimeout(timer);
    starts.delete(id);
    set({});
  }
};
