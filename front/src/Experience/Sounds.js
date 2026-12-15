import * as THREE from "three/webgpu";
import Experience from "./Experience";

export default class Sounds {
  constructor() {
    this.experience = new Experience();
    this.camera = this.experience.camera;
    this.resources = this.experience.resources;

    // Setup
    this.listener = new THREE.AudioListener();
    this.camera.instance.add(this.listener);
    this.context = this.listener.context;
    this.variants = {};
    this.voice = null;

    this.setUnlock();

    this.resources.on("ready", () => {
      this.setVariants();
    });
  }

  setUnlock() {
    const unlock = () => {
      this.context.resume();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
  }

  // "whoosh_00" to "whoosh_03" all go under "whoosh"
  setVariants() {
    for (const [name, item] of Object.entries(this.resources.items)) {
      if (!(item instanceof AudioBuffer)) continue;

      const soundName = name.replace(/_\d+$/, "");
      if (!this.variants[soundName]) this.variants[soundName] = [];
      this.variants[soundName].push(item);
    }
  }

  async playVoice(base64Audio, { volume = 1 } = {}) {
    this.stopVoice();

    const bytes = Uint8Array.from(atob(base64Audio), (character) => character.charCodeAt(0));
    const buffer = await this.context.decodeAudioData(bytes.buffer);

    const source = this.context.createBufferSource();
    source.buffer = buffer;

    const gain = this.context.createGain();
    gain.gain.value = volume;

    source.connect(gain);
    gain.connect(this.listener.getInput());
    source.start();
    this.voice = source;

    return new Promise((resolve) => {
      source.addEventListener("ended", () => {
        if (this.voice === source) this.voice = null;
        resolve();
      });
    });
  }

  stopVoice() {
    if (!this.voice) return;
    this.voice.stop();
    this.voice = null;
  }

  play(name, { volume = 1, rate = 1, delay = 0 } = {}) {
    const buffers = this.variants[name];
    if (!buffers) {
      console.warn(`Unknown sound: ${name}`);
      return;
    }

    const buffer = buffers[Math.floor(Math.random() * buffers.length)];

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;

    const gain = this.context.createGain();
    gain.gain.value = volume;

    source.connect(gain);
    gain.connect(this.listener.getInput());
    source.start(this.context.currentTime + delay);
  }
}
