<template>
  <div class="tabs" role="tablist" :aria-label="label" @keydown="onKeydown">
    <button
      v-for="tab in tabs"
      :id="`tab-${tab.id}`"
      :key="tab.id"
      type="button"
      role="tab"
      class="tabs__tab"
      :class="{ 'tabs__tab--active': tab.id === active }"
      :aria-selected="tab.id === active"
      :aria-controls="`panel-${tab.id}`"
      :tabindex="tab.id === active ? 0 : -1"
      @click="$emit('select', tab.id)"
    >
      {{ tab.label }}
    </button>
  </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue";

interface Tab {
  id: string;
  label: string;
}

export default defineComponent({
  name: "TabBar",
  props: {
    tabs: {
      type: Array as PropType<Tab[]>,
      required: true,
    },
    active: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      required: true,
    },
  },
  emits: {
    select: (tabId: string) => tabId !== "",
  },
  methods: {
    onKeydown(event: KeyboardEvent): void {
      const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
      const step = steps[event.key];
      if (!step) return;

      const currentPosition = this.tabs.findIndex((tab) => tab.id === this.active);
      const nextPosition = (currentPosition + step + this.tabs.length) % this.tabs.length;
      const nextTab = this.tabs[nextPosition];
      if (!nextTab) return;

      event.preventDefault();
      this.$emit("select", nextTab.id);
      document.getElementById(`tab-${nextTab.id}`)?.focus();
    },
  },
});
</script>

<style scoped>
.tabs {
  display: flex;
  gap: 3px;
  margin-top: 16px;
  padding: 3px;
  border-radius: 6px;
  background: rgb(29 29 31 / 0.07);
}

.tabs__tab {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 32px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--muted-dark-color);
  font-family: var(--font-tag);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.tabs__tab:hover {
  background: rgb(255 255 255 / 0.7);
  color: var(--ink-color);
}

.tabs__tab:focus-visible {
  outline: 2px solid var(--label-color);
  outline-offset: 2px;
}

.tabs__tab--active,
.tabs__tab--active:hover {
  background: var(--ink-color);
  color: #ffffff;
}

.tabs__tab--active::before {
  content: "";
  width: 6px;
  height: 6px;
  margin-right: 8px;
  background: var(--orange-color);
}
</style>
