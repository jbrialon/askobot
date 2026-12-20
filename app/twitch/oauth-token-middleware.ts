import type { NextFunction, Request, Response } from "express";
import { getUserOauthTokens } from "./auth-clients.ts";
import { getTokenInfo } from "@twurple/auth";
import { requestChannel } from "../channels/channel-lifecycle.ts";

export async function oAuthTokenMiddleWare(req: Request, res: Response, _next: NextFunction) {
  try {
    console.log("Received oAuth code from client, now validating the code with the Twitch API");
    const { code } = req.body;
    const tokens = await getUserOauthTokens({ code });

    if (!tokens || !tokens.accessToken || !tokens.refreshToken || !tokens.expiresIn) {
      const error = "Unable to get user oauth tokens from Twitch API using oauth client code";
      console.error(error);
      res.status(400).send(error);
      return;
    }
    console.log("Sucessfully got Twitch access and refresh tokens for the user");
    const tokenInfo = await getTokenInfo(tokens.accessToken);

    // userName is the Twitch login (lowercase), not the display name
    if (!tokenInfo?.userId || !tokenInfo.userName) {
      const error = "Unable to validate user oauth token with Twitch API";
      console.error(error);
      res.status(400).send(error);
      return;
    }

    console.log(`Twitch user ${tokenInfo.userName} (${tokenInfo.userId}) authorized Askobot`);
    const status = await requestChannel(tokenInfo.userId, tokenInfo.userName);

    // The callback page uses it to say "waiting for approval" or "ready"
    res.json({ status });
  } catch (err) {
    console.error(err);
    res.status(500).send("Unable to save the Twitch authorization");
  }
}
