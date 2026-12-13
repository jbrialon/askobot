<template>
  <main class="page page--centered circuit-background">
    <div class="panel">
      <h3>Askobot</h3>

      <p v-if="status === 'loading'">Chargement des commandes...</p>
      <p v-else-if="status === 'error'" class="panel--error">Impossible de charger les commandes.</p>

      <template v-else>
        <h4 class="home__title">Commandes</h4>
        <dl class="home__commands">
          <div v-for="command in commands" :key="command.name">
            <dt>
              <code>!{{ command.name }} {{ command.usage }}</code>
            </dt>
            <dd>{{ command.description }}</dd>
          </div>
        </dl>
      </template>
    </div>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import type { ChatCommand, CommandsResponse } from "@/types/commands";

type Status = "loading" | "ready" | "error";

export default defineComponent({
  name: "HomeView",
  data() {
    return {
      status: "loading" as Status,
      commands: [] as ChatCommand[],
    };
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
});
</script>

<style scoped>
.home__title {
  margin-top: 1.5rem;
}

.home__commands > div + div {
  margin-top: 1rem;
}
</style>
