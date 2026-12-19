import Experience from "../Experience";
import Environment from "./Environment";
import Askobot from "./Askobot/Askobot";
import Grid from "./Grid";

export default class World {
  constructor() {
    this.experience = new Experience();
    this.scene = this.experience.scene;
    this.resources = this.experience.resources;

    this.resources.on("ready", () => {
      // Setup
      this.askobot = new Askobot();
      this.environment = new Environment();
      this.grid = new Grid();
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
