import { ActivityType, type ActivitiesOptions } from "discord.js";

import discordBot from "./discord-bot.ts";
import channelStore from "../channels/channel-store.ts";
import { ASKOS_VERSION } from "../core/version.ts";
import { getLiveChannels } from "../twitch/channel-data.ts";

const ROTATION_INTERVAL = 60 * 1000; // 1 minute

const MISCHIEF_LINES = [
  "Fomente un mauvais coup, ne dites rien aux streamers",
  "Mène des expériences non autorisées sur le chat",
  "Enregistre tout ce que vous dites, pour la science",
  "Peste contre le matchmaking",
  "Sauve le monde, de rien",
  "Prépare un gâteau, promis ce n'est pas un mensonge",
];

const SPYING_VERBS = ["Espionne", "Infiltre", "Traque"];

let rotationTimer: NodeJS.Timeout | null = null;
let position = 0;

const pickRandom = <Item>(items: Item[]): Item | undefined => items[Math.floor(Math.random() * items.length)];

const customLine = (text: string): ActivitiesOptions => ({ name: "custom", type: ActivityType.Custom, state: text });

export const buildActivities = (): ActivitiesOptions[] => {
  const activities = [
    customLine("/askobot | https://askobot.jerem.cool"),
    { name: "Hearthstone Battlegrounds", type: ActivityType.Playing },
    customLine(`${pickRandom(SPYING_VERBS)} ${channelStore.getLogins().length} chaînes Twitch`),
    customLine(`AskOS ${ASKOS_VERSION}`),
    customLine(pickRandom(MISCHIEF_LINES)!),
  ];

  const liveChannel = pickRandom(getLiveChannels().filter((channelData) => channelStore.findByLogin(channelData.channel)));
  if (liveChannel) {
    activities.push({
      name: `${liveChannel.displayName} sur Twitch`,
      type: ActivityType.Streaming,
      url: `https://www.twitch.tv/${liveChannel.channel}`,
    });
  }

  return activities;
};

const showNextActivity = () => {
  const activities = buildActivities();
  discordBot.setActivity(activities[position % activities.length]!);
  position = (position + 1) % activities.length;
};

export const startPresenceRotation = () => {
  if (rotationTimer) return;

  showNextActivity();
  rotationTimer = setInterval(showNextActivity, ROTATION_INTERVAL);
};
