import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { dbPool } from "../database/index.ts";

// What the dashboard login keeps in a session
declare module "express-session" {
  interface SessionData {
    oauthState: string;
    twitchId: string;
    twitchLogin: string;
    discordRequest: { state: string; channel: string };
  }
}

const secret = process.env["SESSION_SECRET"];
if (!secret) {
  throw new Error("env variable SESSION_SECRET must be set");
}

const PgStore = connectPgSimple(session);
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

export default session({
  store: new PgStore({ pool: dbPool }),
  secret,
  name: "askobot.sid",
  resave: false,
  // No cookie and no row for visitors who never log in
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env["APP_ENV"] !== "development",
    maxAge: THIRTY_DAYS,
  },
});
