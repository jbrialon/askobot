import { fetchLeaderboardData } from "./leaderboard.ts";
import { LEADERBOARD_TYPES } from "./types.ts";
import type { LeaderboardPlayer } from "./types.ts";
import { getFrenchOrdinal } from "../utils/utils.ts";

/**
 * Remembers the streamer's EU solo rank when the stream starts, to compare it when the stream ends
 * Kept in memory: a restart during a stream means no recap for that stream
 */

// Shorter than one Battlegrounds game (~30 min), so a shorter stream has nothing to recap
const MIN_SESSION_DURATION = 20 * 60 * 1000;

export interface SessionRank {
  start: LeaderboardPlayer;
  end: LeaderboardPlayer;
}

interface SessionStart {
  player: LeaderboardPlayer;
  startedAt: number;
}

const sessionStarts = new Map<string, SessionStart>();

export const saveStartRank = async (channel: string, battletag: string): Promise<void> => {
  const startedAt = Date.now();
  const player = await fetchLeaderboardData([battletag], LEADERBOARD_TYPES.BATTLEGROUNDS);
  if (player) {
    sessionStarts.set(channel, { player, startedAt });
  }
};

/**
 * Returns the start and end ranks of the session, then forgets the start rank
 * Returns null if the stream lasted less than 20 minutes, or the streamer wasn't on the leaderboard
 */
export const endSessionRank = async (channel: string, battletag: string): Promise<SessionRank | null> => {
  const sessionStart = sessionStarts.get(channel);
  sessionStarts.delete(channel);
  if (!sessionStart) return null;
  if (Date.now() - sessionStart.startedAt < MIN_SESSION_DURATION) return null;

  const end = await fetchLeaderboardData([battletag], LEADERBOARD_TYPES.BATTLEGROUNDS);
  return end ? { start: sessionStart.player, end } : null;
};

/**
 * Describes the session with the differences already computed, so the model doesn't do the math
 * @example "started 12ème at 9100 MMR, ended 8ème at 9350 MMR (+250 MMR, climbed 4 places)"
 */
export const describeSessionRank = (sessionRank: SessionRank): string => {
  const { start, end } = sessionRank;
  const ratingChange = end.rating - start.rating;
  const signedRatingChange = ratingChange > 0 ? `+${ratingChange}` : `${ratingChange}`;

  // The rank goes down when climbing
  const placesChange = start.rank - end.rank;
  if (placesChange === 0) {
    return `went from ${start.rating} to ${end.rating} MMR (${signedRatingChange} MMR), still ${getFrenchOrdinal(end.rank)}`;
  }

  const placesText = placesChange > 0 ? `climbed ${placesChange} places` : `lost ${Math.abs(placesChange)} places`;

  return `started ${getFrenchOrdinal(start.rank)} at ${start.rating} MMR, ended ${getFrenchOrdinal(end.rank)} at ${end.rating} MMR (${signedRatingChange} MMR, ${placesText})`;
};
