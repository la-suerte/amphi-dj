/** The single clock of the show. Everything else is a pure function of `t`. */
export class Timeline {
  t = 0;
  running = false;

  start(): void {
    this.t = 0;
    this.running = true;
  }

  restart(): void {
    this.start();
  }

  update(dt: number): void {
    if (this.running) this.t += dt;
  }
}
