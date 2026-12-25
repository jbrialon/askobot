import type { NextFunction, Request, Response } from "express";
import channelStore from "../channels/channel-store.ts";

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

export function requireLogin(req: Request, res: Response, next: NextFunction): void {
  const twitchId = req.session.twitchId;

  if (!twitchId || getManagedChannels(twitchId).length === 0) {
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
