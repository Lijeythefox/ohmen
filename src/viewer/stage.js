import {
  BackSide, BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PlaneGeometry, PMREMGenerator,
  Scene, ShadowMaterial, SRGBColorSpace, VSMShadowMap, WebGLRenderer,
} from "three";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const small = () => matchMedia("(max-width: 760px)").matches;

const PANELS = [
  { at: [-7, 6, 6], size: [7, 7], power: 9, tint: "#fffaf2" },
  { at: [8, -1, 5], size: [5, 9], power: 3.2, tint: "#eef4ff" },
  { at: [0, 9, -2], size: [12, 3], power: 6, tint: "#ffffff" },
  { at: [-3, -8, 3], size: [10, 3], power: 1.2, tint: "#fff3dc" },
  { at: [0.6, 1.4, 11], size: [12, 10], power: 0.72, tint: "#ffffff" },
  { at: [-9, 0.5, 6.5], size: [6, 7], power: 2.2, tint: "#fffaf2" },
];

function studio(renderer) {
  const room = new Scene();
  room.add(new Mesh(new BoxGeometry(24, 24, 24), new MeshBasicMaterial({ color: new Color(0.1, 0.1, 0.097), side: BackSide })));
  for (const { at, size, power, tint } of PANELS) {
    const panel = new Mesh(new PlaneGeometry(...size), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power), side: 2 }));
    panel.position.set(...at);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }
  const maker = new PMREMGenerator(renderer);
  const light = maker.fromScene(room, 0.03).texture;
  maker.dispose();
  return light;
}

export class Stage {
  constructor(canvas, camera, { shadow = 0.3, reach = 60, dense = 2 } = {}) {
    this.canvas = canvas;
    this.camera = camera;
    this.movers = new Set();
    this.resizers = new Set();
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, dense));
    this.scene = new Scene();
    this.scene.environment = studio(this.renderer);
    this.lamp = new DirectionalLight("#ffffff", 1.5);
    this.lamp.position.set(-40, 62, 90);
    this.scene.add(this.lamp, this.lamp.target);
    if (shadow) this.addShadow(reach);
    this.watch();
  }

  addShadow(reach) {
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = VSMShadowMap;
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(1024, 1024);
    this.lamp.shadow.radius = 9;
    this.lamp.shadow.blurSamples = 14;
    Object.assign(this.lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 400 });
    this.lamp.shadow.bias = -0.0005;
    this.lamp.shadow.normalBias = 0.05;
  }

  addWall(depth, strength = 0.3, size = 600) {
    const wall = new Mesh(new PlaneGeometry(size, size), new ShadowMaterial({ opacity: strength, color: "#101010" }));
    wall.position.z = depth;
    wall.receiveShadow = true;
    this.scene.add(wall);
    return wall;
  }

  watch() {
    this.seen = true;
    new IntersectionObserver(([entry]) => {
      this.seen = entry.isIntersecting;
      if (this.seen) this.draw();
    }, { rootMargin: "80px" }).observe(this.canvas);
    new ResizeObserver(() => this.resize()).observe(this.canvas);
    this.resize();
  }

  resize() {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    if (!wide || !high) return;
    this.renderer.setSize(wide, high, false);
    for (const resizer of this.resizers) resizer(wide, high);
    this.camera.updateProjectionMatrix();
    this.paint();
    this.draw();
  }

  async warm() {
    await this.renderer.compileAsync(this.scene, this.camera);
    this.warmed = true;
  }

  paint() {
    if (this.warmed) this.renderer.render(this.scene, this.camera);
  }

  draw() {
    if (this.waiting || !this.seen) return;
    this.waiting = requestAnimationFrame((now) => {
      this.waiting = 0;
      const step = Math.min((now - (this.last ?? now)) / 1000, 0.05) || 0.016;
      this.last = now;
      let moving = false;
      for (const mover of this.movers) moving = mover(step, now / 1000) || moving;
      this.paint();
      if (moving) this.draw();
      else this.last = undefined;
    });
  }
}

export function approach(value, target, rate, step) {
  return value + (target - value) * (1 - Math.exp(-rate * step));
}
