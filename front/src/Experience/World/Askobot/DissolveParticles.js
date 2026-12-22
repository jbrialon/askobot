import * as THREE from "three/webgpu";
import {
  uniform,
  instancedBufferAttribute,
  clamp,
  sin,
  uv,
  float,
  vec3,
  cross,
  normalize,
  abs,
  select,
  step,
  fract,
  time,
} from "three/tsl";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";

export default class DissolveParticles {
  constructor(askobot) {
    this.askobot = askobot;
    this.dissolveMaterial = askobot.dissolveMaterial;

    this.options = {
      count: 4000,
    };

    this.setUniforms();
    this.setAttributes();
    this.setMaterial();
    this.setMesh();
  }

  setUniforms() {
    this.uniforms = {
      flowDirection: uniform(new THREE.Vector3(0.6, 1, 0)), // Where the sparks drift, only the direction counts, its length doesn't
      band: uniform(0.1), // How much noise above progress still shoots sparks, wider than the glow so there are more of them
      speed: uniform(1), // Speed, distance, size and wave size are set from the robot's size once the surface is sampled
      distance: uniform(1),
      size: uniform(0.01),
      waveAmplitude: uniform(0.05),
      waveFrequency: uniform(9), // How many wiggles along the path, in radians (6.28 = one full wave)
    };
  }

  // One sampler per mesh, with the area added up so bigger meshes get more sparks
  getSurfaceSamplers() {
    const { model, equalizerMesh } = this.askobot;
    model.updateMatrixWorld(true);
    const worldToModel = model.matrixWorld.clone().invert();

    const surfaces = [];
    let totalArea = 0;

    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || child === equalizerMesh) return;

      const sampler = new MeshSurfaceSampler(child).build();
      const meshToModel = new THREE.Matrix4().multiplyMatrices(worldToModel, child.matrixWorld);
      const meshScale = meshToModel.getMaxScaleOnAxis();
      totalArea += sampler.distribution.at(-1) * meshScale * meshScale;

      surfaces.push({ sampler, meshToModel, cumulativeArea: totalArea });
    });

    return { surfaces, totalArea };
  }

  setAttributes() {
    const { count } = this.options;
    const { surfaces, totalArea } = this.getSurfaceSamplers();

    const surfacePositions = new Float32Array(count * 3);
    const speedVariations = new Float32Array(count);
    const distanceVariations = new Float32Array(count);
    const timeOffsets = new Float32Array(count);
    const sizeVariations = new Float32Array(count);
    const wavePhases = new Float32Array(count);

    const position = new THREE.Vector3();

    for (let particleIndex = 0; particleIndex < count; particleIndex++) {
      const pickedArea = Math.random() * totalArea;
      const surface = surfaces.find((candidate) => candidate.cumulativeArea >= pickedArea) ?? surfaces.at(-1);

      surface.sampler.sample(position);
      position.applyMatrix4(surface.meshToModel);
      position.toArray(surfacePositions, particleIndex * 3);

      speedVariations[particleIndex] = 0.5 + Math.random() * 0.5;
      distanceVariations[particleIndex] = 0.3 + Math.random() * 0.7;
      timeOffsets[particleIndex] = Math.random();
      sizeVariations[particleIndex] = 0.5 + Math.random();
      wavePhases[particleIndex] = Math.random() * Math.PI * 2;
    }

    const robotSize = new THREE.Box3().setFromArray(surfacePositions).getSize(new THREE.Vector3()).length();
    this.uniforms.speed.value = robotSize * 0.3;
    this.uniforms.distance.value = robotSize * 0.3;
    this.uniforms.size.value = robotSize * 0.008;
    this.uniforms.waveAmplitude.value = robotSize * 0.04;

    this.attributes = {
      surfacePosition: new THREE.InstancedBufferAttribute(surfacePositions, 3),
      speedVariation: new THREE.InstancedBufferAttribute(speedVariations, 1),
      distanceVariation: new THREE.InstancedBufferAttribute(distanceVariations, 1),
      timeOffset: new THREE.InstancedBufferAttribute(timeOffsets, 1),
      sizeVariation: new THREE.InstancedBufferAttribute(sizeVariations, 1),
      wavePhase: new THREE.InstancedBufferAttribute(wavePhases, 1),
    };
  }

  setMaterial() {
    const { progress, edgeColor, edgeIntensity } = this.dissolveMaterial.uniforms;
    const { flowDirection, band, speed, distance, size, waveAmplitude, waveFrequency } = this.uniforms;

    const surfacePosition = instancedBufferAttribute(this.attributes.surfacePosition);
    const speedVariation = instancedBufferAttribute(this.attributes.speedVariation);
    const distanceVariation = instancedBufferAttribute(this.attributes.distanceVariation);
    const timeOffset = instancedBufferAttribute(this.attributes.timeOffset);
    const sizeVariation = instancedBufferAttribute(this.attributes.sizeVariation);
    const wavePhase = instancedBufferAttribute(this.attributes.wavePhase);

    // Only the sparks whose spot is on the edge band show, like the glow on the surface
    const noise = this.dissolveMaterial.getNoise(surfacePosition);
    const isOnEdge = step(progress, noise).mul(step(noise, progress.add(band)));

    // 0 → 1 over and over: leaves the surface, travels, comes back to start again
    const maxDistance = distance.mul(distanceVariation);
    const age = fract(time.mul(speed).mul(speedVariation).div(maxDistance).add(timeOffset));
    const traveled = age.mul(maxDistance);

    const flow = normalize(flowDirection);
    const flowOffset = flow.mul(traveled);

    // Two sides perpendicular to the flow, crossing with "up" fails when the flow points straight up
    const helperAxis = select(abs(flow.y).greaterThan(0.9), vec3(1, 0, 0), vec3(0, 1, 0));
    const sideAxis = normalize(cross(flow, helperAxis));
    const otherSideAxis = cross(flow, sideAxis);

    // Two sines at different speeds so the path curls, growing with the distance so it starts on the surface
    const waveAngle = traveled.div(distance).mul(waveFrequency).add(wavePhase);
    const waveShape = sideAxis.mul(sin(waveAngle)).add(otherSideAxis.mul(sin(waveAngle.mul(2.3)).mul(0.5)));
    const waveOffset = waveShape.mul(waveAmplitude).mul(age);

    // Shrinks as it goes, so it's gone before jumping back to the surface
    const sparkSize = size.mul(sizeVariation).mul(float(1).sub(age)).mul(isOnEdge);

    // A soft round dot instead of a square
    const dot = clamp(float(1).sub(uv().sub(0.5).length().mul(2)), 0, 1);

    this.material = new THREE.SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.material.positionNode = surfacePosition.add(flowOffset).add(waveOffset);
    this.material.scaleNode = sparkSize;
    this.material.colorNode = edgeColor;
    this.material.opacityNode = dot;
    this.material.emissiveNode = edgeColor.mul(edgeIntensity).mul(dot);
  }

  setMesh() {
    this.mesh = new THREE.Sprite(this.material);
    this.mesh.count = this.options.count;
    // All the sparks share one object at the robot's center, so the camera check would hide them wrongly
    this.mesh.frustumCulled = false;
    this.askobot.model.add(this.mesh);
  }

  setDebug(folder) {
    const { flowDirection, band, speed, distance, size, waveAmplitude, waveFrequency } = this.uniforms;

    const flowPad = { direction: { x: flowDirection.value.x, y: flowDirection.value.y } };
    folder
      .addBinding(flowPad, "direction", {
        label: "flow direction",
        picker: "inline",
        expanded: true,
        x: { min: -1, max: 1, step: 0.01 },
        y: { min: -1, max: 1, step: 0.01, inverted: true },
      })
      .on("change", (event) => {
        flowDirection.value.x = event.value.x;
        flowDirection.value.y = event.value.y;
      });
    folder.addBinding(flowDirection.value, "z", { label: "flow depth", min: -1, max: 1, step: 0.01 });

    folder.addBinding(band, "value", { label: "spark band", min: 0.01, max: 0.4, step: 0.005 });
    folder.addBinding(speed, "value", { label: "spark speed", min: 0, max: 5, step: 0.01 });
    folder.addBinding(distance, "value", { label: "spark distance", min: 0.01, max: 3, step: 0.01 });
    folder.addBinding(size, "value", { label: "spark size", min: 0, max: 0.1, step: 0.001 });
    folder.addBinding(waveAmplitude, "value", { label: "wave size", min: 0, max: 0.5, step: 0.005 });
    folder.addBinding(waveFrequency, "value", { label: "wave speed", min: 0, max: 30, step: 0.1 });
  }

  update() {
    this.mesh.visible = this.dissolveMaterial.uniforms.progress.value > 0;
  }
}
