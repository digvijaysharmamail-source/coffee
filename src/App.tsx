import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { MotionConfig } from 'motion/react';
import Lenis from 'lenis';
import { setLenis } from './lib/smoothScroll';
import { SLIDES } from './data/slides';
import { HomeSections, ScrollProgress } from './components/HomeSections';
import logo from './assets/images/logo.png'; 
import {
  NocturneDrawers,
  type CartItems,
  type DrawerKind,
} from './components/NocturneDrawers';

// Switch physics constants (measured frame-by-frame from reference reel)
const K = 2302;
const P = 2.4;
const OLD_COPY = 1.13;
const A = 214;
const T0 = 0.533;
const TAU = 0.197;
const CAP = 900;
const IN_ART = 0.47;
const F0 = 0.18;
const F1 = 0.82;
const END = 1.7;
const V0 = 750;
const KS = 0.07;

const PLATE_GHOST_COUNT = 5;
const COPY_GHOST_COUNT = 14;

const AUTOPLAY_MS = 4500;
// Each video pushes in on the product near its end. The clip glides to a
// stop at this point (in video seconds) so the can stays clear of the
// headline. Videos play at normal speed, so the slide timer (4.5s) always
// moves on while the video is still in motion: it never looks frozen.
const VIDEO_HOLD_S = 5.2;
// Over this last stretch the playback rate eases down instead of stopping dead
const VIDEO_EASE_S = 0.6;
const VIDEO_RATE = 1;
const STEP_COOLDOWN_MS = 1100;
const QUEUE_MAX_AGE_MS = 1600;
const FLIGHT_MS = 1050;

const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;

// Quintic smootherstep for silky zero-kink stage color cross-dissolve
const smootherstep = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// Nav colours follow the active slide's video palette
const applyNavTheme = (hero: HTMLElement | null, idx: number) => {
  if (!hero) return;
  const sl = SLIDES[idx];
  hero.style.setProperty('--navInk', sl.navInk);
  hero.style.setProperty('--navFill', sl.navFill);
  hero.style.setProperty('--navFillInk', sl.navFillInk);
  // The logo artwork is white: render it dark on the light slide
  const hex = sl.navInk.replace('#', '');
  const lum =
    (0.299 * parseInt(hex.slice(0, 2), 16) +
      0.587 * parseInt(hex.slice(2, 4), 16) +
      0.114 * parseInt(hex.slice(4, 6), 16)) /
    255;
  hero.style.setProperty('--logoFilter', lum < 0.5 ? 'brightness(0) opacity(0.88)' : 'none');
};

// Where the can sits in the plate image, as fractions of its size
const CAN_BOX = { x: 0.395, y: 0.018, w: 0.105, h: 0.442 };

interface ActiveSwitch {
  from: number;
  to: number;
  d: 1 | -1;
  carry: number;
  startTime: number;
  navSwitched: boolean;
  lastDIx: number;
  rafId: number;
  ghosts: HTMLElement[];
}

export default function App() {
  const heroRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const artRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mvRefs = useRef<(HTMLDivElement | null)[]>([]);
  const plateImgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const vidRefs = useRef<(HTMLDivElement | null)[]>([]);
  const preImgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  // Low-res canvases that mirror each video, stretched full-width and blurred
  // behind it, so the smoke and light reach both edges of the screen.
  const ambientRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cartRef = useRef<HTMLAnchorElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);

  const [activeDash, setActiveDash] = useState(0);
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [cart, setCart] = useState<CartItems>({});
  const [navMode, setNavMode] = useState<'top' | 'dark' | 'light'>('top');
  const heroVisibleRef = useRef(true);
  const [badgeAnimTick, setBadgeAnimTick] = useState<{
    tick: number;
    isFirst: boolean;
  }>({ tick: 0, isFirst: false });

  const drawerRef = useRef<DrawerKind>(null);
  drawerRef.current = drawer;

  const prevCartTotalRef = useRef(0);

  // Mutable engine state (zero per-frame React re-renders)
  const engineRef = useRef({
    cur: 0,
    u: 1,
    reducedMotion: false,
    activeSwitch: null as ActiveSwitch | null,
    autoplayTimer: 0 as number,
    clipTokens: [0, 0, 0],
    warmed: false,
    lastStepTime: -Infinity,
    queuedStep: null as { dir: 1 | -1; ts: number } | null,
    queueTimer: 0 as number,
    // Wheel tracking
    wheelDeltas: [] as number[],
    lastWheelTime: 0,
    lastWheelDir: 0,
    wheelArmed: true,
    // Touch tracking
    touchStartX: 0,
    touchStartY: 0,
    // Active flights cleanup
    flightRafs: new Set<number>(),
    flyEls: new Set<HTMLElement>(),
  });

  const cartTotal = Object.values(cart).reduce((sum, n) => sum + n, 0);

  // Trigger WAAPI badge pop whenever a can lands or cart count increments via flight
  useEffect(() => {
    const prev = prevCartTotalRef.current;
    prevCartTotalRef.current = cartTotal;
    if (
      badgeAnimTick.tick > 0 &&
      cartTotal > 0 &&
      badgeRef.current &&
      !engineRef.current.reducedMotion
    ) {
      const wasFirst = badgeAnimTick.isFirst || prev === 0;
      badgeRef.current.animate(
        [
          { transform: `scale(${wasFirst ? 0 : 1})`, offset: 0 },
          { transform: 'scale(1.38)', offset: 0.42 },
          { transform: 'scale(0.95)', offset: 0.74 },
          { transform: 'scale(1)', offset: 1 },
        ],
        {
          duration: 460,
          easing: 'cubic-bezier(.2,.7,.3,1)',
          fill: 'forwards',
        }
      );
    }
  }, [badgeAnimTick, cartTotal]);

  const spawnCartRipple = useCallback((cartEl: HTMLElement) => {
    const r = cartEl.getBoundingClientRect();
    const ripple = document.createElement('div');
    ripple.className = 'cart-ripple';
    ripple.setAttribute('aria-hidden', 'true');
    ripple.style.left = `${r.left}px`;
    ripple.style.top = `${r.top}px`;
    ripple.style.width = `${r.width}px`;
    ripple.style.height = `${r.height}px`;
    document.body.appendChild(ripple);
    engineRef.current.flyEls.add(ripple);

    const anim = ripple.animate(
      [
        { transform: 'scale(0.96)', opacity: 0.65 },
        { transform: 'scale(1.55, 1.85)', opacity: 0 },
      ],
      { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
    );
    anim.onfinish = () => {
      ripple.remove();
      engineRef.current.flyEls.delete(ripple);
    };
  }, []);

  const bumpCartState = useCallback(
    (slideId: string, withSquish: boolean) => {
      setCart((prev) => {
        const prevTotal = Object.values(prev).reduce((s, n) => s + n, 0);
        const next = { ...prev, [slideId]: (prev[slideId] || 0) + 1 };
        setBadgeAnimTick((t) => ({
          tick: t.tick + 1,
          isFirst: prevTotal === 0,
        }));
        return next;
      });

      if (withSquish && cartRef.current && !engineRef.current.reducedMotion) {
        cartRef.current.animate(
          [
            { transform: 'scale(1, 1)', offset: 0 },
            { transform: 'scale(1.16, 0.82)', offset: 0.26 },
            { transform: 'scale(0.94, 1.09)', offset: 0.56 },
            { transform: 'scale(1.03, 0.97)', offset: 0.8 },
            { transform: 'scale(1, 1)', offset: 1 },
          ],
          { duration: 560, easing: 'ease-out' }
        );
        spawnCartRipple(cartRef.current);
      }
    },
    [spawnCartRipple]
  );

  // Layout engine: 1440x900 design frame scaling
  const fit = useCallback(() => {
    const hero = heroRef.current;
    if (!hero) return;

    const W = hero.clientWidth || window.innerWidth;
    // The rounded sections panel overlaps the bottom of the hero (56px, or
    // 32px on narrow screens), so lay the slide out in the visible part only.
    const overlap = W <= 820 ? 32 : 56;
    const H = (hero.clientHeight || window.innerHeight) - overlap;
    const isSm = W <= 820 || H > W;

    hero.classList.toggle('sm', isSm);

    let u: number;
    let ox: number;
    let oy: number;
    let nu: number;

    if (!isSm) {
      const contain = Math.min(W / 1440, H / 900);
      const cover = Math.max(W / 1440, H / 900);
      nu = Math.min(W / 1440, Math.max(H / 900, 0.8));
      u = Math.min(cover, contain * 1.12, (H - 68 * nu) / 790);
      ox = (W - 1440 * u) / 2;
      oy = Math.min((H - 900 * u) / 2, H - 870 * u);
    } else {
      let maxCopyH = 240;
      for (const copy of copyRefs.current) {
        if (copy && copy.offsetHeight > maxCopyH) {
          maxCopyH = copy.offsetHeight;
        }
      }
      const navH = 64;
      const dashH = 64;
      u = Math.min(W / 600, (H - navH - dashH - maxCopyH - 8) / 425);
      ox = W / 2 - 728 * u;
      oy =
        navH +
        Math.max(0, (H - navH - dashH - (425 * u + maxCopyH)) / 2) -
        80 * u;
      nu = Math.max(0.62, Math.min(W / 760, 1));
    }

    engineRef.current.u = u;
    hero.style.setProperty('--u', `${u}px`);
    hero.style.setProperty('--nu', `${nu}px`);
    hero.style.setProperty('--ox', `${ox}px`);
    hero.style.setProperty('--oy', `${oy}px`);

    const gx = ox > 0.5 || ox + 1440 * u < W - 0.5;
    const gy = oy > 0.5;
    hero.classList.toggle('gx', gx);
    hero.classList.toggle('gy', gy);
  }, []);

  // Entrance clip controls
  const stopClip = useCallback((idx: number) => {
    const eng = engineRef.current;
    eng.clipTokens[idx] += 1;
    const vid = vidRefs.current[idx];
    const video = videoRefs.current[idx];
    if (video) {
      video.pause();
      video.classList.remove('on');
    }
    if (vid) {
      vid.classList.remove('on');
    }
  }, []);

  const warmOtherDecoders = useCallback(async () => {
    const eng = engineRef.current;
    if (eng.warmed || eng.reducedMotion) return;
    eng.warmed = true;

    for (const idx of [1, 2]) {
      if (
        eng.cur === idx ||
        eng.activeSwitch?.to === idx ||
        eng.activeSwitch?.from === idx
      ) {
        continue;
      }
      const v = videoRefs.current[idx];
      if (!v) continue;
      v.muted = true;
      try {
        await v.play();
        await new Promise((r) => window.setTimeout(r, 120));
        if (
          eng.cur !== idx &&
          eng.activeSwitch?.to !== idx &&
          eng.activeSwitch?.from !== idx
        ) {
          v.pause();
          v.currentTime = 0;
        }
      } catch {
        // Ignore if browser blocks background play
      }
    }
  }, []);

  const playClip = useCallback(
    (idx: number) => {
      const eng = engineRef.current;
      if (eng.reducedMotion) return;

      const vid = vidRefs.current[idx];
      const video = videoRefs.current[idx];
      if (!vid || !video) return;

      const token = ++eng.clipTokens[idx];
      vid.classList.add('on');
      video.classList.remove('on');
      video.currentTime = 0;
      video.defaultPlaybackRate = VIDEO_RATE;
      video.playbackRate = VIDEO_RATE;
      video.classList.remove('held');

      // Mirror every decoded frame into the ambient canvas
      const ambient = ambientRefs.current[idx];
      const actx = ambient?.getContext('2d');
      const vcb = video as HTMLVideoElement & {
        requestVideoFrameCallback?: (cb: () => void) => number;
      };
      const paint = () => {
        if (eng.clipTokens[idx] !== token || !ambient || !actx) return;
        if (video.readyState >= 2) {
          actx.drawImage(video, 0, 0, ambient.width, ambient.height);
        }
        if (video.paused && video.currentTime > 0) return;
        if (typeof vcb.requestVideoFrameCallback === 'function') {
          vcb.requestVideoFrameCallback(paint);
        } else {
          requestAnimationFrame(paint);
        }
      };
      if (typeof vcb.requestVideoFrameCallback === 'function') {
        vcb.requestVideoFrameCallback(paint);
      } else {
        requestAnimationFrame(paint);
      }

      const reveal = () => {
        if (eng.clipTokens[idx] === token) {
          video.classList.add('on');
        }
      };

      const vWithCallback = video as HTMLVideoElement & {
        requestVideoFrameCallback?: (cb: () => void) => number;
      };

      if (typeof vWithCallback.requestVideoFrameCallback === 'function') {
        vWithCallback.requestVideoFrameCallback(reveal);
      } else {
        video.addEventListener('playing', reveal, { once: true });
      }

      if (idx === 0 && !eng.warmed) {
        video.addEventListener(
          'playing',
          () => {
            warmOtherDecoders();
          },
          { once: true }
        );
      }

      // Ease the playback rate down towards the hold point every frame, then
      // stop and hand over to a slow CSS drift so the picture keeps breathing.
      let easeRaf = 0;
      const ease = () => {
        if (eng.clipTokens[idx] !== token) return;
        // Once this slide is on its way out, keep it moving at full speed
        // until it has faded away; only the visible slide ever comes to rest.
        if (eng.cur !== idx) {
          video.playbackRate = VIDEO_RATE;
          return;
        }
        const left = VIDEO_HOLD_S - video.currentTime;
        if (left <= 0.02) {
          video.pause();
          video.classList.add('held');
          return;
        }
        if (left < VIDEO_EASE_S && !video.paused) {
          const k = left / VIDEO_EASE_S; // 1 -> 0
          video.playbackRate = Math.max(0.12, VIDEO_RATE * k * k * (3 - 2 * k));
        }
        easeRaf = requestAnimationFrame(ease);
      };
      cancelAnimationFrame(easeRaf);
      easeRaf = requestAnimationFrame(ease);

      video.play().catch(() => {});
    },
    [warmOtherDecoders]
  );

  // Smear ghost builders (5 plate ghosts + 14 text ghosts for dense optical motion blur)
  const createPlateGhosts = useCallback((idx: number): HTMLElement[] => {
    const art = artRefs.current[idx];
    const mv = mvRefs.current[idx];
    const vid = vidRefs.current[idx];
    const video = videoRefs.current[idx];
    const preImg = preImgRefs.current[idx];
    const slide = SLIDES[idx];
    if (!art || !mv) return [];

    const hasVid = Boolean(vid?.classList.contains('on'));
    let snapshotCanvas: HTMLCanvasElement | null = null;

    if (hasVid && video && video.classList.contains('on') && video.readyState >= 2) {
      try {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = 540;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, 960, 540);
          snapshotCanvas = c;
        }
      } catch {
        snapshotCanvas = null;
      }
    }

    const ghosts: HTMLElement[] = [];
    for (let j = 1; j <= PLATE_GHOST_COUNT; j++) {
      const g = document.createElement('div');
      g.className = 'mv ghost';
      g.setAttribute('aria-hidden', 'true');
      g.style.opacity = '0.001';

      const img = document.createElement('img');
      img.src = slide.plateUrl;
      img.alt = '';
      g.appendChild(img);

      const mirL = document.createElement('i');
      mirL.className = 'mir l';
      g.appendChild(mirL);

      const mirR = document.createElement('i');
      mirR.className = 'mir r';
      g.appendChild(mirR);

      if (hasVid) {
        const vidBox = document.createElement('div');
        vidBox.className = 'vid on';
        vidBox.style.setProperty('--vy', slide.vy);
        vidBox.style.setProperty('--vs', slide.vs);
        if (snapshotCanvas) {
          const cCopy = document.createElement('canvas');
          cCopy.width = 960;
          cCopy.height = 540;
          const ctx = cCopy.getContext('2d');
          ctx?.drawImage(snapshotCanvas, 0, 0);
          vidBox.appendChild(cCopy);
        } else if (preImg) {
          const preClone = preImg.cloneNode(false) as HTMLImageElement;
          preClone.alt = '';
          vidBox.appendChild(preClone);
        }
        g.appendChild(vidBox);
      }

      const seam = document.createElement('i');
      seam.className = 'seam';
      g.appendChild(seam);

      art.appendChild(g);
      ghosts.push(g);
    }

    return ghosts;
  }, []);

  const createCopyGhosts = useCallback((idx: number): HTMLElement[] => {
    const slideEl = slideRefs.current[idx];
    const copy = copyRefs.current[idx];
    if (!slideEl || !copy) return [];

    const ghosts: HTMLElement[] = [];
    for (let j = 1; j <= COPY_GHOST_COUNT; j++) {
      const g = copy.cloneNode(true) as HTMLElement;
      g.classList.add('ghost');
      g.setAttribute('aria-hidden', 'true');
      g.setAttribute('inert', '');
      g.style.opacity = '0.001';
      g.querySelectorAll('img').forEach((im) => {
        im.alt = '';
      });
      g.querySelectorAll('[id]').forEach((el) => {
        el.removeAttribute('id');
      });
      slideEl.appendChild(g);
      ghosts.push(g);
    }
    return ghosts;
  }, []);

  const endSwitch = useCallback(
    (sw: ActiveSwitch, finalizeVisuals: boolean) => {
      cancelAnimationFrame(sw.rafId);

      for (const g of sw.ghosts) {
        g.remove();
      }
      sw.ghosts.length = 0;

      for (const idx of [sw.from, sw.to]) {
        const mv = mvRefs.current[idx];
        const copy = copyRefs.current[idx];
        if (mv) {
          mv.style.transform = '';
          mv.style.opacity = '';
        }
        if (copy) {
          copy.style.transform = '';
          copy.style.opacity = '';
          const kids = copy.children;
          for (let k = 0; k < kids.length; k++) {
            (kids[k] as HTMLElement).style.transform = '';
          }
        }
      }

      if (finalizeVisuals) {
        const fromEl = slideRefs.current[sw.from];
        const toEl = slideRefs.current[sw.to];
        if (fromEl) {
          fromEl.classList.remove('is-on');
          fromEl.style.visibility = 'hidden';
          fromEl.style.opacity = '0';
          fromEl.style.zIndex = '1';
        }
        if (toEl) {
          toEl.classList.add('is-on');
          toEl.style.visibility = 'visible';
          toEl.style.opacity = '1';
          toEl.style.zIndex = '2';
        }
        if (!sw.navSwitched) {
          applyNavTheme(heroRef.current, sw.to);
          setActiveDash(sw.to);
        }
        stopClip(sw.from);
      }

      if (engineRef.current.activeSwitch === sw) {
        engineRef.current.activeSwitch = null;
      }
    },
    [stopClip]
  );

  // Core slide transition
  const go = useCallback(
    (targetIdx: number, direction?: 1 | -1) => {
      const eng = engineRef.current;
      const n = SLIDES.length;
      const to = ((targetIdx % n) + n) % n;
      const from = eng.cur;
      if (to === from) return;

      const d: 1 | -1 = direction ?? (to > from ? 1 : -1);

      if (eng.reducedMotion) {
        if (eng.activeSwitch) {
          endSwitch(eng.activeSwitch, true);
        }
        eng.cur = to;
        for (let i = 0; i < n; i++) {
          const el = slideRefs.current[i];
          if (!el) continue;
          if (i === to) {
            el.classList.add('is-on');
            el.style.visibility = 'visible';
            el.style.opacity = '1';
            el.style.zIndex = '2';
          } else {
            el.classList.remove('is-on');
            el.style.visibility = 'hidden';
            el.style.opacity = '0';
            el.style.zIndex = '1';
            stopClip(i);
          }
        }
        applyNavTheme(heroRef.current, to);
        setActiveDash(to);
        return;
      }

      let carry = 0;
      if (eng.activeSwitch) {
        const prevSw = eng.activeSwitch;
        carry = prevSw.lastDIx;
        const prevFrom = prevSw.from;
        endSwitch(prevSw, false);
        if (prevFrom !== from && prevFrom !== to) {
          stopClip(prevFrom);
        }
      }

      // Hide every slide except from & to
      for (let i = 0; i < n; i++) {
        const el = slideRefs.current[i];
        if (!el) continue;
        if (i === from) {
          el.classList.remove('is-on');
          el.style.visibility = 'visible';
          el.style.opacity = '1';
          el.style.zIndex = '1';
        } else if (i === to) {
          el.classList.add('is-on');
          el.style.visibility = 'visible';
          el.style.opacity = '0.001';
          el.style.zIndex = '2';
        } else {
          el.classList.remove('is-on');
          el.style.visibility = 'hidden';
          el.style.opacity = '0';
          el.style.zIndex = '1';
          stopClip(i);
        }
      }

      eng.cur = to;

      // Pre-create ghosts at opacity 0.001 before any motion
      const outPlateGhosts = createPlateGhosts(from);
      const inPlateGhosts = createPlateGhosts(to);
      const outCopyGhosts = createCopyGhosts(from);
      const inCopyGhosts = createCopyGhosts(to);
      const allGhosts = [
        ...outPlateGhosts,
        ...inPlateGhosts,
        ...outCopyGhosts,
        ...inCopyGhosts,
      ];

      // Start incoming entrance clip
      playClip(to);

      const sw: ActiveSwitch = {
        from,
        to,
        d,
        carry,
        startTime: performance.now(),
        navSwitched: false,
        lastDIx: d * CAP,
        rafId: 0,
        ghosts: allGhosts,
      };
      eng.activeSwitch = sw;

      const initMvFrom = mvRefs.current[from];
      const initCopyFrom = copyRefs.current[from];
      if (initMvFrom) {
        initMvFrom.style.transform = `translate3d(${carry * IN_ART * eng.u}px, 0, 0)`;
      }
      if (initCopyFrom) {
        initCopyFrom.style.transform = `translate3d(${carry * eng.u}px, 0, 0)`;
      }
      const initMvTo = mvRefs.current[to];
      const initCopyTo = copyRefs.current[to];
      if (initMvTo) {
        initMvTo.style.transform = `translate3d(${d * CAP * IN_ART * eng.u}px, 0, 0)`;
      }
      if (initCopyTo) {
        initCopyTo.style.transform = `translate3d(${d * CAP * eng.u}px, 0, 0)`;
      }

      const applyPlateStreak = (
        mv: HTMLDivElement | null,
        ghosts: HTMLElement[],
        baseX: number,
        speed: number,
        u: number
      ) => {
        if (!mv) return;
        const L = Math.min(220, Math.max(0, speed - V0) * KS);
        if (L < 1.5) {
          const tx = `translate3d(${baseX * u}px, 0, 0)`;
          mv.style.transform = tx;
          mv.style.opacity = '1';
          for (const g of ghosts) {
            g.style.transform = tx;
            g.style.opacity = '0.001';
          }
        } else {
          const nTotal = PLATE_GHOST_COUNT + 1;
          mv.style.transform = `translate3d(${(baseX + (0 / (nTotal - 1) - 0.5) * L) * u}px, 0, 0)`;
          mv.style.opacity = '1';
          for (let j = 1; j < nTotal; j++) {
            const g = ghosts[j - 1];
            if (!g) continue;
            g.style.transform = `translate3d(${(baseX + (j / (nTotal - 1) - 0.5) * L) * u}px, 0, 0)`;
            g.style.opacity = String(1 / (j + 1));
          }
        }
      };

      const applyCopyStreak = (
        copy: HTMLDivElement | null,
        ghosts: HTMLElement[],
        baseX: number,
        speed: number,
        u: number,
        staggerLead: number
      ) => {
        if (!copy) return;

        // Subtle editorial hierarchy stagger during incoming arrival
        if (staggerLead !== 0) {
          const weights = [0, 0.055, 0.1, 0.145];
          const kids = copy.children;
          for (let k = 0; k < kids.length && k < weights.length; k++) {
            const offsetPx = staggerLead * weights[k] * u;
            (kids[k] as HTMLElement).style.transform =
              Math.abs(offsetPx) > 0.15
                ? `translate3d(${offsetPx}px, 0, 0)`
                : '';
          }
        }

        const L = Math.min(220, Math.max(0, speed - V0) * KS);
        if (L < 1.5) {
          const tx = `translate3d(${baseX * u}px, 0, 0)`;
          copy.style.transform = tx;
          copy.style.opacity = '1';
          for (const g of ghosts) {
            g.style.transform = tx;
            g.style.opacity = '0.001';
          }
        } else {
          const nTotal = COPY_GHOST_COUNT + 1;
          const w = 1 - 0.8 * Math.min(1, L / 24);
          copy.style.transform = `translate3d(${(baseX + (0 / (nTotal - 1) - 0.5) * L) * u}px, 0, 0)`;
          copy.style.opacity = String(w);
          for (let j = 1; j < nTotal; j++) {
            const g = ghosts[j - 1];
            if (!g) continue;
            // Outer edges softly feather down slightly for true optical shutter trail
            const edgeFactor =
              1 - 0.25 * Math.abs((j / (nTotal - 1)) * 2 - 1);
            g.style.transform = `translate3d(${(baseX + (j / (nTotal - 1) - 0.5) * L) * u}px, 0, 0)`;
            g.style.opacity = String(w * edgeFactor);
          }
        }
      };

      const step = (now: number) => {
        if (eng.activeSwitch !== sw) return;
        const t = (now - sw.startTime) / 1000;
        const u = eng.u;

        if (t >= END) {
          endSwitch(sw, true);
          return;
        }

        const f = smootherstep((t - F0) / (F1 - F0));
        const fromEl = slideRefs.current[from];
        const toEl = slideRefs.current[to];

        if (toEl) {
          toEl.style.opacity = String(Math.max(f, 0.001));
        }

        if (f >= 0.5 && !sw.navSwitched) {
          sw.navSwitched = true;
          applyNavTheme(heroRef.current, to);
          setActiveDash(to);
        }

        if (f >= 1) {
          if (fromEl) fromEl.style.visibility = 'hidden';
        } else {
          const tPow = K * Math.pow(t, P);
          const outArtX = d * -tPow + carry * IN_ART;
          const outCopyX = d * -tPow * OLD_COPY + carry;
          const outArtSpeed = t > 0 ? K * P * Math.pow(t, P - 1) : 0;
          const outCopySpeed = outArtSpeed * OLD_COPY;

          applyPlateStreak(
            mvRefs.current[from],
            outPlateGhosts,
            outArtX,
            outArtSpeed,
            u
          );
          applyCopyStreak(
            copyRefs.current[from],
            outCopyGhosts,
            outCopyX,
            outCopySpeed,
            u,
            0
          );
        }

        const rawIx = A * Math.exp(-(t - T0) / TAU);
        const capped = rawIx >= CAP;
        const ix = capped ? CAP : rawIx;
        const inCopySpeed = capped ? 0 : ix / TAU;
        const inArtSpeed = IN_ART * inCopySpeed;

        const inCopyX = d * ix;
        const inArtX = d * ix * IN_ART;
        sw.lastDIx = inCopyX;

        applyPlateStreak(
          mvRefs.current[to],
          inPlateGhosts,
          inArtX,
          inArtSpeed,
          u
        );
        applyCopyStreak(
          copyRefs.current[to],
          inCopyGhosts,
          inCopyX,
          inCopySpeed,
          u,
          inCopyX
        );

        sw.rafId = requestAnimationFrame(step);
      };

      sw.rafId = requestAnimationFrame(step);
    },
    [createCopyGhosts, createPlateGhosts, endSwitch, playClip, stopClip]
  );

  // Autoplay timer
  const resetAutoplay = useCallback(() => {
    const eng = engineRef.current;
    window.clearTimeout(eng.autoplayTimer);
    if (
      eng.reducedMotion ||
      document.hidden ||
      drawerRef.current ||
      !heroVisibleRef.current
    )
      return;

    eng.autoplayTimer = window.setTimeout(() => {
      if (
        !document.hidden &&
        !drawerRef.current &&
        !eng.reducedMotion &&
        heroVisibleRef.current
      ) {
        go(eng.cur + 1, 1);
        resetAutoplay();
      }
    }, AUTOPLAY_MS);
  }, [go]);

  const manualGo = useCallback(
    (targetIdx: number, direction?: 1 | -1) => {
      go(targetIdx, direction);
      resetAutoplay();
    },
    [go, resetAutoplay]
  );

  // Step-gated navigation (wheel, touch, keys) — stops at first/last slide (no wrap)
  const requestStep = useCallback(
    (dir: 1 | -1) => {
      const eng = engineRef.current;
      const now = performance.now();

      const executeStep = (stepDir: 1 | -1) => {
        const nextIdx = eng.cur + stepDir;
        if (nextIdx < 0 || nextIdx >= SLIDES.length) return;
        eng.lastStepTime = performance.now();
        go(nextIdx, stepDir);
        resetAutoplay();
      };

      const elapsed = now - eng.lastStepTime;
      if (elapsed >= STEP_COOLDOWN_MS) {
        eng.queuedStep = null;
        window.clearTimeout(eng.queueTimer);
        executeStep(dir);
      } else {
        eng.queuedStep = { dir, ts: now };
        window.clearTimeout(eng.queueTimer);
        eng.queueTimer = window.setTimeout(() => {
          const q = eng.queuedStep;
          eng.queuedStep = null;
          if (!q) return;
          if (performance.now() - q.ts < QUEUE_MAX_AGE_MS) {
            executeStep(q.dir);
          }
        }, STEP_COOLDOWN_MS - elapsed);
      }
    },
    [go, resetAutoplay]
  );

  // Shop Now: 3D-tilted flying can into cart pill with dynamic shadow + ripple
  const flyToCart = useCallback(
    (slideIdx: number) => {
      resetAutoplay();
      const eng = engineRef.current;
      const slide = SLIDES[slideIdx];
      const plateImg = plateImgRefs.current[slideIdx];
      const cartEl = cartRef.current;

      if (eng.reducedMotion || !plateImg || !cartEl) {
        bumpCartState(slide.id, false);
        return;
      }

      const rect = plateImg.getBoundingClientRect();
      const cartRect = cartEl.getBoundingClientRect();
      if (
        rect.width <= 0 ||
        cartRect.height <= 0 ||
        rect.bottom < 0 ||
        rect.top > window.innerHeight
      ) {
        bumpCartState(slide.id, true);
        return;
      }

      const canW = CAN_BOX.w * rect.width;
      const canH = CAN_BOX.h * rect.height;
      const startLeft = rect.left + CAN_BOX.x * rect.width;
      const startTop = rect.top + CAN_BOX.y * rect.height;

      const sx = startLeft + canW / 2;
      const sy = startTop + canH / 2;
      const ex = cartRect.left + cartRect.width / 2;
      const ey = cartRect.top + 0.55 * cartRect.height;

      const cx = sx + 0.8 * (ex - sx);
      const cy = Math.max(6, ey - 80);
      const endScale = (0.95 * cartRect.height) / canH;
      const rotSign = ex >= sx ? 1 : -1;

      const fly = document.createElement('div');
      fly.className = 'fly';
      fly.setAttribute('aria-hidden', 'true');
      fly.style.width = `${canW}px`;
      fly.style.height = `${canH}px`;
      fly.style.backgroundImage = `url("${plateImg.currentSrc || plateImg.src}")`;
      fly.style.backgroundSize = `${rect.width}px ${rect.height}px`;
      fly.style.backgroundPosition = `${-CAN_BOX.x * rect.width}px ${-CAN_BOX.y * rect.height}px`;
      fly.style.transform = `translate3d(${startLeft}px, ${startTop}px, 0)`;
      document.body.appendChild(fly);
      eng.flyEls.add(fly);

      const start = performance.now();

      const tick = (now: number) => {
        const p = clamp((now - start) / FLIGHT_MS, 0, 1);
        const t =
          p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

        const mt = 1 - t;
        const x = mt * mt * sx + 2 * mt * t * cx + t * t * ex;
        const y = mt * mt * sy + 2 * mt * t * cy + t * t * ey;

        const lift =
          p < 0.14
            ? 1 + 0.06 * Math.sin((p / 0.14) * (Math.PI / 2))
            : 1.06;
        const scale = lift * (1 + (endScale - 1) * Math.pow(t, 0.6));
        const arcSine = Math.sin(Math.PI * t);
        const rotZ = 14 * arcSine * rotSign;
        const rotY = 18 * arcSine * rotSign;
        const opacity = p > 0.9 ? 1 - (p - 0.9) / 0.1 : 1;
        const shadowY = 14 * (1 - t * 0.75);
        const shadowBlur = 18 * (1 - t * 0.7);

        fly.style.transform = `translate3d(${x - canW / 2}px, ${y - canH / 2}px, 0) perspective(900px) rotateY(${rotY}deg) rotate(${rotZ}deg) scale(${scale})`;
        fly.style.filter = `drop-shadow(0 ${shadowY.toFixed(1)}px ${shadowBlur.toFixed(1)}px rgba(0,0,0,0.3))`;
        fly.style.opacity = String(opacity);

        if (p < 1) {
          const raf = requestAnimationFrame(tick);
          eng.flightRafs.add(raf);
        } else {
          fly.remove();
          eng.flyEls.delete(fly);
          bumpCartState(slide.id, true);
        }
      };

      const raf = requestAnimationFrame(tick);
      eng.flightRafs.add(raf);
    },
    [bumpCartState, resetAutoplay]
  );

  const openDrawer = useCallback((kind: DrawerKind) => {
    window.clearTimeout(engineRef.current.autoplayTimer);
    setDrawer(kind);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawer(null);
  }, []);

  useEffect(() => {
    if (!drawer) {
      resetAutoplay();
    } else {
      window.clearTimeout(engineRef.current.autoplayTimer);
    }
  }, [drawer, resetAutoplay]);

  // Initial setup: fit, fonts, image decode, reduced-motion, inputs, visibility
  useEffect(() => {
    const eng = engineRef.current;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    eng.reducedMotion = motionQuery.matches;

    const onMotionChange = () => {
      eng.reducedMotion = motionQuery.matches;
      if (eng.reducedMotion) {
        window.clearTimeout(eng.autoplayTimer);
        stopClip(eng.cur);
      } else {
        playClip(eng.cur);
        resetAutoplay();
      }
    };
    motionQuery.addEventListener('change', onMotionChange);

    applyNavTheme(heroRef.current, eng.cur);
    fit();
    const onResize = () => fit();
    window.addEventListener('resize', onResize);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => fit());
    }

    // Wait for all 3 plate images to decode before starting slide 1 clip
    const decodePlates = async () => {
      const plates = plateImgRefs.current.filter(
        (img): img is HTMLImageElement => Boolean(img)
      );
      await Promise.allSettled(plates.map((img) => img.decode()));
      if (!eng.reducedMotion && !document.hidden && eng.cur === 0) {
        playClip(0);
      }
      resetAutoplay();
    };
    decodePlates();

    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(eng.autoplayTimer);
        const curVideo = videoRefs.current[eng.cur];
        if (curVideo && !curVideo.paused) {
          curVideo.pause();
        }
      } else {
        const curVideo = videoRefs.current[eng.cur];
        const curVid = vidRefs.current[eng.cur];
        if (
          !eng.reducedMotion &&
          curVid?.classList.contains('on') &&
          curVideo &&
          curVideo.paused &&
          !curVideo.ended &&
          curVideo.currentTime < VIDEO_HOLD_S
        ) {
          curVideo.play().catch(() => {});
        }
        resetAutoplay();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Wheel input
    const hero = heroRef.current;
    // Only horizontal wheel / trackpad swipes change slides; vertical
    // scrolling is left to the browser so the page can scroll past the hero.
    const onWheel = (e: WheelEvent) => {
      if (drawerRef.current) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();

      let raw = e.deltaX;
      if (e.deltaMode === 1) raw *= 40;
      else if (e.deltaMode === 2) raw *= window.innerHeight;

      const a = Math.abs(raw);
      if (a < 1) return;

      const dir: 1 | -1 = raw > 0 ? 1 : -1;
      const now = performance.now();
      const inStepWindow = now - eng.lastStepTime < STEP_COOLDOWN_MS;
      const gap = now - eng.lastWheelTime;

      if (
        gap > (inStepWindow ? 400 : 180) ||
        (eng.lastWheelDir !== 0 && dir !== eng.lastWheelDir)
      ) {
        eng.wheelDeltas = [];
        eng.wheelArmed = true;
      }

      const prev =
        eng.wheelDeltas.length > 0
          ? eng.wheelDeltas[eng.wheelDeltas.length - 1]
          : 0;

      if (eng.wheelDeltas.length > 0 && a < prev * 0.97) {
        eng.wheelArmed = true;
      }

      const last4 = eng.wheelDeltas.slice(-4);
      const avg4 =
        last4.length > 0
          ? last4.reduce((s, v) => s + v, 0) / last4.length
          : 0;
      const avgAll =
        eng.wheelDeltas.length > 0
          ? eng.wheelDeltas.reduce((s, v) => s + v, 0) / eng.wheelDeltas.length
          : 0;

      if (
        eng.wheelArmed &&
        (eng.wheelDeltas.length === 0 || (a > avg4 * 1.35 + 2 && a > prev * 1.1))
      ) {
        requestStep(dir);
        eng.wheelArmed = false;
      } else if (
        eng.wheelDeltas.length >= 2 &&
        a >= avgAll * 0.98 &&
        a >= 8 &&
        now - eng.lastStepTime >= STEP_COOLDOWN_MS
      ) {
        requestStep(dir);
        eng.wheelArmed = false;
      }

      eng.wheelDeltas.push(a);
      if (eng.wheelDeltas.length > 8) eng.wheelDeltas.shift();
      eng.lastWheelTime = now;
      eng.lastWheelDir = dir;
    };

    // Touch input
    const onTouchStart = (e: TouchEvent) => {
      if (drawerRef.current || e.touches.length === 0) return;
      eng.touchStartX = e.touches[0].clientX;
      eng.touchStartY = e.touches[0].clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (drawerRef.current || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - eng.touchStartX;
      const dy = e.changedTouches[0].clientY - eng.touchStartY;
      // Horizontal swipes change slides; vertical swipes scroll the page.
      if (Math.abs(dx) <= 40 || Math.abs(dx) < Math.abs(dy)) return;
      requestStep(dx < 0 ? 1 : -1);
    };

    // Keyboard input
    // Left/right arrows change slides while the hero is on screen;
    // up/down/space/page keys keep their native page-scroll behaviour.
    const onKeyDown = (e: KeyboardEvent) => {
      if (drawerRef.current || !heroVisibleRef.current) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        requestStep(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        requestStep(-1);
      }
    };

    hero?.addEventListener('wheel', onWheel, { passive: false });
    hero?.addEventListener('touchstart', onTouchStart, { passive: true });
    hero?.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      motionQuery.removeEventListener('change', onMotionChange);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      hero?.removeEventListener('wheel', onWheel);
      hero?.removeEventListener('touchstart', onTouchStart);
      hero?.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(eng.autoplayTimer);
      window.clearTimeout(eng.queueTimer);
      if (eng.activeSwitch) {
        cancelAnimationFrame(eng.activeSwitch.rafId);
      }
      eng.flightRafs.forEach((id) => cancelAnimationFrame(id));
      eng.flyEls.forEach((el) => el.remove());
    };
  }, [fit, playClip, requestStep, resetAutoplay, stopClip]);

  // Scroll-linked hero effects: solid nav after the hero, hero parallax/fade,
  // and pausing autoplay while the hero is off screen.
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = hero.offsetHeight || window.innerHeight;
      const y = window.scrollY;
      const p = clamp(y / h, 0, 1);
      hero.style.setProperty('--heroP', p.toFixed(4));
      setNavMode(y > h - 90 ? 'light' : y > 40 ? 'dark' : 'top');
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    const io = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.intersectionRatio > 0.35;
        if (visible === heroVisibleRef.current) return;
        heroVisibleRef.current = visible;
        const eng = engineRef.current;
        if (visible) {
          resetAutoplay();
        } else {
          window.clearTimeout(eng.autoplayTimer);
        }
      },
      { threshold: [0, 0.35, 0.6, 1] }
    );
    io.observe(hero);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [resetAutoplay]);

  // Inertia smooth scrolling for the whole page (skipped for reduced motion)
  const lenisRef = useRef<Lenis | null>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true });
    lenisRef.current = lenis;
    setLenis(lenis);
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      lenisRef.current = null;
      setLenis(null);
    };
  }, []);

  // Lock page scroll while a drawer is open
  useEffect(() => {
    document.body.classList.toggle('drawer-open', Boolean(drawer));
    if (drawer) lenisRef.current?.stop();
    else lenisRef.current?.start();
  }, [drawer]);

  const scrollToSection = useCallback((id: string) => {
    setDrawer(null);
    const lenis = lenisRef.current;
    const target = id === 'home' ? 0 : document.getElementById(id);
    if (target === null) return;
    if (lenis) {
      lenis.start();
      lenis.scrollTo(target, { offset: id === 'home' ? 0 : -40, duration: 1.6 });
    } else if (target === 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleUpdateCart = useCallback((slideId: string, delta: number) => {
    setCart((prev) => {
      const nextCount = (prev[slideId] || 0) + delta;
      if (nextCount <= 0) {
        const copy = { ...prev };
        delete copy[slideId];
        return copy;
      }
      return { ...prev, [slideId]: nextCount };
    });
  }, []);

  const handleClearCart = useCallback(() => {
    setCart({});
  }, []);

  return (
    <MotionConfig reducedMotion="user">
    <ScrollProgress />
    <main className="hero" ref={heroRef} aria-label="Nocturne Cold Brew showcase">
      {SLIDES.map((slide, i) => {
        const slideVars = {
          '--stage': slide.stage,
          '--ink': slide.ink,
          '--muted': slide.muted,
          '--pill': slide.pillColor,
          '--fill': slide.fill,
          '--fillInk': slide.fillInk,
          '--line': slide.line,
          '--lineInk': slide.lineInk,
          '--img': `url("${slide.plateUrl}")`,
          '--glow': slide.glow,
          ...(slide.frameY ? { '--fy': String(parseFloat(slide.frameY) / 100) } : {}),
        } as CSSProperties;

        return (
          <section
            key={slide.id}
            ref={(el) => {
              slideRefs.current[i] = el;
            }}
            className={i === 0 ? 'slide is-on' : 'slide'}
            style={slideVars}
            aria-label={slide.name}
          >
            <canvas
              className="ambient"
              aria-hidden="true"
              width={96}
              height={54}
              ref={(el) => {
                ambientRefs.current[i] = el;
              }}
            />
            <div
              className="art"
              ref={(el) => {
                artRefs.current[i] = el;
              }}
            >
              <div
                className="mv"
                ref={(el) => {
                  mvRefs.current[i] = el;
                }}
              >
                <img
                  ref={(el) => {
                    plateImgRefs.current[i] = el;
                  }}
                  src={slide.plateUrl}
                  alt={slide.alt}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.opacity = '0';
                  }}
                />
                <i className="mir l" aria-hidden="true" />
                <i className="mir r" aria-hidden="true" />
                <div
                  className="vid"
                  ref={(el) => {
                    vidRefs.current[i] = el;
                  }}
                  style={
                    {
                      '--vy': slide.vy,
                      '--vs': slide.vs,
                    } as CSSProperties
                  }
                >
                  <img
                    ref={(el) => {
                      preImgRefs.current[i] = el;
                    }}
                    className="pre"
                    src={slide.beforeUrl}
                    onLoad={(e) => {
                      const c = ambientRefs.current[i];
                      c?.getContext('2d')?.drawImage(e.currentTarget, 0, 0, c.width, c.height);
                    }}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.opacity = '0';
                    }}
                  />
                  <video
                    ref={(el) => {
                      videoRefs.current[i] = el;
                    }}
                    src={slide.videoUrl}
                    muted
                    playsInline
                    disablePictureInPicture
                    crossOrigin="anonymous"
                    preload="auto"
                  />
                </div>
                <i className="seam" aria-hidden="true" />
              </div>
            </div>

            <div
              className="copy"
              ref={(el) => {
                copyRefs.current[i] = el;
              }}
            >
              <span className="pill">{slide.pill}</span>
              {i === 0 ? (
                <h1 className="ttl">
                  <span>{slide.headline[0]}</span>
                  <span>{slide.headline[1]}</span>
                </h1>
              ) : (
                <h2 className="ttl">
                  <span>{slide.headline[0]}</span>
                  <span>{slide.headline[1]}</span>
                </h2>
              )}
              <p className="desc">
                <span>{slide.body[0]}</span> <span>{slide.body[1]}</span>
              </p>
              <div className="btns">
                <a
                  href="#shop"
                  className="btn fill"
                  onClick={(e) => {
                    e.preventDefault();
                    flyToCart(i);
                  }}
                >
                  Shop Now
                </a>
                <a
                  href="#learn-more"
                  className="btn line"
                  onClick={(e) => {
                    e.preventDefault();
                    openDrawer({ type: 'details', slideIndex: i });
                  }}
                >
                  Learn More
                </a>
              </div>
            </div>
          </section>
        );
      })}

      <div className="hero-fade" aria-hidden="true" />

      <header className={navMode === 'top' ? 'nav' : `nav solid ${navMode}`}>
        <a
          href="#home"
          className="logo"
          onClick={(e) => {
            e.preventDefault();
            scrollToSection('home');
            if (engineRef.current.cur !== 0) {
              manualGo(0, -1);
            }
          }}
        >
          <img src={logo} alt="Bluetokaicoffee" />
        </a>

        <nav className="links" aria-label="Primary">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('home');
              if (engineRef.current.cur !== 0) {
                manualGo(0, -1);
              }
            }}
          >
            Home
          </a>
          <a
            href="#shop"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('shop');
            }}
          >
            Shop
          </a>
          <a
            href="#our-story"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('our-story');
            }}
          >
            Our Story
          </a>
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('contact');
            }}
          >
            Contact Us
          </a>
          <a
            href="#journal"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('journal');
            }}
          >
            Journal
          </a>
        </nav>

        <button
          type="button"
          className="search"
          aria-label="Search blends"
          onClick={() => openDrawer('search')}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="10.5" cy="10.5" r="7" />
            <line x1="16" y1="16" x2="21.5" y2="21.5" />
          </svg>
        </button>

        <a
          href="#cart"
          ref={cartRef}
          className="cart"
          aria-label={
            cartTotal > 0
              ? `Cart, ${cartTotal} ${cartTotal === 1 ? 'item' : 'items'}`
              : 'Cart'
          }
          onClick={(e) => {
            e.preventDefault();
            openDrawer('cart');
          }}
        >
          Cart
          {cartTotal > 0 && (
            <span ref={badgeRef} className="badge">
              {cartTotal}
            </span>
          )}
        </a>
      </header>

      <button
        type="button"
        id="prev"
        className="arrow"
        aria-label="Previous slide"
        onClick={() =>
          manualGo((engineRef.current.cur + SLIDES.length - 1) % SLIDES.length, -1)
        }
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="#0b0f18"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <button
        type="button"
        id="next"
        className="arrow"
        aria-label="Next slide"
        onClick={() =>
          manualGo((engineRef.current.cur + 1) % SLIDES.length, 1)
        }
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="#0b0f18"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>

      <div id="dashes" role="tablist" aria-label="Slide selector">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={activeDash === i}
            aria-label={slide.name}
            className={activeDash === i ? 'dash on' : 'dash'}
            onClick={() => {
              const cur = engineRef.current.cur;
              if (i !== cur) {
                manualGo(i, i < cur ? -1 : 1);
              }
            }}
          />
        ))}
      </div>

    </main>

    <HomeSections
      onAddToCart={(idx) => bumpCartState(SLIDES[idx].id, true)}
      onLearnMore={(idx) => openDrawer({ type: 'details', slideIndex: idx })}
      onNav={scrollToSection}
    />

      <NocturneDrawers
        drawer={drawer}
        onClose={closeDrawer}
        cart={cart}
        onUpdateCart={handleUpdateCart}
        onClearCart={handleClearCart}
        onSelectSlide={(idx) => {
          const cur = engineRef.current.cur;
          if (idx !== cur) {
            manualGo(idx, idx < cur ? -1 : 1);
          }
        }}
        onShopSlide={(idx) => {
          flyToCart(idx);
        }}
      />
    </MotionConfig>
  );
}
