// Fixtures live outside the public discovery and payment data paths. All prices are sats.
type Line = [name: string, detail: string, price: number];
export interface Film {
  slug: string;
  title: string;
  city: string;
  creator: { username: string };
  reel: string;
  description: string;
  plan: string;
  release: string;
  lines: Line[];
  raised: number;
  levels: [number, number, number];
  frames: [string, string, string];
}
const films: Film[] = [
  {
    slug: 'luna-exclusive-videos',
    title: 'Luna — Exclusive Video Collection',
    city: 'Los Angeles',
    creator: { username: 'luna_vip' },
    reel: 'luna',
    description: 'A travel diary told through the work behind the camera.',
    plan: 'Follow a sunset from the first camera test to the final cut. I’ll pair each finished shot with a short note about the lens, the light and the take we left out.',
    release:
      'Week 1: camera tests · Week 3: coastal shoot · Week 5: two captioned diaries and a lighting breakdown.',
    lines: [
      ['Studio Session — Vol. 3', 'Two evenings of studio hire, lighting and grip.', 850000],
      ['Travel Diary — Bali', 'Local crew and coastal location permits.', 1100000],
      ['Final edit', 'Colour pass, captions and audio mix.', 550000],
    ],
    raised: 1840000,
    levels: [21000, 50000, 100000],
    frames: [
      'Palm silhouettes above an orange sea',
      'Camera on a studio tripod',
      'Foam tracing the shoreline',
    ],
  },
  {
    slug: 'tideline',
    title: 'Tide Line',
    city: 'Ericeira',
    creator: { username: 'ines_at_sea' },
    reel: 'surf',
    description: 'A water-level surf film about the long wait between good waves.',
    plan: 'Three mornings, one stretch of coast. I’ll shoot from the beach and from the water, then cut the two perspectives together without narration. The final minute belongs entirely to the sound of the break.',
    release:
      'Week 1: tide scout · Week 2: three dawn shoots · Week 4: six-minute film and printable tide journal.',
    lines: [
      ['Water housing', 'Three-day rental with a fitted port.', 360000],
      ['Safety spotter', 'A shore observer for every session.', 270000],
      ['Field sound', 'Wind protection and a stereo mix.', 120000],
    ],
    raised: 465000,
    levels: [5000, 15000, 40000],
    frames: [
      'A surfer riding the shoulder of a wave',
      'Paddling into the swell',
      'White water breaking across the lens',
    ],
  },
  {
    slug: 'paul-first-ep',
    title: 'Paul — First Independent EP',
    city: 'Nashville',
    creator: { username: 'paul_music' },
    reel: 'paul',
    description: 'Four songs recorded in one room, from scratch guitar to the final master.',
    plan: 'I wrote the first song on a borrowed acoustic. Rather than bury the room noise, we’ll keep the intake of breath and the scrape of a chair in the mix. Each track gets a short note about the chord that started it.',
    release:
      'Week 1: demos · Weeks 2–3: recording · Week 6: four lossless tracks, lyric booklet and session notes.',
    lines: [
      ['Tracking room', 'Two days with an engineer.', 500000],
      ['Mix and master', 'Four stereo masters and listening copies.', 350000],
      ['Sleeve artwork', 'Cover illustration and a digital booklet.', 150000],
    ],
    raised: 650000,
    levels: [10000, 25000, 60000],
    frames: [
      'Picking an acoustic guitar',
      'Fingers fretting a blues riff',
      'Guitar neck under blue stage lights',
    ],
  },
  {
    slug: 'earth-to-table',
    title: 'Earth to Table',
    city: 'Kyoto',
    creator: { username: 'nori_clay' },
    reel: 'clay',
    description: 'Twelve tea bowls, one batch of clay and a notebook of glaze experiments.',
    plan: 'I’ll throw twelve bowls from the same clay and vary the rim, foot and glaze. A cutaway of the first bowl will show how much weight to leave in the base. The series includes the failures, not just the pieces that survive.',
    release:
      'Week 1: throwing · Week 3: bisque and glaze tests · Week 5: three lessons and a printable firing log. No physical shipment.',
    lines: [
      ['Stoneware', 'Clay for twelve bowls and practice forms.', 90000],
      ['Test tiles', 'Four glaze batches and safety supplies.', 85000],
      ['Shared kiln', 'Bisque and glaze firing slots.', 225000],
    ],
    raised: 140000,
    levels: [4000, 12000, 30000],
    frames: [
      'Trimming the surface of a clay vessel',
      'Centring clay on the wheel',
      'Pulling the walls of a bowl',
    ],
  },
  {
    slug: 'above-the-tree-line',
    title: 'Above the Tree Line',
    city: 'Innsbruck',
    creator: { username: 'lea_in_the_alps' },
    reel: 'ridge',
    description: 'An alpine field atlas of cloud, rock and the last trees before the summit.',
    plan: 'We’ll return to the same ridge at three elevations. Each field recording will sit beside a photograph and a sketch of the weather moving in. The finished atlas is designed to open offline on the train home.',
    release:
      'Week 2: route study · Week 4: field recording · Week 8: 24-page digital atlas and three soundscapes.',
    lines: [
      ['Mountain guide', 'Two guided field days with a weather reserve.', 720000],
      ['Field kit', 'Recorder hire, batteries and rain protection.', 280000],
      ['Atlas design', 'Map drawing and accessible PDF layout.', 500000],
    ],
    raised: 1140000,
    levels: [8000, 24000, 64000],
    frames: ['Clouds above a snow ridge', 'Rocky alpine peak', 'Forested foothills and distant mountains'],
  },
  {
    slug: 'maria-codes-live',
    title: 'Maria Codes — Live Build Series',
    city: 'São Paulo',
    creator: { username: 'maria_codes' },
    reel: 'maria',
    description: 'A four-part workshop building a keyboard-friendly reading list from zero.',
    plan: 'We’ll start with a plain form and finish with an offline library. I’ll push a checkpoint after every lesson so learners can rejoin even if they miss a week. The last stream is a screen-reader walkthrough.',
    release:
      'Weeks 1–4: one build per week · Week 5: annotated source, recordings and Portuguese transcripts.',
    lines: [
      ['Capture setup', 'Microphone, arm and a second monitor rental.', 430000],
      ['Test devices', 'A month of browser and handset testing.', 320000],
      ['Access review', 'Captions and a keyboard navigation review.', 450000],
    ],
    raised: 320000,
    levels: [6000, 18000, 42000],
    frames: [
      'Laptop beside a cup of coffee',
      'Close view of source code',
      'Workstation with multiple screens',
    ],
  },
  {
    slug: 'first-pour',
    title: 'First Pour',
    city: 'Melbourne',
    creator: { username: 'eli_brews' },
    reel: 'brew',
    description: 'A home coffee lab for anyone with a kettle, a scale and a curious palate.',
    plan: 'We’ll brew the same beans three ways. Each episode changes just one variable: grind, temperature or brew time. Blind tasting notes come before the recipe reveal so viewers can compare their own cups.',
    release:
      'Week 1: roast selection · Week 2: paired tastings · Week 3: three short lessons, recipe cards and a tasting sheet.',
    lines: [
      ['Two roast profiles', 'Three kilograms of traceable beans.', 75000],
      ['Brew bench', 'Filter supplies and burr grinder hire.', 105000],
      ['Recipe cards', 'Overhead filming and printable instructions.', 120000],
    ],
    raised: 243000,
    levels: [3000, 9000, 21000],
    frames: [
      'Milk poured into a cappuccino',
      'Ground coffee falling into a filter',
      'Coffee streaming into a cup',
    ],
  },
  {
    slug: 'medellin-skate-park',
    title: 'Skateboard Park for Medellín Youth',
    city: 'Medellín',
    creator: { username: 'skate_colombia' },
    reel: 'skate',
    description: 'A first practice space for skaters learning to balance, stop and fall safely.',
    plan: 'This pilot covers portable obstacles and supervised sessions, not an entire concrete park. A local coach will mark a beginner lane and a separate line for experienced riders. Every session begins with a helmet check.',
    release:
      'Week 1: site review · Week 4: equipment setup · Weeks 5–12: eight Saturday sessions and a public expense summary.',
    lines: [
      ['Portable ramps', 'Low practice banks and edge guards.', 2000000],
      ['Safety gear', 'Shared helmets, wrist guards and knee pads.', 1200000],
      ['Loaner boards', 'Complete setups in a range of widths.', 800000],
      ['Coaching', 'Eight supervised Saturdays.', 600000],
      ['Transport', 'Equipment pickup and weekend van hire.', 400000],
    ],
    raised: 3250000,
    levels: [5000, 21000, 50000],
    frames: [
      'Skater preparing a board at the bowl',
      'A concrete skate bowl in shade',
      'Overhead view of a skate line',
    ],
  },
];
export const collection = films.map((f) => ({
  ...f,
  id: f.slug,
  cover_image: `/reels/${f.reel}0.webp`,
  total_sats_goal: f.lines.reduce((sum, line) => sum + line[2], 0),
  total_sats_raised: f.raised,
}));
export type Edition = (typeof collection)[number];
