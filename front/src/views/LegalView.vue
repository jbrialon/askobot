<template>
  <main>
    <section class="box legal">
      <p class="label">{{ content.label }}</p>
      <h1 class="title legal__title">{{ content.title }}</h1>
      <p class="legal__intro">{{ content.intro }}</p>

      <section v-for="section in content.sections" :key="section.title" class="legal__section">
        <h2 class="label">{{ section.title }}</h2>
        <ul class="legal__list">
          <li v-for="item in section.items" :key="item.title" class="legal__item">
            <h3 class="legal__item-title">{{ item.title }}</h3>
            <p class="legal__text">{{ item.text }}</p>
          </li>
        </ul>
      </section>

      <p class="legal__date">Mis à jour le {{ updatedAt }}</p>
    </section>

    <aside class="talk">
      <ChatBubble class="pop legal__bubble" name="Askobot" bot>{{ content.bubble }}</ChatBubble>
    </aside>
  </main>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue";
import ChatBubble from "@/components/ui/ChatBubble.vue";
import { legalPages, legalUpdatedAt, type LegalPage, type LegalPageName } from "@/data/legalPages";

export default defineComponent({
  name: "LegalView",
  components: {
    ChatBubble,
  },
  props: {
    page: {
      type: String as PropType<LegalPageName>,
      required: true,
    },
  },
  data() {
    return {
      updatedAt: legalUpdatedAt,
    };
  },
  computed: {
    content(): LegalPage {
      return legalPages[this.page];
    },
  },
});
</script>

<style scoped>
.legal {
  width: 640px;
  max-height: calc(100vh - 120px);
}

.legal .label,
.legal__title,
.legal__intro,
.legal__date {
  padding-left: 8px;
}

.legal__title {
  margin-top: 4px;
  letter-spacing: 0.02em;
}

.legal__intro {
  margin-top: 14px;
  color: #3a3a3d;
  line-height: 19px;
}

.legal__section {
  margin-top: 18px;
}

.legal__list {
  margin-top: 6px;
  border-top: 1px solid var(--divider-color);
  list-style: none;
}

.legal__item {
  padding: 8px;
  border-bottom: 1px solid var(--divider-color);
  line-height: 18px;
}

.legal__item-title {
  font-size: inherit;
  font-weight: 700;
}

.legal__text {
  color: var(--muted-dark-color);
}

.legal__date {
  margin-top: 16px;
  color: var(--muted-color);
  font-size: 11px;
}

.legal__bubble {
  width: 80%;
  margin-left: auto;
  animation-delay: 0.35s;
}

@media (max-width: 767px) {
  .legal {
    width: auto;
    max-height: 70dvh;
  }
}
</style>
