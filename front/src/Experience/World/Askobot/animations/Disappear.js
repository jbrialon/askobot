import * as THREE from "three/webgpu";
import { gsap } from "gsap";

export default class Disappear {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      leaveDelay: 0.15,
      liftHeight: 0.35,
      spinTurns: 2,
      wingRaiseDegrees: 55,
      leaveEase: "power2.out",
    };
  }

  play() {
    if (this.timeline?.isActive()) return this.timeline;

    const { leds, target, group, model, wings } = this.askobot;
    const { modelRotationY, wingsZ } = this.askobot.rest;
    const dissolve = this.askobot.animations.dissolve;
    const { leaveDelay, liftHeight, spinTurns, wingRaiseDegrees, leaveEase } = this.options;
    const leaveDuration = dissolve.options.duration;

    this.askobot.isVisible = false;

    this.askobot.lookAtOrigin = group.position.clone();

    this.timeline = gsap.timeline();

    // Shutdown Leds
    this.timeline.addLabel("shutdown", 0).call(() => this.askobot.play("antennas", { wiggles: 2 }), null, "shutdown");
    leds
      .slice()
      .reverse()
      .forEach((led, ledIndex) => {
        this.timeline.to(led.material, { emissiveIntensity: 0, duration: 0.2, ease: "power2.in" }, `shutdown+=${ledIndex * 0.12}`);
      });

    const direction = Math.random() < 0.5 ? -1 : 1;
    this.timeline
      .addLabel("leave", leaveDelay)
      .call(() => dissolve.play({ direction: "out", ease: leaveEase }), null, "leave")
      .to(target, { y: target.y + liftHeight, duration: leaveDuration + 0.15, ease: leaveEase }, "leave")
      .fromTo(
        model.rotation,
        { y: modelRotationY },
        { y: modelRotationY + Math.PI * 2 * spinTurns * direction, duration: leaveDuration, ease: leaveEase },
        "leave",
      );

    const wingRaise = THREE.MathUtils.degToRad(wingRaiseDegrees);
    wings.forEach((wing, wingIndex) => {
      const restZ = wingsZ[wingIndex];
      const raisedZ = restZ - Math.sign(restZ) * wingRaise;
      this.timeline.to(wing.rotation, { z: raisedZ, duration: leaveDuration, ease: "expo.out" }, "leave");
    });

    this.timeline.call(
      () => {
        group.visible = false;
        this.askobot.lookAtOrigin = null;
        target.copy(this.askobot.getDefaultPosition());
        model.rotation.y = modelRotationY;
        wings.forEach((wing, wingIndex) => {
          wing.rotation.z = wingsZ[wingIndex];
        });
      },
      null,
      leaveDelay + leaveDuration,
    );

    return this.timeline;
  }

  setDebug(folder) {
    folder.addBinding(this.options, "leaveDelay", { label: "leave delay", min: 0, max: 2, step: 0.05 });
    folder.addBinding(this.options, "liftHeight", { label: "lift height", min: 0, max: 3, step: 0.05 });
    folder.addBinding(this.options, "spinTurns", { label: "turns", min: 0, max: 5, step: 0.5 });
    folder.addBinding(this.options, "wingRaiseDegrees", { label: "wings", min: 0, max: 120, step: 1 });
  }
}
