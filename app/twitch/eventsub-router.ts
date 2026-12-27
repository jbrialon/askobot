import express, { Router } from "express";
import { eventSubMiddleware } from "./eventsub-middleware.ts";

const router = Router();

// The signature is made from the exact bytes Twitch sent, so the body is only parsed once it's verified
router.post("/", express.raw({ type: "application/json" }), eventSubMiddleware);

export default router;
