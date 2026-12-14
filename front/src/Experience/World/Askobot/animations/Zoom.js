import { gsap } from "gsap";

export default class Zoom {
  constructor(askobot) {
    this.askobot = askobot;
    this.sounds = askobot.sounds;

    this.setTimeline();
  }

  setTimeline() {
    const { body, glass } = this.askobot.lens;
    const { lensRotationY, lensPositionZ } = this.askobot.rest;
    const ease = "power1.inOut";

    this.timeline = gsap.timeline({
      paused: true,
      onStart: () => {
        this.sounds.play("zoom", { volume: 0.3 });
      },
    });

    // Twist the lens and stretch the glass, then back
    this.timeline
      .to(body.rotation, { y: lensRotationY + Math.PI * 0.15, duration: 0.5, ease }, 0)
      .to(glass.scale, { y: 1.55, duration: 0.5, ease }, 0)
      .to(body.rotation, { y: lensRotationY, duration: 0.4, ease })
      .to(glass.scale, { y: 1, duration: 0.4, ease }, "<");

    // Push the lens forward, then back
    this.timeline
      .to(body.position, { z: lensPositionZ + 0.02, duration: 0.4, ease }, 0)
      .to(body.position, { z: lensPositionZ, duration: 0.4, ease }, 0.4);
  }

  play() {
    this.timeline.restart();
  }
}
