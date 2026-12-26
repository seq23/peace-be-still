/** One read, and a second straight away when the first fails or is not done in `timeoutMs`. A screen that was left
 *  (`left` aborted) is never read again. The second failure is the caller's to show. */
export async function readTwice<T>(read: (signal: AbortSignal) => Promise<T>, left: AbortSignal, timeoutMs = 8000): Promise<T> {
  for (let last = false; ; last = true) {
    const request = new AbortController();
    const stop = () => request.abort();
    const timeout = setTimeout(stop, timeoutMs);
    left.addEventListener('abort', stop);
    if (left.aborted) stop();
    try {
      return await read(request.signal);
    } catch (error) {
      if (last || left.aborted) throw error;
    } finally {
      clearTimeout(timeout);
      left.removeEventListener('abort', stop);
    }
  }
}
