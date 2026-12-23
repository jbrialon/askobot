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
      this.environment = new Environment();
      this.grid = new Grid();

      // We wait till the shaders are ready so the entrance starts on smooth frames
      await this.experience.renderer.compile();
      this.grid.fadeIn();

      // On the overlay it only appears when it has something to say
      if (manager.isOverlay) {
        // A voice may already have made it appear while the shaders were compiling
        if (!this.askobot.isVisible) this.askobot.hide();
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
    if (this.grid) this.grid.update();
  }
}
