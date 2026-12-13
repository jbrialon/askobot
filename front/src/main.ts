import "@/styles/style.css";

import { createApp } from "vue";
import { createPinia } from "pinia";

import App from "./App.vue";
import router from "./router";
import Experience from "./Experience/Experience.js";

const app = createApp(App);

app.use(createPinia());
app.use(router);

app.mount("#app");

new Experience({
  targetElement: document.querySelector(".experience"),
  canvas: document.querySelector("canvas.webgl"),
});
