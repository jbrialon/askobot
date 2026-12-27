# Discord Command Management Utilities

Standalone utilities for managing Discord slash commands.

## Utilities

- **get-commands-data.ts** - Shared utility to prepare commands data for deployment
- **guild-commands.ts** - Deploy or delete commands in one guild and keep the ones from other projects
- **deploy-commands.ts** - Deploy commands to all guilds
- **delete-commands.ts** - Delete Askobot's commands from all guilds

## Deploy Commands

Deploy all Discord slash commands to all guilds the bot is in:

```bash
node app/discord/utils/deploy-commands.ts
```

This will:

- Connect to Discord with your bot credentials
- Fetch all guilds the bot is in
- Deploy commands to each guild, without removing the commands of other projects
- Show progress and success/failure for each guild

## Delete Commands

Delete Askobot's commands from all guilds the bot is in:

```bash
node app/discord/utils/delete-commands.ts
```

The commands of other projects are kept.

## Environment Variables Required

Both scripts require these environment variables (defined in `.env`):

- `DISCORD_CLIENT_ID` - Your Discord application client ID
- `DISCORD_TOKEN` - Your Discord bot token
