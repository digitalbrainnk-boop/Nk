// Contrôles : écran tactile (joystick à gauche, regard à droite, boutons)
// et clavier + souris sur ordinateur. Les touches sont lues par position
// physique (ZQSD sur clavier AZERTY = WASD sur QWERTY).
import type { Ordre } from './types';

export interface Entrees {
  /** Déplacement : x = pas de côté (droite +), y = avancer (+). Entre -1 et 1. */
  deplX: number;
  deplY: number;
  /** Regard accumulé depuis la dernière lecture (pixels pondérés). */
  regardX: number;
  regardY: number;
  tir: boolean;
  visee: boolean;
  sprint: boolean;
  accroupir: boolean;
  recharger: boolean;
  grenade: boolean;
  competence: boolean;
  interagir: boolean;
  changerArme: boolean;
  pause: boolean;
  ordre: Ordre | null;
  /** Le dernier geste venait de la souris / du clavier (aide affichée). */
  clavier: boolean;
}

export function entreesVides(): Entrees {
  return { deplX: 0, deplY: 0, regardX: 0, regardY: 0, tir: false, visee: false, sprint: false, accroupir: false, recharger: false, grenade: false, competence: false, interagir: false, changerArme: false, pause: false, ordre: null, clavier: false };
}

export class Controles {
  readonly e = entreesVides();
  private touches = new Set<string>();
  private joystick: { id: number; x0: number; y0: number; x: number; y: number } | null = null;
  private regard: { id: number; x: number; y: number } | null = null;
  private tirTactile: { id: number; x: number; y: number } | null = null;
  private visee = false;
  private viseeSouris = false;
  private nettoyage: (() => void)[] = [];
  /** Retour visuel du joystick (centre et bouton). */
  surJoystick?: (etat: { x0: number; y0: number; dx: number; dy: number } | null) => void;

  constructor(
    private zone: HTMLElement,
    private canvas: HTMLCanvasElement,
    private sensibilite: () => number,
  ) {
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window | Document, type: K | string, f: (e: never) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(type, f as EventListener, opts);
      this.nettoyage.push(() => el.removeEventListener(type, f as EventListener, opts));
    };
    on(zone, 'pointerdown', (e: PointerEvent) => this.bas(e));
    on(window, 'pointermove', (e: PointerEvent) => this.bouge(e));
    on(window, 'pointerup', (e: PointerEvent) => this.haut(e));
    on(window, 'pointercancel', (e: PointerEvent) => this.haut(e));
    on(window, 'keydown', (e: KeyboardEvent) => this.cle(e, true));
    on(window, 'keyup', (e: KeyboardEvent) => this.cle(e, false));
    on(document, 'mousemove', (e: MouseEvent) => {
      if (document.pointerLockElement === this.canvas) {
        this.e.regardX += e.movementX * 0.9;
        this.e.regardY += e.movementY * 0.9;
      }
    });
    on(document, 'mousedown', (e: MouseEvent) => {
      if (document.pointerLockElement !== this.canvas) return;
      if (e.button === 0) this.e.tir = true;
      if (e.button === 2) this.viseeSouris = true;
      this.e.clavier = true;
    });
    on(document, 'mouseup', (e: MouseEvent) => {
      if (e.button === 0) this.e.tir = false;
      if (e.button === 2) this.viseeSouris = false;
    });
    on(zone, 'contextmenu', (e: Event) => e.preventDefault());
    on(window, 'blur', () => this.relacher());
  }

  private bas(e: PointerEvent) {
    if (e.pointerType === 'mouse') {
      this.e.clavier = true;
      if (document.pointerLockElement !== this.canvas) {
        void this.canvas.requestPointerLock?.()?.catch?.(() => undefined);
      }
      return;
    }
    this.e.clavier = false;
    const r = this.zone.getBoundingClientRect();
    const x = e.clientX - r.left;
    if (x < r.width * 0.42 && !this.joystick) {
      this.joystick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
      this.majJoystick();
    } else if (!this.regard) {
      this.regard = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
  }

  private bouge(e: PointerEvent) {
    if (this.joystick && e.pointerId === this.joystick.id) {
      this.joystick.x = e.clientX;
      this.joystick.y = e.clientY;
      this.majJoystick();
    } else if (this.regard && e.pointerId === this.regard.id) {
      this.e.regardX += (e.clientX - this.regard.x) * 1.4;
      this.e.regardY += (e.clientY - this.regard.y) * 1.4;
      this.regard.x = e.clientX;
      this.regard.y = e.clientY;
    } else if (this.tirTactile && e.pointerId === this.tirTactile.id) {
      // glisser le doigt sur « Tir » fait aussi tourner la vue
      this.e.regardX += (e.clientX - this.tirTactile.x) * 1.4;
      this.e.regardY += (e.clientY - this.tirTactile.y) * 1.4;
      this.tirTactile.x = e.clientX;
      this.tirTactile.y = e.clientY;
    }
  }

  private haut(e: PointerEvent) {
    if (this.joystick && e.pointerId === this.joystick.id) {
      this.joystick = null;
      this.e.deplX = this.e.deplY = 0;
      this.e.sprint = false;
      this.surJoystick?.(null);
    }
    if (this.regard && e.pointerId === this.regard.id) this.regard = null;
    if (this.tirTactile && e.pointerId === this.tirTactile.id) {
      this.tirTactile = null;
      this.e.tir = false;
    }
  }

  private majJoystick() {
    const j = this.joystick!;
    const rayon = 56;
    let dx = j.x - j.x0;
    let dy = j.y - j.y0;
    const d = Math.hypot(dx, dy);
    if (d > rayon) {
      // le centre suit le doigt (joystick « flottant »)
      j.x0 += (dx / d) * (d - rayon);
      j.y0 += (dy / d) * (d - rayon);
      dx = j.x - j.x0;
      dy = j.y - j.y0;
    }
    const mort = 0.12;
    let x = dx / rayon;
    let y = -dy / rayon;
    const n = Math.hypot(x, y);
    if (n < mort) x = y = 0;
    this.e.deplX = x;
    this.e.deplY = y;
    this.e.sprint = y > 0.92 && Math.abs(x) < 0.45;
    this.surJoystick?.({ x0: j.x0, y0: j.y0, dx, dy });
  }

  private cle(e: KeyboardEvent, enfonce: boolean) {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
    const c = e.code;
    if (enfonce) this.touches.add(c);
    else this.touches.delete(c);
    const gere = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'KeyC', 'ControlLeft', 'KeyR', 'KeyG', 'KeyQ', 'KeyE', 'KeyF', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Escape', 'KeyP', 'Tab'];
    if (gere.includes(c)) {
      e.preventDefault();
      this.e.clavier = true;
    }
    const av = (this.touches.has('KeyW') || this.touches.has('ArrowUp') ? 1 : 0) - (this.touches.has('KeyS') || this.touches.has('ArrowDown') ? 1 : 0);
    const cote = (this.touches.has('KeyD') || this.touches.has('ArrowRight') ? 1 : 0) - (this.touches.has('KeyA') || this.touches.has('ArrowLeft') ? 1 : 0);
    if (!this.joystick) {
      const n = Math.hypot(av, cote) || 1;
      this.e.deplX = cote / n;
      this.e.deplY = av / n;
      this.e.sprint = this.touches.has('ShiftLeft') && av > 0;
    }
    if (!enfonce || e.repeat) return;
    switch (c) {
      case 'KeyC':
      case 'ControlLeft':
        this.e.accroupir = true;
        break;
      case 'KeyR':
        this.e.recharger = true;
        break;
      case 'KeyG':
        this.e.grenade = true;
        break;
      case 'KeyQ':
      case 'KeyF':
        this.e.competence = true;
        break;
      case 'KeyE':
      case 'Space':
        this.e.interagir = true;
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Tab':
        this.e.changerArme = true;
        break;
      case 'Digit3':
        this.e.ordre = 'suivre';
        break;
      case 'Digit4':
        this.e.ordre = 'tenir';
        break;
      case 'Digit5':
        this.e.ordre = 'attaquer';
        break;
      case 'Escape':
      case 'KeyP':
        this.e.pause = true;
        break;
    }
  }

  // --- boutons tactiles (appelés par l'interface) ---
  tirDebut(e: PointerEvent) {
    this.tirTactile = { id: e.pointerId, x: e.clientX, y: e.clientY };
    this.e.tir = true;
    this.e.clavier = false;
  }
  basculerVisee() {
    this.visee = !this.visee;
  }
  forcerVisee(v: boolean) {
    this.visee = v;
  }
  appui(action: 'recharger' | 'grenade' | 'competence' | 'interagir' | 'changerArme' | 'accroupir' | 'pause') {
    this.e[action] = true;
  }
  donnerOrdre(o: Ordre) {
    this.e.ordre = o;
  }

  /** Lit les entrées de l'image et remet à zéro les appuis ponctuels. */
  lire(): Entrees {
    this.e.visee = this.visee || this.viseeSouris;
    const s = this.sensibilite();
    const copie = { ...this.e, regardX: this.e.regardX * s, regardY: this.e.regardY * s };
    this.e.regardX = this.e.regardY = 0;
    this.e.accroupir = this.e.recharger = this.e.grenade = this.e.competence = this.e.interagir = this.e.changerArme = this.e.pause = false;
    this.e.ordre = null;
    return copie;
  }

  relacher() {
    this.touches.clear();
    this.joystick = null;
    this.regard = null;
    this.tirTactile = null;
    Object.assign(this.e, { deplX: 0, deplY: 0, tir: false, sprint: false });
    this.viseeSouris = false;
    this.surJoystick?.(null);
  }

  detruire() {
    this.nettoyage.forEach((f) => f());
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
  }
}
