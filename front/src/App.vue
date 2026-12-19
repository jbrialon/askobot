<template>
  <div class="app" :class="{ 'grey-background': hasBackground }">
    <RouterView v-slot="{ Component }">
      <Transition name="lift" mode="out-in" @after-enter="onPageEntered">
        <component :is="Component" />
      </Transition>
    </RouterView>

    <div ref="anchor" class="app__anchor" aria-hidden="true"></div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import manager from "@/services/manager";

export default defineComponent({
  name: "App",
  computed: {
    // Stays transparent until the first route is known, so OBS never flashes grey
    hasBackground(): boolean {
      return this.$route.matched.length > 0 && !this.$route.meta["transparent"];
    },
  },
  mounted(): void {
    manager.setAnchor(this.$refs["anchor"] as HTMLElement);
  },
  beforeUnmount(): void {
    manager.setAnchor(null);
  },
  methods: {
    onPageEntered(): void {
      manager.trigger("page-entered", String(this.$route.name));
    },
  },
});
</script>

<style scoped>
.app {
  min-height: 100dvh;
}

.app__anchor {
  position: fixed;
  right: 12vw;
  bottom: 22vh;
  width: 0;
  height: 0;
  pointer-events: none;
}

.app__anchor.is-debug {
  z-index: 1000;
  width: 20px;
  height: 20px;
  border: 2px solid #ffffff;
  border-radius: 50%;
  background: var(--orange-color);
  cursor: grab;
  pointer-events: auto;
  transform: translate(50%, 50%);
  touch-action: none;
}
</style>
