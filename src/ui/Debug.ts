import type * as THREE from 'three';

/** FPS and draw-call counter, enabled with ?debug in the URL. */
export class Debug {
  private el = document.createElement('div');
  private frames = 0;
  private last = performance.now();

  constructor(parent: HTMLElement) {
    this.el.className = 'debug';
    parent.appendChild(this.el);
  }

  update(renderer: THREE.WebGLRenderer, particles = 0): void {
    this.frames++;
    const now = performance.now();
    if (now - this.last < 500) return;
    const fps = Math.round((this.frames * 1000) / (now - this.last));
    const i = renderer.info;
    this.el.textContent = `fps ${fps}\ncalls ${i.render.calls}\ntris ${i.render.triangles}\ngeoms ${i.memory.geometries}\ngun ${particles}`;
    this.frames = 0;
    this.last = now;
  }
}
