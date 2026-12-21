import * as THREE from "three/webgpu";
import Experience from "./Experience";
import manager from "@/services/manager";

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
    this.setMute();
    this.setVoiceAnalyser();

    this.resources.on("ready", () => {
      this.setVariants();
    });
  }

  setUnlock() {
    if (navigator.audioSession) {
      navigator.audioSession.type = "playback";
    }

    const unlock = () => {
      if (this.context.state !== "running") {
        this.context.resume();
      }
    };
    window.addEventListener("touchend", unlock);
    window.addEventListener("click", unlock);
    window.addEventListener("keydown", unlock);
  }

  setMute() {
    this.applyMuted(manager.muted);
    manager.on("muted-change", (muted) => {
      this.applyMuted(muted);
    });
  }

  applyMuted(muted) {
    this.listener.setMasterVolume(muted ? 0 : 1);

    if (muted) {
      this.stopVoice();
    }

    if (!muted && this.context.state !== "running") {
      this.context.resume();
    }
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

  // Listens to the voice on its way to the speakers, to know how loud it is
  setVoiceAnalyser() {
    this.voiceAnalyser = this.context.createAnalyser();
    this.voiceAnalyser.fftSize = 256;
    this.voiceAnalyser.connect(this.listener.getInput());
    this.voiceSamples = new Uint8Array(this.voiceAnalyser.fftSize);

    // AudioAnalyser(sound, 32) for the equalizer
    this.voiceFrequencyAnalyser = this.context.createAnalyser();
    this.voiceFrequencyAnalyser.fftSize = 32;
    this.voiceFrequencyAnalyser.connect(this.voiceAnalyser);
    this.voiceFrequencies = new Uint8Array(this.voiceFrequencyAnalyser.frequencyBinCount);
  }

  async playVoice(base64Audio, options) {
    const bytes = Uint8Array.from(atob(base64Audio), (character) => character.charCodeAt(0));
    return this.playVoiceBytes(bytes.buffer, options);
  }

  async playVoiceBytes(audioBytes, { volume = 1, onStart } = {}) {
    this.stopVoice();

    const buffer = await this.context.decodeAudioData(audioBytes);

    const source = this.context.createBufferSource();
    source.buffer = buffer;

    const gain = this.context.createGain();
    gain.gain.value = volume;

    source.connect(gain);
    gain.connect(this.voiceFrequencyAnalyser);
    source.start();
    this.voice = source;
    onStart?.();

    return new Promise((resolve) => {
      source.addEventListener("ended", () => {
        const finished = this.voice === source;
        if (finished) this.voice = null;
        resolve(finished);
      });
    });
  }

  stopVoice() {
    if (!this.voice) return;
    this.voice.stop();
    this.voice = null;
  }

  // One frequency band of the voice, from 0 to 1
  getVoiceFrequency(bandIndex = 2) {
    if (!this.voice) return 0;

    this.voiceFrequencyAnalyser.getByteFrequencyData(this.voiceFrequencies);
    return this.voiceFrequencies[bandIndex] / 255;
  }

  // 0 when silent, around 1 when shouting
  getVoiceLevel() {
    if (!this.voice) return 0;

    this.voiceAnalyser.getByteTimeDomainData(this.voiceSamples);

    let sum = 0;
    for (const sample of this.voiceSamples) {
      const centered = (sample - 128) / 128;
      sum += centered * centered;
    }
    const rootMeanSquare = Math.sqrt(sum / this.voiceSamples.length);

    return Math.min(rootMeanSquare * 3, 1);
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
