<template>
  <button
    type="button"
    class="audio-button"
    :class="{ 'audio-button--muted': muted }"
    :aria-pressed="muted"
    aria-label="Couper le son"
    @click="toggle"
  >
    <svg width="22" height="18" viewBox="0 0 11 9" shape-rendering="crispEdges" aria-hidden="true">
      <path class="audio-button__speaker" d="M1 3h2v3H1zM3 3l3-2v7L3 6z" />
      <path v-if="muted" class="audio-button__accent" d="M7 2h1v1H7zM9 2h1v1H9zM8 3h1v1H8zM9 4h1v1H9zM8 5h1v1H8zM7 6h1v1H7zM9 6h1v1H9z" />
      <path v-else class="audio-button__accent" d="M7 3h1v3H7zM9 2h1v5H9z" />
    </svg>
  </button>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import manager from "@/services/manager";

export default defineComponent({
  name: "AudioButton",
  data() {
    return {
      muted: manager.muted,
    };
  },
  created() {
    manager.on("muted-change", this.onMutedChange);
  },
  beforeUnmount() {
    manager.off("muted-change", this.onMutedChange);
  },
  methods: {
    toggle(): void {
      manager.setMuted(!this.muted);
    },
    onMutedChange(muted: boolean): void {
      this.muted = muted;
    },
  },
});
</script>

<style scoped>
.audio-button {
  position: fixed;
  right: 40px;
  bottom: 28px;
  z-index: var(--z-ui);
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  outline: 2px solid transparent;
  outline-offset: 2px;
  background: rgb(29 29 31 / 0.86);
  cursor: pointer;
}

.audio-button:hover,
.audio-button:focus-visible {
  outline-color: var(--orange-color);
  background: var(--ink-color);
}

.audio-button__speaker {
  fill: #ffffff;
}

.audio-button--muted .audio-button__speaker {
  fill: #8a8a8e;
}

.audio-button__accent {
  fill: var(--orange-color);
}

@media (max-width: 767px) {
  .audio-button {
    right: 16px;
    bottom: 16px;
  }
}
</style>
