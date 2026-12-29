// Bound initialization/handshake as well as an RPC. The library's RPC timeout
// starts after connect(), so it cannot bound a stalled initial connection.
export async function withDeadline(operation, signal, cancel) {
  signal.throwIfAborted();
  let onAbort;
  const aborted = new Promise((_, reject) => {
    onAbort = () => {
      Promise.resolve().then(cancel).catch(() => {});
      reject(signal.reason);
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try { return await Promise.race([operation(), aborted]); }
  finally { signal.removeEventListener('abort', onAbort); }
}
