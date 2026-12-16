<template>
  <div class="preview" aria-live="polite">
    <div :key="example.question" class="preview__stack">
      <div class="preview__card">
        <span class="preview__tag">Askow</span>
        <p class="preview__text">{{ example.question }}</p>
        <p class="preview__trace">↳ {{ example.trace }}</p>
      </div>
      <div class="preview__card preview__card--bot" @animationend.self="$emit('answer-shown')">
        <span class="preview__tag preview__tag--bot">Askobot</span>
        <p class="preview__text">{{ example.answer }}</p>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue";
import type { HomeExample } from "@/data/homeExamples";

export default defineComponent({
  name: "HomePreview",
  props: {
    example: {
      type: Object as PropType<HomeExample>,
      required: true,
    },
  },
  emits: ["answer-shown"],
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
  position: relative;
  width: 80%;
  padding: 16px 14px 10px;
  border-radius: 4px;
  background: #ffffff;
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.08);
  animation: preview-pop 0.45s ease-out both;
}

.preview__card:first-child {
  margin-right: 24px;
}

.preview__card--bot {
  border-left: 3px solid var(--home-accent);
  animation-delay: 0.35s;
}

.preview__tag {
  position: absolute;
  top: -10px;
  left: 10px;
  padding: 0 6px;
  border-radius: 2px;
  background: var(--home-ink);
  color: #ffffff;
  font-family: var(--home-font-tag);
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.preview__tag--bot {
  background: var(--home-accent);
  color: var(--home-ink);
}

.preview__text {
  line-height: 19px;
  overflow-wrap: anywhere;
}

.preview__trace {
  margin-top: 4px;
  color: #8a8a8e;
  font-size: 10.5px;
  line-height: 16px;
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
