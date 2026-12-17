import { gsap } from "gsap";

export default class Excited {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      jumpHeight: 0.25,
    };
  }

  play() {
    if (this.timeline?.isActive()) return;

    const { model } = this.askobot;
    const { modelPositionY, modelScale } = this.askobot.rest;
    const { jumpHeight } = this.options;

    // Two jumps
    this.timeline = gsap.timeline({
      repeat: 1,
      onComplete: () => {
        this.askobot.play("antennas", { wiggles: 2 });
      },
    });

    const squashed = { x: modelScale.x * 1.1, y: modelScale.y * 0.8, z: modelScale.z * 1.1 };
    const stretched = { x: modelScale.x * 0.95, y: modelScale.y * 1.2, z: modelScale.z * 0.95 };

    // Squash and launch at the same time, then stretch in the air
    this.timeline
      .to(model.scale, { x: squashed.x, y: squashed.y, z: squashed.z, duration: 0.1, ease: "power1.out" })
      .to(model.position, { y: modelPositionY + jumpHeight, duration: 0.25, ease: "power2.out" }, "<")
      .to(model.scale, { x: stretched.x, y: stretched.y, z: stretched.z, duration: 0.15, ease: "power1.out" }, "<");

    // Fall back down to the rest scale
    this.timeline
      .to(model.position, { y: modelPositionY, duration: 0.3, ease: "power2.in" })
      .to(model.scale, { x: modelScale.x, y: modelScale.y, z: modelScale.z, duration: 0.2, ease: "power2.out" }, "<");
  }

  setDebug(folder) {
    folder.addBinding(this.options, "jumpHeight", { label: "jump", min: 0, max: 1, step: 0.01 });
  }
}
