import { createRouter, createWebHistory, type RouteLocationNormalized } from "vue-router";
import HomeView from "@/views/HomeView.vue";

async function checkChannel(to: RouteLocationNormalized) {
  const channel = to.params["channel"];
  if (typeof channel !== "string") return { name: "home" };

  try {
    const response = await fetch(`/api/channels/${encodeURIComponent(channel)}`);
    return response.ok ? true : { name: "home" };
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
      path: "/dashboard",
      name: "dashboard",
      component: () => import("@/views/DashboardView.vue"),
    },
    {
      path: "/:channel",
      name: "overlay",
      component: () => import("@/views/OverlayView.vue"),
      meta: { hideGrid: true, transparent: true },
      beforeEnter: checkChannel,
    },
    {
      path: "/:pathMatch(.*)*",
      redirect: { name: "home" },
    },
  ],
});

export default router;
