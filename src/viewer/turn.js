import { approach, calm } from "./stage.js";

const FULL = Math.PI * 2;

export class Turn {
  constructor(element, stage, { yaw = -0.42, pitch = 0.16, limit = 0.9, spin = 0, onTap, onMove } = {}) {
    Object.assign(this, { yaw, pitch, limit, spin, stage, rest: { yaw, pitch } });
    this.goal = { yaw, pitch };
    this.speed = 0;
    this.held = null;
    element.style.touchAction = "pan-y";
    element.addEventListener("pointerdown", (event) => {
      this.held = { x: event.clientX, y: event.clientY, far: 0, at: event.timeStamp };
      this.speed = 0;
      element.setPointerCapture(event.pointerId);
    });
    element.addEventListener("pointermove", (event) => {
      if (!this.held) return onMove?.(event);
      const dx = event.clientX - this.held.x, dy = event.clientY - this.held.y;
      this.held.far += Math.abs(dx) + Math.abs(dy);
      this.held.x = event.clientX;
      this.held.y = event.clientY;
      this.goal.yaw += dx * 0.009;
      this.speed = dx * 0.35;
      if (event.pointerType === "mouse") this.goal.pitch = Math.max(-this.limit, Math.min(this.limit, this.goal.pitch + dy * 0.007));
      stage.draw();
    });
    const release = (event) => {
      if (this.held && this.held.far < 8 && event.type === "pointerup") {
        this.speed = 0;
        onTap?.(event);
      }
      this.held = null;
      stage.draw();
    };
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("pointerleave", () => onMove?.(null));
    element.addEventListener("keydown", (event) => {
      const move = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[event.key];
      if (!move) return;
      event.preventDefault();
      this.goal.yaw += move[0];
      this.goal.pitch = Math.max(-this.limit, Math.min(this.limit, this.goal.pitch + move[1]));
      this.speed = 0;
      stage.draw();
    });
  }

  facingBack() {
    return Math.cos(this.goal.yaw) < 0;
  }

  face(back, yaw = this.rest.yaw, pitch = this.rest.pitch) {
    const base = Math.round((this.goal.yaw - (back ? Math.PI : 0)) / FULL) * FULL + (back ? Math.PI : 0);
    this.goal = { yaw: base + (back ? -yaw : yaw), pitch };
    this.speed = 0;
    this.stage.draw();
  }

  step(time) {
    const still = calm();
    if (!this.held && !still) {
      this.goal.yaw += (this.speed * 0.6 + this.spin) * time;
      this.speed *= Math.exp(-3.2 * time);
    }
    const rate = still ? 1e6 : 14;
    this.yaw = approach(this.yaw, this.goal.yaw, rate, time);
    this.pitch = approach(this.pitch, this.goal.pitch, rate, time);
    const gap = Math.abs(this.yaw - this.goal.yaw) + Math.abs(this.pitch - this.goal.pitch);
    return gap > 0.0004 || (!still && (Math.abs(this.speed) > 0.01 || this.spin !== 0));
  }
}
