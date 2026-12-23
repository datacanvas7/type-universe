export type PresetId = 'deep' | 'supernova' | 'nebula' | 'frozen' | 'golden' | 'alien';

export interface CosmicPreset {
  id: PresetId;
  name: string;
  mood: string;
  /** background nebula colours: deep, mid, highlight */
  nebula: [string, string, string];
  nebulaIntensity: number;
  /** planet palettes — each is [base, secondary, highlight] */
  palettes: [string, string, string][];
  /** letter light colours */
  glyphs: string[];
  star: string;
  dust: string;
  bloom: number;
  accent: string;
}

export const PRESETS: CosmicPreset[] = [
  {
    id: 'deep',
    name: 'Deep Space',
    mood: 'Dark, mysterious, minimal',
    nebula: ['#050a1c', '#14205a', '#3d2a7a'],
    nebulaIntensity: 0.55,
    palettes: [
      ['#0c1f4d', '#3d7bff', '#9fd4ff'],
      ['#1a0f3d', '#8b5cff', '#d9c8ff'],
      ['#06222b', '#2bb3c9', '#bff6ff'],
      ['#2a1a08', '#c78a3a', '#f5c26b'],
      ['#101626', '#5d6b8f', '#dfe8ff'],
      ['#1b0b24', '#b0479a', '#ffb0de'],
    ],
    glyphs: ['#bfe3ff', '#e6dcff', '#aef4ff', '#ffe2b0'],
    star: '#cfe2ff',
    dust: '#8fb0ff',
    bloom: 1.0,
    accent: '#6fe3ff',
  },
  {
    id: 'supernova',
    name: 'Supernova',
    mood: 'Bright, explosive, energetic',
    nebula: ['#1a0508', '#6a1420', '#ff6a2a'],
    nebulaIntensity: 0.85,
    palettes: [
      ['#3a0a00', '#ff5a1f', '#ffd27a'],
      ['#2a0018', '#ff2e7e', '#ffc2e0'],
      ['#3a2200', '#ffb21f', '#fff2c4'],
      ['#200020', '#c03cff', '#ffd0ff'],
      ['#2a0500', '#ff3a1a', '#ffe6d0'],
    ],
    glyphs: ['#fff4dc', '#ffe0f0', '#ffffff', '#ffd9a8'],
    star: '#ffe8d0',
    dust: '#ff9a6a',
    bloom: 1.7,
    accent: '#ffb46a',
  },
  {
    id: 'nebula',
    name: 'Nebula Dreams',
    mood: 'Colourful, soft, atmospheric',
    nebula: ['#0e0620', '#5a1f6e', '#1fa5b8'],
    nebulaIntensity: 1.0,
    palettes: [
      ['#2a0b3a', '#ff6fb5', '#ffd6ec'],
      ['#08203a', '#4cc9f0', '#d6f6ff'],
      ['#1d0b45', '#8b5cff', '#f0d6ff'],
      ['#0a2a24', '#3be0b4', '#d0fff0'],
      ['#3a0b2a', '#ff8fd0', '#fff0fa'],
    ],
    glyphs: ['#fff0fb', '#e0fbff', '#f3e6ff'],
    star: '#ffe6f6',
    dust: '#e7a6ff',
    bloom: 1.25,
    accent: '#ff6fb5',
  },
  {
    id: 'frozen',
    name: 'Frozen Cosmos',
    mood: 'Icy blue and crystalline',
    nebula: ['#020a14', '#0d3350', '#6fc8e8'],
    nebulaIntensity: 0.6,
    palettes: [
      ['#0a2236', '#6fb7e6', '#f2fbff'],
      ['#0d1a2e', '#9ad7ff', '#ffffff'],
      ['#082028', '#5fe0f0', '#e6ffff'],
      ['#141c30', '#a9b8ff', '#f4f6ff'],
    ],
    glyphs: ['#ffffff', '#e2f6ff', '#d4fbff'],
    star: '#e6f6ff',
    dust: '#b8e6ff',
    bloom: 1.1,
    accent: '#9ad7ff',
  },
  {
    id: 'golden',
    name: 'Golden Universe',
    mood: 'Warm gold, luxurious',
    nebula: ['#0e0804', '#3a2408', '#a8742a'],
    nebulaIntensity: 0.65,
    palettes: [
      ['#2a1a05', '#d9a441', '#fff0c4'],
      ['#1f1004', '#b8742a', '#ffd9a0'],
      ['#241a0e', '#f5c26b', '#fffaf0'],
      ['#1a1208', '#8c6a3a', '#f2e0c0'],
    ],
    glyphs: ['#fff6dc', '#ffe8b8', '#ffffff'],
    star: '#ffeccc',
    dust: '#f5c26b',
    bloom: 1.2,
    accent: '#f5c26b',
  },
  {
    id: 'alien',
    name: 'Alien World',
    mood: 'Unusual colours, organic forms',
    nebula: ['#04120a', '#1a3a12', '#7a2a8a'],
    nebulaIntensity: 0.8,
    palettes: [
      ['#0a2a0a', '#9cff6b', '#eaffd0'],
      ['#2a0a2a', '#ff3dc8', '#ffd0f4'],
      ['#022a2a', '#1fffd0', '#d0fff6'],
      ['#2a1a00', '#ff9e3d', '#ffe6c8'],
      ['#14082a', '#7a5cff', '#e0d6ff'],
    ],
    glyphs: ['#f0ffe0', '#ffe0fa', '#e0fffa'],
    star: '#e8ffd8',
    dust: '#9cff6b',
    bloom: 1.35,
    accent: '#9cff6b',
  },
];

export const getPreset = (id: PresetId) => PRESETS.find((p) => p.id === id) ?? PRESETS[0];
