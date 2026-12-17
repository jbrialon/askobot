import * as THREE from "three/webgpu";
import { gsap } from "gsap";

export default class Antennas {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      tiltDegrees: 27,
      wiggles: 3,
      opposite: true,
    };
  }

  // Without parameters, uses the values from the debug panel
  play({ wiggles = this.options.wiggles, opposite = this.options.opposite } = {}) {
    if (this.timeline?.isActive()) return;

    const { antennas } = this.askobot;
    const { antennasX } = this.askobot.rest;
    const { tiltDegrees } = this.options;
    const tilt = THREE.MathUtils.degToRad(tiltDegrees);
    const ease = "sine.inOut";

    this.timeline = gsap.timeline();

    // Swing back and front without stopping in the middle, then settle
    antennas.forEach((antenna, antennaIndex) => {
      const restX = antennasX[antennaIndex];
      const direction = opposite && antennaIndex % 2 === 1 ? -1 : 1;
      const wiggle = gsap.timeline();

      for (let wiggleIndex = 0; wiggleIndex < wiggles; wiggleIndex++) {
        wiggle
          .to(antenna.rotation, { x: restX - tilt * direction, duration: 0.15, ease })
          .to(antenna.rotation, { x: restX + tilt * direction, duration: 0.15, ease });
      }
      wiggle.to(antenna.rotation, { x: restX, duration: 0.15, ease });

      this.timeline.add(wiggle, 0);
    });
  }

  setDebug(folder) {
    folder.addBinding(this.options, "tiltDegrees", { label: "tilt", min: 0, max: 90, step: 1 });
    folder.addBinding(this.options, "wiggles", { min: 1, max: 10, step: 1 });
    folder.addBinding(this.options, "opposite");
  }
}
