import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type React from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll, 
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
  type Variants,
} from 'motion/react';
import {
  ArrowUpRight,
  Clock,
  Coffee,
  Droplets,
  Flame,
  Gift,
  Snowflake,
  Sprout,
  Store,
  Timer,
} from 'lucide-react';
import { SLIDES } from '../data/slides';
import { smoothScrollTo } from '../lib/smoothScroll';
import logo from '../assets/images/logo.png';
import coldBrewImg from '../assets/images/blue-tokai-cold-brew.png';
import coldCreamImg from '../assets/images/blue-tokai-cold-cream.png';
import caramelDuskImg from '../assets/images/blue-tokai-caramel-dusk.png';
import aboutImg from '../assets/images/about-night-brew.jpg';
import brewVideo from '../assets/video/blue-coffee-drink.mp4';

const PRODUCT_IMAGES: Record<string, string> = {
  'night-brew': coldBrewImg,
  'cold-cream': coldCreamImg,
  'caramel-dusk': caramelDuskImg,
};

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/* ------------------------------------------------------------------ */
/* Reveal primitives                                                  */
/* ------------------------------------------------------------------ */

const revealVariants: Variants = {
  hidden: { opacity: 0, y: 48, filter: 'blur(6px)' },
  shown: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.95, ease: EASE_OUT, delay },
  }),
};

function Reveal({
  children,
  delay = 0,
  className,
  as = 'div',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: 'div' | 'p' | 'li' | 'article';
}) {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      variants={revealVariants}
      custom={delay}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.25 }}
    >
      {children}
    </Tag>
  );
}

/** Headline whose lines slide up from behind a mask, one after another. */
function MaskHeading({
  lines,
  className,
  as = 'h2',
  delay = 0,
}: {
  lines: string[];
  className?: string;
  as?: 'h2' | 'h3';
  delay?: number;
}) {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.5 }}
    >
      {lines.map((line, i) => (
        <span key={line} className="mask-line">
          {line.split(' ').map((word, w) => (
            <span key={w} className="mask-word">
              <motion.span
                className="mask-line-inner"
                variants={{
                  hidden: { y: '115%', rotate: 4, opacity: 0 },
                  shown: {
                    y: '0%',
                    rotate: 0,
                    opacity: 1,
                    transition: {
                      duration: 1.2,
                      ease: EASE_OUT,
                      delay: delay + i * 0.14 + w * 0.06,
                    },
                  },
                }}
              >
                {word}
              </motion.span>
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <Reveal>
      <span className="eyebrow">{children}</span>
    </Reveal>
  );
}

/** Number that counts up from zero the first time it scrolls into view. */
function CountUp({ to, suffix = '' }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.8 });

  useEffect(() => {
    const el = ref.current;
    if (!el || !inView) return;
    const controls = animate(0, to, {
      duration: 1.6,
      ease: EASE_OUT,
      onUpdate: (v) => {
        el.textContent = `${Math.round(v)}${suffix}`;
      },
    });
    return () => controls.stop();
  }, [inView, to, suffix]);

  return <span ref={ref}>{`0${suffix}`}</span>;
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}

/** One word whose ink fills in as the scroll passes its slice of the range. */
function ScrubWord({
  word,
  progress,
  range,
}: {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  const y = useTransform(progress, range, [6, 0]);
  return (
    <span className="scrub-word">
      <motion.span style={{ opacity, y, display: 'inline-block' }}>{word}</motion.span>{' '}
    </span>
  );
}

/** Paragraph that "reads itself": words light up one by one with scroll. */
function ScrollText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 45%'] });
  const words = text.split(' ');
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => {
        const start = i / words.length;
        return (
          <ScrubWord
            key={i}
            word={w}
            progress={scrollYProgress}
            range={[start, Math.min(1, start + 2.5 / words.length)]}
          />
        );
      })}
    </p>
  );
}

/** Magnetic pull towards the cursor for buttons. */
function Magnetic({ children, strength = 0.3 }: { children: ReactNode; strength?: number }) {
  const x = useSpring(0, { stiffness: 220, damping: 16, mass: 0.4 });
  const y = useSpring(0, { stiffness: 220, damping: 16, mass: 0.4 });
  return (
    <motion.span
      className="magnetic"
      style={{ x, y }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}

/* ------------------------------------------------------------------ */
/* Sections                                                           */
/* ------------------------------------------------------------------ */

function AboutSection() {
  const imgWrap = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: imgWrap,
    offset: ['start end', 'end start'],
  });
  const imgY = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);
  const imgScale = useTransform(scrollYProgress, [0, 0.5, 1], [1.12, 1, 1.05]);

  return (
    <section id="our-story" className="home-section about">
      <div className="section-inner about-grid">
        <div className="about-copy">
          <Eyebrow>Our Story</Eyebrow>
          <MaskHeading
            className="section-title about-title"
            lines={['Cold brew,', 'made for the', 'late hours.']}
          />
          <ScrollText
            className="lead"
            text="Nocturne started with a simple late-night rule: cold brew should never taste thin, sharp, or burnt."
          />
          <Reveal delay={0.18} as="p" className="body-copy">
            We steep coarse-ground high-altitude beans in triple-filtered chilled
            water at 4°C for twenty-two hours, pulling out deep chocolate
            aromatics while leaving bitter acids behind.
          </Reveal>
          <Reveal delay={0.26} as="p" className="body-copy">
            Every aluminium can is nitrogen-flushed and chilled immediately after
            canning to lock in fresh-poured crema and aromatics.
          </Reveal>

          <div className="stats">
            {[
              { n: 22, s: 'h', label: 'Cold extraction' },
              { n: 4, s: '°C', label: 'Steep temperature' },
              { n: 3, s: '', label: 'Signature blends' },
            ].map((stat, i) => (
              <Reveal key={stat.label} delay={0.1 + i * 0.1} className="stat">
                <div className="stat-num">
                  <CountUp to={stat.n} suffix={stat.s} />
                </div>
                <div className="stat-label">{stat.label}</div>
              </Reveal>
            ))}
          </div>
        </div>

        <motion.div
          ref={imgWrap}
          className="about-media"
          initial="hidden"
          whileInView="shown"
          viewport={{ once: true, amount: 0.3 }}
        >
          {/* The clip lives on a child: an element clipped to nothing never
              counts as "in view", so the observer watches the wrapper. */}
          <motion.div
            className="about-media-clip"
            variants={{
              hidden: { clipPath: 'inset(100% 0% 0% 0% round 28px)' },
              shown: {
                clipPath: 'inset(0% 0% 0% 0% round 28px)',
                transition: { duration: 1.6, ease: [0.77, 0, 0.18, 1] },
              },
            }}
          >
          <motion.img
            src={aboutImg}
            alt="Blue Tokai Night Brew can beside an iced coffee"
            style={{ y: imgY, scale: imgScale }}
            loading="lazy"
          />
          <motion.div
            className="about-media-tag"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1, ease: EASE_OUT, delay: 0.9 }}
          >
            <span>Small batch</span>
            <strong>Washed Colombian &amp; Ethiopian lots</strong>
          </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

/**
 * Pinned "film" moment: a small rounded window of the brew video grows to
 * fill the screen while two lines of type slide apart around it.
 */
function BrewFilm() {
  const ref = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.6 });

  const inset = useTransform(p, [0, 0.55], [1, 0]);
  const clipPath = useTransform(
    inset,
    // Window starts centred in the space below the fixed nav (shifted ~40px
    // down) and grows to fill the whole screen.
    (v) =>
      `inset(calc(${v * 26}% + ${v * 40}px) ${v * 30}% calc(${v * 26}% - ${v * 40}px) ${
        v * 30
      }% round ${v * 28}px)`
  );
  const videoScale = useTransform(p, [0, 0.6], [1.06, 1]);
  const leftX = useTransform(p, [0, 0.35], ['0vw', '-30vw']);
  const rightX = useTransform(p, [0, 0.35], ['0vw', '30vw']);
  const lineOpacity = useTransform(p, [0.12, 0.3], [1, 0]);
  const captionOpacity = useTransform(p, [0.55, 0.75], [0, 1]);
  const captionY = useTransform(p, [0.55, 0.8], [40, 0]);
  const shade = useTransform(p, [0.5, 0.8], [0, 0.45]);

  // Only play the film while it is on screen.
  const inView = useInView(ref, { amount: 0.1 });
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (inView) v.play().catch(() => {});
    else v.pause();
  }, [inView]);

  return (
    <section ref={ref} className="film" aria-label="Brewed cold, served late">
      <div className="film-sticky">
        <motion.div className="film-line top" style={{ x: leftX, opacity: lineOpacity }}>
          Brewed cold
        </motion.div>
        <motion.div className="film-window" style={{ clipPath }}>
          <motion.video
            ref={videoRef}
            src={brewVideo}
            muted
            loop
            playsInline
            preload="metadata"
            style={{ scale: videoScale }}
          />
          <motion.div className="film-shade" style={{ opacity: shade }} />
          <motion.div className="film-caption" style={{ opacity: captionOpacity, y: captionY }}>
            <span className="eyebrow light">22 hours · 4°C</span>
            <h2>Slow is the whole secret.</h2>
            <p>Every can starts as a full day of patience, cold steeped and never rushed.</p>
          </motion.div>
        </motion.div>
        <motion.div className="film-line bottom" style={{ x: rightX, opacity: lineOpacity }}>
          Served late
        </motion.div>
      </div>
    </section>
  );
}

const wrap = (min: number, max: number, v: number) => {
  const range = max - min;
  return ((((v - min) % range) + range) % range) + min;
};

/**
 * One continuously drifting row. It glides slowly on its own and eases
 * slightly faster (and follows scroll direction) while the page is scrolling,
 * with heavy spring smoothing so speed changes never feel jerky.
 */
function MarqueeRow({
  items,
  baseVelocity,
  outline = false,
}: {
  items: string[];
  baseVelocity: number;
  outline?: boolean;
}) {
  const reduce = useReducedMotion();
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, { damping: 60, stiffness: 140, mass: 1.4 });
  const velocityFactor = useTransform(smoothVelocity, [-2000, 0, 2000], [-1.6, 0, 1.6], {
    clamp: true,
  });
  const direction = useRef(1);
  // Four copies, each a quarter of the row: wrapping at -25% is seamless.
  const x = useTransform(baseX, (v) => `${wrap(-25, 0, v)}%`);

  useAnimationFrame((_, delta) => {
    if (reduce) return;
    const dt = Math.min(delta, 64) / 1000;
    const vf = velocityFactor.get();
    if (vf < -0.02) direction.current = -1;
    else if (vf > 0.02) direction.current = 1;
    const speed = baseVelocity * direction.current * (1 + Math.abs(vf));
    baseX.set(baseX.get() + speed * dt);
  });

  const copy = (k: number) =>
    items.map((n, i) => (
      <span key={`${k}-${i}`}>
        {n}
        <i>✦</i>
      </span>
    ));

  return (
    <div className="marquee-track">
      <motion.div className={outline ? 'marquee-row outline' : 'marquee-row'} style={{ x }}>
        {copy(0)}
        {copy(1)}
        {copy(2)}
        {copy(3)}
      </motion.div>
    </div>
  );
}

function NotesMarquee() {
  const notes = SLIDES.flatMap((s) => s.notes);
  const half = Math.ceil(notes.length / 2);
  return (
    <div className="marquee" aria-hidden="true">
      <MarqueeRow items={notes.slice(0, half)} baseVelocity={-0.3} />
      <MarqueeRow items={notes.slice(half)} baseVelocity={0.3} outline />
    </div>
  );
}

/** Pointer-following soft light inside a card. */
function useSpotlight() {
  return {
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
      e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
    },
  };
}

const STEPS = [
  {
    icon: Sprout,
    kicker: 'Origin',
    title: 'Source',
    line: 'Two washed origins, picked for cocoa depth.',
    text: 'We buy washed high-altitude lots from Colombia and Ethiopia. Washed coffees taste clean and sweet, which is exactly what a long cold steep needs.',
    chips: ['Colombia · Huila', 'Ethiopia · Sidama', 'Washed process'],
    stat: { value: '2', label: 'origins in every can' },
  },
  {
    icon: Flame,
    kicker: 'Roast',
    title: 'Roast',
    line: 'Small batches, taken just past medium.',
    text: 'A slow, gentle roast develops chocolate and caramel sugars without tipping into smoke. Each batch is cupped before it is allowed near a steep tank.',
    chips: ['Small-batch drum', 'Cupped daily', 'Cocoa-forward'],
    stat: { value: '12', label: 'minute roast curve' },
  },
  {
    icon: Droplets,
    kicker: 'Prepare',
    title: 'Grind & Fill',
    line: 'Coarse grounds meet cold, clean water.',
    text: 'A coarse grind keeps extraction slow and even. It goes into stainless tanks with triple-filtered water. No heat touches it at any stage.',
    chips: ['Coarse grind', 'Triple-filtered water', 'Stainless tanks'],
    stat: { value: '0', label: 'heat applied, ever' },
  },
  {
    icon: Timer,
    kicker: 'Steep',
    title: 'Steep 22 Hours',
    line: 'A full day of patience at 4°C.',
    text: 'Time does the work heat usually does. Over twenty-two cold hours the brew pulls out chocolate and caramel aromatics and leaves the sharp, bitter acids behind.',
    chips: ['22 hours', 'Held at 4°C', 'Low acidity'],
    stat: { value: '22h', label: 'cold extraction' },
  },
  {
    icon: Snowflake,
    kicker: 'Finish',
    title: 'Filter & Can',
    line: 'Polished, sealed and chilled straight away.',
    text: 'The brew is filtered twice for a clean, silky body, canned with a nitrogen flush to keep oxygen out, and chilled immediately so every pour tastes freshly drawn.',
    chips: ['Double filtered', 'Nitrogen-flushed', 'Cold-chain shipped'],
    stat: { value: '250', label: 'ml in every can' },
  },
];

const DIAL_R = 150;
const DIAL_C = 2 * Math.PI * DIAL_R;

/** Large circular dial that tracks progress through the five steps. */
function BrewDial({
  progress,
  active,
  onSelect,
}: {
  progress: MotionValue<number>;
  active: number;
  onSelect: (i: number) => void;
}) {
  const dash = useTransform(progress, (v) => DIAL_C * (1 - v));
  const hours = useTransform(progress, (v) => `${String(Math.round(v * 22)).padStart(2, '0')}`);
  const spin = useTransform(progress, [0, 1], [0, 140]);
  const imgScale = useTransform(progress, [0, 0.5, 1], [0.92, 1.04, 0.98]);
  return (
    <div className="dial">
      <motion.div className="dial-glow" style={{ rotate: spin }} aria-hidden="true" />
      <svg className="dial-svg" viewBox="0 0 360 360" aria-hidden="true">
        <defs>
          <linearGradient id="dialGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8a5d28" />
            <stop offset="60%" stopColor="#cf9e61" />
            <stop offset="100%" stopColor="#f3d7ae" />
          </linearGradient>
        </defs>
        {Array.from({ length: 60 }).map((_, i) => {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
          const r1 = 172;
          const r2 = i % 5 === 0 ? 162 : 167;
          return (
            <line
              key={i}
              x1={180 + Math.cos(a) * r1}
              y1={180 + Math.sin(a) * r1}
              x2={180 + Math.cos(a) * r2}
              y2={180 + Math.sin(a) * r2}
              className="dial-tick"
            />
          );
        })}
        <circle cx="180" cy="180" r={DIAL_R} className="dial-track" />
        <motion.circle
          cx="180"
          cy="180"
          r={DIAL_R}
          className="dial-progress"
          style={{ strokeDasharray: DIAL_C, strokeDashoffset: dash }}
          transform="rotate(-90 180 180)"
        />
      </svg>

      {STEPS.map((s, i) => {
        const a = (i / STEPS.length) * Math.PI * 2 - Math.PI / 2;
        const x = 50 + (Math.cos(a) * DIAL_R * 100) / 360;
        const y = 50 + (Math.sin(a) * DIAL_R * 100) / 360;
        const NodeIcon = s.icon;
        return (
          <button
            key={s.title}
            type="button"
            className={i <= active ? 'dial-node on' : 'dial-node'}
            style={{ left: `${x}%`, top: `${y}%` }}
            aria-label={`Go to step ${i + 1}: ${s.title}`}
            onClick={() => onSelect(i)}
          >
            <NodeIcon className="icon-16" strokeWidth={1.8} />
          </button>
        );
      })}

      <div className="dial-core">
        <motion.img src={aboutImg} alt="" aria-hidden="true" style={{ scale: imgScale }} />
        <div className="dial-core-shade" />
        <div className="dial-readout">
          <span className="dial-clock">
            <motion.span>{hours}</motion.span>
            <small>h</small>
          </span>
          <span className="dial-caption">steep clock · 4°C</span>
        </div>
      </div>
    </div>
  );
}

/** Text panel for the active step, with staggered enter/exit. */
function StepStory({ index }: { index: number }) {
  const step = STEPS[index];
  const item = {
    hidden: { opacity: 0, y: 26, filter: 'blur(8px)' },
    shown: { opacity: 1, y: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, y: -18, filter: 'blur(6px)' },
  };
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={index}
        className="story"
        initial="hidden"
        animate="shown"
        exit="exit"
        transition={{ staggerChildren: 0.07 }}
      >
        <motion.div className="story-count" variants={item} transition={{ duration: 0.6, ease: EASE_OUT }}>
          <span className="story-num">0{index + 1}</span>
          <span className="story-total">/ 0{STEPS.length}</span>
          <span className="story-kicker">{step.kicker}</span>
        </motion.div>
        <motion.h3 className="story-title" variants={item} transition={{ duration: 0.7, ease: EASE_OUT }}>
          {step.title}
        </motion.h3>
        <motion.p className="story-line" variants={item} transition={{ duration: 0.7, ease: EASE_OUT }}>
          {step.line}
        </motion.p>
        <motion.p className="story-text" variants={item} transition={{ duration: 0.7, ease: EASE_OUT }}>
          {step.text}
        </motion.p>
        <motion.ul className="story-chips" variants={item} transition={{ duration: 0.7, ease: EASE_OUT }}>
          {step.chips.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </motion.ul>
        <motion.div className="story-stat" variants={item} transition={{ duration: 0.7, ease: EASE_OUT }}>
          <strong>{step.stat.value}</strong>
          <span>{step.stat.label}</span>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function TimelineStep({
  index,
  active,
  progress,
  onSelect,
}: {
  index: number;
  active: number;
  progress: MotionValue<number>;
  onSelect: (i: number) => void;
}) {
  const n = STEPS.length;
  const scaleX = useTransform(progress, [index / n, (index + 1) / n], [0, 1]);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={index === active}
      className={index === active ? 'tl-step on' : index < active ? 'tl-step done' : 'tl-step'}
      onClick={() => onSelect(index)}
    >
      <span className="tl-bar">
        <motion.span className="tl-fill" style={{ scaleX }} />
      </span>
      <span className="tl-label">
        <b>0{index + 1}</b> {STEPS[index].title}
      </span>
    </button>
  );
}

function ProcessSection() {
  const pinned = useMediaQuery('(min-width: 900px) and (prefers-reduced-motion: no-preference)');
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.6 });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const i = Math.min(STEPS.length - 1, Math.max(0, Math.floor(v * STEPS.length * 0.999)));
    setActive((prev) => (prev === i ? prev : i));
  });

  const goTo = (i: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    smoothScrollTo(top + span * ((i + 0.5) / STEPS.length));
  };

  if (!pinned) {
    return (
      <section id="process" className="home-section process">
        <div className="section-inner">
          <div className="section-head">
            <Eyebrow>The Process</Eyebrow>
            <MaskHeading className="section-title" lines={['From bean', 'to can.']} />
          </div>
          <ol className="process-list">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.li
                  key={step.title}
                  className="process-item"
                  initial={{ opacity: 0, y: 50 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.9, ease: EASE_OUT }}
                >
                  <div className="process-item-top">
                    <span className="story-num">0{i + 1}</span>
                    <span className="step-icon">
                      <Icon className="icon-20" strokeWidth={1.6} />
                    </span>
                  </div>
                  <h3 className="story-title">{step.title}</h3>
                  <p className="story-line">{step.line}</p>
                  <p className="story-text">{step.text}</p>
                  <ul className="story-chips">
                    {step.chips.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section
      id="process"
      ref={sectionRef}
      className="process pinned"
      style={{ height: `${STEPS.length * 85 + 100}vh` }}
    >
      <div className="process-sticky">
        <div className="process-bg-word" aria-hidden="true">
          <AnimatePresence mode="popLayout">
            <motion.span
              key={active}
              initial={{ y: '40%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              exit={{ y: '-40%', opacity: 0 }}
              transition={{ duration: 0.9, ease: EASE_OUT }}
            >
              {STEPS[active].kicker}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="section-inner process-stage">
          <div className="process-left">
            <Eyebrow>The Process</Eyebrow>
            <MaskHeading className="section-title process-title" lines={['From bean', 'to can.']} />
            <StepStory index={active} />
          </div>
          <div className="process-right">
            <BrewDial progress={smooth} active={active} onSelect={goTo} />
          </div>
        </div>

        <div className="section-inner">
          <div className="process-timeline" role="tablist" aria-label="Process steps">
            {STEPS.map((s, i) => (
              <TimelineStep
                key={s.title}
                index={i}
                active={active}
                progress={smooth}
                onSelect={goTo}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function ProductCard({
  index,
  style,
  onAddToCart,
  onLearnMore,
}: {
  index: number;
  style: CSSProperties;
  onAddToCart: (idx: number) => void;
  onLearnMore: (idx: number) => void;
}) {
  const slide = SLIDES[index];
  const reduce = useReducedMotion();
  const rx = useSpring(0, { stiffness: 160, damping: 18 });
  const ry = useSpring(0, { stiffness: 160, damping: 18 });
  const imgX = useTransform(ry, [-8, 8], [-14, 14]);
  const tiltY = useTransform(rx, [-8, 8], [14, -14]);
  // Each card's can drifts at its own pace as the section scrolls by.
  const cardRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: cardRef, offset: ['start end', 'end start'] });
  const drift = useTransform(scrollYProgress, [0, 1], [40 + index * 18, -40 - index * 18]);
  const imgY = useTransform(() => tiltY.get() + drift.get());
  const spotlight = useSpotlight();

  return (
    <motion.article
      ref={cardRef}
      className="product"
      style={{ ...style, rotateX: rx, rotateY: ry, transformPerspective: 1100 }}
      initial={{ opacity: 0, y: 110, scale: 0.94, clipPath: 'inset(14% 0% 0% 0% round 30px)' }}
      whileInView={{ opacity: 1, y: 0, scale: 1, clipPath: 'inset(0% 0% 0% 0% round 30px)' }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 1.25, ease: EASE_OUT, delay: index * 0.15 }}
      onPointerMove={(e) => {
        spotlight.onPointerMove(e);
        if (reduce || e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        ry.set(px * 12);
        rx.set(-py * 10);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      <div className="product-media">
        <motion.img
          src={PRODUCT_IMAGES[slide.id]}
          alt={slide.alt}
          loading="lazy"
          style={{ x: imgX, y: imgY }}
        />
      </div>
      <div className="product-body">
        <span className="product-pill">{slide.pill}</span>
        <h3>{slide.name}</h3>
        <p>{slide.notes.join(' · ')}</p>
        <div className="product-meta">
          <span>{slide.caffeine} caffeine</span>
          <span>{slide.roast}</span>
        </div>
        <div className="product-actions">
          <span className="product-price">${slide.price.toFixed(2)}</span>
          <Magnetic>
            <button type="button" className="pbtn line" onClick={() => onLearnMore(index)}>
              Details
            </button>
          </Magnetic>
          <Magnetic>
            <button type="button" className="pbtn fill" onClick={() => onAddToCart(index)}>
              Add to cart
            </button>
          </Magnetic>
        </div>
      </div>
    </motion.article>
  );
}

function ShopSection({
  onAddToCart,
  onLearnMore,
}: {
  onAddToCart: (idx: number) => void;
  onLearnMore: (idx: number) => void;
}) {
  return (
    <section id="shop" className="home-section shop">
      <div className="section-inner">
        <div className="section-head split">
          <div>
            <Eyebrow>The Range</Eyebrow>
            <MaskHeading className="section-title" lines={['Three blends,', 'one long night.']} />
          </div>
          <Reveal delay={0.15} as="p" className="body-copy head-aside">
            Each can is 250 ml of slow-steeped cold brew. Pick your mood, keep
            it chilled, and pour over ice.
          </Reveal>
        </div>

        <div className="products">
          {SLIDES.map((slide, i) => {
            const vars = {
              '--stage': slide.stage,
              '--ink': slide.ink,
              '--muted': slide.muted,
              '--pill': slide.pillColor,
            } as CSSProperties;
            return (
              <ProductCard
                key={slide.id}
                index={i}
                style={vars}
                onAddToCart={onAddToCart}
                onLearnMore={onLearnMore}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}

const JOURNAL = [
  {
    date: 'Vol. 04 · Extraction',
    title: 'Why 4°C steep time changes acidity',
    summary:
      'Comparing 14-hour versus 22-hour cold extraction curves across washed Ethiopian and Huila lots.',
  },
  {
    date: 'Vol. 03 · Texture',
    title: 'Marbling sweet cream without emulsifiers',
    summary:
      'How slow-infused Madagascar vanilla cream suspends naturally in dense cold brew concentrate.',
  },
  {
    date: 'Vol. 02 · Pairing',
    title: 'Kettle-caramelised sugar & flaky sea salt',
    summary: 'Balancing amber caramel sweetness with dark roast cocoa notes after midnight.',
  },
];

function JournalSection() {
  return (
    <section id="journal" className="home-section journal">
      <div className="section-inner">
        <div className="section-head">
          <Eyebrow>Late Hour Journal</Eyebrow>
          <MaskHeading className="section-title" lines={['Notes from', 'the roastery.']} />
        </div>
        <div className="journal-list">
          {JOURNAL.map((entry, i) => (
            <motion.a
              key={entry.title}
              href="#journal"
              onClick={(e) => e.preventDefault()}
              className="journal-item"
              initial={{ opacity: 0, x: -40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ duration: 0.9, ease: EASE_OUT, delay: i * 0.1 }}
            >
              <span className="journal-date">{entry.date}</span>
              <span className="journal-title">{entry.title}</span>
              <span className="journal-summary">{entry.summary}</span>
              <ArrowUpRight className="journal-arrow" strokeWidth={1.6} />
            </motion.a>
          ))}
        </div>
      </div>
    </section>
  );
}

const CONTACT_TOPICS = [
  {
    icon: Coffee,
    title: 'Wholesale & cafés',
    text: 'Chilled kegs and cases for cafés, offices and restaurants, with a tasting before you commit.',
  },
  {
    icon: Store,
    title: 'Stockists',
    text: 'Carry Nocturne in your store. We handle cold-chain delivery and shelf-ready displays.',
  },
  {
    icon: Gift,
    title: 'Gifting & events',
    text: 'Custom-packed boxes and pop-up cold brew bars for launches, weddings and late nights.',
  },
];

const FORM_TOPICS = ['Wholesale', 'Stockist', 'Gifting', 'Just saying hi'];

function ContactSection() {
  const [sent, setSent] = useState(false);
  const [topic, setTopic] = useState(FORM_TOPICS[0]);
  return (
    <section id="contact" className="home-section contact">
      <div className="section-inner contact-grid">
        <div>
          <Eyebrow>Contact Us</Eyebrow>
          <MaskHeading className="section-title" lines={['Pull up a', 'chair. Say hi.']} />
          <Reveal delay={0.1} as="p" className="body-copy">
            Stockist enquiries, wholesale chilled kegs, or tasting notes. Drop us
            a line and our roastery concierge will get back to you.
          </Reveal>

          <ul className="contact-topics">
            {CONTACT_TOPICS.map((t, i) => {
              const Icon = t.icon;
              return (
                <motion.li
                  key={t.title}
                  className="contact-topic"
                  initial={{ opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.6 }}
                  transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 + i * 0.1 }}
                >
                  <span className="contact-topic-icon">
                    <Icon className="icon-20" strokeWidth={1.6} />
                  </span>
                  <span>
                    <strong>{t.title}</strong>
                    <span>{t.text}</span>
                  </span>
                </motion.li>
              );
            })}
          </ul>

          <Reveal delay={0.3} className="contact-badge">
            <Clock className="icon-16" strokeWidth={1.8} />
            Replies within one business day, Monday to Saturday
          </Reveal>
        </div>

        <Reveal delay={0.15} className="contact-card">
          {sent ? (
            <div className="contact-sent">
              <span className="eyebrow">Message received</span>
              <p>Thanks! We&rsquo;ll be in touch within one business day.</p>
              <button type="button" className="pbtn line" onClick={() => setSent(false)}>
                Send another
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
            >
              <div className="contact-card-head">
                <h3>Send us a note</h3>
                <p>Tell us a little about what you have in mind.</p>
              </div>
              <div className="form-row">
                <label>
                  <span>Name</span>
                  <input type="text" required placeholder="Your name" autoComplete="name" />
                </label>
                <label>
                  <span>Email</span>
                  <input type="email" required placeholder="you@domain.com" autoComplete="email" />
                </label>
              </div>
              <fieldset className="topic-field">
                <legend>I&rsquo;m writing about</legend>
                <div className="topic-chips">
                  {FORM_TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={t === topic ? 'topic-chip on' : 'topic-chip'}
                      aria-pressed={t === topic}
                      onClick={() => setTopic(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label>
                <span>Message</span>
                <textarea required rows={4} placeholder="Tell us what you are looking for..." />
              </label>
              <Magnetic strength={0.12}>
                <button type="submit" className="pbtn fill wide">
                  Send note
                </button>
              </Magnetic>
              <p className="form-note">We only use your details to reply to this message.</p>
            </form>
          )}
        </Reveal>
      </div>
    </section>
  );
}

function SiteFooter({ onNav }: { onNav: (id: string) => void }) {
  const links = [
    ['our-story', 'Our Story'],
    ['shop', 'Shop'],
    ['journal', 'Journal'],
    ['contact', 'Contact'],
  ] as const;
  return (
    <footer className="site-footer">
      <motion.div
        className="section-inner footer-inner"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 1.2 }}
      >
        <img src={logo} alt="Blue Tokai Coffee" className="footer-logo" />
        <nav aria-label="Footer">
          {links.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                onNav(id);
              }}
            >
              {label}
            </a>
          ))}
        </nav>
        <p>© {new Date().getFullYear()} Blue Tokai Coffee Roasters. Brewed cold, served late.</p>
      </motion.div>
    </footer>
  );
}

export function HomeSections({
  onAddToCart,
  onLearnMore,
  onNav,
}: {
  onAddToCart: (idx: number) => void;
  onLearnMore: (idx: number) => void;
  onNav: (id: string) => void;
}) {
  return (
    <div className="home-sections">
      <AboutSection />
      <BrewFilm />
      <NotesMarquee />
      <ProcessSection />
      <ShopSection onAddToCart={onAddToCart} onLearnMore={onLearnMore} />
      <JournalSection />
      <ContactSection />
      <SiteFooter onNav={onNav} />
    </div>
  );
}

/** Thin gold bar at the top of the viewport that tracks page scroll. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return <motion.div className="scroll-progress" style={{ scaleX }} aria-hidden="true" />;
}
