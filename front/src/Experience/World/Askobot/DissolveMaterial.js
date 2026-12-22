import * as THREE from "three/webgpu";
import { uniform, positionWorld, vec4, mx_noise_float, materialEmissive, float, smoothstep } from "three/tsl";

// https://tympanus.net/codrops/2025/02/17/implementing-a-dissolve-effect-with-shaders-and-particles-in-three-js/
export default class DissolveMaterial {
  constructor(askobot) {
    this.askobot = askobot;

    this.options = {
      edgeColor: "#ad5836",
    };

    // Several meshes can share one material, they keep sharing the converted one
    this.convertedMaterials = new Map();

    this.setUniforms();
    this.setNodes();
  }

  setUniforms() {
    this.uniforms = {
      // 0 = fully visible, 1 = fully gone
      progress: uniform(0),
      edgeWidth: uniform(0.04),
      edgeColor: uniform(new THREE.Color(this.options.edgeColor)),
      edgeIntensity: uniform(6),
      noiseScale: uniform(4.5),
      worldToModel: uniform(new THREE.Matrix4()),
    };
  }

  setNodes() {
    const { progress, edgeWidth, worldToModel } = this.uniforms;

    // Every mesh has its own origin, so the noise is read in the robot's space to line up across meshes
    const modelPosition = worldToModel.mul(vec4(positionWorld, 1)).xyz;
    const noise = this.getNoise(modelPosition);

    this.visibleNode = noise.greaterThan(progress);

    // Brightest right at the hole, fading out across the band above it
    this.edgeNode = float(1).sub(smoothstep(progress, progress.add(edgeWidth), noise));
  }

  // The particles read the same noise, so they show up right where the edge is
  getNoise(modelPosition) {
    // Noise goes from -1 to 1, moved to 0 to 1 so it compares with progress
    return mx_noise_float(modelPosition.mul(this.uniforms.noiseScale)).mul(0.5).add(0.5);
  }

  apply(material) {
    const existing = this.convertedMaterials.get(material);
    if (existing) return existing;

    const NodeMaterialClass = material.isMeshPhysicalMaterial ? THREE.MeshPhysicalNodeMaterial : THREE.MeshStandardNodeMaterial;
    const nodeMaterial = new NodeMaterialClass();
    nodeMaterial.copy(material);

    const { edgeColor, edgeIntensity } = this.uniforms;
    nodeMaterial.maskNode = this.visibleNode;
    // The material's own glow (LEDs) plus the edge, both go to the bloom
    nodeMaterial.emissiveNode = materialEmissive.add(edgeColor.mul(this.edgeNode).mul(edgeIntensity));

    this.convertedMaterials.set(material, nodeMaterial);
    return nodeMaterial;
  }

  setDebug(folder) {
    const { progress, edgeWidth, edgeColor, edgeIntensity, noiseScale } = this.uniforms;

    folder.addBinding(progress, "value", { label: "progress", min: 0, max: 1, step: 0.01 });
    folder.addBinding(edgeWidth, "value", { label: "edge width", min: 0, max: 0.3, step: 0.005 });
    folder.addBinding(edgeIntensity, "value", { label: "edge glow", min: 0, max: 20, step: 0.1 });
    folder.addBinding(noiseScale, "value", { label: "noise scale", min: 0.5, max: 15, step: 0.1 });
    folder.addBinding(this.options, "edgeColor", { label: "edge color" }).on("change", (event) => {
      edgeColor.value.set(event.value);
    });
  }

  update() {
    this.uniforms.worldToModel.value.copy(this.askobot.model.matrixWorld).invert();
  }
}
