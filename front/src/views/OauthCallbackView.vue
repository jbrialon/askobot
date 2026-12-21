<template>
  <main>
    <section class="box">
      <p class="label" :class="{ 'callback__label--error': status === 'error' }">{{ label }}</p>
      <h1 class="title callback__title">{{ title }}</h1>

      <ol class="callback__steps">
        <li v-for="(step, index) in steps" :key="step.label" class="callback__step" :class="`callback__step--${step.state}`">
          <span class="callback__number">{{ stepSymbol(step.state, index) }}</span>
          {{ step.label }}
        </li>
      </ol>

      <Transition name="lift" mode="out-in" @after-enter="contentShown = true">
        <div v-if="status === 'loading'" class="callback__loading">
          <SnakeLoader />
          {{ message }}
        </div>

        <div v-else-if="status === 'success'">
          <p class="callback__text">Askobot est branché sur ta chaîne. Pour vérifier qu'il t'entend, tape dans ton chat :</p>
          <code class="callback__code"><span class="callback__bang">!</span>askowbot salut, tu m'entends ?</code>
          <p class="callback__text">Ensuite, choisis ses commandes et place-le sur ton stream.</p>
          <div class="callback__actions">
            <RouterLink :to="{ name: 'dashboard' }" class="button">Personnaliser mon overlay</RouterLink>
            <RouterLink :to="{ name: 'home' }" class="link">Voir les commandes</RouterLink>
          </div>
        </div>

        <div v-else-if="status === 'pending'">
          <p class="callback__text">
            Ta chaîne est en attente de validation. Askobot la rejoindra dès qu'elle sera approuvée, rien d'autre à faire de ton côté.
          </p>
          <RouterLink :to="{ name: 'home' }" class="button">Voir les commandes</RouterLink>
        </div>

        <div v-else>
          <p class="callback__error">{{ message }}</p>
          <RouterLink :to="{ name: 'oauth' }" class="button">Réessayer</RouterLink>
        </div>
      </Transition>
    </section>

    <aside class="talk">
      <ChatBubble v-if="bubbleText && contentShown" class="pop callback__bubble" name="Askobot" bot>{{ bubbleText }}</ChatBubble>
    </aside>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import ChatBubble from "@/components/ui/ChatBubble.vue";
import SnakeLoader from "@/components/ui/SnakeLoader.vue";

type Status = "loading" | "success" | "pending" | "error";
type StepState = "todo" | "current" | "done" | "failed";

const STEP_LABELS = ["Connecter Twitch", "Autoriser", "C'est prêt"];

export default defineComponent({
  name: "OauthCallbackView",
  components: {
    ChatBubble,
    SnakeLoader,
  },
  data() {
    return {
      status: "loading" as Status,
      message: "Authentification avec Twitch...",
      contentShown: false,
    };
  },
  computed: {
    label(): string {
      return this.status === "error" ? "Ajouter Askobot · échec" : "Ajouter Askobot";
    },
    title(): string {
      if (this.status === "loading") {
        return "Connexion à Twitch";
      }
      if (this.status === "error") {
        return "La connexion a échoué";
      }
      return this.message;
    },
    steps(): { label: string; state: StepState }[] {
      return STEP_LABELS.map((label, index) => ({ label, state: this.stepState(index) }));
    },
    bubbleText(): string {
      if (this.status === "success") {
        return "Bienvenue dans l'ère de la robotique supérieure ! Ton stream vient de gagner 1000 % de classe. Merci de m'avoir choisi !";
      }
      if (this.status === "pending") {
        return "Validation en cours ! Mon processeur quantique tourne pour l'instant à la vitesse d'un modem 56k. Mais j'arrive, oh oui, j'arrive !";
      }
      if (this.status === "error") {
        return "Échec critique ! Mes circuits de génie viennent de percuter un mur Twitch. Pas ma faute, évidemment. On retente ?";
      }
      return "";
    },
  },
  async mounted(): Promise<void> {
    const savedState = window.sessionStorage.getItem("oauth-state");
    // A state is only valid once
    window.sessionStorage.removeItem("oauth-state");

    const { state, code, error } = this.$route.query;

    if (error) {
      return this.fail("Autorisation refusée sur Twitch.");
    }
    if (savedState === null) {
      return this.fail("OAuth introuvable. Veuillez réessayer.");
    }
    if (state !== savedState) {
      return this.fail("Erreur de sécurité OAuth détectée.");
    }
    if (typeof code !== "string") {
      return this.fail("Aucun code d'autorisation reçu de Twitch.");
    }

    try {
      const response = await fetch(`${APP_URL}/oauth-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });

      if (!response.ok) {
        return this.fail("Échec de l'authentification Twitch. Veuillez réessayer.");
      }
      const answer: { status?: string } = await response.json();
      if (answer.status === "pending") {
        this.status = "pending";
        this.message = "Chaîne en attente de validation";
        return;
      }
      this.status = "success";
      this.message = "Authentification Twitch réussie !";
    } catch (requestError) {
      console.error("OAuth callback error:", requestError);
      this.fail("Une erreur s'est produite lors de l'authentification.");
    }
  },
  methods: {
    fail(message: string): void {
      this.status = "error";
      this.message = message;
    },
    stepState(index: number): StepState {
      if (this.status === "success" || index === 0) {
        return "done";
      }
      if (this.status === "pending") {
        return index === 2 ? "current" : "done";
      }
      if (index === 2) {
        return "todo";
      }
      return this.status === "error" ? "failed" : "current";
    },
    stepSymbol(state: StepState, index: number): string {
      if (state === "done") {
        return "✓";
      }
      if (state === "failed") {
        return "!";
      }
      return String(index + 1);
    },
  },
});
</script>

<style scoped>
.callback__bubble {
  animation-delay: 0.35s;
}

.callback__label--error {
  color: #a8401c;
}

.callback__title {
  margin: 4px 0 14px;
}

.callback__steps {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 20px;
  color: var(--muted-color);
  font-size: 11px;
  letter-spacing: 0.06em;
  list-style: none;
  text-transform: uppercase;
}

.callback__step {
  display: flex;
  align-items: center;
  gap: 8px;
}

.callback__step + .callback__step::before {
  content: "";
  width: 22px;
  height: 1px;
  margin: 0 10px;
  background: #b9b9b9;
}

.callback__number {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  width: 18px;
  height: 18px;
  border: 1px solid #b9b9b9;
  font-weight: 700;
}

.callback__step--current,
.callback__step--done,
.callback__step--failed {
  color: var(--ink-color);
}

.callback__step--current .callback__number,
.callback__step--failed .callback__number {
  border-color: var(--orange-color);
  background: var(--orange-color);
  color: var(--ink-color);
}

.callback__step--done .callback__number {
  border-color: var(--ink-color);
  background: var(--ink-color);
  color: #ffffff;
}

.callback__loading {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border-top: 1px solid var(--divider-color);
  border-bottom: 1px solid var(--divider-color);
}

.callback__text {
  line-height: 19px;
}

.callback__code {
  display: block;
  margin: 10px 0 18px;
  padding: 8px 10px;
  border: 1px solid var(--divider-color);
  border-radius: 4px;
  background: #f2f2f3;
  font-family: inherit;
}

.callback__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
}

.callback__bang {
  color: var(--orange-color);
  font-weight: 700;
}

.callback__error {
  margin-bottom: 20px;
  padding: 10px 12px;
  border-left: 3px solid var(--orange-color);
  background: rgb(232 100 60 / 0.1);
  line-height: 19px;
}

@media (max-width: 767px) {
  .callback__steps {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }

  .callback__step + .callback__step::before {
    display: none;
  }
}
</style>
