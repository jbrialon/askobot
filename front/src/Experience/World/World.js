import Experience from "../Experience";
import Environment from "./Environment";
import Askobot from "./Askobot/Askobot";

export default class World {
  constructor() {
    this.experience = new Experience();
    this.scene = this.experience.scene;
    this.resources = this.experience.resources;

    this.resources.on("ready", () => {
      // Setup
      this.askobot = new Askobot();
      this.environment = new Environment();
    });
  }

  update() {
    if (this.askobot) this.askobot.update();
  }
}
