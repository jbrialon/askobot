<template>
  <RouterView v-slot="{ Component }">
    <Transition name="lift" mode="out-in" @after-enter="onPageEntered">
      <component :is="Component" />
    </Transition>
  </RouterView>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import manager from "@/services/manager";

export default defineComponent({
  name: "App",
  methods: {
    onPageEntered(): void {
      manager.trigger("page-entered", String(this.$route.name));
    },
  },
});
</script>
