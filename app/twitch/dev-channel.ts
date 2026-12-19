// The only channel the bot joins in development, so it never answers on the real streams
export function getDevChannel(): string | undefined {
  return process.env["DEV_CHANNEL"]?.toLowerCase() || undefined;
}

// Twitch CLI test events come from a fake "testbroadcaster", they go to the dev channel instead
export function resolveEventChannel(broadcasterLogin: string | undefined): string | undefined {
  if (broadcasterLogin === "testbroadcaster") return getDevChannel();
  return broadcasterLogin;
}
