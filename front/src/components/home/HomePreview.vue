<template>
  <div class="preview" aria-live="polite">
    <div :key="example.question" class="preview__stack">
      <ChatBubble class="preview__card" :name="username" :trace="example.trace">{{ example.question }}</ChatBubble>
      <ChatBubble class="preview__card preview__card--bot" name="Askobot" bot @animationend.self="$emit('answer-shown')">
        {{ example.answer }}
      </ChatBubble>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue";
import ChatBubble from "@/components/ui/ChatBubble.vue";
import type { HomeExample } from "@/data/homeExamples";
import { generateUsername } from "@/utils/randomUsername";

export default defineComponent({
  name: "HomePreview",
  components: { ChatBubble },
  props: {
    example: {
      type: Object as PropType<HomeExample>,
      required: true,
    },
  },
  emits: ["answer-shown"],
  data() {
    return {
      username: generateUsername(),
    };
  },
  watch: {
    example(): void {
      this.username = generateUsername();
    },
  },
});
</script>

<style scoped>
.preview {
  width: 100%;
}

.preview__stack {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 18px;
}

.preview__card {
  width: 80%;
  animation: preview-pop 0.45s ease-out both;
}

.preview__card:first-child {
  margin-right: 24px;
}

.preview__card--bot {
  animation-delay: 0.35s;
}

@keyframes preview-pop {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .preview__card {
    animation-duration: 1ms;
    animation-delay: 0s;
  }
}
</style>
