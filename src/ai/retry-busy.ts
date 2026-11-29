/**
 * One more try when the server was busy or the network blinked (0z338, hardened 0z392):
 * - Busy (429 / 5xx): waits `RETRY_AFTER_MS` (default 8 s) for the spike to pass, then tries once more.
 * - Brief network hiccup (Wi-Fi / cell handoff): waits only `NETWORK_RETRY_AFTER_MS` (1.8 s), so
 *   a transient drop recovers fast and a truly offline phone surfaces "Not Delivered" promptly
 *   instead of hanging on "typing…" for 8 seconds.
 * - Timeout or refusal (402 no shells, 4xx): never retried blindly.
 * - Caller `signal`: aborts any pending retry wait immediately so Stop / Edit / Rewind never fires
 *   a ghost second request in the background.
 */
export type AttemptFailureKind = 'busy' | 'network' | 'timeout';

export type Attempt<T> = {
  value: T | null;
  transient: boolean;
  kind?: AttemptFailureKind;
};

/** Past this the first try was slow (a timeout or close to it), so the user has waited enough. */
export const RETRY_IF_FAILED_WITHIN_MS = 15_000;
/** How long to wait before the second try on a server/model busy spike. */
export const RETRY_AFTER_MS = 8_000;
/** Shorter pause on a dropped connection: catches a Wi-Fi/4G handoff without stalling offline UX. */
export const NETWORK_RETRY_AFTER_MS = 1_800;

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function retryBusy<T>(
  attempt: () => Promise<Attempt<T>>,
  options: {
    now?: () => number;
    wait?: (ms: number) => Promise<void>;
    signal?: AbortSignal;
    retryAfterMs?: number;
  } = {},
): Promise<T | null> {
  const now = options.now ?? Date.now;
  const { signal } = options;
  if (signal?.aborted) return null;

  const started = now();
  const first = await attempt();
  if (signal?.aborted) return null;
  if (first.value != null || !first.transient || first.kind === 'timeout' || now() - started > RETRY_IF_FAILED_WITHIN_MS) {
    return first.value;
  }

  const delay = first.kind === 'network' ? NETWORK_RETRY_AFTER_MS : (options.retryAfterMs ?? RETRY_AFTER_MS);
  if (options.wait) {
    await options.wait(delay);
    if (signal?.aborted) return null;
  } else {
    const keptWaiting = await waitWithSignal(delay, signal);
    if (!keptWaiting) return null;
  }

  const second = await attempt();
  return signal?.aborted ? null : second.value;
}

/** A status worth trying again: too many requests, or the server or its model busy. */
export function isTransientStatus(status: number) {
  return status === 429 || status >= 500;
}
