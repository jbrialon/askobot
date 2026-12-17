<template>
  <main>
    <section class="box">
      <p class="label">Permissions demandées</p>
      <h1 class="title oauth__title">Ajouter Askobot à ta chaîne</h1>

      <ul class="oauth__list">
        <li v-for="scope in scopes" :key="scope.name" class="oauth__row">
          <div>
            <strong class="oauth__permission">{{ scope.label }}</strong>
            <code class="oauth__scope">{{ scope.name }}</code>
          </div>
          <p class="oauth__reason">{{ scope.reason }}</p>
        </li>
      </ul>

      <button type="button" class="button" @click="connectToTwitch">Connecter avec Twitch</button>
    </section>

    <aside class="talk">
      <ChatBubble v-if="pageEntered" class="pop oauth__bubble" name="Askobot" bot @animationend.self="speak">
        {{ voice.text }}
      </ChatBubble>
    </aside>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import ChatBubble from "@/components/ui/ChatBubble.vue";
import { pageVoices } from "@/data/pageVoices";
import manager from "@/services/manager";
import { createNonce } from "@/utils/oauth";

const TWITCH_SCOPES = [
  {
    name: "channel:bot",
    label: "Parler comme bot dans ton chat",
    reason: "Pour que tes viewers voient le badge bot à côté de mes messages.",
  },
  {
    name: "moderator:read:followers",
    label: "Voir qui suit ta chaîne",
    reason: "Pour réagir quand quelqu'un te follow.",
  },
  {
    name: "channel:read:subscriptions",
    label: "Voir les abonnements",
    reason: "Pour remercier les subs, avec leur niveau.",
  },
  {
    name: "channel:read:redemptions",
    label: "Voir les points de chaîne échangés",
    reason: "Pour réagir aux récompenses de ta chaîne.",
  },
  {
    name: "channel:manage:redemptions",
    label: "Gérer les demandes de points de chaîne",
    reason: "Pour valider ou refuser les récompenses qui passent par Askobot.",
  },
  {
    name: "bits:read",
    label: "Voir les bits",
    reason: "Pour réagir aux bits et aux cheers.",
  },
  {
    name: "channel:read:hype_train",
    label: "Voir les hype trains",
    reason: "Pour suivre les hype trains en direct.",
  },
];

export default defineComponent({
  name: "OauthView",
  components: {
    ChatBubble,
  },
  data() {
    return {
      scopes: TWITCH_SCOPES,
      voice: pageVoices.oauth,
      pageEntered: false,
    };
  },
  mounted(): void {
    manager.on("page-entered", this.onPageEntered);
  },
  unmounted(): void {
    manager.off("page-entered", this.onPageEntered);
    manager.trigger("example-voice", null);
  },
  methods: {
    onPageEntered(routeName: string): void {
      if (routeName !== "oauth") {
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
    connectToTwitch() {
      const state = createNonce();
      window.sessionStorage.setItem("oauth-state", state);

      const params = new URLSearchParams({
        redirect_uri: `${APP_URL}/oauth-callback`,
        client_id: APP_CLIENT_ID,
        response_type: "code",
        scope: this.scopes.map((scope) => scope.name).join(" "),
        state,
      });
      window.location.href = `https://id.twitch.tv/oauth2/authorize?${params}`;
    },
  },
});
</script>

<style scoped>
.oauth__title {
  margin: 4px 0 20px;
}

.oauth__list {
  margin-bottom: 24px;
  border-top: 1px solid var(--divider-color);
  list-style: none;
}

.oauth__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 20px;
  padding: 8px;
  border-bottom: 1px solid var(--divider-color);
  line-height: 18px;
}

.oauth__permission {
  display: block;
}

.oauth__scope {
  display: block;
  color: var(--muted-color);
  font-family: inherit;
  font-size: 10.5px;
}

.oauth__reason {
  color: #3a3a3d;
}

.oauth__bubble {
  animation-delay: 0.35s;
}

@media (max-width: 767px) {
  .oauth__row {
    grid-template-columns: 1fr;
    row-gap: 4px;
  }
}
</style>
