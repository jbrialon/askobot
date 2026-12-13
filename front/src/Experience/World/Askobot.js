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
    };

    // Setup
    this.resource = this.resources.items.askobotModel;

    this.setMaterials();
    this.setModel();
    this.setMovement();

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

    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (child.name.includes("Lens00") || child.material.name === "Lens") {
          child.material = this.lensMaterial;
        } else if (child.name.includes("Led")) {
          this.leds.push(child);
        } else if (child.name.includes("Battery")) {
          this.batteries.push(child);
        }
      }
    });
    this.leds.sort((first, second) => first.name.localeCompare(second.name));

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
    gsap.to(led.material, {
      emissiveIntensity: 7,
      repeat: 2,
      yoyo: true,
      duration: 0.3,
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

      this.debugFolder = this.debug.ui.addFolder({
        title: "LEDs",
        expanded: false,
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
