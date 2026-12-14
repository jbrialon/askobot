import * as THREE from "three/webgpu";
import { gsap } from "gsap";

export default class Spin {
  constructor(askobot) {
    this.askobot = askobot;
    this.sounds = askobot.sounds;

    this.options = {
      wingRaiseDegrees: 55,
    };
  }

  play() {
    if (this.timeline?.isActive()) return;

    const { model, antennas, wings } = this.askobot;
    const { modelPositionY, modelRotationY, antennasZ, wingsZ } = this.askobot.rest;
    const direction = Math.random() < 0.5 ? -1 : 1;
    const antennaTilt = Math.PI * -0.15 * direction;

    this.timeline = gsap.timeline({
      onStart: () => {
        this.sounds.play("whoosh", { volume: 0.5, rate: 1.3 });
      },
      // Back to the same angle without the extra full turn
      onComplete: () => {
        model.rotation.y = modelRotationY;
      },
    });

    // Dip down, then bounce back up
    this.timeline
      .fromTo(model.position, { y: modelPositionY }, { y: modelPositionY + 0.04, duration: 0.25, ease: "power1.out" }, 0)
      .to(model.position, { y: modelPositionY, duration: 0.6, ease: "bounce.out" });

    // Full turn, starting just after the dip
    this.timeline.fromTo(
      model.rotation,
      { y: modelRotationY },
      { y: modelRotationY + Math.PI * 2 * direction, duration: 0.75, ease: "power2.out" },
      0.05,
    );

    // Antennas lean with the turn, then come back
    antennas.forEach((antenna, antennaIndex) => {
      const restZ = antennasZ[antennaIndex];
      this.timeline
        .fromTo(antenna.rotation, { z: restZ }, { z: restZ + antennaTilt, duration: 0.25, ease: "power2.out" }, 0.05)
        .to(antenna.rotation, { z: restZ, duration: 0.5, ease: "power2.out" }, 0.55);
    });

    // Wings rise during the turn, then fold back
    const wingRaise = THREE.MathUtils.degToRad(this.options.wingRaiseDegrees);
    wings.forEach((wing, wingIndex) => {
      const restZ = wingsZ[wingIndex];
      const raisedZ = restZ - Math.sign(restZ) * wingRaise;
      this.timeline
        .fromTo(wing.rotation, { z: restZ }, { z: raisedZ, duration: 0.3, ease: "power2.out" }, 0.05)
        .to(wing.rotation, { z: restZ, duration: 0.5, ease: "power2.inOut" }, 0.6);
    });
  }

  setDebug(folder) {
    folder.addBinding(this.options, "wingRaiseDegrees", {
      label: "Spin wings",
      min: 0,
      max: 120,
      step: 1,
    });
  }
}
