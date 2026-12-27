import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, it } from "node:test";
import express from "express";

process.env["DISABLE_BOTS"] = "true";
process.env["TWITCH_EVENTSUB_SECRET"] = "test-secret";

const { default: eventSubRouter } = await import("../twitch/eventsub-router.ts");

// Parsing then writing this JSON again gives a different text: spaces, \u0026 and \/ are lost
const BODY = String.raw`{ "challenge": "Tom \u0026 Jerry \/ é", "subscription": { "type": "stream.online" } }`;

let server: ReturnType<express.Express["listen"]>;
let url = "";

before(async () => {
  const app = express();
  app.use("/eventsub", eventSubRouter);
  app.use(express.json());
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}/eventsub`;
});

after(() => {
  server.close();
});

function sign(body: string): string {
  return `sha256=${crypto.createHmac("sha256", "test-secret").update(`idnow${body}`).digest("hex")}`;
}

function send(body: string, signature?: string): Promise<Response> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Twitch-Eventsub-Message-Id": "id",
    "Twitch-Eventsub-Message-Timestamp": "now",
    "Twitch-Eventsub-Message-Type": "webhook_callback_verification",
  };
  if (signature !== undefined) headers["Twitch-Eventsub-Message-Signature"] = signature;
  return fetch(url, { method: "POST", headers, body });
}

it("accepts a signed body whose JSON would be written differently by Node", async () => {
  assert.notEqual(JSON.stringify(JSON.parse(BODY)), BODY);

  const response = await send(BODY, sign(BODY));
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "Tom & Jerry / é");
});

it("refuses a body changed after it was signed", async () => {
  assert.equal((await send(BODY.replace("Tom", "Tim"), sign(BODY))).status, 403);
});

it("refuses a missing, short or wrong signature", async () => {
  assert.equal((await send(BODY)).status, 403);
  assert.equal((await send(BODY, "sha256=abc")).status, 403);
  assert.equal((await send(BODY, `sha256=${"0".repeat(64)}`)).status, 403);
});
