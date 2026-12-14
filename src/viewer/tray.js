import { OrthographicCamera } from "three";
import { loadBoard } from "./board.js";
import { approach, calm, Stage } from "./stage.js";

const REST = { yaw: 0, pitch: 0 };

export async function showTray(frame, cells, { shadow = 0.34 } = {}) {
  const canvas = frame.querySelector("canvas");
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  camera.position.z = 2000;
  const stage = new Stage(canvas, camera, { shadow, reach: 900, dense: 2 });
  stage.lamp.position.set(-260, 420, 700);
  stage.lamp.shadow.camera.far = 3000;
  stage.lamp.shadow.mapSize.set(2048, 2048);
  stage.lamp.shadow.normalBias = 0.4;
  stage.addWall(-2, shadow, 8000);
  const items = await Promise.all([...cells].map(async (cell) => ({ cell, board: await loadBoard(cell.dataset.code, true), now: { ...REST }, goal: { ...REST }, up: 0, upGoal: 0 })));

  const place = (wide, high) => {
    Object.assign(camera, { left: -wide / 2, right: wide / 2, top: high / 2, bottom: -high / 2 });
    const outer = canvas.getBoundingClientRect();
    for (const item of items) {
      const area = item.cell.querySelector("[data-spot]").getBoundingClientRect();
      const scale = Math.min(area.width, area.height) / 51;
      item.board.object.scale.setScalar(scale);
      item.board.object.position.x = area.left + area.width / 2 - outer.left - wide / 2;
      item.board.object.position.y = high / 2 - (area.top + area.height / 2 - outer.top);
      item.lay = scale * 5.5;
      item.scale = scale;
    }
    const reach = Math.max(wide, high) / 2 + 60;
    Object.assign(stage.lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    stage.lamp.shadow.camera.updateProjectionMatrix();
  };
  stage.resizers.add(place);
  for (const item of items) {
    stage.scene.add(item.board.object);
    const raise = (on) => {
      item.upGoal = on ? 1 : 0;
      if (!on) item.goal = { ...REST };
      stage.draw();
    };
    item.cell.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || calm()) return;
      const area = item.cell.getBoundingClientRect();
      item.goal = { yaw: ((event.clientX - area.left) / area.width - 0.5) * 1.1, pitch: ((event.clientY - area.top) / area.height - 0.5) * 0.8 };
      raise(true);
    });
    item.cell.addEventListener("pointerleave", () => raise(false));
    item.cell.addEventListener("focusin", () => {
      item.goal = { yaw: -0.45, pitch: 0.2 };
      raise(true);
    });
    item.cell.addEventListener("focusout", () => raise(false));
  }
  stage.movers.add((time) => {
    const rate = calm() ? 1e6 : 10;
    let moving = false;
    for (const item of items) {
      item.now.yaw = approach(item.now.yaw, item.goal.yaw, rate, time);
      item.now.pitch = approach(item.now.pitch, item.goal.pitch, rate, time);
      item.up = approach(item.up, item.upGoal, rate, time);
      item.board.object.rotation.set(item.now.pitch, item.now.yaw, 0);
      item.board.object.position.z = item.lay + item.up * item.scale * 12;
      moving ||= Math.abs(item.now.yaw - item.goal.yaw) + Math.abs(item.now.pitch - item.goal.pitch) + Math.abs(item.up - item.upGoal) > 0.002;
    }
    return moving;
  });
  await stage.warm();
  stage.resize();
  frame.dataset.ready = "true";
  frame.dispatchEvent(new CustomEvent("ready", { bubbles: true }));
  return { items, stage };
}
