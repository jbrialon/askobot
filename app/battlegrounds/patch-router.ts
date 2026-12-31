import { Router } from "express";
import { z } from "zod";
import { getLatestPatch } from "./cards.ts";
import { crawlAndSummarize, findPatchNotesUrls } from "./patch-crawler.ts";
import { getPatchData, setPatch } from "./patch-store.ts";

const router = Router();

const versionSchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d+)+$/);

const blizzardUrlSchema = z
  .string()
  .trim()
  .refine((url) => URL.canParse(url) && new URL(url).origin === "https://hearthstone.blizzard.com");

const patchSchema = z.object({
  version: versionSchema,
  urlFr: blizzardUrlSchema,
  urlEn: blizzardUrlSchema,
});

function buildPatchInfo() {
  return {
    patch: getPatchData(),
    cardsVersion: getLatestPatch()?.version ?? null,
  };
}

router.get("/", (_req, res) => {
  res.json(buildPatchInfo());
});

router.get("/notes", async (req, res) => {
  const parsed = versionSchema.safeParse(req.query["version"]);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid version" });
    return;
  }

  try {
    res.json({ notes: await findPatchNotesUrls(parsed.data) });
  } catch (error) {
    console.error("[Patch] Could not search the Blizzard patch notes:", error);
    res.status(502).json({ error: "Could not search the patch notes" });
  }
});

router.put("/", async (req, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid patch", issues: parsed.error.issues });
    return;
  }

  const { version, urlFr, urlEn } = parsed.data;

  try {
    const content = await crawlAndSummarize(urlFr, urlEn);
    setPatch(urlFr, urlEn, version, content, "manual");
    res.json(buildPatchInfo());
  } catch (error) {
    console.error(`[Patch] Could not summarize ${version}:`, error);
    res.status(502).json({ error: "Could not summarize the patch notes" });
  }
});

export default router;
