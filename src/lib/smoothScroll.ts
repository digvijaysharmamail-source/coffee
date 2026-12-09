import type Lenis from 'lenis';

// Shared handle to the page's Lenis instance so any component can
// smooth-scroll to a position (falls back to native scrolling).
let instance: Lenis | null = null;

export const setLenis = (l: Lenis | null) => {
  instance = l;
};

export const smoothScrollTo = (top: number) => {
  if (instance) instance.scrollTo(top, { duration: 1.2 });
  else window.scrollTo({ top, behavior: 'smooth' });
};
