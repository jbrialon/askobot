# Askobot 🤖

> Askobot is in French for now (the bot's answers and the website). An English version may come later.

---

## Project Structure

```
askobot/
├── app.js                # Express server and Socket.IO setup
├── config.js             # Bot configuration
├── front/                # Vue 3 + Three.js frontend
│   ├── src/
│   │   ├── Experience/     # Three.js scene (robot, camera, renderer, sounds)
│   │   ├── views/          # Home, Settings, Overlay, OAuth pages
│   │   └── ...
├── app/
│   ├── classes/          # Core services (Socket, Voice, MemoryCache)
│   ├── core/             # AskOS - Modular AI brain system
│   │   ├── askOS.ts      # Main AI coordinator (singleton)
│   │   ├── cores/        # Personality cores (Context, Knowledge, Schema, Memory)
│   │   ├── tapes/        # Data structures for core communication
│   │   └── types.ts      # TypeScript interfaces
│   ├── twitch/           # Twitch integration
│   │   ├── chat-bot.ts   # Modern @twurple-based bot
│   │   ├── commands/     # Hearthstone BG commands
│   │   └── events/       # EventSub handlers
│   ├── battlegrounds/    # Battlegrounds data, fuzzy matching
│   ├── channels/         # Channel store
│   ├── database/         # PostgreSQL integration
│   ├── discord/          # Discord bot, slash commands, server connection
│   ├── auth/             # Dashboard login with Twitch, sessions, access checks
│   ├── settings/         # Settings API
│   ├── utils/            # Helper utilities
│   └── tests/            # Test suites
├── .env                  # API keys and secrets
└── package.json          # Scripts and dependencies
```

---

## Installation

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Set up environment variables**:
   - Create a `.env` file at the root with your API keys.
   - Create a `db.json` in the `db/` folder containing just `[]` inside.

### Databse Setup

1. Create local_db and if you do not have one already, create a superuser role for your local user

```shell
createdb local_db
sudo -u postgres psql
```

In psql create superuser role for your local user (replace %USERNAME% by your local unix user):

```sql
CREATE ROLE %USERNAME% SUPERUSER LOGIN;
```

2. Connect to local_db and create local_user

```shell
psql -U %USERNAME% -d local_db
```

In psql:

```sql
CREATE USER local_user WITH PASSWORD 'local_password';
GRANT CREATE ON SCHEMA public TO local_user;
```

---

## Usage

### 1. Start the backend (chatbot + server)

```bash
npm run dev
```

This launches the Express server, connects the Twitch bot and sets up Socket.IO.

### 2. Start the front-end (Vue app)

In a second terminal:

```bash
cd front
npm run dev
```

Vite proxies `/api` and `/socket.io` to the backend, so both run like in production.

| Route                | Page                                 |
| -------------------- | ------------------------------------ |
| `/`                  | Commands homepage                    |
| `/settings`          | Streamer settings                    |
| `/settings/position` | Position and size of the robot       |
| `/settings/tutorial` | How to add the overlay in OBS        |
| `/settings/admin`    | List of the channels (admin only)    |
| `/:channel`          | Robot overlay for a channel (OBS)    |

Add `#debug` to the URL to open the Tweakpane debug panel and performance stats.

To build for production:

```bash
npm run build
```

The built front-end will be served statically by the backend.

---

## Testing EventSub with Twitch CLI

### EventSub Events

```bash
# Follow event
twitch event trigger follow -F http://localhost:3000/eventsub -s $TWITCH_EVENTSUB_SECRET

# Subscription event
twitch event trigger subscribe -F http://localhost:3000/eventsub -s $TWITCH_EVENTSUB_SECRET

# Hype Train event
twitch event trigger hype-train-begin -F http://localhost:3000/eventsub -n "askobot" -s $TWITCH_EVENTSUB_SECRET

# Raid event
twitch event trigger raid -F http://localhost:3000/eventsub -s $TWITCH_EVENTSUB_SECRET

# Stream online
twitch event trigger stream.online -F http://localhost:3000/eventsub -s $TWITCH_EVENTSUB_SECRET

# Channel update
twitch event trigger channel.update -F http://localhost:3000/eventsub --version 2 -s $TWITCH_EVENTSUB_SECRET

# Trigger a channel point redemption event for reward "askobot"
twitch event trigger channel.channel_points_custom_reward_redemption.add -F http://localhost:3000/eventsub -n "askobot" -s $TWITCH_EVENTSUB_SECRET
```
