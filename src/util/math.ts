export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0..1 progress of t between a and b. */
export const seg = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
export const smooth = (x: number): number => x * x * (3 - 2 * x);
export const easeOut = (x: number): number => 1 - (1 - x) * (1 - x);
/** Frame-rate independent exponential smoothing. */
export const damp = (cur: number, target: number, rate: number, dt: number): number =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt));
export function lerpAngle(a: number, b: number, k: number): number {
  const d = ((((b - a) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * k;
}
export type Windows = readonly (readonly [number, number])[];
/** 1 inside any [start, end] window (with short fades), else 0. */
export function inWindows(t: number, w: Windows, fade = 0.2): number {
  let v = 0;
  for (const [a, b] of w) v = Math.max(v, smooth(seg(t, a, a + fade)) * (1 - smooth(seg(t, b - fade, b))));
  return v;
}
