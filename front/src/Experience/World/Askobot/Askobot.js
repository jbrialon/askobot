import * as THREE from "three/webgpu";
import Experience from "../../Experience";
import manager from "@/services/manager";
import DissolveMaterial from "./DissolveMaterial";
import DissolveParticles from "./DissolveParticles";
import Equalizer from "./Equalizer";
import VoiceQueue from "./VoiceQueue";

import Antennas from "./animations/Antennas";
import Appear from "./animations/Appear";
import Blink from "./animations/Blink";
import Dance from "./animations/Dance";
import Disappear from "./animations/Disappear";
import Dissolve from "./animations/Dissolve";
import Excited from "./animations/Excited";
import Looping from "./animations/Looping";
import Nod from "./animations/Nod";
import Spin from "./animations/Spin";
import Zoom from "./animations/Zoom";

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
      mobilePosition: new THREE.Vector3(0, -1.2, -2.0),
      defaultRotation: new THREE.Euler(0.0, -0.5, 0.0),
      mobileRotation: new THREE.Euler(-0.1, -0.25, 0.0),
      // Closer to the camera than the robot, so it turns gently instead of showing its side
      lookAtDepth: 2,
      lookAtSpeed: 0.08,
      float: {
        speed: 5,
        rotationIntensity: 0.05,
        floatIntensity: 0.5,
      },
      //  more momentum on Y axis
      spring: new THREE.Vector3(0.01, 0.02, 0.01),
      damping: new THREE.Vector3(0.9, 0.92, 0.9),
      leds: {
        intensity: 0.88,
      },
    };

    // Setup
    this.resource = this.resources.items.askobotModel;

    this.setMaterials();
    this.setModel();
    this.setRest();
    this.setMovement();
    this.setAnimations();
    this.setVoice();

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
    this.dissolveMaterial = new DissolveMaterial(this);

    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (child.name.includes("Lens00") || child.material.name === "Lens") {
          child.material = this.lensMaterial;
        } else if (child.name.includes("Led")) {
          this.leds.push(child);
        } else if (child.name.includes("Battery")) {
          this.batteries.push(child);
        } else if (child.name.includes("Equilizer")) {
          this.equalizerMesh = child;
        }
        child.material = this.dissolveMaterial.apply(child.material);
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
    this.dissolveParticles = new DissolveParticles(this);

    this.group = new THREE.Group();
    this.group.rotation.copy(this.getDefaultRotation());
    this.floatGroup = new THREE.Group();

    this.floatGroup.add(this.model);
    this.group.add(this.floatGroup);
    // this.group.add(new THREE.AxesHelper(0.5));

    this.scene.add(this.group);
  }

  // Saved the resting state of the part of the bot for later
  setRest() {
    this.group.updateMatrixWorld(true);
    const lensWorldPosition = this.lens.body.getWorldPosition(new THREE.Vector3());

    this.rest = {
      lensOffset: this.group.worldToLocal(lensWorldPosition),
      modelPositionX: this.model.position.x,
      modelPositionY: this.model.position.y,
      modelPositionZ: this.model.position.z,
      modelScale: this.model.scale.clone(),
      modelRotationX: this.model.rotation.x,
      modelRotationY: this.model.rotation.y,
      lensRotationY: this.lens.body.rotation.y,
      lensPositionZ: this.lens.body.position.z,
      antennasX: this.antennas.map((antenna) => antenna.rotation.x),
      antennasZ: this.antennas.map((antenna) => antenna.rotation.z),
      wingsZ: this.wings.map((wing) => wing.rotation.z),
    };
  }

  setMovement() {
    this.mouse = null;
    this.target = this.getDefaultPosition();
    this.group.position.copy(this.target);
    this.lookAtTarget = this.getLookAtTarget();
    this.defaultQuaternion = new THREE.Quaternion().setFromEuler(this.getDefaultRotation());
    this.targetQuaternion = new THREE.Quaternion();
    this.lookAtHelper = new THREE.Object3D();
    this.eyesPosition = new THREE.Vector3();
    this.lookAtOrigin = null;

    manager.on("mobile-change", () => {
      this.updateTargets();
    });
    manager.on("anchor-change", () => {
      this.updateTargets();
    });
    // Coming to the overlay hides it, leaving it brings it back
    manager.on("overlay-change", (isOverlay) => {
      if (isOverlay) {
        this.hide();
      } else if (!this.isVisible) {
        this.play("appear");
      }
      this.updateTargets();
    });
    this.setMouse();
    this.velocity = new THREE.Vector3();

    this.floatOffset = Math.random() * 10000;
    this.isVisible = false;
  }

  setMouse() {
    window.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;

      this.mouse = { x: event.clientX, y: event.clientY };
      this.lookAtTarget = this.getLookAtTarget();
    });

    // Leaving the window, it goes back to its anchor
    document.documentElement.addEventListener("mouseleave", () => {
      this.mouse = null;
      this.lookAtTarget = this.getLookAtTarget();
    });
  }

  updateTargets() {
    this.target.copy(this.getDefaultPosition());
    this.defaultQuaternion.setFromEuler(this.getDefaultRotation());
    this.lookAtTarget = this.getLookAtTarget();
  }

  getDefaultRotation() {
    if (manager.isMobile) return this.options.mobileRotation;
    return this.options.defaultRotation;
  }

  getDefaultPosition() {
    const anchor = manager.anchors.position;
    if (manager.isMobile) return this.options.mobilePosition.clone();
    if (anchor) return this.getAnchorPoint(anchor, this.options.defaultPosition.z);
    return this.options.defaultPosition.clone();
  }

  getLookAtTarget() {
    const anchor = manager.anchors.lookAt;
    const depth = this.options.lookAtDepth;

    if (this.mouse && !manager.isOverlay) {
      return this.getScreenPoint(this.mouse.x, this.mouse.y, depth);
    }

    if (manager.isMobile || !anchor) return null;
    return this.getAnchorPoint(anchor, depth);
  }

  // Places the robot behind the HTML anchor
  getAnchorPoint(anchor, depth) {
    const bounds = anchor.getBoundingClientRect();
    return this.getScreenPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, depth);
  }

  // Turns a position on screen, in pixels, into a 3D position at the given depth
  getScreenPoint(screenX, screenY, depth) {
    const camera = this.camera.instance;
    camera.updateMatrixWorld();

    // From pixels to -1 → 1, with y going up like in 3D
    const viewportX = (screenX / window.innerWidth) * 2 - 1;
    const viewportY = -(screenY / window.innerHeight) * 2 + 1;

    // A point under that pixel somewhere in the scene, then the line from the camera through it
    const pointInScene = new THREE.Vector3(viewportX, viewportY, 0.5).unproject(camera);
    const direction = pointInScene.sub(camera.position).normalize();

    // Walk along that line until reaching the robot's depth
    const distance = (depth - camera.position.z) / direction.z;
    return camera.position.clone().addScaledVector(direction, distance);
  }

  resize() {
    this.updateTargets();
  }

  setAnimations() {
    this.animations = {
      antennas: new Antennas(this),
      appear: new Appear(this),
      blink: new Blink(this),
      dance: new Dance(this),
      disappear: new Disappear(this),
      dissolve: new Dissolve(this),
      excited: new Excited(this),
      looping: new Looping(this),
      spin: new Spin(this),
      zoom: new Zoom(this),
    };

    this.nod = new Nod(this);
    this.equalizer = new Equalizer(this, this.equalizerMesh);
  }

  setVoice() {
    this.voiceQueue = new VoiceQueue(
      (voice) => this.speak(voice),
      () => this.disappearAfterVoices(),
    );

    manager.on("audio-voice", (voice) => {
      this.voiceQueue.add(voice);
    });

    manager.on("example-voice", async (audioUrl) => {
      clearTimeout(this.randomTimeout);

      // Muted, the bot stays still instead of talking in silence
      if (!audioUrl || manager.muted) {
        this.sounds.stopVoice();
        return;
      }

      try {
        const response = await fetch(audioUrl);
        if (!response.ok) throw new Error(`${audioUrl} returned ${response.status}`);

        const audioBytes = await response.arrayBuffer();
        const finished = await this.sounds.playVoiceBytes(audioBytes, { volume: 0.6 });
        if (finished) {
          this.randomTimeout = setTimeout(() => this.playRandom(), 400);
        }
      } catch (error) {
        console.error("Example voice playback failed", error);
      }
    });
  }

  play(name, options) {
    const animation = this.animations[name];
    if (!animation) {
      console.warn(`Unknown animation: ${name}`);
      return;
    }

    // Some animations give back their timeline, so a caller can wait for the end
    return animation.play(options);
  }

  // On the overlay, leaves as soon as the last voice is done
  disappearAfterVoices() {
    if (!manager.isOverlay) return;

    this.play("disappear");
  }

  // Fully gone and not drawn at all, until the next appear
  hide() {
    this.animations.appear.timeline?.kill();
    this.animations.disappear.timeline?.kill();
    this.animations.dissolve.timeline?.kill();
    this.dissolveMaterial.uniforms.progress.value = 1;
    this.group.visible = false;
    this.isVisible = false;
  }

  async speak(voice) {
    console.log("start speak");
    // Hidden on the overlay until it talks, so it arrives first
    if (!this.isVisible) {
      await this.play("appear");
    }

    // No audio when the voice generation failed on the server
    if (!voice.audioBuffer) {
      this.sounds.play("error");
      this.play("blink");
      return;
    }

    try {
      console.log("actually talk");
      const finished = await this.sounds.playVoice(voice.audioBuffer, {
        // TODO: we would need to handle animation/emotions sent by AskOS
        onStart: () => this.play("blink"),
      });
      console.log("finish talk");
      if (finished) {
        this.play("blink");
        this.play("antennas");
      }
    } catch (error) {
      console.error("Voice playback failed", error);
    }
  }

  playVoiceAnimation(name) {
    this.play("blink");

    // Nod already moves the bot with the voice
    if (name === "talk") return;

    this.play(name);
  }

  playRandom() {
    const names = ["blink", "spin", "looping", "antennas"];
    const name = names[Math.floor(Math.random() * names.length)];
    this.play(name);
  }

  updateSpring() {
    const position = this.group.position;
    const spring = this.options.spring;
    const damping = this.options.damping;

    const frames = Math.min(this.time.delta, 50) / (1000 / 60);

    this.velocity.x += (this.target.x - position.x) * spring.x * frames;
    this.velocity.y += (this.target.y - position.y) * spring.y * frames;
    this.velocity.z += (this.target.z - position.z) * spring.z * frames;

    this.velocity.x *= Math.pow(damping.x, frames);
    this.velocity.y *= Math.pow(damping.y, frames);
    this.velocity.z *= Math.pow(damping.z, frames);

    position.addScaledVector(this.velocity, frames);
  }

  // we need to recalculate every frame because the robot keeps moving with the spring
  updateLookAt() {
    if (this.lookAtTarget) {
      const origin = this.lookAtOrigin ?? this.group.position;
      this.eyesPosition.copy(this.rest.lensOffset).applyQuaternion(this.group.quaternion).add(origin);
      this.lookAtHelper.position.copy(this.eyesPosition);
      this.lookAtHelper.lookAt(this.lookAtTarget);
      this.targetQuaternion.copy(this.lookAtHelper.quaternion);
    } else {
      this.targetQuaternion.copy(this.defaultQuaternion);
    }

    const frames = Math.min(this.time.delta, 50) / (1000 / 60);
    const turnAmount = 1 - Math.pow(1 - this.options.lookAtSpeed, frames);
    this.group.quaternion.slerp(this.targetQuaternion, turnAmount);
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

  // Shows the anchor as a dot that can be dragged
  setAnchorDebug(folder) {
    const toViewport = (pixels, viewportSize) => `${((pixels / viewportSize) * 100).toFixed(1)}`;
    const labels = { position: "Position", lookAt: "Look at" };

    this.anchorDebug = { visible: false };

    folder.addBinding(this.anchorDebug, "visible", { label: "Show anchors" }).on("change", (event) => {
      for (const anchor of Object.values(manager.anchors)) {
        anchor?.classList.toggle("is-debug", event.value);
      }
    });

    for (const [name, anchor] of Object.entries(manager.anchors)) {
      if (!anchor) continue;

      const computedStyle = getComputedStyle(anchor);
      const readout = {
        right: `${toViewport(parseFloat(computedStyle.right), window.innerWidth)}vw`,
        bottom: `${toViewport(parseFloat(computedStyle.bottom), window.innerHeight)}vh`,
      };
      folder.addBinding(readout, "right", { label: `${labels[name]} right`, readonly: true });
      folder.addBinding(readout, "bottom", { label: `${labels[name]} bottom`, readonly: true });

      anchor.addEventListener("pointerdown", (event) => {
        anchor.setPointerCapture(event.pointerId);
      });

      anchor.addEventListener("pointermove", (event) => {
        if (!anchor.hasPointerCapture(event.pointerId)) return;

        readout.right = `${toViewport(window.innerWidth - event.clientX, window.innerWidth)}vw`;
        readout.bottom = `${toViewport(window.innerHeight - event.clientY, window.innerHeight)}vh`;
        anchor.style.right = readout.right;
        anchor.style.bottom = readout.bottom;

        this.updateTargets();
      });
    }
  }

  setDebug() {
    if (this.debug.active) {
      this.transformFolder = this.debug.ui.addFolder({
        title: "Askobot",
        expanded: false,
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
      this.setAnchorDebug(this.transformFolder);

      this.animationsFolder = this.debug.ui.addFolder({
        title: "Animations",
        expanded: false,
      });

      for (const [name, animation] of Object.entries(this.animations)) {
        const animationFolder = this.animationsFolder.addFolder({ title: name, expanded: false });
        animationFolder.addButton({ title: "Play" }).on("click", () => {
          this.play(name);
        });
        animation.setDebug?.(animationFolder);
      }
      this.nod.setDebug(this.debug.ui);
      this.equalizer.setDebug(this.debug.ui);

      this.ledsFolder = this.debug.ui.addFolder({
        title: "LEDs",
        expanded: false,
      });

      this.ledsFolder.addBinding(this.options.leds, "color", { label: "Color" }).on("change", (event) => {
        this.leds.forEach((led) => {
          led.material.emissive.set(event.value);
        });
      });

      this.leds.forEach((led, ledIndex) => {
        this.ledsFolder.addBinding(led.material, "emissiveIntensity", {
          label: `LED ${ledIndex + 1}`,
          min: 0,
          max: 10,
          step: 0.01,
        });
        this.ledsFolder.addButton({ title: `Blink LED ${ledIndex + 1}` }).on("click", () => {
          this.play("blink", { ledIndex });
        });
      });

      this.setTwitchDebug();
    }
  }

  setTwitchDebug() {
    const folder = this.debug.ui.addFolder({ title: "Twitch", expanded: false });

    folder.addButton({ title: "Simulate voice" }).on("click", async () => {
      let audioBuffer = null;

      const response = await fetch("/audio/voice/test.mp3");
      const bytes = new Uint8Array(await response.arrayBuffer());

      let binary = "";
      bytes.forEach((byte) => {
        binary += String.fromCharCode(byte);
      });
      audioBuffer = btoa(binary);

      manager.trigger("audio-voice", {
        channel: manager.channel,
        content: { message: "Simulated voice", emotion: "playful", animation: "talk" },
        audioBuffer,
      });
    });
  }

  update() {
    this.updateSpring();
    this.updateLookAt();
    this.updateFloat();
    this.updateBatteries();
    this.dissolveMaterial.update();
    this.dissolveParticles.update();
    this.nod.update();
    this.equalizer.update();
  }
}
