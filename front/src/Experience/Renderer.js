import * as THREE from "three/webgpu";
import { pass, mrt, output, emissive, vec4, max } from "three/tsl";
import { bloom } from "three/examples/jsm/tsl/display/BloomNode.js";
import Experience from "./Experience";

export default class Renderer {
  constructor() {
    this.experience = new Experience();
    this.debug = this.experience.debug;
    this.canvas = this.experience.canvas;
    this.sizes = this.experience.sizes;
    this.scene = this.experience.scene;
    this.camera = this.experience.camera;

    // Options
    this.options = {
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1,
      bloom: true,
      bloomStrength: 1,
      bloomRadius: 0.5,
      bloomThreshold: 0,
    };
  }

  async setInstance() {
    this.instance = new THREE.WebGPURenderer({
      canvas: this.canvas,
      forceWebGL: false,
      antialias: true,
      powerPreference: "high-performance",
    });

    await this.instance.init();

    THREE.ColorManagement.enabled = true;
    this.instance.outputColorSpace = THREE.SRGBColorSpace;

    this.instance.toneMapping = this.options.toneMapping;
    this.instance.toneMappingExposure = this.options.toneMappingExposure;

    this.instance.setSize(this.sizes.width, this.sizes.height);
    this.instance.setPixelRatio(this.sizes.pixelRatio);

    this.setPostProcessing();
    // this.setDebug();
  }

  setPostProcessing() {
    this.renderPipeline = new THREE.RenderPipeline(this.instance);

    // One render fills two textures: the normal image, and only the emissive parts
    this.scenePass = pass(this.scene, this.camera.instance);
    this.scenePass.setMRT(mrt({ output, emissive }));

    this.scenePassColor = this.scenePass.getTextureNode("output");
    const emissivePass = this.scenePass.getTextureNode("emissive");

    // Blurring only the emissive texture makes the LEDs glow, not the whole robot
    this.bloomPass = bloom(emissivePass, this.options.bloomStrength, this.options.bloomRadius, this.options.bloomThreshold);

    this.setPipelineOutput();
  }

  setPipelineOutput() {
    if (!this.options.bloom) {
      this.renderPipeline.outputNode = this.scenePassColor;
    } else {
      const bloomColor = this.bloomPass.rgb;
      // Bloom gives alpha 1 everywhere, so the glow's brightness becomes its alpha to keep the background transparent
      const bloomAlpha = max(bloomColor.r, max(bloomColor.g, bloomColor.b));
      const color = this.scenePassColor.rgb.add(bloomColor);
      const alpha = this.scenePassColor.a.add(bloomAlpha).clamp(0, 1);
      this.renderPipeline.outputNode = vec4(color, alpha);
    }
    this.renderPipeline.needsUpdate = true;
  }

  setDebug() {
    if (this.debug.active) {
      this.debugFolder = this.debug.ui.addFolder({
        title: "Experience",
      });
      // Tone Mapping
      this.debugFolder
        .addBinding(this.options, "toneMapping", {
          options: {
            None: THREE.NoToneMapping,
            Linear: THREE.LinearToneMapping,
            Reinhard: THREE.ReinhardToneMapping,
            Cineon: THREE.CineonToneMapping,
            ACESFilmic: THREE.ACESFilmicToneMapping,
            AgX: THREE.AgXToneMapping,
            Neutral: THREE.NeutralToneMapping,
          },
        })
        .on("change", () => {
          this.instance.toneMapping = Number(this.options.toneMapping);
        });
      // Tone Mapping Exposure
      this.debugFolder
        .addBinding(this.options, "toneMappingExposure", {
          label: "Exposure",
          min: 0,
          max: 2,
          step: 0.01,
        })
        .on("change", () => {
          this.instance.toneMappingExposure = this.options.toneMappingExposure;
        });

      this.bloomFolder = this.debug.ui.addFolder({ title: "Bloom" });
      this.bloomFolder.addBinding(this.options, "bloom", { label: "Enabled" }).on("change", () => {
        this.setPipelineOutput();
      });
      this.bloomFolder.addBinding(this.bloomPass.strength, "value", { label: "Strength", min: 0, max: 5, step: 0.01 });
      this.bloomFolder.addBinding(this.bloomPass.radius, "value", { label: "Radius", min: 0, max: 1, step: 0.01 });
      this.bloomFolder.addBinding(this.bloomPass.threshold, "value", { label: "Threshold", min: 0, max: 2, step: 0.01 });
    }
  }

  resize() {
    this.instance.setSize(this.sizes.width, this.sizes.height);
    this.instance.setPixelRatio(Math.min(this.sizes.pixelRatio, 2));
  }

  // Builds every shader before the first frame so the first frame is not frozen
  async compile() {
    try {
      // Compile shaders
      await this.scenePass.compileAsync(this.instance);
    } finally {
      // If it fails, compile on runtime (like before)
      this.isCompiled = true;
    }
  }

  update() {
    if (!this.isCompiled) return;

    this.renderPipeline.render();
  }
}
