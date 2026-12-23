// Plays voices one after the other instead of cutting the current one
export default class VoiceQueue {
  constructor(playItem, onEmpty) {
    this.playItem = playItem;
    // Called once the last voice has finished and nothing is waiting
    this.onEmpty = onEmpty;
    this.items = [];
    this.isPlaying = false;

    this.options = {
      maxSize: 5,
    };
  }

  add(item) {
    if (this.items.length >= this.options.maxSize) {
      console.warn("Voice queue full, dropping a voice");
      return;
    }

    this.items.push(item);
    this.playNext();
  }

  clear() {
    this.items = [];
  }

  async playNext() {
    if (this.isPlaying) {
      return;
    }

    this.isPlaying = true;

    while (this.items.length > 0) {
      const item = this.items.shift();
      await this.playItem(item);
    }

    this.isPlaying = false;
    this.onEmpty?.();
  }
}
