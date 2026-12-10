import nightVideo from '../assets/video/blue-coffee-drink.mp4'; 


export interface SlideSpec {
  id: string;
  name: string;
  pill: string;
  headline: [string, string];
  body: [string, string];
  alt: string;
  stage: string;
  ink: string;
  muted: string;
  pillColor: string;
  fill: string;
  fillInk: string;
  line: string;
  lineInk: string;
  navInk: string;
  vy: string;
  vs: string;
  plateUrl: string;
  beforeUrl: string;
  videoUrl: string;
  price: number;
  volume: string;
  caffeine: string;
  roast: string;
  notes: string[];
  story: string;
}

const RESULT_BASE =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';

const higgsProxy = (filename: string, width: number) =>
  `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(
    RESULT_BASE + filename
  )}&w=${width}&q=85`;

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
    alt: 'Nocturne Night Brew can beside an iced coffee glass with floating ice and coffee beans',
    stage: '#04070e',
    ink: '#e2e8ef',
    muted: '#c4ccd7',
    pillColor: '#cf9e61',
    fill: '#d0a473',
    fillInk: '#15100a',
    line: '#cf9e61',
    lineInk: '#ffffff',
    navInk: '#ffffff',
    vy: '0.185%',
    vs: '0.9975',
    plateUrl: higgsProxy(
      'hf_20261207_100911_51b2fc42-b0ba-407a-9eeb-28b15bf816d4.png',
      2048
    ),
    beforeUrl: higgsProxy(
      'hf_20261207_170409_496bb6ca-6c0d-4197-951a-e70c7912f5d8.png',
      1920
    ),
    videoUrl: nightVideo,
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
    alt: 'Nocturne Caramel Dusk can beside an iced coffee with caramel drizzle, beans and caramel pieces',
    stage: '#0a0500',
    ink: '#f3e9de',
    muted: '#d2c4b4',
    pillColor: '#d9a86c',
    fill: '#d0a473',
    fillInk: '#15100a',
    line: '#cf9e61',
    lineInk: '#ffffff',
    navInk: '#ffffff',
    vy: '0.37%',
    vs: '0.9975',
    plateUrl: higgsProxy(
      'hf_20261207_100953_8fcb15c8-0bf8-42f4-9af1-5aa97c9dafa4.png',
      2048
    ),
    beforeUrl: higgsProxy(
      'hf_20261207_170414_3c6580f1-b6de-4bd3-8850-3a37d28d9068.png',
      1920
    ),
    videoUrl: `${RESULT_BASE}hf_20261207_171132_e50ba198-be5e-4477-9661-dfc3e41d5d9d.mp4`,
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
    alt: 'Nocturne Cold Cream can beside an iced coffee with a sweet cream swirl, ice and vanilla pods',
    stage: '#c3cdd7',
    ink: '#03050e',
    muted: '#3b4352',
    pillColor: '#8a5d28',
    fill: '#cf9e61',
    fillInk: '#15100a',
    line: '#03050e',
    lineInk: '#03050e',
    navInk: '#03050e',
    vy: '0.185%',
    vs: '0.9975',
    plateUrl: higgsProxy(
      'hf_20261207_100950_60a756f6-7fc8-4ccd-9cbd-0de684c1e8c1.png',
      2048
    ),
    beforeUrl: higgsProxy(
      'hf_20261207_170412_91af67a7-5b84-4fc2-9424-430922c7bcd8.png',
      1920
    ),
    videoUrl: `${RESULT_BASE}hf_20261207_171129_335a7aa6-dc67-4871-bf0c-3f650ed4e3ef.mp4`,
    price: 4.75,
    volume: '250 ml · Madagascar Vanilla',
    caffeine: '140 mg',
    roast: 'Medium Espresso Roast',
    notes: ['Madagascar Vanilla Pod', 'Sweet Meadow Cream', 'Roasted Hazelnut'],
    story:
      'Whole vanilla bean infusion folded into chilled sweet cream and layered over our flagship slow-steeped concentrate for a velvet pour straight from the can.',
  },
];
