import * as THREE from 'three';
import type { Stage } from '../render/stage';

/**
 * Decides where buddies look, as a world-space point:
 *  - by default the camera, i.e. straight at you (eye contact);
 *  - your finger while you touch the screen (and a moment after you let go);
 *  - tilting the phone nudges the point, so their eyes follow you as you move it.
 */
export class Gaze {
  private finger: { x: number; y: number } | null = null;
  private fingerUntil = 0;
  private tilt = { x: 0, y: 0 };
  private base: { g: number; b: number } | null = null;
  private readonly point = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private attached = false;

  constructor(private stage: Stage) {}

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    const c = this.stage.canvas;
    c.addEventListener('pointerdown', this.onPointer);
    c.addEventListener('pointermove', this.onPointer);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointercancel', this.onUp);
    window.addEventListener('deviceorientation', this.onTilt);
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    const c = this.stage.canvas;
    c.removeEventListener('pointerdown', this.onPointer);
    c.removeEventListener('pointermove', this.onPointer);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('deviceorientation', this.onTilt);
    this.finger = null;
    this.base = null;
  }

  private onPointer = (e: PointerEvent): void => {
    if (e.type === 'pointermove' && e.buttons === 0 && e.pointerType === 'mouse') return;
    this.finger = { x: e.clientX, y: e.clientY };
    this.fingerUntil = Infinity;
  };

  private onUp = (): void => {
    // Keep watching where the finger was for a moment, then back to eye contact.
    this.fingerUntil = performance.now() + 1200;
  };

  private onTilt = (e: DeviceOrientationEvent): void => {
    if (e.gamma == null || e.beta == null) return;
    // Slowly-adapting "rest" pose, so only changes in tilt matter.
    if (!this.base) this.base = { g: e.gamma, b: e.beta };
    this.base.g += (e.gamma - this.base.g) * 0.01;
    this.base.b += (e.beta - this.base.b) * 0.01;
    const clamp = (v: number): number => Math.max(-1, Math.min(1, v / 25));
    this.tilt = { x: clamp(e.gamma - this.base.g), y: clamp(e.beta - this.base.b) };
  };

  /** True while the buddy is following your finger. */
  get following(): boolean {
    return this.finger !== null && performance.now() < this.fingerUntil;
  }

  /** The point to look at, for a buddy whose head is at `head` (world space). */
  target(head: THREE.Vector3): THREE.Vector3 {
    const cam = this.stage.camera;
    if (this.following && this.finger) {
      const r = this.stage.canvas.getBoundingClientRect();
      this.ndc.set(
        ((this.finger.x - r.left) / r.width) * 2 - 1,
        -((this.finger.y - r.top) / r.height) * 2 + 1,
      );
      this.ray.setFromCamera(this.ndc, cam);
      // A point under the finger, a little in front of the buddy (toward you).
      const d = Math.max(0.5, cam.position.distanceTo(head) - 1.4);
      return this.point.copy(this.ray.ray.origin).addScaledVector(this.ray.ray.direction, d);
    }
    this.point.copy(cam.position);
    if (this.tilt.x || this.tilt.y) {
      // When the phone tilts, you are effectively somewhere else relative to the buddy.
      this.right.setFromMatrixColumn(cam.matrixWorld, 0);
      this.up.setFromMatrixColumn(cam.matrixWorld, 1);
      const dist = cam.position.distanceTo(head);
      this.point
        .addScaledVector(this.right, -this.tilt.x * dist * 0.45)
        .addScaledVector(this.up, this.tilt.y * dist * 0.3);
    }
    return this.point;
  }
}
