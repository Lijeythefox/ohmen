import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { loadBoard } from "./board.js";
import { approach, calm, small, Stage } from "./stage.js";
import { Turn } from "./turn.js";

const FIELD = 20;

export async function showBoard(frame, { code, spin = 0, yaw, pitch, wall = -16, shadow = 0.34, size = 66, onPick, onPoint, detail } = {}) {
  const canvas = frame.querySelector("canvas");
  const board = await loadBoard(code, detail === undefined ? small() : !detail);
  const camera = new PerspectiveCamera(FIELD, 1, 20, 900);
  const stage = new Stage(canvas, camera, { shadow, reach: 48 });
  if (wall) stage.addWall(wall, shadow);
  stage.scene.add(board.object);
  const pointer = new Vector2(), caster = new Raycaster(), aim = new Vector3(), look = new Vector3();
  let base = 160, near = 1, nearGoal = 1, liftGoal = 0, locked = null;

  const cast = (event) => {
    const area = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2);
    caster.setFromCamera(pointer, camera);
    return board.pick(caster.ray);
  };
  const turn = new Turn(canvas, stage, {
    spin, yaw, pitch,
    onTap: (event) => onPick?.(cast(event)),
    onMove: (event) => onPoint?.(event ? cast(event) : null, event),
  });

  stage.resizers.add((wide, high) => {
    camera.aspect = wide / high;
    base = (size / 2 / Math.tan((FIELD * Math.PI) / 360)) * Math.max(1, high / wide);
  });
  stage.movers.add((time) => {
    const moving = turn.step(time), rate = calm() ? 1e6 : 9;
    board.object.rotation.set(turn.pitch, turn.yaw, 0);
    const lift = approach(board.lifted, liftGoal, rate, time);
    if (Math.abs(lift - board.lifted) > 0.001) board.lift(Math.abs(lift - liftGoal) < 0.01 ? liftGoal : lift);
    near = approach(near, nearGoal, rate, time);
    if (locked) {
      board.object.updateMatrixWorld();
      aim.copy(board.spotOf(locked) ?? aim).multiplyScalar(0.85);
    } else aim.set(0, 0, 0);
    look.lerp(aim, calm() ? 1 : 1 - Math.exp(-rate * time));
    camera.position.set(look.x + 1.5 * near, look.y - 2.5 * near, base * near);
    camera.lookAt(look.x + 1.5 * near, look.y - 2.5 * near, look.z);
    return moving || Math.abs(near - nearGoal) > 0.001 || Math.abs(board.lifted - liftGoal) > 0.01 || look.distanceTo(aim) > 0.02;
  });
  await stage.warm();
  stage.resize();
  frame.dataset.ready = "true";
  frame.dispatchEvent(new CustomEvent("ready", { bubbles: true }));

  return {
    board, stage, turn,
    select(ref, closer = true) {
      locked = closer ? ref : null;
      nearGoal = ref && closer ? 0.55 : 1;
      board.spotlight(ref ? [ref] : null);
      const part = ref && board.parts.get(ref);
      if (part && part.front === turn.facingBack()) turn.face(!part.front);
      stage.draw();
    },
    async net(name) {
      locked = null;
      nearGoal = 1;
      await board.showNet(name);
      stage.draw();
    },
    flip: () => turn.face(!turn.facingBack()),
    lift(on) {
      liftGoal = on ? 11 : 0;
      stage.draw();
    },
    liftTo(amount) {
      liftGoal = amount;
      stage.draw();
    },
  };
}
