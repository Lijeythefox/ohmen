import { Box3, BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
export const MIDDLE = new Vector3(22, -22, -0.8);
const setting = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const DIM_BOARD = 0.4, DIM_PART = 0.14;
let loader;

function models() {
  if (!loader) {
    const draco = new DRACOLoader().setDecoderPath(`${BASE}/draco/`);
    draco.setWorkerLimit(2);
    loader = new GLTFLoader().setDRACOLoader(draco);
  }
  return loader;
}

export const fetchJson = (file) => fetch(`${BASE}/${file}`).then((answer) => {
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  return answer.json();
});

export async function loadModel(file) {
  const { scene } = await models().loadAsync(`${BASE}/models/${file}`);
  const holder = new Group();
  scene.rotation.x = Math.PI / 2;
  scene.scale.setScalar(1000);
  holder.add(scene);
  holder.traverse((item) => {
    if (!item.isMesh) return;
    item.castShadow = item.receiveShadow = true;
    for (const name of ["map", "normalMap", "aoMap"]) if (item.material[name]) item.material[name].anisotropy = 8;
    if (item.material.name === "clear_parts") {
      item.material.depthWrite = false;
      item.castShadow = false;
    }
  });
  return holder;
}

export const matrixOf = (numbers) => new Matrix4().fromArray(numbers);

function diskInto(points, x, y, r, z, up) {
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2, b = ((i + 1) / count) * Math.PI * 2;
    const first = [x + r * Math.cos(a), -y + r * Math.sin(a), z], second = [x + r * Math.cos(b), -y + r * Math.sin(b), z];
    points.push(x, -y, z, ...(up ? first : second), ...(up ? second : first));
  }
}

function quadInto(points, corners, z, up) {
  const order = up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const i of order) points.push(corners[i][0], corners[i][1], z);
}

function trackInto(points, [x1, y1, x2, y2, wide], z, up) {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1, r = wide / 2;
  const nx = ((y2 - y1) / length) * r, ny = ((x2 - x1) / length) * r;
  quadInto(points, [[x1 - nx, -y1 - ny], [x2 - nx, -y2 - ny], [x2 + nx, -y2 + ny], [x1 + nx, -y1 + ny]], z, up);
  diskInto(points, x1, y1, r, z, up);
  diskInto(points, x2, y2, r, z, up);
}

export class Board {
  constructor(code, holder) {
    this.code = code;
    this.object = new Group();
    this.holder = holder;
    holder.position.copy(MIDDLE).negate();
    this.object.add(holder);
    this.parts = new Map();
    holder.updateMatrixWorld(true);
    const back = holder.matrixWorld.clone().invert();
    holder.traverse((item) => {
      if (!item.userData.ref) return;
      const meshes = [];
      item.traverse((mesh) => mesh.isMesh && meshes.push(mesh));
      const box = new Box3();
      for (const mesh of meshes) box.union(new Box3().setFromBufferAttribute(mesh.geometry.attributes.position).applyMatrix4(new Matrix4().multiplyMatrices(back, mesh.matrixWorld)));
      this.parts.set(item.userData.ref, { item, meshes, box: box.expandByScalar(0.25), home: item.position.clone(), front: box.max.z > 0.3 || box.min.z > -2.1, fitted: Boolean(item.userData.fitted) });
    });
    const owners = new Map([...this.parts].flatMap(([ref, part]) => part.meshes.map((mesh) => [mesh, ref])));
    this.plain = [];
    holder.traverse((mesh) => mesh.isMesh && this.plain.push({ mesh, material: mesh.material, ref: owners.get(mesh) }));
    this.lifted = 0;
  }

  dimmed(material, level) {
    this.shades ??= new Map();
    const key = `${material.uuid} ${level}`;
    if (!this.shades.has(key)) {
      const copy = material.clone();
      copy.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `outgoingLight *= ${level};\n#include <opaque_fragment>`);
      };
      copy.customProgramCacheKey = () => `dimmed ${level}`;
      this.shades.set(key, copy);
    }
    return this.shades.get(key);
  }

  spotlight(refs) {
    const covers = refs?.length === 1 ? this.covering(refs[0]) : [];
    for (const { mesh, material, ref } of this.plain) {
      mesh.material = !refs || refs.includes(ref) ? material : this.dimmed(material, ref ? DIM_PART : DIM_BOARD);
      mesh.visible = !covers.includes(ref);
    }
  }

  covering(ref) {
    const part = this.parts.get(ref), middle = part.box.getCenter(new Vector3());
    return [...this.parts].filter(([other, { box, fitted, front }]) => {
      if (other === ref || !fitted || front !== part.front) return false;
      const over = front ? box.max.z > part.box.max.z + 1 : box.min.z < part.box.min.z - 1;
      return over && middle.x > box.min.x && middle.x < box.max.x && middle.y > box.min.y && middle.y < box.max.y;
    }).map(([other]) => other);
  }

  async copper() {
    this.data ??= await fetchJson(`data/${this.code}.json`);
    return this.data;
  }

  async showNet(name) {
    this.overlay?.removeFromParent();
    this.overlay?.geometry.dispose();
    this.overlay = undefined;
    this.spotlight(null);
    if (!name) return;
    const { parts, tracks, vias, nets } = await this.copper();
    const net = nets.indexOf(name), points = [];
    const mine = tracks.filter((track) => track[6] === net);
    const ends = new Set(mine.flatMap(([x1, y1, x2, y2]) => [`${x1},${y1}`, `${x2},${y2}`]));
    for (const track of mine) trackInto(points, track, track[5] ? -1.625 : 0.025, !track[5]);
    for (const [x, y, wide] of vias) {
      if (!ends.has(`${x},${y}`)) continue;
      diskInto(points, x, y, wide / 2, 0.03, true);
      diskInto(points, x, y, wide / 2, -1.63, false);
    }
    for (const part of parts) {
      for (const pad of part.pads) {
        if (pad.net !== name) continue;
        const [w, h] = pad.turn === 90 ? [pad.h, pad.w] : [pad.w, pad.h];
        const corners = [[pad.x - w / 2, -pad.y - h / 2], [pad.x + w / 2, -pad.y - h / 2], [pad.x + w / 2, -pad.y + h / 2], [pad.x - w / 2, -pad.y + h / 2]];
        if (pad.through || part.side === "top") quadInto(points, corners, 0.03, true);
        if (pad.through || part.side !== "top") quadInto(points, corners, -1.63, false);
      }
    }
    const shape = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    this.overlay = new Mesh(shape, new MeshBasicMaterial({ color: setting("--silk"), toneMapped: false }));
    this.holder.add(this.overlay);
    this.spotlight(parts.filter((part) => part.pads.some((pad) => pad.net === name)).map((part) => part.ref));
  }

  lift(amount) {
    this.lifted = amount;
    this.shadows ??= this.contactShadows();
    for (const material of this.shadows) material.aoMapIntensity = Math.max(0.12, 1 - amount / 9);
    for (const part of this.parts.values()) {
      part.item.position.copy(part.home);
      part.item.position.y += this.risen(part);
    }
  }

  contactShadows() {
    const found = new Set();
    for (const { material } of this.plain) if (material.aoMap) found.add(material).add(this.dimmed(material, DIM_BOARD));
    return found;
  }

  risen(part) {
    return part.fitted ? (part.front ? this.lifted : -this.lifted) : 0;
  }

  pick(ray) {
    const local = ray.clone().applyMatrix4(this.holder.matrixWorld.clone().invert());
    let best = null, near = Infinity;
    const spot = new Vector3();
    for (const [ref, part] of this.parts) {
      const box = part.box.clone().translate(new Vector3(0, 0, this.risen(part)));
      if (local.intersectBox(box, spot)) {
        const away = spot.distanceTo(local.origin);
        const size = Math.max(part.box.max.x - part.box.min.x, part.box.max.y - part.box.min.y);
        if (away + size * 0.004 < near) [best, near] = [ref, away + size * 0.004];
      }
    }
    if (!best) return null;
    const thick = new Box3(new Vector3(0, -44, -1.6), new Vector3(44, 0, 0));
    if (this.lifted < 0.5 && local.intersectBox(thick, spot) && spot.distanceTo(local.origin) < near - 1.5) return null;
    return best;
  }

  spotOf(ref) {
    const part = this.parts.get(ref);
    return part && this.holder.localToWorld(part.box.getCenter(new Vector3()).add(new Vector3(0, 0, this.risen(part))));
  }
}

export async function loadBoard(code, simple) {
  return new Board(code, await loadModel(simple ? `${code}_lod1.glb` : `${code}.glb`));
}
