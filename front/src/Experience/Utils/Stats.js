import Stats from "stats-gl";
import Experience from "../Experience.js";

export default class Performance {
  constructor() {
    this.experience = new Experience();
    this.debug = this.experience.debug;
    this.active = window.location.hash === "#debug";

    if (this.active) {
      this.stats = new Stats({
        trackGPU: true,
        trackHz: true,
        trackCPT: false,
        minimal: false,
        mode: 2,
        horizontal: false,
      });
      document.body.appendChild(this.stats.dom);

      this.visible = false;
      this.stats.dom.style.display = "none";
      this.setDebug();
    }
  }

  setDebug() {
    this.debugFolder = this.debug.ui.addFolder({
      title: "Stats",
      expanded: false,
    });
    this.debugFolder.addButton({ title: "Toggle Stats" }).on("click", () => {
      this.visible = !this.visible;
      this.stats.dom.style.display = this.visible ? "" : "none";
    });

    this.vram = {
      textures: 0,
      geometries: 0,
      total: 0,
    };
    const monitorOptions = {
      readonly: true,
      format: (value) => `${value.toFixed(2)} MB`,
    };
    this.debugFolder.addBinding(this.vram, "textures", monitorOptions);
    this.debugFolder.addBinding(this.vram, "geometries", monitorOptions);
    this.debugFolder.addBinding(this.vram, "total", Object.assign({ label: "VRAM total" }, monitorOptions));
  }

  init(renderer) {
    if (this.active) {
      this.renderer = renderer;
      this.stats.init(renderer);
    }
  }

  begin() {
    if (this.active) this.stats.begin();
  }

  update() {
    if (this.active) {
      this.stats.update();
      this.updateVram();
    }
  }

  updateVram() {
    const memory = this.renderer.info.memory;
    const megabyte = 1024 * 1024;
    this.vram.textures = memory.texturesSize / megabyte;
    this.vram.geometries = (memory.attributesSize + memory.indexAttributesSize) / megabyte;
    this.vram.total = memory.total / megabyte;
  }

  end() {
    if (this.active) this.stats.end();
  }
}
