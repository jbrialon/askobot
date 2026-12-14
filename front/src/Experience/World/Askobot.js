import * as THREE from "three/webgpu";
import Experience from "../Experience";
import { gsap } from "gsap";

export default class Askobot {
  constructor() {
    this.experience = new Experience();
    this.debug = this.experience.debug;
    this.scene = this.experience.scene;
    this.time = this.experience.time;
    this.resources = this.experience.resources;
    this.camera = this.experience.camera;
    this.sounds = this.experience.sounds;

    // Options
    this.options = {
      defaultPosition: new THREE.Vector3(1.45, -0.5, -0.5),
      defaultRotation: new THREE.Euler(-0.0, -0.5, 0.0),
      float: {
        speed: 5,
        rotationIntensity: 0.05,
        floatIntensity: 0.5,
      },
      //  more momentum on Y axis
      spring: new THREE.Vector3(0.01, 0.02, 0.01),
      damping: new THREE.Vector3(0.9, 0.92, 0.9),
      spin: {
        wingRaiseDegrees: 55,
      },
      leds: {
        intensity: 0.88,
      },
    };

    // Setup
    this.resource = this.resources.items.askobotModel;

    this.setMaterials();
    this.setModel();
    this.setMovement();
    this.setZoom();
    this.setSpin();

    // Debug
    this.setDebug();
  }

  setMaterials() {
    this.lensMaterial = new THREE.MeshPhysicalMaterial({
      metalness: 0.9,
      roughness: 0.05,
      envMapIntensity: 0.9,
      clearcoat: 1,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      reflectivity: 0.2,
      ior: 0.9,
      color: 0xf0f0f0,
      side: THREE.BackSide,
    });
  }

  setModel() {
    this.model = this.resource.scene;
    this.leds = [];
    this.batteries = [];
    this.lens = {};
    this.antennas = [];
    this.wings = [];

    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (child.name.includes("Lens00") || child.material.name === "Lens") {
          child.material = this.lensMaterial;
        } else if (child.name.includes("Led")) {
          this.leds.push(child);
        } else if (child.name.includes("Battery")) {
          this.batteries.push(child);
        }
      } else if (child instanceof THREE.Bone) {
        if (child.name === "Bone009") {
          this.lens.body = child;
        } else if (child.name === "Bone010") {
          this.lens.glass = child;
        } else if (child.name === "Bone005" || child.name === "Bone006") {
          this.antennas.push(child);
        } else if (child.name === "Bone011" || child.name === "Bone012") {
          this.wings.push(child);
        }
      }
    });
    this.leds.sort((first, second) => first.name.localeCompare(second.name));
    this.leds.forEach((led) => {
      led.material.emissiveIntensity = this.options.leds.intensity;
    });
    this.options.leds.color = `#${this.leds[0].material.emissive.getHexString()}`;

    this.group = new THREE.Group();
    this.group.rotation.copy(this.options.defaultRotation);
    this.floatGroup = new THREE.Group();

    this.floatGroup.add(this.model);
    this.group.add(this.floatGroup);
    this.scene.add(this.group);
  }

  setMovement() {
    this.target = this.options.defaultPosition.clone();
    this.group.position.copy(this.target);
    this.velocity = new THREE.Vector3();

    this.floatOffset = Math.random() * 10000;
  }

  blinkLed(ledIndex) {
    const led = this.leds[ledIndex];
    const restIntensity = this.options.leds.intensity;
    const peakIntensity = 7;

    gsap.killTweensOf(led.material);
    led.material.emissiveIntensity = restIntensity;

    // Two quick flashes: snap on, fade off
    gsap
      .timeline({ repeat: 1, repeatDelay: 0.08 })
      .to(led.material, { emissiveIntensity: peakIntensity, duration: 0.05, ease: "none" })
      .to(led.material, { emissiveIntensity: restIntensity, duration: 0.25, ease: "power2.out" });
  }

  setZoom() {
    const { body, glass } = this.lens;
    const ease = "power1.inOut";

    this.zoomTimeline = gsap.timeline({
      paused: true,
      onStart: () => {
        this.sounds.play("zoom", { volume: 0.3 });
      },
    });

    this.zoomTimeline
      .to(body.rotation, { y: body.rotation.y + Math.PI * 0.15, duration: 0.5, ease }, 0)
      .to(glass.scale, { y: 1.55, duration: 0.5, ease }, 0)
      .to(body.rotation, { y: body.rotation.y, duration: 0.4, ease })
      .to(glass.scale, { y: 1, duration: 0.4, ease }, "<");

    // Push the lens forward, then back
    this.zoomTimeline
      .to(body.position, { z: body.position.z + 0.02, duration: 0.4, ease }, 0)
      .to(body.position, { z: body.position.z, duration: 0.4, ease }, 0.4);
  }

  zoom() {
    this.zoomTimeline.restart();
  }

  setSpin() {
    this.spinRest = {
      positionY: this.model.position.y,
      rotationY: this.model.rotation.y,
      antennasZ: this.antennas.map((antenna) => antenna.rotation.z),
      wingsZ: this.wings.map((wing) => wing.rotation.z),
    };
  }

  spin() {
    if (this.spinTimeline?.isActive()) return;

    const { positionY, rotationY, antennasZ, wingsZ } = this.spinRest;
    const direction = Math.random() < 0.5 ? -1 : 1;
    const antennaTilt = Math.PI * -0.15 * direction;

    this.spinTimeline = gsap.timeline({
      onStart: () => {
        this.sounds.play("whoosh", { volume: 0.5, rate: 1.3 });
      },
      // Back to the same angle without the extra full turn
      onComplete: () => {
        this.model.rotation.y = rotationY;
      },
    });

    // Dip down, then bounce back up
    this.spinTimeline
      .fromTo(this.model.position, { y: positionY }, { y: positionY + 0.04, duration: 0.25, ease: "power1.out" }, 0)
      .to(this.model.position, { y: positionY, duration: 0.6, ease: "bounce.out" });

    // Full turn, starting just after the dip
    this.spinTimeline.fromTo(
      this.model.rotation,
      { y: rotationY },
      { y: rotationY + Math.PI * 2 * direction, duration: 0.75, ease: "power2.out" },
      0.05,
    );

    // Antennas lean with the turn, then come back
    this.antennas.forEach((antenna, antennaIndex) => {
      const restZ = antennasZ[antennaIndex];
      this.spinTimeline
        .fromTo(antenna.rotation, { z: restZ }, { z: restZ + antennaTilt, duration: 0.25, ease: "power2.out" }, 0.05)
        .to(antenna.rotation, { z: restZ, duration: 0.5, ease: "power2.out" }, 0.55);
    });

    // Wings rise during the turn, then fold back
    const wingRaise = THREE.MathUtils.degToRad(this.options.spin.wingRaiseDegrees);
    this.wings.forEach((wing, wingIndex) => {
      const restZ = wingsZ[wingIndex];
      const raisedZ = restZ - Math.sign(restZ) * wingRaise;
      this.spinTimeline
        .fromTo(wing.rotation, { z: restZ }, { z: raisedZ, duration: 0.3, ease: "power2.out" }, 0.05)
        .to(wing.rotation, { z: restZ, duration: 0.5, ease: "power2.inOut" }, 0.6);
    });
  }

  setDebug() {
    if (this.debug.active) {
      this.transformFolder = this.debug.ui.addFolder({
        title: "Askobot",
      });

      this.transformFolder.addBinding(this, "target", {
        label: "Position",
        x: { min: -5, max: 5, step: 0.01 },
        y: { min: -5, max: 6, step: 0.01 },
        z: { min: -5, max: 5, step: 0.01 },
      });
      this.transformFolder.addBinding(this.group, "rotation", {
        label: "Rotation",
        x: { min: -Math.PI, max: Math.PI, step: 0.01 },
        y: { min: -Math.PI, max: Math.PI, step: 0.01 },
        z: { min: -Math.PI, max: Math.PI, step: 0.01 },
      });
      this.transformFolder.addButton({ title: "Zoom" }).on("click", () => {
        this.zoom();
      });
      this.transformFolder.addButton({ title: "Spin" }).on("click", () => {
        this.spin();
      });
      this.transformFolder.addBinding(this.options.spin, "wingRaiseDegrees", {
        label: "Spin wings",
        min: 0,
        max: 120,
        step: 1,
      });

      this.debugFolder = this.debug.ui.addFolder({
        title: "LEDs",
        expanded: false,
      });

      this.debugFolder.addBinding(this.options.leds, "color", { label: "Color" }).on("change", (event) => {
        this.leds.forEach((led) => {
          led.material.emissive.set(event.value);
        });
      });

      this.leds.forEach((led, ledIndex) => {
        this.debugFolder.addBinding(led.material, "emissiveIntensity", {
          label: `LED ${ledIndex + 1}`,
          min: 0,
          max: 10,
          step: 0.01,
        });
        this.debugFolder.addButton({ title: `Blink LED ${ledIndex + 1}` }).on("click", () => {
          this.blinkLed(ledIndex);
        });
      });
    }
  }

  updateSpring() {
    const position = this.group.position;
    const spring = this.options.spring;
    const damping = this.options.damping;

    this.velocity.x += (this.target.x - position.x) * spring.x;
    this.velocity.y += (this.target.y - position.y) * spring.y;
    this.velocity.z += (this.target.z - position.z) * spring.z;

    this.velocity.multiply(damping);
    position.add(this.velocity);
  }

  // Drei's <Float>
  updateFloat() {
    const { speed, rotationIntensity, floatIntensity } = this.options.float;
    const elapsedSeconds = this.floatOffset + this.time.elapsed * 0.001;
    const cycle = (elapsedSeconds / 4) * speed;

    this.floatGroup.rotation.x = (Math.cos(cycle) / 8) * rotationIntensity;
    this.floatGroup.rotation.y = (Math.sin(cycle) / 8) * rotationIntensity;
    this.floatGroup.rotation.z = (Math.sin(cycle) / 20) * rotationIntensity;
    this.floatGroup.position.y = (Math.sin(cycle) / 10) * floatIntensity;
  }

  updateBatteries() {
    const elapsedSeconds = this.time.elapsed * 0.001;
    const speed = 12;

    this.batteries.forEach((battery, index) => {
      const offset = index * 3;
      battery.position.y = Math.cos(elapsedSeconds * speed + offset) * 0.02 - 0.13;
    });
  }

  update() {
    this.updateSpring();
    this.updateFloat();
    this.updateBatteries();
  }
}
