import * as THREE from "three/webgpu";
import { gsap } from "gsap";

export default class Appear {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      wingFlapDelay: 0.3,
      wingFlapDegrees: 45,
      wingFlapCount: 2,
      dropHeight: 0.6,
      dropDuration: 1.2,
      delay: 0.0, // general delay of the appear animation if we want to delay it a bit
    };
  }

  play() {
    if (this.timeline?.isActive()) return;

    const { leds, wings, target, group, velocity } = this.askobot;
    const { wingsZ } = this.askobot.rest;
    const dissolveDuration = this.askobot.animations.dissolve.options.duration;

    leds.forEach((led) => {
      led.material.emissiveIntensity = 0;
    });

    this.askobot.animations.dissolve.timeline?.kill();
    this.askobot.dissolveMaterial.uniforms.progress.value = 1;

    // Waits up high, the spring follows its target
    const restY = this.askobot.getDefaultPosition().y;
    const startY = restY + this.options.dropHeight;
    target.y = startY;
    group.position.y = startY;
    velocity.set(0, 0, 0);

    // Looks from where it will land, so it doesn't tilt its head while coming down
    this.askobot.lookAtOrigin = this.askobot.getDefaultPosition();

    this.timeline = gsap.timeline({ delay: this.options.delay });

    // Arrive: fills in while coming down into place
    this.timeline
      .addLabel("arrive", 0)
      .call(() => this.askobot.play("dissolve", { direction: "in" }), null, "arrive")
      .to(
        target,
        {
          y: restY,
          duration: this.options.dropDuration,
          ease: "power3.out",
        },
        "arrive",
      )
      // Back to looking from where it is, a bit after the tween since the spring lands later than its target
      .call(() => (this.askobot.lookAtOrigin = null), null, this.options.dropDuration + 0.5);

    // Wings flap while the robot fills in, and land back at rest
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
          repeat: this.options.wingFlapCount,
          yoyo: true,
        },
        `arrive+=${this.options.wingFlapDelay}`,
      );
    });

    // Boot: LEDs flash on one after another, then settle
    this.timeline.addLabel("boot", dissolveDuration * 0.5);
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
    this.timeline.addLabel("ready", dissolveDuration).call(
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
    folder.addBinding(this.options, "delay", {
      label: "delay",
      min: 0,
      max: 5,
      step: 0.1,
    });
    folder.addBinding(this.options, "dropHeight", {
      label: "drop height",
      min: 0,
      max: 3,
      step: 0.05,
    });
  }
}
