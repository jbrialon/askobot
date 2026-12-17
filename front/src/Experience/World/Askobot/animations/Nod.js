import * as THREE from "three/webgpu";
import { gsap } from "gsap";

// Follows the voice level animation
export default class Nod {
  constructor(askobot) {
    this.askobot = askobot;
    this.sounds = askobot.sounds;
    this.time = askobot.time;

    this.options = {
      amplitude: 0.04,
      speed: 20,
      smoothing: 0.2,
      wingDegrees: 15,
      ledPeak: 4,
    };
  }

  update() {
    const level = this.sounds.getVoiceLevel();
    const elapsedSeconds = this.time.elapsed * 0.001;
    const { model, rest } = this.askobot;
    const { amplitude, speed, smoothing } = this.options;

    // if the body is already animated (looping, spin, dance)
    if (!gsap.isTweening(model.rotation)) {
      const target = rest.modelRotationX + Math.sin(elapsedSeconds * speed) * amplitude * level;
      model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, target, smoothing);
    }

    this.updateWings(level);
    this.updateLeds(level);
  }

  // LEDs glow brighter on loud words
  updateLeds(level) {
    const { leds, options } = this.askobot;
    const { ledPeak, smoothing } = this.options;
    const restIntensity = options.leds.intensity;
    const target = THREE.MathUtils.lerp(restIntensity, ledPeak, level);

    leds.forEach((led) => {
      // if the LED is already blinking
      if (gsap.isTweening(led.material)) return;

      led.material.emissiveIntensity = THREE.MathUtils.lerp(led.material.emissiveIntensity, target, smoothing);
    });
  }

  // Wings lift with the voice
  updateWings(level) {
    const { wings, rest } = this.askobot;
    const { wingDegrees, smoothing } = this.options;
    const wingLift = THREE.MathUtils.degToRad(wingDegrees) * level;

    wings.forEach((wing, wingIndex) => {
      // if wings are already animated
      if (gsap.isTweening(wing.rotation)) return;

      const restZ = rest.wingsZ[wingIndex];
      const target = restZ - Math.sign(restZ) * wingLift;
      wing.rotation.z = THREE.MathUtils.lerp(wing.rotation.z, target, smoothing);
    });
  }

  async testVoice() {
    const response = await fetch("/audio/voice/test.mp3");
    const audioBytes = await response.arrayBuffer();
    this.sounds.playVoiceBytes(audioBytes);
  }

  setDebug(debugUi) {
    const folder = debugUi.addFolder({ title: "Nod", expanded: false });

    folder.addBinding(this.options, "amplitude", { min: 0, max: 0.5, step: 0.01 });
    folder.addBinding(this.options, "speed", { min: 0, max: 60, step: 0.5 });
    folder.addBinding(this.options, "smoothing", { min: 0.01, max: 1, step: 0.01 });
    folder.addBinding(this.options, "wingDegrees", { label: "wings", min: 0, max: 60, step: 1 });
    folder.addBinding(this.options, "ledPeak", { label: "LED peak", min: 0, max: 10, step: 0.1 });
    folder.addButton({ title: "Test voice" }).on("click", () => {
      this.testVoice();
    });
  }
}
