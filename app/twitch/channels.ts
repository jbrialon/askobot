import config from "../../config.js";

// ensure twitch logins are lowercase
export function findChannel(name: unknown) {
  if (typeof name !== "string") return undefined;

  const login = name.toLowerCase();
  return config.channels.find((channel) => channel.twitchChannel === login);
}
