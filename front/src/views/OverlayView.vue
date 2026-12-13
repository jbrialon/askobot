<template>
  <main class="experience">
    <div class="panel overlay__banner">
      <strong class="overlay__title">Work in Progress</strong>
      <span>Askobot revient bientôt (avant Hearthstone 2)</span>
    </div>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "OverlayView",
  data() {
    return {
      channel: "",
    };
  },
  watch: {
    "$route.params.channel": {
      handler(newChannel: string | string[] | undefined) {
        this.channel = typeof newChannel === "string" ? newChannel : "";
      },
      immediate: true,
    },
  },
});
</script>

<style scoped>
.overlay__banner {
  position: absolute;
  right: 2rem;
  top: 2rem;
  padding: 1rem 1.5rem;
  gap: 0.25rem;
}

.overlay__title {
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 400;
}
</style>
