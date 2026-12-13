<template>
  <div class="chat">
    <TransitionGroup name="chat" tag="ul" class="chat__list">
      <li v-for="entry in messages" :key="`${entry.timestamp}-${entry.user.username}`" class="chat__item">
        <div class="chat__user">
          <img
            v-if="entry.user['display-name'] === 'Askowbot'"
            class="chat__avatar"
            src="@/assets/askobot/askobot28.png"
            srcset="@/assets/askobot/askobot56.png 2x, @/assets/askobot/askobot112.png 4x"
            alt=""
          />
          <div class="chat__name" :style="{ color: entry.user.color }">{{ entry.user["display-name"] }}</div>
        </div>
        <div class="chat__message">
          <template v-for="(part, partIndex) in entry.message" :key="partIndex">
            <template v-if="part.type === 'text'">{{ part.text }}</template>
            <img v-else-if="part.type === 'emote'" class="chat__emote" :src="emoteUrl(part.id)" :alt="part.name" />
            <strong v-else-if="part.type === 'cheer'">{{ part.name }}{{ part.amount }}</strong>
          </template>
        </div>
      </li>
    </TransitionGroup>
  </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue";
import type { ChatEntry } from "@/types/chat";

export default defineComponent({
  name: "OverlayChat",
  props: {
    messages: {
      type: Array as PropType<ChatEntry[]>,
      required: true,
    },
  },
  methods: {
    emoteUrl(emoteId: string): string {
      return `https://static-cdn.jtvnw.net/emoticons/v2/${emoteId}/default/light/3.0`;
    },
  },
});
</script>

<style scoped>
.chat {
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 25px;
  z-index: var(--z-ui);
}

.chat__list {
  list-style: none;
}

.chat__item {
  position: relative;
  margin-top: 35px;
}

.chat__user {
  position: absolute;
  top: -15px;
  left: 0;
  display: flex;
  padding: 2px 15px 2px 2px;
  border-radius: 20px;
  background: white;
  font-weight: bold;
}

.chat__name {
  margin-left: 14px;
  line-height: 34px;
}

.chat__avatar {
  width: 32px;
  height: 32px;
  border: 2px solid lightgray;
  border-radius: 50%;
  background-color: lightgray;
}

.chat__message {
  width: 320px;
  padding: 30px 12px 13px 20px;
  border-radius: 10px 20px 20px 20px;
  background: #efefef;
  color: black;
}

.chat__emote {
  position: relative;
  top: 5px;
  display: inline-block;
  height: 20px;
  margin: 0 5px;
}

.chat-move,
.chat-enter-active,
.chat-leave-active {
  transition: all 0.5s ease;
}

.chat-enter-from {
  opacity: 0;
  transform: translateX(30px);
}

.chat-leave-to {
  opacity: 0;
  transform: translateY(-130px);
}

.chat-leave-active {
  position: absolute;
}
</style>
