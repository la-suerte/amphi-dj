import * as THREE from 'three';

/** Straight-segment path on the floor, sampled by 0..1 progress. */
export class Polyline {
  private pts: THREE.Vector3[];
  private cum: number[] = [0];
  readonly total: number;

  constructor(p: readonly (readonly [number, number])[]) {
    this.pts = p.map(([x, z]) => new THREE.Vector3(x, 0, z));
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.total = this.cum[this.cum.length - 1];
  }

  at(u: number, out: THREE.Vector3, tan?: THREE.Vector3): THREE.Vector3 {
    const d = Math.min(1, Math.max(0, u)) * this.total;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < d) i++;
    const a = this.pts[i - 1];
    const b = this.pts[i];
    out.lerpVectors(a, b, (d - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1]));
    if (tan) tan.subVectors(b, a).normalize();
    return out;
  }
}
