<template>
  <dialog ref="dialog" class="clip" aria-labelledby="clip-title" @click="onDialogClick" @close="$emit('close')">
    <div class="clip__content">
      <button type="button" class="clip__close" aria-label="Fermer" @click="close">×</button>

      <p class="label clip__label">Overlay OBS // exemple</p>
      <h2 id="clip-title" class="title clip__title">Askobot en live</h2>

      <div class="clip__frame">
        <video
          ref="video"
          class="clip__video"
          src="/video/overlay-obs.mp4"
          poster="/video/overlay-obs.jpg"
          aria-label="Askobot parle sur un stream Hearthstone Battlegrounds"
          playsinline
          :controls="started"
          @play="started = true"
        ></video>
        <template v-if="!started">
          <span class="clip__tag"><span class="clip__dot">●</span> Clip Twitch</span>
          <button type="button" class="clip__play" aria-label="Lire le clip" @click="play">
            <PlayIcon :size="26" />
          </button>
        </template>
      </div>

      <div class="clip__footer">
        <p>Un viewer utilise la récompense <strong>askobot</strong>, il répond à voix haute, en 3D, par-dessus le stream.</p>
        <RouterLink v-if="dashboard.user" :to="{ name: 'settings' }" class="button clip__add" @click="close"
          >Personnaliser mon overlay</RouterLink
        >
        <RouterLink v-else :to="{ name: 'oauth' }" class="button clip__add" @click="close">Ajouter à ma chaîne</RouterLink>
      </div>
    </div>
  </dialog>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import PlayIcon from "@/components/ui/PlayIcon.vue";
import { useDashboardStore } from "@/stores/dashboard";

export default defineComponent({
  name: "OverlayClipDialog",
  components: {
    PlayIcon,
  },
  emits: ["close"],
  data() {
    return {
      started: false,
    };
  },
  computed: {
    dashboard(): ReturnType<typeof useDashboardStore> {
      return useDashboardStore();
    },
  },
  mounted(): void {
    (this.$refs["dialog"] as HTMLDialogElement).showModal();
  },
  methods: {
    close(): void {
      (this.$refs["dialog"] as HTMLDialogElement).close();
    },
    async play(): Promise<void> {
      try {
        await (this.$refs["video"] as HTMLVideoElement).play();
      } catch (error) {
        console.error("Impossible de lire le clip :", error);
      }
    },
    onDialogClick(event: MouseEvent): void {
      if (event.target === this.$refs["dialog"]) {
        this.close();
      }
    },
  },
});
</script>

<style scoped>
.clip {
  width: 820px;
  max-width: calc(100vw - 32px);
  max-height: calc(100dvh - 32px);
  margin: auto;
  overflow-y: auto;
  border: 0;
  border-radius: 10px;
  background: rgb(29 29 31 / 0.94);
  box-shadow:
    0 24px 60px rgb(0 0 0 / 0.35),
    inset 0 0 0 1px rgb(255 255 255 / 0.08);
  color: #ffffff;
  font-family: var(--font-code);
  font-size: 13px;
}

.clip::backdrop {
  background: rgb(29 29 31 / 0.42);
  backdrop-filter: blur(3px);
}

.clip,
.clip::backdrop {
  animation: clip-fade 300ms ease-out;
}

@keyframes clip-fade {
  from {
    opacity: 0;
  }
}

.clip__content {
  position: relative;
  padding: 20px 24px 18px;
}

.clip__label {
  padding-left: 8px;
  color: var(--orange-color);
}

.clip__title {
  margin-top: 4px;
  padding: 0 40px 0 8px;
  letter-spacing: 0.02em;
}

.clip__close {
  position: absolute;
  top: 16px;
  right: 16px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid #5c5c60;
  border-radius: 4px;
  background: none;
  color: #ffffff;
  font-size: 16px;
  line-height: 1;
}

.clip__close:hover {
  border-color: var(--orange-color);
  background: var(--orange-color);
  color: var(--ink-color);
}

.clip__close:focus-visible,
.clip__play:focus-visible,
.clip__add:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}

.clip__frame {
  position: relative;
  margin-top: 14px;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 4px;
  background: var(--ink-color);
}

.clip__video {
  display: block;
  width: 100%;
  height: 100%;
}

.clip__tag {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 3px 8px;
  border-radius: 3px;
  background: rgb(29 29 31 / 0.86);
  font-size: 10.5px;
  line-height: 18px;
  letter-spacing: 0.06em;
}

.clip__dot {
  color: var(--orange-color);
}

.clip__play {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  margin: auto;
  border: 0;
  border-radius: 6px;
  background: var(--orange-color);
  color: var(--ink-color);
}

.clip__play:hover {
  background: var(--orange-dark-color);
}

.clip__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-top: 14px;
  padding: 0 4px;
  color: #b9b9b9;
  font-size: 11.5px;
  line-height: 17px;
}

.clip__footer strong {
  color: #ffffff;
}

.clip__add {
  flex: none;
  min-height: 38px;
}

@media (max-width: 767px) {
  .clip__content {
    padding: 16px;
  }

  .clip__footer {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
