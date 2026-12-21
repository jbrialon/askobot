import { randomBytes } from "node:crypto";
import { Router, type Response } from "express";
import { getTokenInfo } from "@twurple/auth";
import { getUserOauthTokens } from "../twitch/auth-clients.ts";
import { getManagedChannels, isAdmin, requireLogin } from "./access.ts";

const router = Router();

const loginRedirectUri = `${process.env["APP_URL"]}/api/auth/callback`;

type LoginError = "denied" | "failed" | "not-registered";

function redirectWithError(res: Response, error: LoginError): void {
  res.redirect(`/dashboard?error=${error}`);
}

router.get("/login", (req, res) => {
  const state = randomBytes(32).toString("hex");
  req.session.oauthState = state;

  const params = new URLSearchParams({
    client_id: process.env["TWITCH_CLIENT_ID"] ?? "",
    redirect_uri: loginRedirectUri,
    response_type: "code",
    scope: "", // No scope: the login only needs to know who the user is
    state,
  });

  req.session.save((saveError) => {
    if (saveError) {
      console.error("[Auth] Could not save the session:", saveError);
      redirectWithError(res, "failed");
      return;
    }
    res.redirect(`https://id.twitch.tv/oauth2/authorize?${params}`);
  });
});

router.get("/callback", async (req, res) => {
  const { code, state, error } = req.query;
  const savedState = req.session.oauthState;
  // A state is only valid once
  delete req.session.oauthState;

  if (error) {
    redirectWithError(res, "denied");
    return;
  }
  if (!savedState || state !== savedState || typeof code !== "string") {
    redirectWithError(res, "failed");
    return;
  }

  try {
    const tokens = await getUserOauthTokens({ code, redirectUri: loginRedirectUri });
    const tokenInfo = await getTokenInfo(tokens.accessToken);
    const twitchId = tokenInfo.userId;
    const twitchLogin = tokenInfo.userName;

    if (!twitchId || !twitchLogin) {
      redirectWithError(res, "failed");
      return;
    }
    if (getManagedChannels(twitchId).length === 0) {
      redirectWithError(res, "not-registered");
      return;
    }

    // A new session id at login
    req.session.regenerate((regenerateError) => {
      if (regenerateError) {
        console.error("[Auth] Could not regenerate the session:", regenerateError);
        redirectWithError(res, "failed");
        return;
      }
      req.session.twitchId = twitchId;
      req.session.twitchLogin = twitchLogin;
      req.session.save(() => res.redirect("/dashboard"));
    });
  } catch (loginError) {
    console.error("[Auth] Login failed:", loginError);
    redirectWithError(res, "failed");
  }
});

router.get("/me", requireLogin, (req, res) => {
  const twitchId = req.session.twitchId!;

  res.json({
    twitchId,
    login: req.session.twitchLogin,
    isAdmin: isAdmin(twitchId),
    channels: getManagedChannels(twitchId),
  });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("askobot.sid");
    res.json({ ok: true });
  });
});

export default router;
