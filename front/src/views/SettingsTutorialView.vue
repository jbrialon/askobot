<template>
  <main>
    <section class="box tutorial">
      <p class="label">Tutoriel</p>
      <h1 class="title tutorial__title">Ajouter Askobot dans OBS</h1>

      <ol class="tutorial__steps">
        <li class="tutorial__step">
          <span class="tutorial__number">1</span>
          <div>
            <b>Copie l'adresse de ton overlay</b>
            <span class="tutorial__inline">
              <span class="tutorial__field">{{ overlayUrl }}</span>
              <button type="button" class="tutorial__mini tutorial__copy-url" @click="copy(overlayUrl, 'url')">
                {{ copiedKey === "url" ? "Copié" : "Copier" }}
              </button>
            </span>
          </div>
        </li>

        <li class="tutorial__step">
          <span class="tutorial__number">2</span>
          <div>
            <b>Ajoute une source Navigateur</b>
            <p class="tutorial__text">Dans OBS : <b>Sources</b>, <b>+</b>, <b>Navigateur</b>. Appelle-la « Askobot ».</p>
          </div>
        </li>

        <li class="tutorial__step">
          <span class="tutorial__number">3</span>
          <div>
            <b>Colle l'adresse et règle la taille</b>
            <p class="tutorial__text">La même taille que ta scène, 1920 × 1080 par exemple. Le fond est déjà transparent.</p>
          </div>
        </li>

        <li class="tutorial__step">
          <span class="tutorial__number">4</span>
          <div>
            <b>Laisse OBS gérer le son</b>
            <p class="tutorial__text">
              Coche <b>Contrôler l'audio via OBS</b> pour régler sa voix dans le mixeur, comme tes autres sources.
            </p>
          </div>
        </li>

        <li class="tutorial__step">
          <span class="tutorial__number">5</span>
          <div>
            <b>Mets-le au-dessus de tout</b>
            <p class="tutorial__text">
              Place la source tout en haut de ta scène, puis règle sa position et sa taille depuis le tableau de bord.
            </p>
          </div>
        </li>

        <li class="tutorial__step">
          <span class="tutorial__number">6</span>
          <div>
            <b>Crée la récompense « askobot »</b>
            <p class="tutorial__text">
              C'est elle qui le fait parler. Sur Twitch : <b>Gestionnaire de créateur</b>, <b>Points de chaîne</b>,
              <b>Ajouter une récompense personnalisée</b>. Nom <b>askobot</b>, coche <b>Le spectateur doit saisir du texte</b>, et active un
              <b>délai de récupération</b> (cooldown, 2 min par exemple) pour qu'on ne le spamme pas et qu'il ne coupe pas la parole au
              streamer à chaque instant.
            </p>
            <a v-if="dashboard.user" :href="rewardsUrl" target="_blank" rel="noopener" class="tutorial__download"
              >Ouvrir mes points de chaîne sur Twitch ↗</a
            >
            <div class="tutorial__reward">
              <span class="tutorial__reward-card">
                <span class="tutorial__reward-icon">
                  <img :src="rewardIcon" alt="" width="28" height="28" />
                </span>
                <span>
                  <b>askobot</b>
                  <small>coût au choix</small>
                </span>
              </span>
              <span class="tutorial__reward-side">
                <span class="tutorial__inline">
                  <span class="tutorial__swatch"></span>
                  <span class="tutorial__field tutorial__field--small">{{ rewardColor }}</span>
                  <button type="button" class="tutorial__mini" @click="copy(rewardColor, 'color')">
                    {{ copiedKey === "color" ? "Copié" : "Copier" }}
                  </button>
                </span>
                <a href="/icons.zip" download="askobot-icons.zip" class="tutorial__download">Télécharger les icônes (28, 56, 112 px) ↓</a>
              </span>
            </div>
          </div>
        </li>
      </ol>

      <div class="tutorial__actions">
        <RouterLink :to="{ name: 'settings-position' }" class="button tutorial__position">Placer Askobot</RouterLink>
        <RouterLink :to="{ name: 'settings', hash: '#twitch' }" class="link">Retour aux réglages</RouterLink>
      </div>
    </section>

    <aside class="talk">
      <ChatBubble v-if="pageEntered" class="pop tutorial__bubble" name="Askobot" bot @animationend.self="speak">
        {{ voice.text }}
      </ChatBubble>
    </aside>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import ChatBubble from "@/components/ui/ChatBubble.vue";
import icon56 from "@/assets/askobot/askobot56.png";
import { pageVoices } from "@/data/pageVoices";
import manager from "@/services/manager";
import { useDashboardStore } from "@/stores/dashboard";

export default defineComponent({
  name: "SettingsTutorialView",
  components: {
    ChatBubble,
  },
  data() {
    return {
      copiedKey: "",
      rewardColor: "#E8643C",
      rewardIcon: icon56,
      voice: pageVoices.tutorial,
      pageEntered: false,
    };
  },
  computed: {
    dashboard(): ReturnType<typeof useDashboardStore> {
      return useDashboardStore();
    },
    channel(): string {
      return this.dashboard.channel || "ta-chaine";
    },
    overlayUrl(): string {
      return `${window.location.origin}/${this.channel}`;
    },
    rewardsUrl(): string {
      return `https://dashboard.twitch.tv/u/${this.channel}/viewer-rewards/channel-points/rewards`;
    },
  },
  async mounted(): Promise<void> {
    manager.on("page-entered", this.onPageEntered);

    try {
      await this.dashboard.loadUser();
    } catch (error) {
      console.error("Erreur lors de la récupération de l'utilisateur :", error);
    }
  },
  unmounted(): void {
    manager.off("page-entered", this.onPageEntered);
    manager.trigger("example-voice", null);
  },
  methods: {
    onPageEntered(routeName: string): void {
      if (routeName !== "settings-tutorial") {
        return;
      }
      this.pageEntered = true;

      // No bubble on mobile, so the voice starts right away
      if (manager.isMobile) {
        this.speak();
      }
    },
    speak(): void {
      manager.trigger("example-voice", this.voice.audio);
    },
    async copy(text: string, key: string): Promise<void> {
      try {
        await navigator.clipboard.writeText(text);
        this.copiedKey = key;
        window.setTimeout(() => {
          this.copiedKey = "";
        }, 1500);
      } catch (error) {
        console.error("Impossible de copier :", error);
      }
    },
  },
});
</script>

<style scoped>
.tutorial {
  width: 640px;
}

.tutorial .label,
.tutorial__title {
  padding-left: 8px;
}

.tutorial__title {
  margin-top: 4px;
  letter-spacing: 0.02em;
}

.tutorial__bubble {
  width: 80%;
  margin-left: auto;
  animation-delay: 0.35s;
}

.tutorial__steps {
  margin-top: 18px;
  border-top: 1px solid var(--divider-color);
  list-style: none;
}

.tutorial__step {
  display: grid;
  grid-template-columns: 30px 1fr;
  gap: 10px;
  padding: 9px 8px;
  border-bottom: 1px solid var(--divider-color);
  line-height: 19px;
}

.tutorial__number {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 2px;
  background: var(--ink-color);
  color: #ffffff;
  font-family: var(--font-tag);
  font-weight: 700;
}

.tutorial__text {
  color: #3a3a3d;
}

.tutorial__inline {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}

.tutorial__field {
  display: flex;
  align-items: center;
  min-width: 0;
  min-height: 30px;
  padding: 4px 10px;
  overflow-wrap: anywhere;
  border: 1px solid rgb(0 0 0 / 0.12);
  border-radius: 4px;
  background: #ffffff;
  font-size: 12px;
}

.tutorial__field--small {
  min-height: 24px;
  padding: 2px 10px;
}

.tutorial__mini {
  height: 24px;
  padding: 0 10px;
  border: 1px solid rgb(0 0 0 / 0.14);
  border-radius: 4px;
  background: #ffffff;
  color: inherit;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.tutorial__mini:hover {
  border-color: var(--orange-color);
}

.tutorial__reward {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
}

.tutorial__reward-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px 8px 8px;
  border: 1px solid rgb(0 0 0 / 0.1);
  border-radius: 6px;
  background: #ffffff;
  line-height: 16px;
}

.tutorial__reward-card small {
  display: block;
  color: var(--muted-color);
  font-size: 10.5px;
}

.tutorial__reward-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 4px;
  background: var(--orange-color);
}

.tutorial__reward-side {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tutorial__reward-side .tutorial__inline {
  margin-top: 0;
  gap: 6px;
}

.tutorial__swatch {
  width: 18px;
  height: 18px;
  border-radius: 2px;
  background: var(--orange-color);
}

.tutorial__download {
  color: var(--ink-color);
  font-size: 11px;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.tutorial__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 20px;
  padding-left: 8px;
}

@media (max-width: 767px) {
  .tutorial {
    width: auto;
  }

  .tutorial__reward {
    flex-direction: column;
    align-items: flex-start;
  }

  .tutorial__position,
  .tutorial__copy-url {
    display: none;
  }
}
</style>
