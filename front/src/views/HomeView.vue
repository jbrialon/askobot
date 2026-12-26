<template>
  <main class="home">
    <section class="box home__box">
      <p class="home__intro">
        <strong>Askobot</strong> est un bot Twitch et Discord qui discute avec ton chat et connaît les cartes Battlegrounds. Il sait aussi
        <strong>accueillir tes raids</strong> et peut s'ajouter à ton stream comme un
        <button type="button" class="home__clip" aria-haspopup="dialog" @click="openClip">
          <span class="home__clip-icon"><PlayIcon :size="10" /></span>Overlay OBS
        </button>
        qui parle quand tes viewers utilisent leurs points de chaîne.
      </p>

      <Transition name="lift" mode="out-in">
        <div v-if="status === 'loading'" class="home__status home__status--loading" role="status">
          <SnakeLoader />
          Chargement des commandes...
        </div>
        <p v-else-if="status === 'error'" class="home__status home__status--error">Impossible de charger les commandes.</p>

        <div v-else class="home__grid">
          <div class="home__column">
            <div class="home__group">
              <h2 class="home__label">Discuter · {{ groupedCommands.discuter.length }}</h2>
              <button
                v-for="command in groupedCommands.discuter"
                :key="command.name"
                type="button"
                class="home__command"
                :class="{ 'is-selected': isSelected(chatExamples[0]) }"
                @click="selectCommand(command.name)"
              >
                <code class="home__name">!{{ command.name }} {{ command.usage }}</code>
                <span class="home__description">{{ command.description }}</span>
                <span v-if="command.aliases.length" class="home__aliases">alias: {{ formatAliases(command.aliases) }}</span>
              </button>

              <p class="home__hint">Demande-lui, par exemple</p>
              <ul class="home__examples">
                <li v-for="example in chatExamples" :key="example.question">
                  <button
                    type="button"
                    class="home__example"
                    :class="{ 'is-selected': isSelected(example) }"
                    @click="selectedExample = example"
                  >
                    « {{ example.label }} »
                  </button>
                </li>
              </ul>
            </div>

            <RouterLink v-if="dashboard.user" :to="{ name: 'settings' }" class="button home__add">Personnaliser mon overlay</RouterLink>
            <RouterLink v-else :to="{ name: 'oauth' }" class="button home__add">Ajouter à ma chaîne</RouterLink>
          </div>

          <div class="home__column">
            <div class="home__group">
              <h2 class="home__label">Cartes Battlegrounds · {{ groupedCommands.cartes.length }}</h2>
              <ul class="home__list home__list--columns">
                <li v-for="command in groupedCommands.cartes" :key="command.name">
                  <button
                    type="button"
                    class="home__command"
                    :class="{ 'is-selected': isSelected(commandExamples[command.name]) }"
                    @click="selectCommand(command.name)"
                  >
                    <code class="home__name">!{{ command.name }} {{ command.usage }}</code>
                    <span class="home__description">{{ command.description }}</span>
                    <span v-if="command.aliases.length" class="home__aliases">alias: {{ formatAliases(command.aliases) }}</span>
                  </button>
                </li>
              </ul>
            </div>

            <div class="home__group">
              <h2 class="home__label">Infos · {{ groupedCommands.infos.length }}</h2>
              <ul class="home__list home__list--columns">
                <li v-for="command in groupedCommands.infos" :key="command.name">
                  <button
                    type="button"
                    class="home__command"
                    :class="{ 'is-selected': isSelected(commandExamples[command.name]) }"
                    @click="selectCommand(command.name)"
                  >
                    <code class="home__name">!{{ command.name }} {{ command.usage }}</code>
                    <span class="home__description">{{ command.description }}</span>
                    <span v-if="command.aliases.length" class="home__aliases">alias: {{ formatAliases(command.aliases) }}</span>
                  </button>
                </li>
              </ul>
            </div>

            <p class="home__legend">
              <span class="home__legend-click">Clique une commande pour voir un exemple // </span>[ ] optionnel // &lt; &gt; obligatoire
            </p>
          </div>
        </div>
      </Transition>
    </section>

    <aside class="home__talk">
      <HomePreview v-if="selectedExample" :example="selectedExample" @answer-shown="speakSelectedExample" />
    </aside>

    <!-- <HomeChatInput class="home__chat" /> -->

    <OverlayClipDialog v-if="clipOpen" @close="clipOpen = false" />
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import HomePreview from "@/components/home/HomePreview.vue";
import HomeChatInput from "@/components/home/HomeChatInput.vue";
import OverlayClipDialog from "@/components/home/OverlayClipDialog.vue";
import PlayIcon from "@/components/ui/PlayIcon.vue";
import SnakeLoader from "@/components/ui/SnakeLoader.vue";
import { chatExamples, commandExamples, commandGroups, type ChatExample, type CommandGroup, type HomeExample } from "@/data/homeExamples";
import type { ChatCommand, CommandsResponse } from "@/types/commands";
import manager from "@/services/manager";
import { useDashboardStore } from "@/stores/dashboard";

type Status = "loading" | "ready" | "error";

export default defineComponent({
  name: "HomeView",
  components: {
    HomePreview,
    HomeChatInput,
    OverlayClipDialog,
    PlayIcon,
    SnakeLoader,
  },
  data() {
    return {
      status: "loading" as Status,
      commands: [] as ChatCommand[],
      chatExamples: chatExamples,
      commandExamples: commandExamples,
      selectedExample: null as HomeExample | ChatExample | null,
      clipOpen: false,
    };
  },
  computed: {
    dashboard(): ReturnType<typeof useDashboardStore> {
      return useDashboardStore();
    },
    groupedCommands(): Record<CommandGroup, ChatCommand[]> {
      const groups: Record<CommandGroup, ChatCommand[]> = {
        discuter: [],
        cartes: [],
        infos: [],
      };

      for (const command of this.commands) {
        const group = commandGroups[command.name] ?? "infos";
        groups[group].push(command);
      }

      return groups;
    },
  },
  watch: {
    // We play the audio then the bubble animation is over
    selectedExample(): void {
      manager.trigger("example-voice", null);

      // No bubbles on mobile, so the voice starts right away
      if (manager.isMobile) {
        this.speakSelectedExample();
      }
    },
  },
  async mounted(): Promise<void> {
    try {
      const response = await fetch("/api/commands");
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data: CommandsResponse = await response.json();
      this.commands = data.commands;
      this.status = "ready";
    } catch (error) {
      console.error("Unable to load commands:", error);
      this.status = "error";
    }
  },
  methods: {
    formatAliases(aliases: string[]): string {
      return aliases.map((alias) => `!${alias}`).join(" · ");
    },
    // Compared by question because Vue wraps the stored object in a proxy
    isSelected(example: HomeExample | undefined): boolean {
      return example !== undefined && this.selectedExample !== null && example.question === this.selectedExample.question;
    },
    speakSelectedExample(): void {
      const example = this.selectedExample;
      if (example && "audio" in example) {
        manager.trigger("example-voice", example.audio);
      }
    },
    openClip(): void {
      // The robot stops talking so its voice doesn't cover the clip
      manager.trigger("example-voice", null);
      this.clipOpen = true;
    },
    selectCommand(name: string): void {
      const example = name === "askowbot" ? chatExamples[0] : commandExamples[name];
      if (example) {
        this.selectedExample = example;
      }
    },
  },
});
</script>

<style scoped>
.home {
  --home-selected: rgb(232 100 60 / 0.12);
  --home-hover: rgb(232 100 60 / 0.07);

  color: var(--ink-color);
  font-family: var(--font-code);
  font-size: 13px;
}

.home__box {
  width: 70vw;
}

.home__talk {
  position: fixed;
  top: 50px;
  right: 40px;
  z-index: var(--z-ui);
  width: 360px;
}

.home__intro {
  margin: 0 0 18px;
  padding: 0 8px 14px;
  border-bottom: 1px solid var(--divider-color);
  color: #3a3a3d;
  line-height: 19px;
}

.home__intro strong {
  color: var(--ink-color);
  font-weight: 700;
}

.home__clip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0;
  background: none;
  color: var(--ink-color);
  font-weight: 700;
  line-height: inherit;
  text-decoration: underline;
  text-decoration-color: var(--orange-color);
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}

.home__clip-icon {
  position: relative;
  top: 1px;
  display: inline-grid;
  place-items: center;
  width: 17px;
  height: 17px;
  border-radius: 2px;
  background: var(--orange-color);
  transition: var(--hover-fade);
}

.home__clip:hover .home__clip-icon {
  background: var(--ink-color);
  color: var(--orange-color);
}

.home__status--loading {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  color: var(--muted-dark-color);
}

.home__status--error {
  color: var(--orange-color);
}

.home__grid {
  display: grid;
  grid-template-columns: 1fr 1.6fr;
  column-gap: 40px;
}

.home__column {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.home__column > .home__legend {
  margin-top: auto;
  text-align: right;
}

.home__add {
  align-self: flex-start;
  margin-top: auto;
}

.home__chat {
  position: fixed;
  right: 88px;
  bottom: 28px;
  z-index: var(--z-ui);
  width: 360px;
}

.home__label {
  margin-bottom: 6px;
  padding-left: 8px;
  color: var(--label-color);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.home__list {
  list-style: none;
}

.home__list--columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 16px;
}

.home__list--columns > li {
  display: flex;
}

.home__command {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  width: 100%;
  padding: 5px 8px;
  border: 0;
  border-bottom: 1px solid var(--divider-color);
  background: none;
  color: inherit;
  line-height: 18px;
  text-align: left;
}

.home__command:hover {
  background: var(--home-hover);
}

.home__command.is-selected {
  background: var(--home-selected);
}

.home__name {
  font-family: inherit;
  font-weight: 700;
}

.home__description {
  color: var(--muted-color);
  font-size: 11.5px;
}

.home__aliases {
  margin-top: 2px;
  color: var(--muted-color);
  font-size: 10.5px;
  opacity: 0.8;
}

.home__hint {
  margin: 10px 0 6px;
  padding-left: 8px;
  color: var(--muted-dark-color);
}

.home__examples {
  display: flex;
  flex-direction: column;
  gap: 4px;
  list-style: none;
}

.home__example {
  width: 100%;
  padding: 4px 7px;
  border: 1px solid var(--divider-color);
  border-radius: 4px;
  background: #f2f2f3;
  color: inherit;
  line-height: 18px;
  text-align: left;
}

.home__example:hover {
  background: var(--home-hover);
}

.home__example.is-selected {
  border-color: var(--orange-color);
}

.home__clip:focus-visible,
.home__command:focus-visible,
.home__example:focus-visible {
  outline: 2px solid var(--orange-color);
  outline-offset: 1px;
}

.home__legend {
  margin-top: 10px;
  padding-left: 8px;
  color: var(--muted-color);
  font-size: 11px;
}

@media (max-width: 767px) {
  .home__box {
    width: auto;
    height: 70dvh;
    max-height: none;
  }

  .home__grid {
    grid-template-columns: 1fr;
    row-gap: 18px;
  }

  .home__list--columns {
    grid-template-columns: 1fr;
  }

  .home__talk,
  .home__chat,
  .home__legend-click {
    display: none;
  }

  .home__command {
    pointer-events: none;
  }

  .home__command.is-selected {
    background: none;
  }

  .home__column > .home__legend {
    text-align: left;
  }
}
</style>
