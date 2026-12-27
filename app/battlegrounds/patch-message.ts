import { getLatestPatch } from "./cards.ts";

export function getPatchMessage(): string {
  const latestPatch = getLatestPatch("fr");
  if (!latestPatch) return "Aucune information sur le dernier patch pour le moment 🤔";

  const publishedDate = new Date(latestPatch.publishedAt).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const season = latestPatch.season.replace("Season", "Saison");

  return `Patch ${latestPatch.version} (${season}, sorti le ${publishedDate}) : ${latestPatch.url}`;
}
