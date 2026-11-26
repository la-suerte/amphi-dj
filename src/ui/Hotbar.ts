import type { Inventory } from '../game/Inventory';

function gunIcon(c: HTMLCanvasElement): void {
  const g = c.getContext('2d');
  if (!g) return;
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  g.clearRect(0, 0, 16, 16);
  px(1, 7, 3, 3, '#3a3e48');
  px(3, 6, 6, 4, '#2c3038');
  px(8, 5, 5, 4, '#c9482c');
  px(13, 4, 2, 6, '#f2b632');
  px(4, 10, 2, 4, '#14161b');
  px(9, 6, 1, 1, '#ffd7a1');
}

/** Bottom hotbar. Only the slot buttons take pointer events. */
export class Hotbar {
  private root = document.createElement('div');
  private buttons: HTMLButtonElement[] = [];
  private hidden = true;
  private dim = false;
  private locked = false;

  constructor(parent: HTMLElement, private inv: Inventory) {
    this.root.className = 'hotbar hidden';
    this.root.setAttribute('role', 'toolbar');
    this.root.setAttribute('aria-label', 'Inventory');
    for (let i = 0; i < inv.slots.length; i++) {
      const item = inv.itemAt(i);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot';
      b.dataset.index = String(i);
      const icon = document.createElement('canvas');
      icon.width = 16;
      icon.height = 16;
      icon.setAttribute('aria-hidden', 'true');
      if (item?.id === 'confetti-gun') gunIcon(icon);
      const kbd = document.createElement('kbd');
      kbd.textContent = item?.key ?? '';
      b.append(icon, kbd);
      b.addEventListener('click', () => {
        if (!this.locked && !this.hidden) this.inv.toggle(i);
      });
      this.buttons.push(b);
      this.root.append(b);
    }
    parent.append(this.root);
    window.addEventListener('keydown', (e) => {
      if (e.repeat || this.locked || this.hidden) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      for (let i = 0; i < this.inv.slots.length; i++) {
        const item = this.inv.itemAt(i);
        if (item && e.key === item.key) this.inv.toggle(i);
      }
    });
    this.inv.onChange = () => this.refresh();
    this.refresh();
  }

  setHidden(on: boolean): void {
    if (on === this.hidden) return;
    this.hidden = on;
    this.root.classList.toggle('hidden', on);
  }

  setDim(on: boolean): void {
    if (on === this.dim) return;
    this.dim = on;
    this.root.classList.toggle('dim', on);
  }

  /** Before GUN.unlockAt the slot is visible but not usable. */
  setLocked(on: boolean): void {
    if (on === this.locked) return;
    this.locked = on;
    this.refresh();
  }

  private refresh(): void {
    this.buttons.forEach((b, i) => {
      const item = this.inv.itemAt(i);
      const on = this.inv.equippedIndex === i;
      const name = item?.label ?? 'Empty slot';
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-disabled', String(this.locked || !item));
      b.setAttribute('aria-label', this.locked ? `${name}, locked` : `${name}, ${item?.key ?? ''}`);
      b.classList.toggle('on', on);
      b.classList.toggle('locked', this.locked || !item);
    });
  }
}
