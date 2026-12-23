import { gsap } from "gsap";

export default class Dissolve {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      duration: 2,
    };
  }

  // "in" fills the robot in, "out" burns it away / no direction = toggle
  play({ direction, ease } = {}) {
    const { progress } = this.askobot.dissolveMaterial.uniforms;
    const isGoingIn = direction ? direction === "in" : progress.value > 0.5;
    const defaultEase = isGoingIn ? "power2.out" : "power2.in";

    this.timeline?.kill();
    this.timeline = gsap
      .timeline()
      .fromTo(
        progress,
        { value: isGoingIn ? 1 : 0 },
        { value: isGoingIn ? 0 : 1, duration: this.options.duration, ease: ease ?? defaultEase },
      );
  }

  setDebug(folder) {
    folder.addBinding(this.options, "duration", {
      label: "duration",
      min: 0.2,
      max: 4,
      step: 0.1,
    });
    this.askobot.dissolveMaterial.setDebug(folder);
    this.askobot.dissolveParticles.setDebug(folder);
  }
}
