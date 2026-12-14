import { Box3, Group, Matrix4, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { fetchJson, loadBoard, loadModel, matrixOf, MIDDLE } from "./board.js";
import { calm, Stage } from "./stage.js";
import { Turn } from "./turn.js";

const FIELD = 20;
const START = -2.65;

export async function showBunch(frame, { wall = -52, shadow = 0.26, spin = 0, onPick, onPoint } = {}) {
  const canvas = frame.querySelector("canvas");
  const poses = await fetchJson("models/poses.json");
  const { order, boards: places, split_ring: ringPlace } = poses.bunch;
  const [ringModel, ...boards] = await Promise.all([loadModel("keyring.glb"), ...order.map((code) => loadBoard(code, true))]);
  const camera = new PerspectiveCamera(FIELD, 1, 40, 900);
  const stage = new Stage(canvas, camera, { shadow, reach: 80, dense: 1.75 });
  stage.lamp.shadow.radius = 14;
  if (wall) stage.addWall(wall, shadow);

  const upright = new Group(), swing = new Group(), hang = new Group();
  upright.rotation.x = -Math.PI / 2;
  swing.add(upright);
  hang.add(swing);
  stage.scene.add(hang);
  const ring = new Group();
  for (const name of ["small_ring", "key"]) ringModel.getObjectByName(name)?.removeFromParent();
  ring.add(ringModel);
  ring.matrixAutoUpdate = false;
  ring.matrix.copy(matrixOf(ringPlace));
  upright.add(ring);
  const toMiddle = new Matrix4().makeTranslation(MIDDLE.x, MIDDLE.y, MIDDLE.z);
  boards.forEach((board, i) => {
    const seat = new Group();
    seat.matrixAutoUpdate = false;
    seat.matrix.copy(matrixOf(places[order[i]])).multiply(toMiddle);
    seat.add(board.object);
    upright.add(seat);
  });
  hang.updateMatrixWorld(true);
  const box = new Box3().setFromObject(upright), centre = box.getCenter(new Vector3());
  const top = new Vector3(0, 14, 0), reach = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z);
  swing.position.copy(top);
  upright.position.copy(top).negate();

  const pointer = new Vector2(), caster = new Raycaster();
  const cast = (event) => {
    const area = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2);
    caster.setFromCamera(pointer, camera);
    let best = null, near = Infinity;
    boards.forEach((board, i) => {
      const hit = caster.intersectObject(board.holder, true)[0];
      if (hit && hit.distance < near) [best, near] = [order[i], hit.distance];
    });
    return best;
  };
  const turn = new Turn(canvas, stage, {
    yaw: START, pitch: 0.12, limit: 0.6, spin,
    onTap: (event) => onPick?.(cast(event)),
    onMove: (event) => onPoint?.(event ? cast(event) : null, event),
  });

  let sway = 0, swaySpeed = 0, lastYaw = turn.yaw, lastTurn = 0;
  stage.resizers.add((wide, high) => {
    camera.aspect = wide / high;
    const tall = (box.max.y - box.min.y) * 1.42, across = reach * 1.16;
    const away = Math.max(tall / 2, across / 2 / camera.aspect) / Math.tan((FIELD * Math.PI) / 360);
    camera.position.set(0, centre.y - 5, away);
    camera.lookAt(0, centre.y - 5, 0);
  });
  stage.movers.add((time) => {
    let moving = turn.step(time);
    hang.rotation.set(turn.pitch, 0, 0);
    swing.rotation.y = turn.yaw;
    if (!calm()) {
      const turning = (turn.yaw - lastYaw) / time;
      swaySpeed += (-46 * sway - 2.6 * swaySpeed - (turning - lastTurn) * 0.9) * time;
      sway += swaySpeed * time;
      lastTurn = turning;
      moving ||= Math.abs(sway) + Math.abs(swaySpeed) > 0.002;
    }
    lastYaw = turn.yaw;
    swing.rotation.z = Math.max(-0.5, Math.min(0.5, sway));
    return moving;
  });
  await stage.warm();
  stage.resize();
  frame.dataset.ready = "true";
  frame.dispatchEvent(new CustomEvent("ready", { bubbles: true }));
  return {
    boards, order, stage, turn,
    glow(code) {
      boards.forEach((board, i) => board.spotlight(code && order[i] !== code ? [...board.parts.keys()] : null));
      stage.draw();
    },
    nudge(amount = 2.2) {
      if (calm()) return;
      swaySpeed += amount;
      stage.draw();
    },
  };
}
