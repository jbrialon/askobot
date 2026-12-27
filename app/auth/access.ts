import type { NextFunction, Request, Response } from "express";
import channelStore from "../channels/channel-store.ts";
import type { Channel } from "../channels/types.ts";

export function isAdmin(twitchId: string): boolean {
  return twitchId === process.env["ADMIN_TWITCH_ID"];
}

// Logins of the channels this user can manage on the dashboard
export function getManagedChannels(twitchId: string): string[] {
  if (isAdmin(twitchId)) {
    return channelStore.getLogins();
  }

  const channel = channelStore.findById(twitchId);
  return channel?.status === "approved" ? [channel.twitchLogin] : [];
}

// The admin can always log in
export function canLogIn(twitchId: string): boolean {
  return isAdmin(twitchId) || getManagedChannels(twitchId).length > 0;
}

// The channel from the URL, only if the logged-in user manages it
export function findManagedChannel(req: Request, res: Response): Channel | undefined {
  const channel = channelStore.findByLogin(req.params["channel"]);
  const managedLogins = getManagedChannels(req.session.twitchId!);

  if (!channel || !managedLogins.includes(channel.twitchLogin)) {
    res.status(403).json({ error: "Not your channel" });
    return undefined;
  }
  return channel;
}

export function requireLogin(req: Request, res: Response, next: NextFunction): void {
  const twitchId = req.session.twitchId;

  if (!twitchId || !canLogIn(twitchId)) {
    res.status(401).json({ error: "Not logged in" });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const twitchId = req.session.twitchId;

  if (!twitchId || !isAdmin(twitchId)) {
    res.status(403).json({ error: "Admin only" });
    return;
  }
  next();
}
