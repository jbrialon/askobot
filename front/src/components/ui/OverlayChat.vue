<template>
  <div class="chat">
    <TransitionGroup name="chat" tag="ul" class="chat__list">
      <li v-for="entry in messages" :key="`${entry.timestamp}-${entry.user.username}`" class="chat__item">
        <ChatBubble :name="entry.user['display-name']" :bot="isBot(entry)">
          <template v-for="(part, partIndex) in entry.message" :key="partIndex">
            <template v-if="part.type === 'text'">{{ part.text }}</template>
            <img v-else-if="part.type === 'emote'" class="chat__emote" :src="emoteUrl(part.id)" :alt="part.name" />
            <strong v-else-if="part.type === 'cheer'">{{ part.name }}{{ part.amount }}</strong>
          </template>
        </ChatBubble>
      </li>
    </TransitionGroup>
  </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue";
import ChatBubble from "@/components/ui/ChatBubble.vue";
import type { ChatEntry } from "@/types/chat";

export default defineComponent({
  name: "OverlayChat",
  components: { ChatBubble },
  props: {
    messages: {
      type: Array as PropType<ChatEntry[]>,
      required: true,
    },
  },
  methods: {
    isBot(entry: ChatEntry): boolean {
      return entry.user["display-name"] === "Askowbot";
    },
    emoteUrl(emoteId: string): string {
      return `https://static-cdn.jtvnw.net/emoticons/v2/${emoteId}/default/light/3.0`;
    },
  },
});
</script>

<style scoped>
.chat {
  position: absolute;
  top: 50px;
  right: 40px;
  z-index: var(--z-ui);
  width: 360px;
}

.chat__list {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 18px;
  list-style: none;
}

.chat__item {
  width: 80%;
}

.chat__emote {
  position: relative;
  top: 5px;
  display: inline-block;
  height: 20px;
  margin: 0 5px;
}

.chat-move,
.chat-leave-active {
  transition: all 0.5s ease;
}

.chat-enter-active {
  transition: all 0.45s ease-out;
}

.chat-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.chat-leave-to {
  opacity: 0;
  transform: translateY(-130px);
}

.chat-leave-active {
  position: absolute;
}
</style>
