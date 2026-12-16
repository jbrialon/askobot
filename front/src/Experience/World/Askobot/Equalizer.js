import * as THREE from "three/webgpu";
import { Fn, If, Discard, uniform, uv, float, floor, abs, sin, pow, clamp } from "three/tsl";

// The mouth
export default class Equalizer {
  constructor(askobot, mesh) {
    this.askobot = askobot;
    this.sounds = askobot.sounds;
    this.mesh = mesh;

    this.options = {
      barCount: 10,
      color: "#ad5836",
      emissiveIntensity: 4,
      amplitude: 0.7,
    };

    this.setUniforms();
    this.setMaterial();

    // prevent z-fighting
    this.mesh.position.z += 0.001;
  }

  setUniforms() {
    this.uniforms = {
      level: uniform(0),
      barCount: uniform(this.options.barCount),
      color: uniform(new THREE.Color(this.options.color)),
      emissiveIntensity: uniform(this.options.emissiveIntensity),
      amplitude: uniform(this.options.amplitude),
    };
  }

  setMaterial() {
    const { level, barCount, color, emissiveIntensity, amplitude } = this.uniforms;

    // The middle bar is the tallest, the side bars shake with the voice
    const getBarHeight = Fn(([barIndex]) => {
      const normalizedIndex = barIndex.div(barCount.sub(1)).sub(0.5);
      const distanceFromCenter = float(1).sub(abs(normalizedIndex));
      const shake = abs(normalizedIndex).mul(sin(level.mul(90)));
      const height = distanceFromCenter
        .sub(shake)
        .mul(pow(level.mul(2), 0.2))
        .mul(amplitude);

      return clamp(height, 0, 0.95);
    });

    const drawBars = Fn(() => {
      const barWidth = float(0.8).div(barCount);
      const spacing = float(0.2).div(barCount.sub(1));
      const barStep = barWidth.add(spacing);

      const barIndex = floor(uv().x.div(barStep));
      const insideBar = uv().x.sub(barIndex.mul(barStep)).lessThanEqual(barWidth).and(barIndex.lessThan(barCount));

      // Bars grow from the middle, up and down
      const halfHeight = getBarHeight(barIndex).mul(0.5);
      const insideHeight = abs(uv().y.sub(0.5)).lessThanEqual(halfHeight);

      If(insideBar.and(insideHeight).not(), () => {
        Discard();
      });

      return color;
    });

    this.material = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      side: THREE.DoubleSide,
    });
    this.material.colorNode = drawBars();
    // The bloom
    this.material.emissiveNode = color.mul(emissiveIntensity);
    this.mesh.material = this.material;
  }

  update() {
    const analysis = this.sounds.getVoiceFrequency();
    this.uniforms.level.value = Math.pow(analysis * 0.85, 15);
  }

  setDebug(debugUi) {
    const folder = debugUi.addFolder({ title: "Equalizer", expanded: false });

    folder.addBinding(this.options, "barCount", { label: "bars", min: 2, max: 60, step: 1 }).on("change", (event) => {
      this.uniforms.barCount.value = event.value;
    });
    folder.addBinding(this.options, "color").on("change", (event) => {
      this.uniforms.color.value.set(event.value);
    });
    folder.addBinding(this.options, "emissiveIntensity", { label: "glow", min: 0, max: 10, step: 0.01 }).on("change", (event) => {
      this.uniforms.emissiveIntensity.value = event.value;
    });
    folder.addBinding(this.options, "amplitude", { min: 0, max: 1, step: 0.01 }).on("change", (event) => {
      this.uniforms.amplitude.value = event.value;
    });
  }
}
