import { describe, it } from "node:test";
import assert from "node:assert";

import { isCategoryEnabled } from "../twitch/commands/types.ts";

describe("Command categories", () => {
  it("enables everything by default", () => {
    assert.strictEqual(isCategoryEnabled([], "battlegrounds"), true);
    assert.strictEqual(isCategoryEnabled([], "leaderboard"), true);
  });

  it("turns only the leaderboard off", () => {
    assert.strictEqual(isCategoryEnabled(["leaderboard"], "leaderboard"), false);
    assert.strictEqual(isCategoryEnabled(["leaderboard"], "battlegrounds"), true);
  });

  it("turns the leaderboard off with battlegrounds", () => {
    assert.strictEqual(isCategoryEnabled(["battlegrounds"], "leaderboard"), false);
    assert.strictEqual(isCategoryEnabled(["battlegrounds"], "general"), true);
  });
});
