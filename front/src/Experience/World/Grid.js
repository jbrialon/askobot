import * as THREE from "three/webgpu";
import {
  Fn,
  If,
  Discard,
  uniform,
  float,
  vec4,
  abs,
  fract,
  fwidth,
  min,
  mix,
  pow,
  distance,
  positionGeometry,
  modelWorldMatrix,
  modelWorldMatrixInverse,
} from "three/tsl";
import { gsap } from "gsap";
import Experience from "../Experience";
import manager from "@/services/manager";

export default class Grid {
  constructor() {
    this.experience = new Experience();
    this.scene = this.experience.scene;
    this.camera = this.experience.camera;
    this.debug = this.experience.debug;

    this.options = {
      width: 200,
      depth: 100,
      positionY: -3.2,
      mobilePositionY: -4.2,
      rotation: new THREE.Euler(0, -0.5, 0),
      cellSize: 0.5,
      cellThickness: 0.5,
      cellColor: "#ffffff",
      sectionSize: 2,
      sectionThickness: 1.3,
      sectionColor: "#f0f0f0",
      infiniteGrid: false,
      followCamera: false,
      fadeFrom: 0,
      fadeDistance: 20,
      fadeStrength: 1,
    };

    this.plane = new THREE.Plane();
    this.upVector = new THREE.Vector3(0, 1, 0);
    this.zeroVector = new THREE.Vector3(0, 0, 0);

    this.setUniforms();
    this.setMaterial();
    this.setMesh();
    this.setDebug();
  }

  setUniforms() {
    this.uniforms = {
      cellSize: uniform(this.options.cellSize),
      cellThickness: uniform(this.options.cellThickness),
      cellColor: uniform(new THREE.Color(this.options.cellColor)),
      sectionSize: uniform(this.options.sectionSize),
      sectionThickness: uniform(this.options.sectionThickness),
      sectionColor: uniform(new THREE.Color(this.options.sectionColor)),
      // WGSL can't store a bool in a uniform, so 0 or 1
      infiniteGrid: uniform(Number(this.options.infiniteGrid)),
      followCamera: uniform(Number(this.options.followCamera)),
      fadeFrom: uniform(this.options.fadeFrom),
      fadeDistance: uniform(this.options.fadeDistance),
      fadeStrength: uniform(this.options.fadeStrength),
      worldCamProjPosition: uniform(new THREE.Vector3()),
      worldPlanePosition: uniform(new THREE.Vector3()),
    };
  }

  setMaterial() {
    const {
      cellSize,
      cellThickness,
      cellColor,
      sectionSize,
      sectionThickness,
      sectionColor,
      infiniteGrid,
      followCamera,
      fadeFrom,
      fadeDistance,
      fadeStrength,
      worldCamProjPosition,
      worldPlanePosition,
    } = this.uniforms;

    // The plane is vertical by default, xzy lays it flat
    const scale = mix(float(1), fadeDistance.add(1), infiniteGrid);
    const scaledPosition = positionGeometry.xzy.mul(scale);
    const cameraOffset = worldCamProjPosition.sub(worldPlanePosition).mul(followCamera);
    const worldPosition = modelWorldMatrix.mul(vec4(scaledPosition, 1)).xyz.add(cameraOffset);
    const localPosition = modelWorldMatrixInverse.mul(vec4(worldPosition, 1)).xyz;

    const localVarying = localPosition.toVarying();
    const worldVarying = worldPosition.toVarying();

    // 1 on a line, 0 between lines, fwidth keeps lines the same width on screen
    const getGrid = (size, thickness) => {
      const gridPosition = localVarying.xz.div(size);
      const distanceToLine = abs(fract(gridPosition.sub(0.5)).sub(0.5)).div(fwidth(gridPosition));
      const line = min(distanceToLine.x, distanceToLine.y).add(1).sub(thickness);
      return float(1).sub(min(line, 1));
    };

    const drawGrid = Fn(() => {
      const cellLine = getGrid(cellSize, cellThickness).toVar();
      const sectionLine = getGrid(sectionSize, sectionThickness).toVar();

      const fadeCenter = worldCamProjPosition.mul(fadeFrom);
      const fade = float(1).sub(min(distance(fadeCenter, worldVarying).div(fadeDistance), 1));
      const color = mix(cellColor, sectionColor, min(1, sectionThickness.mul(sectionLine)));

      const alpha = cellLine.add(sectionLine).mul(pow(fade, fadeStrength)).toVar();
      // Cell lines are a bit dimmer than section lines
      alpha.assign(mix(alpha.mul(0.75), alpha, sectionLine));

      If(alpha.lessThanEqual(0), () => {
        Discard();
      });

      return vec4(color, alpha);
    });

    this.material = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      side: THREE.DoubleSide,
    });
    this.material.fog = false;
    this.material.opacity = 0;
    this.material.positionNode = localPosition;
    this.material.colorNode = drawGrid();
  }

  setMesh() {
    this.geometry = new THREE.PlaneGeometry(this.options.width, this.options.depth);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    // The shader moves the vertices, so three can't tell when it's off screen
    this.mesh.frustumCulled = false;
    this.mesh.position.y = this.getPositionY();
    this.mesh.rotation.copy(this.options.rotation);
    this.mesh.visible = manager.gridVisible;
    this.scene.add(this.mesh);

    manager.on("grid-visible", (visible) => {
      this.mesh.visible = visible;
    });
    manager.on("mobile-change", () => {
      this.mesh.position.y = this.getPositionY();
    });
  }

  getPositionY() {
    if (manager.isMobile) return this.options.mobilePositionY;
    return this.options.positionY;
  }

  fadeIn() {
    gsap.to(this.material, {
      opacity: 1,
      duration: 0.9,
      ease: "power4.inOut",
    });
  }

  update() {
    // The point on the grid right under the camera, used by followCamera and fadeFrom
    this.plane.setFromNormalAndCoplanarPoint(this.upVector, this.zeroVector).applyMatrix4(this.mesh.matrixWorld);
    this.plane.projectPoint(this.camera.instance.position, this.uniforms.worldCamProjPosition.value);
    this.uniforms.worldPlanePosition.value.set(0, 0, 0).applyMatrix4(this.mesh.matrixWorld);
  }

  setDebug() {
    if (!this.debug.active) return;

    const folder = this.debug.ui.addFolder({ title: "Grid", expanded: false });

    folder.addBinding(this.mesh.position, "y", { label: "position y", min: -5, max: 2, step: 0.01 });
    folder.addBinding(this.mesh, "rotation", {
      label: "rotation",
      x: { min: -Math.PI, max: Math.PI, step: 0.01 },
      y: { min: -Math.PI, max: Math.PI, step: 0.01 },
      z: { min: -Math.PI, max: Math.PI, step: 0.01 },
    });
    folder.addBinding(this.mesh, "visible");

    const numberBindings = [
      { key: "cellSize", min: 0.1, max: 5 },
      { key: "cellThickness", min: 0, max: 5 },
      { key: "sectionSize", min: 0.1, max: 10 },
      { key: "sectionThickness", min: 0, max: 5 },
      { key: "fadeFrom", min: 0, max: 1 },
      { key: "fadeDistance", min: 1, max: 100 },
      { key: "fadeStrength", min: 0, max: 5 },
    ];
    for (const binding of numberBindings) {
      folder.addBinding(this.options, binding.key, { min: binding.min, max: binding.max, step: 0.01 }).on("change", (event) => {
        this.uniforms[binding.key].value = event.value;
      });
    }

    for (const key of ["cellColor", "sectionColor"]) {
      folder.addBinding(this.options, key).on("change", (event) => {
        this.uniforms[key].value.set(event.value);
      });
    }

    for (const key of ["infiniteGrid", "followCamera"]) {
      folder.addBinding(this.options, key).on("change", (event) => {
        this.uniforms[key].value = event.value ? 1 : 0;
      });
    }
  }
}
