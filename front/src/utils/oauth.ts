// Random string sent to Twitch and checked on return, to be sure the reply belongs to this request
export function createNonce(byteCount = 32): string {
  const bytes = window.crypto.getRandomValues(new Uint8Array(byteCount));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
