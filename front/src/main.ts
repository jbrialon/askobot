import "@/styles/style.css";

import { createApp } from "vue";
import { createPinia } from "pinia";

import App from "./App.vue";
import router from "./router";
import Experience from "./Experience/Experience.js";
import manager from "./services/manager";
import { loadAnalytics } from "./services/analytics";

const app = createApp(App);

app.use(createPinia());
app.use(router);

app.mount("#app");

loadAnalytics();

new Experience({
  targetElement: document.querySelector(".experience"),
  canvas: document.querySelector("canvas.webgl"),
});

router.afterEach((to) => {
  manager.setGridVisible(!to.meta["hideGrid"]);
});
