import { type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { liveQuery } from 'dexie';
import { from } from 'rxjs';

/** Wraps a Dexie query in a signal that re-emits whenever the underlying tables change. */
export function liveSignal<T>(query: () => Promise<T>, initialValue: T): Signal<T> {
  return toSignal(from(liveQuery(query)), { initialValue });
}
