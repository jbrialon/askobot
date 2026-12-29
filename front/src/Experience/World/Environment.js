import * as THREE from "three/webgpu";
import Experience from "../Experience";

const UP_AXIS = new THREE.Vector3(0, 1, 0);

export default class Environment {
  constructor(askobot) {
    this.askobot = askobot;
    this.experience = new Experience();
    this.scene = this.experience.scene;
    this.resources = this.experience.resources;
    this.debug = this.experience.debug;
    this.camera = this.experience.camera;

    this.options = {
      ambientLightColor: 0xffffff,
      sunLightColor: 0xffffff,
      showHelper: false,
      environmentIntensity: 1,
      useEnvMap: true,
      showEnvMap: false,
      envMapRotation: 0,
      sunPosition: new THREE.Vector3(5, 5, 5),
    };

    // Setup
    this.envMap = this.resources.items.envMap;

    this.setEnvMap();
    this.setAmbientLight();
    this.setSunLight();

    this.defaultViewAngle = this.getViewAngle(this.askobot.options.defaultPosition);
    this.update();

    // Debug
    // this.setDebug();
  }

  setEnvMap() {
    this.envMap.mapping = THREE.EquirectangularReflectionMapping;

    this.scene.background = this.options.showEnvMap ? this.envMap : null;
    this.scene.environment = this.options.useEnvMap ? this.envMap : null;

    this.scene.environmentIntensity = this.options.environmentIntensity;
  }
  setAmbientLight() {
    this.ambientLight = new THREE.AmbientLight(this.options.ambientLightColor, 0.8);
    this.scene.add(this.ambientLight);
  }

  setSunLight() {
    this.sunLight = new THREE.DirectionalLight(this.options.sunLightColor, 1);
    this.scene.add(this.sunLight);
  }

  getViewAngle(position) {
    const cameraPosition = this.camera.instance.position;
    return Math.atan2(cameraPosition.x - position.x, cameraPosition.z - position.z);
  }

  setDebug() {
    // Debug
    if (this.debug.active) {
      this.debugFolder = this.debug.ui.addFolder({
        title: "Env",
        expanded: false,
      });

      this.debugFolder.addBinding(this.ambientLight, "intensity", {
        min: 0,
        max: 10,
        step: 0.001,
        label: "Ambient",
      });

      this.debugFolder
        .addBinding(this.options, "ambientLightColor", {
          view: "color",
          label: "color",
        })
        .on("change", () => {
          this.ambientLight.color.set(this.options.ambientLightColor);
        });

      this.debugFolder.addBinding(this.sunLight, "intensity", {
        min: 0,
        max: 10,
        step: 0.001,
        label: "Directionnal",
      });

      this.debugFolder
        .addBinding(this.options, "sunLightColor", {
          view: "color",
          label: "color",
        })
        .on("change", () => {
          this.sunLight.color.set(this.options.sunLightColor);
        });

      // Toggle Env Map
      this.debugFolder.addBinding(this.options, "useEnvMap").on("change", () => {
        this.scene.environment = this.options.useEnvMap ? this.envMap : null;
      });

      this.debugFolder.addBinding(this.options, "showEnvMap").on("change", () => {
        this.scene.background = this.options.showEnvMap ? this.envMap : null;
      });

      this.debugFolder.addBinding(this.options, "envMapRotation", {
        min: -Math.PI,
        max: Math.PI,
      });

      this.debugFolder.addBinding(this.scene, "environmentIntensity", {
        min: 0,
        max: 5,
        step: 0.001,
      });

      // Show/Hide Directional Light Helper
      this.debugFolder.addBinding(this.options, "showHelper").on("change", () => {
        if (this.options.showHelper) {
          this.scene.add(this.helper); // Add the helper to the scene
        } else {
          this.scene.remove(this.helper); // Remove the helper from the scene
        }
      });

      // // Initially add the helper if showHelper is true
      // // Create the helper but don't add it to the scene yet
      this.helper = new THREE.DirectionalLightHelper(this.sunLight, 5);
      if (this.options.showHelper) {
        this.scene.add(this.helper);
      }
    }
  }

  // Turns the lights with the robot, so it's lit the same way anywhere on screen
  update() {
    const lightAngle = this.getViewAngle(this.askobot.group.position) - this.defaultViewAngle;
    const envMapAngle = this.options.envMapRotation + lightAngle;

    this.scene.backgroundRotation.y = envMapAngle;
    this.scene.environmentRotation.y = envMapAngle;
    this.sunLight.position.copy(this.options.sunPosition).applyAxisAngle(UP_AXIS, lightAngle);
  }
}
