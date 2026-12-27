<template>
  <main class="overlay">
    <OverlayChat v-if="isChatVisible" :messages="messages" />
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import OverlayChat from "@/components/ui/OverlayChat.vue";
import type { ChatEntry } from "@/types/chat";
import manager from "@/services/manager";

const VISIBLE_MESSAGES = 3;

export default defineComponent({
  name: "OverlayView",
  components: { OverlayChat },
  data() {
    return {
      messages: [] as ChatEntry[],
    };
  },
  computed: {
    // Hidden unless the URL ends with ?chat=true
    isChatVisible(): boolean {
      return this.$route.query["chat"] === "true";
    },
  },
  watch: {
    "$route.params.channel"(newChannel: string | string[] | undefined) {
      this.connect(newChannel);
    },
  },
  created() {
    // OBS plays sound without a click, and there is no audio button on the overlay
    manager.setMuted(false);
    // Placed first, so the robot appears at the right spot
    manager.setPlacement(manager.overlay);
    manager.setOverlay(true);
    manager.on("chat-history", this.onChatHistory);
    this.connect(this.$route.params["channel"]);
  },
  beforeUnmount() {
    manager.off("chat-history", this.onChatHistory);
    manager.disconnect();
    manager.setPlacement(null);
    manager.setOverlay(false);
  },
  methods: {
    connect(channel: string | string[] | undefined): void {
      this.messages = [];
      manager.connect(typeof channel === "string" ? channel : "");
    },
    onChatHistory(history: ChatEntry[]): void {
      this.messages = history.slice(-VISIBLE_MESSAGES);
    },
  },
});
</script>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-ui);
  pointer-events: none;
}
</style>
