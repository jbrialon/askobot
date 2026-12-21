import "dotenv/config";
import { StaticAuthProvider, RefreshingAuthProvider, exchangeCode } from "@twurple/auth";
import { ApiClient } from "@twurple/api";

const clientId = process.env["TWITCH_CLIENT_ID"];
const clientSecret = process.env["TWITCH_CLIENT_SECRET"];
const accessToken = process.env["TWITCH_OAUTH"];
const signUpRedirectUri = `${process.env["APP_URL"]}/oauth-callback`;

if (!clientId || !clientSecret || !accessToken || !process.env["APP_URL"]) {
  throw new Error("env variables TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET, TWITCH_OAUTH, APP_URL must be set");
}

// used by the chatbot
export const staticAuthProvider = new StaticAuthProvider(clientId, accessToken, ["chat:read", "chat:edit", "channel:moderate"]);

// No user is added, so the API client only uses the app token
const refreshingAuthProvider = new RefreshingAuthProvider({
  clientId,
  clientSecret,
});

// The streamer's token is only used once to learn who they are, it's never stored
// Twitch wants the same redirect uri as the one the user was sent from (sign-up and login differ)
export async function getUserOauthTokens({ code, redirectUri = signUpRedirectUri }: { code: string; redirectUri?: string }) {
  return await exchangeCode(clientId!, clientSecret!, code, redirectUri);
}

export const apiClient = new ApiClient({
  authProvider: refreshingAuthProvider,
});
