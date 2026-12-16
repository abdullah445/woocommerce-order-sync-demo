/**
 * Retry classification: decides whether a failed send is worth retrying.
 *
 * Rule of thumb:
 * - 429 (rate limited) and 5xx (server error): transient, retry.
 * - Network failures (no HTTP status at all): transient, retry.
 * - Other 4xx (bad request, auth, not found): our payload/request is wrong;
 *   retrying the identical request will fail identically, so don't.
 */
export function classifyError(error) {
  const status = error?.status ?? error?.statusCode ?? null;

  if (status === null) {
    return { retryable: true, category: 'network', status: null };
  }
  if (status === 429) {
    return { retryable: true, category: 'rate_limited', status };
  }
  if (status >= 500) {
    return { retryable: true, category: 'server_error', status };
  }
  return { retryable: false, category: 'client_error', status };
}

/**
 * Exponential backoff with a cap: 1s, 2s, 4s, 8s, ... up to 60s.
 * `attempt` starts at 1 for the first retry. A real system would add jitter
 * so many workers don't retry in lockstep; kept simple here for clarity.
 */
export function backoffDelayMs(attempt) {
  if (!Number.isInteger(attempt) || attempt < 1) {
    throw new TypeError('attempt must be a positive integer');
  }
  return Math.min(1000 * 2 ** (attempt - 1), 60_000);
}
