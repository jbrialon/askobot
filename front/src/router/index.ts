import { createRouter, createWebHistory } from "vue-router";
import HomeView from "@/views/HomeView.vue";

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
      path: "/dashboard",
      name: "dashboard",
      component: () => import("@/views/DashboardView.vue"),
    },
    {
      path: "/:channel",
      name: "overlay",
      component: () => import("@/views/OverlayView.vue"),
      meta: { hideGrid: true, transparent: true },
    },
    {
      path: "/:pathMatch(.*)*",
      redirect: { name: "home" },
    },
  ],
});

export default router;
