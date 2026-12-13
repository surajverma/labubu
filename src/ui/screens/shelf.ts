import * as THREE from 'three';
import { sfx } from '../../audio/sfx';
import { RARITY_INFO } from '../../gen/rarity';
import { displayName, specFor } from '../../game/game';
import { haptic } from '../../platform';
import { buildCharacter, type CharacterRig } from '../../render/character';
import { buildShelfBackdrop, mysteryBox, plaque, SHELF } from '../../render/shelf';
import type { OwnedCharacter } from '../../save/schema';
import type { App, Screen } from '../app';
import { h, icon } from '../dom';
import { Gaze } from '../gaze';

const PER_PAGE = SHELF.cols * SHELF.rows;

interface Slot {
  uid: string;
  holder: THREE.Group;
  rig: CharacterRig | null;
  plaque: THREE.Mesh;
  pop: number;
}

interface Page {
  group: THREE.Group;
  slots: Slot[];
  /** Owned buddies still to build (one per frame, so paging never hitches). */
  queue: { o: OwnedCharacter; slot: Slot }[];
}

const easeOut = (k: number): number => 1 - Math.pow(1 - k, 3);

/** "My Shelf": your buddies standing in a 3D display cabinet, six per page. */
export class ShelfScreen implements Screen {
  readonly id = 'shelf';
  readonly tab = 'book' as const;
  readonly uses3D = true;
  readonly showTabs = false;
  readonly el: HTMLElement;
  private list: OwnedCharacter[] = [];
  private pageNo = 0;
  private page: Page | null = null;
  private leaving: { page: Page; from: number; to: number; t: number } | null = null;
  private slideIn: { from: number; t: number } | null = null;
  private unsub: (() => void) | null = null;
  private pageEl = h('span', { class: 'chip light' });
  private nameEl = h('div', { class: 'shelf-name', 'aria-live': 'polite' });
  private prevBtn: HTMLButtonElement;
  private nextBtn: HTMLButtonElement;
  private ray = new THREE.Raycaster();
  private gaze: Gaze;
  private headPos = new THREE.Vector3();

  constructor(private app: App) {
    this.gaze = new Gaze(app.stage);
    this.prevBtn = h(
      'button',
      { class: 'iconbtn', 'aria-label': 'Previous shelf', onclick: () => this.turn(-1) },
      icon('back', 22),
    ) as HTMLButtonElement;
    this.nextBtn = h(
      'button',
      {
        class: 'iconbtn flip',
        'aria-label': 'Next shelf',
        onclick: () => this.turn(1),
      },
      icon('back', 22),
    ) as HTMLButtonElement;
    this.el = h(
      'div',
      { class: 'screen no-tabs' },
      h(
        'div',
        { class: 'topbar' },
        h(
          'button',
          { class: 'iconbtn', 'aria-label': 'Back', onclick: () => app.back() },
          icon('back'),
        ),
        h('h1', null, 'My Shelf'),
        this.pageEl,
      ),
      h('div', { class: 'spacer passthrough' }),
      h(
        'div',
        { class: 'row', style: 'justify-content:space-between;padding:0 16px;gap:10px' },
        this.prevBtn,
        this.nameEl,
        this.nextBtn,
      ),
    );
  }

  enter(params?: Record<string, unknown>): void {
    const g = this.app.game;
    const uids = (params?.uids as string[] | undefined) ?? g.save.collection.map((c) => c.uid);
    this.list = uids.map((u) => g.find(u)).filter((o): o is OwnedCharacter => !!o);
    const pages = Math.max(1, Math.ceil(this.list.length / PER_PAGE));
    this.pageNo = Math.min(this.pageNo, pages - 1);
    const st = this.app.stage;
    st.setBackdrop(buildShelfBackdrop());
    st.setShadow(false);
    st.resetView();
    this.frame();
    sfx.setScene('bedroom');
    st.gestures = {
      canRotate: () => false,
      onDragX: (dx, done, vx) => this.onDrag(dx, done, vx),
      onTap: (x, y) => this.onTap(x, y),
      onSwipe: () => {},
    };
    this.unsub = st.onFrame((dt, t) => this.tick(dt, t));
    this.gaze.attach();
    this.page = this.buildPage(this.pageNo);
    this.slideIn = { from: 0, t: 1 };
    this.updateUi();
    this.nameEl.textContent = 'Tap a buddy · swipe for more';
  }

  leave(): void {
    this.unsub?.();
    this.unsub = null;
    this.gaze.detach();
    if (this.page) this.disposePage(this.page);
    if (this.leaving) this.disposePage(this.leaving.page);
    this.page = null;
    this.leaving = null;
    this.app.stage.gestures = {};
    this.app.stage.setBackdrop(null);
  }

  private frame(): void {
    const st = this.app.stage;
    st.frameInsets(SHELF.height + 0.3, SHELF.width + 0.35, SHELF.height / 2, 96, 120, 0.97);
  }

  private pages(): number {
    return Math.max(1, Math.ceil(this.list.length / PER_PAGE));
  }

  private updateUi(): void {
    const n = this.pages();
    this.pageEl.textContent = `${this.pageNo + 1} / ${n}`;
    this.prevBtn.disabled = this.pageNo === 0;
    this.nextBtn.disabled = this.pageNo >= n - 1;
  }

  private buildPage(n: number): Page {
    const group = new THREE.Group();
    this.app.stage.world.add(group);
    const slots: Slot[] = [];
    const queue: Page['queue'] = [];
    this.list.slice(n * PER_PAGE, (n + 1) * PER_PAGE).forEach((o, i) => {
      const at = SHELF.slot(i);
      const holder = new THREE.Group();
      holder.position.copy(at);
      // Turn slightly toward the middle, like toys arranged on a shelf.
      holder.rotation.y = (i % SHELF.cols === 0 ? 1 : -1) * 0.22;
      group.add(holder);
      const p = plaque(RARITY_INFO[specFor(o).rarity].color);
      p.position.set(at.x, at.y - SHELF.board * 0.55, SHELF.depth / 2 - 0.25);
      group.add(p);
      const slot: Slot = { uid: o.uid, holder, rig: null, plaque: p, pop: 0 };
      slots.push(slot);
      queue.push({ o, slot });
    });
    // Empty slots on the last page get a closed mystery box.
    const extras: THREE.Object3D[] = [];
    for (let i = slots.length; i < PER_PAGE && this.list.length > 0; i++) {
      const b = mysteryBox();
      b.position.copy(SHELF.slot(i));
      group.add(b);
      extras.push(b);
    }
    group.userData.extras = extras;
    return { group, slots, queue };
  }

  private disposePage(p: Page): void {
    for (const s of p.slots) {
      s.rig?.dispose();
      (s.plaque.userData.dispose as () => void)();
    }
    for (const e of (p.group.userData.extras as THREE.Object3D[] | undefined) ?? [])
      (e.userData.dispose as () => void)();
    p.group.removeFromParent();
  }

  /** World units per CSS pixel at the shelf's depth. */
  private worldPerPx(): number {
    const cam = this.app.stage.camera;
    const dist = cam.position.length();
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist;
    return visH / (this.app.canvas.clientHeight || window.innerHeight);
  }

  private onDrag(dx: number, done: boolean, vx: number): void {
    if (!this.page || this.leaving) return;
    const n = this.pages();
    let off = dx * this.worldPerPx();
    // Rubber-band at the ends.
    if ((this.pageNo === 0 && off > 0) || (this.pageNo === n - 1 && off < 0)) off *= 0.3;
    if (!done) {
      this.slideIn = null;
      this.page.group.position.x = off;
      return;
    }
    const dir = dx < -60 || vx < -600 ? 1 : dx > 60 || vx > 600 ? -1 : 0;
    if (dir && this.canTurn(dir)) this.turn(dir as 1 | -1, off);
    else this.slideIn = { from: this.page.group.position.x, t: 0 };
  }

  private canTurn(dir: number): boolean {
    const next = this.pageNo + dir;
    return next >= 0 && next < this.pages();
  }

  private turn(dir: 1 | -1, from = 0): void {
    if (!this.page || !this.canTurn(dir)) return;
    if (this.leaving) this.disposePage(this.leaving.page);
    const span = SHELF.width * 1.35;
    this.leaving = {
      page: this.page,
      from: from || this.page.group.position.x,
      to: -dir * span,
      t: 0,
    };
    this.pageNo += dir;
    this.page = this.buildPage(this.pageNo);
    this.page.group.position.x = dir * span + (from || 0);
    this.slideIn = { from: this.page.group.position.x, t: 0 };
    this.app.tap();
    haptic.tick();
    this.updateUi();
  }

  private onTap(x: number, y: number): void {
    if (!this.page) return;
    const r = this.app.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((x - r.left) / r.width) * 2 - 1,
      -((y - r.top) / r.height) * 2 + 1,
    );
    this.ray.setFromCamera(ndc, this.app.stage.camera);
    const hits = this.ray.intersectObjects(
      this.page.slots.map((s) => s.holder),
      true,
    );
    const hit = hits[0];
    if (!hit) return;
    const slot = this.page.slots.find((s) => {
      let o: THREE.Object3D | null = hit.object;
      while (o) {
        if (o === s.holder) return true;
        o = o.parent;
      }
      return false;
    });
    if (!slot) return;
    const owned = this.app.game.find(slot.uid);
    if (owned) this.nameEl.textContent = displayName(owned);
    sfx.reaction(slot.rig?.react() ?? null);
    haptic.medium();
    window.setTimeout(() => {
      if (this.app.currentId === 'shelf') this.app.push('detail', { uid: slot.uid });
    }, 420);
  }

  private tick(dt: number, t: number): void {
    const p = this.page;
    if (!p) return;
    // Build at most one buddy per frame.
    const next = p.queue.shift();
    if (next) {
      const rig = buildCharacter(specFor(next.o), { quality: 'low', faceRes: 256, detail: 0.45 });
      rig.root.traverse((m) => (m.castShadow = false));
      const s = SHELF.buddyH / Math.max(0.5, rig.height);
      next.slot.holder.scale.setScalar(0.001);
      next.slot.holder.userData.fit = s;
      next.slot.holder.add(rig.root);
      next.slot.rig = rig;
      next.slot.pop = 0;
    }
    for (const page of [p, this.leaving?.page]) {
      if (!page) continue;
      for (const s of page.slots) {
        if (!s.rig) continue;
        this.headPos.set(0, s.rig.headY, 0);
        s.rig.root.localToWorld(this.headPos);
        s.rig.lookAt(this.gaze.target(this.headPos));
        s.rig.update(dt, t);
        if (s.pop < 1) {
          s.pop = Math.min(1, s.pop + dt * 3.2);
          // Little overshoot so each buddy "hops" onto the shelf.
          const k = s.pop;
          const bounce = 1 + Math.sin(k * Math.PI) * 0.12 * (1 - k);
          s.holder.scale.setScalar((s.holder.userData.fit as number) * easeOut(k) * bounce);
        }
      }
    }
    if (this.slideIn) {
      this.slideIn.t = Math.min(1, this.slideIn.t + dt / 0.38);
      p.group.position.x = this.slideIn.from * (1 - easeOut(this.slideIn.t));
      if (this.slideIn.t >= 1) this.slideIn = null;
    }
    if (this.leaving) {
      const L = this.leaving;
      L.t = Math.min(1, L.t + dt / 0.38);
      L.page.group.position.x = L.from + (L.to - L.from) * easeOut(L.t);
      if (L.t >= 1) {
        this.disposePage(L.page);
        this.leaving = null;
      }
    }
  }
}
