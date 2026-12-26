<template>
  <div class="app" :class="{ 'grey-background': hasBackground }">
    <RouterView v-slot="{ Component }">
      <Transition name="lift" mode="out-in" @after-enter="onPageEntered">
        <component :is="Component" />
      </Transition>
    </RouterView>

    <RobotAnchor name="position" />
    <RobotAnchor name="lookAt" />

    <SiteFooter v-if="hasBackground && !$route.meta['hideFooter']" />
    <AudioButton v-if="hasBackground" />
    <DesktopNotice v-if="showDesktopNotice" />
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import AudioButton from "@/components/ui/AudioButton.vue";
import DesktopNotice from "@/components/ui/DesktopNotice.vue";
import RobotAnchor from "@/components/ui/RobotAnchor.vue";
import SiteFooter from "@/components/ui/SiteFooter.vue";
import manager from "@/services/manager";
import { useDashboardStore } from "@/stores/dashboard";

export default defineComponent({
  name: "App",
  components: {
    AudioButton,
    DesktopNotice,
    RobotAnchor,
    SiteFooter,
  },
  computed: {
    // Stays transparent until the first route is known, so OBS never flashes grey
    hasBackground(): boolean {
      return this.$route.matched.length > 0 && !this.$route.meta["transparent"];
    },
    // Never in OBS, so it can't end up on stream
    showDesktopNotice(): boolean {
      return this.$route.meta["desktopOnly"] === true && window.obsstudio === undefined;
    },
  },
  async mounted(): Promise<void> {
    await this.$router.isReady();
    // we skip the login check if we are on the overlayView
    if (this.hasBackground) {
      useDashboardStore().loadUser();
    }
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
</style>
