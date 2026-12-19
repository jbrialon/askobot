<template>
  <div class="chat-input" aria-hidden="true">
    <span class="chat-input__prompt">&gt;</span>
    <span class="chat-input__caret"></span>
    <span class="chat-input__placeholder">pose ta question</span>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "HomeChatInput",
});
</script>

<style scoped>
.chat-input {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border: 1px solid #d9d9d9;
  border-radius: 10px;
  background: #ffffff;
}

.chat-input__prompt {
  color: var(--orange-color);
  font-weight: 700;
}

.chat-input__caret {
  width: 7px;
  height: 14px;
  margin-left: -4px;
  background: var(--orange-color);
  animation: caret-blink 1s steps(1) infinite;
}

.chat-input__placeholder {
  color: var(--muted-color);
}

@keyframes caret-blink {
  50% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .chat-input__caret {
    animation: none;
  }
}
</style>
