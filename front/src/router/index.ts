import { createRouter, createWebHistory, type RouteLocationNormalized } from "vue-router";
import HomeView from "@/views/HomeView.vue";
import manager, { type OverlaySettings } from "@/services/manager";

async function checkChannel(to: RouteLocationNormalized) {
  const channel = to.params["channel"];
  if (typeof channel !== "string") return { name: "home" };

  try {
    const response = await fetch(`/api/channels/${encodeURIComponent(channel)}`);
    if (!response.ok) return { name: "home" };

    manager.setOverlaySettings((await response.json()) as OverlaySettings);
    return true;
  } catch {
    return true;
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      name: "home",
      component: HomeView,
    },
    {
      path: "/oauth",
      name: "oauth",
      component: () => import("@/views/OauthView.vue"),
    },
    {
      path: "/oauth-callback",
      name: "oauth-callback",
      component: () => import("@/views/OauthCallbackView.vue"),
    },
    {
      path: "/settings",
      name: "settings",
      component: () => import("@/views/SettingsView.vue"),
    },
    {
      path: "/settings/position",
      name: "settings-position",
      component: () => import("@/views/SettingsPositionView.vue"),
      meta: { hideFooter: true, desktopOnly: true },
    },
    {
      path: "/settings/tutorial",
      name: "settings-tutorial",
      component: () => import("@/views/SettingsTutorialView.vue"),
    },
    {
      path: "/settings/admin",
      name: "settings-admin",
      component: () => import("@/views/SettingsAdminView.vue"),
    },
    // Only for the Discord bot verification, not linked anywhere on the site
    {
      path: "/legal/terms",
      name: "legal-terms",
      component: () => import("@/views/LegalView.vue"),
      props: { page: "terms" },
    },
    {
      path: "/legal/privacy",
      name: "legal-privacy",
      component: () => import("@/views/LegalView.vue"),
      props: { page: "privacy" },
    },
    {
      path: "/:channel",
      name: "overlay",
      component: () => import("@/views/OverlayView.vue"),
      meta: { hideGrid: true, transparent: true, desktopOnly: true },
      beforeEnter: checkChannel,
    },
    {
      path: "/:pathMatch(.*)*",
      redirect: { name: "home" },
    },
  ],
});

export default router;
