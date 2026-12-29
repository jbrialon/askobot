import Experience from "../Experience";
import manager from "@/services/manager";
import Environment from "./Environment";
import Askobot from "./Askobot/Askobot";
import Grid from "./Grid";

export default class World {
  constructor() {
    this.experience = new Experience();
    this.scene = this.experience.scene;
    this.resources = this.experience.resources;

    this.resources.on("ready", async () => {
      // Setup
      this.askobot = new Askobot();
      this.environment = new Environment(this.askobot);
      this.grid = new Grid();

      // We wait till the shaders are ready so the entrance starts on smooth frames
      await this.experience.renderer.compile();
      this.grid.fadeIn();

      // It may already have appeared while the shaders were compiling
      if (this.askobot.isVisible) return;

      if (manager.isHiddenByDefault) {
        this.askobot.hide();
      } else {
        this.askobot.play("appear");
      }
    });
  }

  resize() {
    if (this.askobot) this.askobot.resize();
  }

  update() {
    if (this.askobot) this.askobot.update();
    if (this.environment) this.environment.update();
    if (this.grid) this.grid.update();
  }
}
