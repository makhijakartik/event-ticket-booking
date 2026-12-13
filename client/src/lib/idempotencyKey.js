/** A new key per attempt-set, so retries and double clicks cannot book twice. */
export const newKey = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
