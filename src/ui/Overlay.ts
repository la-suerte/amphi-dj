/** All DOM UI: start screen, title, countdown, lower third, end card, mute and "reduce flashing" controls. */
export class Overlay {
  onStart: () => void = () => {};
  onReplay: () => void = () => {};
  onMute: (muted: boolean) => void = () => {};
  onReduce: (reduce: boolean) => void = () => {};

  private root = document.createElement('div');
  private start: HTMLElement;
  private title: HTMLElement;
  private count: HTMLElement;
  private third: HTMLElement;
  private end: HTMLElement;
  private lastCount: number | null = null;
  private muted = false;

  constructor(parent: HTMLElement) {
    this.root.id = 'ui';
    this.root.innerHTML = `
      <div class="hud">
        <label><input type="checkbox" id="reduce" checked /> Reduce flashing</label>
        <button id="mute" type="button" aria-pressed="false">Sound on</button>
      </div>
      <div class="title">Today's guest needs no introduction.</div>
      <div class="count"></div>
      <div class="third"><b>Maître DJ</b><span>Guest lecturer</span></div>
      <section class="end" aria-live="polite">
        <h2>Joyeux Thanksgiving.</h2>
        <p>Class dismissed.<br />Duration extended.</p>
        <small>Powered by AFIB x ESILV<br />Visuals generated with AI</small>
        <button class="btn" id="replay" type="button">Replay</button>
      </section>
      <section class="start">
        <h1>Duration extended</h1>
        <p class="lede">A thirty-second Thanksgiving lecture. Three things before you walk in.</p>
        <ul class="controls" aria-label="How to play">
          <li>
            <div class="wasd" aria-hidden="true"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div>
            <p><strong>WASD</strong><span>to move</span></p>
          </li>
          <li>
            <div class="look" aria-hidden="true">
              <svg viewBox="0 0 72 56" width="72" height="56">
                <rect x="26" y="2" width="20" height="30" rx="10" fill="none" stroke="currentColor" stroke-width="2.4"/>
                <path d="M36 8 v7" stroke="#ffb347" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M10 48 h52" stroke="#ffb347" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M16 42 l-8 6 8 6" fill="none" stroke="#ffb347" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M56 42 l8 6 -8 6" fill="none" stroke="#ffb347" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <p><strong>Drag</strong><span>to look around</span></p>
          </li>
          <li>
            <kbd class="one" aria-hidden="true">1</kbd>
            <p><strong>Press 1</strong><span>to get the confetti gun</span></p>
          </li>
        </ul>
        <button class="btn" id="go" type="button">Start</button>
        <small>On a phone, drag to look and use the joystick to move. Flashing lights are limited by default — turn “Reduce flashing” off for the full show.</small>
      </section>`;
    parent.appendChild(this.root);
    const q = <T extends HTMLElement>(s: string) => this.root.querySelector(s) as T;
    this.start = q('.start');
    this.title = q('.title');
    this.count = q('.count');
    this.third = q('.third');
    this.end = q('.end');
    q('#go').addEventListener('click', () => this.onStart());
    q('#replay').addEventListener('click', () => this.onReplay());
    const mute = q<HTMLButtonElement>('#mute');
    mute.addEventListener('click', () => {
      this.muted = !this.muted;
      mute.textContent = this.muted ? 'Sound off' : 'Sound on';
      mute.setAttribute('aria-pressed', String(this.muted));
      this.onMute(this.muted);
    });
    q<HTMLInputElement>('#reduce').addEventListener('change', (e) => this.onReduce((e.target as HTMLInputElement).checked));
  }

  get reduceFlashing(): boolean {
    return (this.root.querySelector('#reduce') as HTMLInputElement).checked;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  showStart(): void {
    this.start.classList.remove('gone');
  }

  hideStart(): void {
    this.start.classList.add('gone');
  }

  setTitle(opacity: number): void {
    this.title.style.opacity = String(opacity);
  }

  setCountdown(n: number | null): void {
    if (n === this.lastCount) return;
    this.lastCount = n;
    this.count.classList.remove('pop');
    if (n === null) {
      this.count.textContent = '';
      return;
    }
    this.count.textContent = String(n);
    void this.count.offsetWidth; // restart the CSS animation
    this.count.classList.add('pop');
  }

  setLowerThird(on: boolean): void {
    this.third.classList.toggle('on', on);
  }

  setEnd(opacity: number): void {
    this.end.style.opacity = String(opacity);
    this.end.classList.toggle('show', opacity > 0.5);
  }
}
