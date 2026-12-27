import { OAuth2Scopes, PermissionFlagsBits, PermissionsBitField } from "discord.js";
import { z } from "zod";

const redirectUri = `${process.env["APP_URL"]}/api/discord/callback`;

const permissions = new PermissionsBitField([
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.EmbedLinks,
]);

const tokenSchema = z.object({ guild: z.object({ id: z.string() }) });

export function getAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env["DISCORD_CLIENT_ID"] ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: `${OAuth2Scopes.Bot} ${OAuth2Scopes.ApplicationsCommands}`,
    permissions: permissions.bitfield.toString(),
    state,
  });
  return `https://discord.com/oauth2/authorize?${params}`;
}

// The guild_id in the callback URL can be edited, the one Discord sends with the token can't
export async function fetchAddedGuildId(code: string): Promise<string> {
  const response = await fetch("https://discord.com/api/v10/oauth2/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: process.env["DISCORD_CLIENT_ID"] ?? "",
      client_secret: process.env["DISCORD_CLIENT_SECRET"] ?? "",
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });
  if (!response.ok) {
    throw new Error(`Discord token exchange failed: HTTP ${response.status}`);
  }
  return tokenSchema.parse(await response.json()).guild.id;
}
