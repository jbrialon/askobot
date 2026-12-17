import { gsap } from "gsap";

export default class Dance {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      sway: 0.2,
      bounce: 0.05,
    };
  }

  play() {
    if (this.timeline?.isActive()) return;

    const { model } = this.askobot;
    const { modelPositionX, modelPositionY, modelRotationY } = this.askobot.rest;
    const { sway, bounce } = this.options;
    const turn = Math.PI * 0.15;
    const ease = "sine.inOut";

    this.timeline = gsap.timeline();

    // Lean left, then bounce
    this.timeline
      .to(model.rotation, { y: modelRotationY - turn, duration: 0.3, ease })
      .to(model.position, { x: modelPositionX - sway, duration: 0.3, ease }, "<")
      .to(model.position, { y: modelPositionY - bounce, duration: 0.15, yoyo: true, repeat: 3, ease });

    // Lean right, then bounce
    this.timeline
      .to(model.rotation, { y: modelRotationY + turn, duration: 0.3, ease })
      .to(model.position, { x: modelPositionX + sway, duration: 0.5, ease }, "<")
      .to(model.position, { y: modelPositionY - bounce, duration: 0.15, yoyo: true, repeat: 3, ease });

    // Back to rest
    this.timeline
      .to(model.rotation, { y: modelRotationY, duration: 0.5, ease })
      .to(model.position, { x: modelPositionX, y: modelPositionY, duration: 0.5, ease }, "<");
  }

  setDebug(folder) {
    folder.addBinding(this.options, "sway", { label: "sway", min: 0, max: 1, step: 0.01 });
    folder.addBinding(this.options, "bounce", { label: "bounce", min: 0, max: 0.3, step: 0.01 });
  }
}
