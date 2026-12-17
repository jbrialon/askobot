import * as THREE from "three/webgpu";
import { gsap } from "gsap";

export default class Appear {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      wingFlapDelay: 0.3,
      wingFlapDegrees: 45,
      wingFlapCount: 2,
    };
  }

  play() {
    if (this.timeline?.isActive()) return;

    const { target, group, velocity, model, leds, wings } = this.askobot;
    const { wingsZ } = this.askobot.rest;
    const restY = target.y;
    const startY = restY - 3;

    // Start below the screen, the spring follows its target as it rises
    target.y = startY;
    group.position.set(target.x, startY, target.z);
    velocity.set(0, 0, 0);

    leds.forEach((led) => {
      led.material.emissiveIntensity = 0;
    });

    this.timeline = gsap.timeline();

    // Arrive: rise and grow
    this.timeline
      .addLabel("arrive", 0)
      .to(target, { y: restY, duration: 1, ease: "power3.out" }, "arrive")
      .fromTo(model.scale, { x: 0.5, y: 0.5, z: 0.5 }, { x: 1, y: 1, z: 1, duration: 1, ease: "back.out(2)" }, "arrive");

    // Wings flap while rising, and land back at rest
    const wingFlap = THREE.MathUtils.degToRad(this.options.wingFlapDegrees);
    wings.forEach((wing, wingIndex) => {
      const restZ = wingsZ[wingIndex];
      const raisedZ = restZ - Math.sign(restZ) * wingFlap;
      this.timeline.fromTo(
        wing.rotation,
        { z: restZ },
        {
          z: raisedZ,
          duration: 0.15,
          ease: "sine.inOut",
          repeat: this.options.wingFlapCount * 2 - 1,
          yoyo: true,
        },
        `arrive+=${this.options.wingFlapDelay}`,
      );
    });

    // Boot: LEDs flash on one after another, then settle
    this.timeline.addLabel("boot", 0.8);
    leds.forEach((led, ledIndex) => {
      const ledDelay = ledIndex * 0.15;
      this.timeline
        .to(led.material, { emissiveIntensity: 4, duration: 0.05, ease: "none" }, `boot+=${ledDelay}`)
        .to(
          led.material,
          { emissiveIntensity: this.askobot.options.leds.intensity, duration: 0.3, ease: "power2.out" },
          `boot+=${ledDelay + 0.05}`,
        );
    });

    // Ready: TODO make it say something -> but we need user interaction first
    this.timeline.addLabel("ready", 1.6).call(
      () => {
        // this.askobot.play("zoom");
        this.askobot.play("antennas");
      },
      null,
      "ready",
    );
  }

  setDebug(folder) {
    folder.addBinding(this.options, "wingFlapDelay", {
      label: "flap delay",
      min: 0,
      max: 1.5,
      step: 0.05,
    });
    folder.addBinding(this.options, "wingFlapDegrees", {
      label: "flap",
      min: 0,
      max: 90,
      step: 1,
    });
    folder.addBinding(this.options, "wingFlapCount", {
      label: "flaps",
      min: 1,
      max: 6,
      step: 1,
    });
  }
}
