import { gsap } from "gsap";

export default class Blink {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      peakIntensity: 7,
    };
  }

  // Without a ledIndex, all the LEDs blink together
  play({ ledIndex } = {}) {
    const { leds } = this.askobot;
    const blinkingLeds = ledIndex === undefined ? leds : [leds[ledIndex]];

    blinkingLeds.forEach((led) => {
      this.blinkLed(led);
    });
  }

  blinkLed(led) {
    const restIntensity = this.askobot.options.leds.intensity;

    gsap.killTweensOf(led.material);
    led.material.emissiveIntensity = restIntensity;

    // Two quick flashes: snap on, fade off
    gsap
      .timeline({ repeat: 1, repeatDelay: 0.08 })
      .to(led.material, { emissiveIntensity: this.options.peakIntensity, duration: 0.05, ease: "none" })
      .to(led.material, { emissiveIntensity: restIntensity, duration: 0.25, ease: "power2.out" });
  }
}
