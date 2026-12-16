<template>
  <div class="bubble" :class="{ 'bubble--bot': bot }">
    <span class="bubble__tag">{{ name }}</span>
    <p class="bubble__text"><slot /></p>
    <p v-if="trace" class="bubble__trace">↳ {{ trace }}</p>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "ChatBubble",
  props: {
    name: {
      type: String,
      required: true,
    },
    bot: {
      type: Boolean,
      default: false,
    },
    trace: {
      type: String,
      default: "",
    },
  },
});
</script>

<style scoped>
.bubble {
  position: relative;
  padding: 16px 14px 10px;
  border-radius: 4px;
  background: #ffffff;
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.08);
  color: var(--ink-color);
  font-family: var(--font-code);
  font-size: 13px;
}

.bubble--bot {
  border-left: 3px solid var(--orange-color);
}

.bubble__tag {
  position: absolute;
  top: -10px;
  left: 10px;
  padding: 0 6px;
  border-radius: 2px;
  background: var(--ink-color);
  color: #ffffff;
  font-family: var(--font-tag);
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.bubble--bot .bubble__tag {
  background: var(--orange-color);
  color: var(--ink-color);
}

.bubble__text {
  line-height: 19px;
  overflow-wrap: anywhere;
}

.bubble__trace {
  margin-top: 4px;
  color: #8a8a8e;
  font-size: 10.5px;
  line-height: 16px;
}
</style>
