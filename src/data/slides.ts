import coldVideo1 from '../assets/video/Cold_1.mp4'; // Night Brew (deep navy)
import coldVideo2 from '../assets/video/Cold_2.mp4'; // Cold Cream (pale blue-grey)
import coldVideo3 from '../assets/video/Cold_3.mp4'; // Caramel Dusk (warm brown)
import nightPlate from '../assets/images/hero-night-brew-plate.jpg';
import nightFirst from '../assets/images/hero-night-brew-first.jpg';
import creamPlate from '../assets/images/hero-cold-cream-plate.jpg';
import creamFirst from '../assets/images/hero-cold-cream-first.jpg';
import caramelPlate from '../assets/images/hero-caramel-dusk-plate.jpg';
import caramelFirst from '../assets/images/hero-caramel-dusk-first.jpg';

export interface SlideSpec {
  id: string;
  name: string;
  pill: string;
  headline: [string, string];
  body: [string, string];
  alt: string;
  /** Slide background; matches the floor colour at the bottom of the video */
  stage: string;
  ink: string;
  muted: string;
  pillColor: string;
  fill: string;
  fillInk: string;
  line: string;
  lineInk: string;
  navInk: string;
  /** Cart pill colours in the nav while this slide is active */
  navFill: string;
  navFillInk: string;
  /** Soft glow behind the product, taken from the video's backdrop light */
  glow: string;
  vy: string;
  vs: string;
  /** Optional per-slide vertical offset of the video layer (default 7.5%) */
  frameY?: string;
  /** Still (first video frame, extended to 16:10) shown under/around the video */
  plateUrl: string;
  /** First video frame, shown until the video starts playing */
  beforeUrl: string;
  videoUrl: string;
  price: number;
  volume: string;
  caffeine: string;
  roast: string;
  notes: string[];
  story: string;
}

export const SLIDES: SlideSpec[] = [
  {
    id: 'night-brew',
    name: 'Night Brew',
    pill: 'SLOW STEEPED',
    headline: ['Night', 'Brew'],
    body: [
      'Bold, smooth cold brew coffee, crafted for late hours.',
      'Less acidity. More flavour.',
    ],
    alt: 'Blue Tokai Night Brew can beside an iced coffee glass with ice and coffee beans',
    stage: '#04060f',
    ink: '#e8eef8',
    muted: '#a9b8cf',
    pillColor: '#8fb8ef',
    fill: '#dce9f9',
    fillInk: '#06101f',
    line: '#8fb8ef',
    lineInk: '#ffffff',
    navInk: '#ffffff',
    navFill: '#dce9f9',
    navFillInk: '#06101f',
    glow: 'rgba(40, 80, 170, 0.45)',
    vy: '0%',
    vs: '1',
    plateUrl: nightPlate,
    beforeUrl: nightFirst,
    videoUrl: coldVideo1,
    price: 4.5,
    volume: '250 ml · Single Origin',
    caffeine: '185 mg',
    roast: 'Dark Cocoa Roast',
    notes: ['72% Dark Chocolate', 'Toasted Walnut', 'Molasses'],
    story:
      'Cold-extracted for twenty-two hours in small stainless batches using washed Colombian and Ethiopian beans, yielding zero bitterness and a dense cacao finish.',
  },
  {
    id: 'caramel-dusk',
    name: 'Caramel Dusk',
    pill: 'SALTED CARAMEL',
    headline: ['Caramel', 'Dusk'],
    body: [
      'Golden caramel folded into dark, velvety cold brew.',
      'Rich, smooth and mellow.',
    ],
    alt: 'Blue Tokai Caramel Dusk can beside an iced coffee with caramel pieces and coffee beans',
    stage: '#0c0402',
    ink: '#f7e8d7',
    muted: '#d9bfa2',
    pillColor: '#e8a95e',
    fill: '#e39b4f',
    fillInk: '#1a0c03',
    line: '#e8a95e',
    lineInk: '#fff3e6',
    navInk: '#fff3e6',
    navFill: '#e39b4f',
    navFillInk: '#1a0c03',
    glow: 'rgba(200, 110, 30, 0.4)',
    vy: '0%',
    vs: '1',
    plateUrl: caramelPlate,
    beforeUrl: caramelFirst,
    videoUrl: coldVideo3,
    price: 4.75,
    volume: '250 ml · Burnt Sugar & Sea Salt',
    caffeine: '155 mg',
    roast: 'Velvet Amber Roast',
    notes: ['Copper Kettle Caramel', 'Flaky Sea Salt', 'Toasted Almond'],
    story:
      'Small-kettle burnt sugar caramel balanced with Atlantic sea salt and a rich, low-acid dark roast steeped overnight at 4°C.',
  },
  {
    id: 'cold-cream',
    name: 'Cold Cream',
    pill: 'SWEET CREAM',
    headline: ['Cold', 'Cream'],
    body: [
      'Silky vanilla cream swirled into our slow cold brew.',
      'Soft, sweet and chilled.',
    ],
    alt: 'Blue Tokai Cold Cream can beside an iced coffee with a sweet cream swirl, ice and vanilla pods',
    stage: '#bec7d2',
    ink: '#111824',
    muted: '#3d4858',
    pillColor: '#6b4a2e',
    fill: '#18202d',
    fillInk: '#f2f5f9',
    line: '#18202d',
    lineInk: '#18202d',
    navInk: '#111824',
    navFill: '#18202d',
    navFillInk: '#f2f5f9',
    glow: 'rgba(255, 255, 255, 0.55)',
    // this video sits a little lower in frame, so lift it to clear the headline
    frameY: '7%',
    vy: '0%',
    vs: '1',
    plateUrl: creamPlate,
    beforeUrl: creamFirst,
    videoUrl: coldVideo2,
    price: 4.75,
    volume: '250 ml · Madagascar Vanilla',
    caffeine: '140 mg',
    roast: 'Medium Espresso Roast',
    notes: ['Madagascar Vanilla Pod', 'Sweet Meadow Cream', 'Roasted Hazelnut'],
    story:
      'Whole vanilla bean infusion folded into chilled sweet cream and layered over our flagship slow-steeped concentrate for a velvet pour straight from the can.',
  },
];
