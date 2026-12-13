<template>
  <main class="overlay">
    <OverlayChat :messages="messages" />
  </main>
</template>

<script lang="ts">
import { defineComponent, markRaw } from "vue";
import type { Socket } from "socket.io-client";
import OverlayChat from "@/components/ui/OverlayChat.vue";
import type { ChatEntry } from "@/types/chat";
import { connectToChannel } from "@/utils/socket";

const VISIBLE_MESSAGES = 3;

export default defineComponent({
  name: "OverlayView",
  components: { OverlayChat },
  data() {
    return {
      channel: "",
      messages: [] as ChatEntry[],
      socket: null as Socket | null,
    };
  },
  watch: {
    "$route.params.channel": {
      handler(newChannel: string | string[] | undefined) {
        this.channel = typeof newChannel === "string" ? newChannel : "";
        this.connect();
      },
      immediate: true,
    },
  },
  beforeUnmount() {
    this.disconnect();
  },
  methods: {
    connect(): void {
      this.disconnect();
      if (!this.channel) {
        return;
      }

      // markRaw so socket is not reactive
      const socket = markRaw(connectToChannel(this.channel));
      socket.on("chat-history", (history: ChatEntry[]) => {
        this.messages = history.slice(-VISIBLE_MESSAGES);
      });
      this.socket = socket;
    },
    disconnect(): void {
      this.socket?.disconnect();
      this.socket = null;
      this.messages = [];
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
