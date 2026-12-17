import * as THREE from "three/webgpu";
import { gsap } from "gsap";

export default class Looping {
  constructor(askobot) {
    this.askobot = askobot;
    this.sounds = askobot.sounds;

    this.options = {
      radius: 0.4,
      wingRaiseDegrees: 54,
      showPath: false,
    };
  }

  getCircleOffset(angle, offset) {
    const { radius } = this.options;
    return offset.set(0, radius - Math.cos(angle) * radius, Math.sin(angle) * radius);
  }

  play() {
    if (this.timeline?.isActive()) return;

    const { model, wings, group, target } = this.askobot;
    const { modelRotationX, wingsZ } = this.askobot.rest;
    const ease = "sine.inOut";
    const loop = { angle: 0 };
    const start = target.clone();
    const offset = new THREE.Vector3();

    if (this.path) this.updatePath();

    this.timeline = gsap.timeline({
      onStart: () => {
        this.sounds.play("whoosh", { volume: 0.5, rate: 0.6, delay: 0.1 });
      },
      onComplete: () => {
        model.rotation.x = modelRotationX;
        this.askobot.play("antennas");
        this.askobot.play("zoom");
      },
    });

    // backflip
    this.timeline.fromTo(model.rotation, { x: modelRotationX }, { x: modelRotationX - Math.PI * 2, duration: 1, ease }, 0);

    this.timeline.to(
      loop,
      {
        angle: Math.PI * 2,
        duration: 0.6,
        ease,
        onUpdate: () => {
          this.getCircleOffset(loop.angle, offset);
          offset.applyEuler(group.rotation);
          target.copy(start).add(offset);
        },
      },
      0,
    );

    const wingRaise = THREE.MathUtils.degToRad(this.options.wingRaiseDegrees);
    wings.forEach((wing, wingIndex) => {
      const restZ = wingsZ[wingIndex];
      const raisedZ = restZ - Math.sign(restZ) * wingRaise;
      this.timeline.to(wing.rotation, { z: raisedZ, duration: 0.5, ease }, 0).to(wing.rotation, { z: restZ, duration: 0.5, ease }, 0.5);
    });
  }

  setPath() {
    this.path = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicNodeMaterial({ color: 0xffffff, depthTest: false }));
    this.path.visible = this.options.showPath;
    this.askobot.scene.add(this.path);
    this.updatePath();
  }

  updatePath() {
    const pointCount = 48;
    const points = [];
    for (let pointIndex = 0; pointIndex <= pointCount; pointIndex++) {
      const angle = (pointIndex / pointCount) * Math.PI * 2;
      points.push(this.getCircleOffset(angle, new THREE.Vector3()));
    }

    this.path.geometry.dispose();
    this.path.geometry = new THREE.BufferGeometry().setFromPoints(points);
    this.path.position.copy(this.askobot.target);
    this.path.rotation.copy(this.askobot.group.rotation);
  }

  setDebug(folder) {
    this.setPath();

    folder.addBinding(this.options, "radius", { label: "radius", min: 0, max: 1.5, step: 0.01 }).on("change", () => {
      this.updatePath();
    });
    folder.addBinding(this.options, "wingRaiseDegrees", { label: "wings", min: 0, max: 120, step: 1 });
    folder.addBinding(this.options, "showPath", { label: "show path" }).on("change", (event) => {
      this.updatePath();
      this.path.visible = event.value;
    });
  }
}
