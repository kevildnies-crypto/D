import techHorizonImg from '../assets/images/backdrop_tech_horizon_1797367897508.jpg';
import warmEspressoImg from '../assets/images/backdrop_warm_espresso_1797367897903.jpg';
import neonMetropolisImg from '../assets/images/backdrop_neon_metropolis_1797367898607.jpg';
import emeraldAuroraImg from '../assets/images/backdrop_emerald_aurora_1797367898006.jpg';
import type { ArtifactEffect, VideoProject } from '../types/studio';

export interface StudioBackdrop {
  id: string;
  name: string;
  imageUrl: string;
  colorTop: string;
  colorMid: string;
  colorBottom: string;
}

export const STUDIO_BACKDROPS: StudioBackdrop[] = [
  {
    id: 'tech-horizon',
    name: 'Architectural Indigo',
    imageUrl: techHorizonImg,
    colorTop: '#0f172a',
    colorMid: '#1e1b4b',
    colorBottom: '#07080d',
  },
  {
    id: 'warm-espresso',
    name: 'Warm Espresso Bar',
    imageUrl: warmEspressoImg,
    colorTop: '#291a10',
    colorMid: '#452412',
    colorBottom: '#0f0906',
  },
  {
    id: 'neon-metropolis',
    name: 'Midnight Skyline',
    imageUrl: neonMetropolisImg,
    colorTop: '#081326',
    colorMid: '#1d1b4b',
    colorBottom: '#05070e',
  },
  {
    id: 'emerald-aurora',
    name: 'Nordic Fjord Aurora',
    imageUrl: emeraldAuroraImg,
    colorTop: '#081b21',
    colorMid: '#0f3638',
    colorBottom: '#050b0e',
  },
];

export const GRADIENT_PRESETS = [
  {
    name: 'Cosmic Indigo',
    colorTop: '#0f172a',
    colorMid: '#312e81',
    colorBottom: '#09090b',
  },
  {
    name: 'Deep Violet',
    colorTop: '#1e1035',
    colorMid: '#4c1d95',
    colorBottom: '#090710',
  },
  {
    name: 'Nordic Emerald',
    colorTop: '#06201d',
    colorMid: '#0f514a',
    colorBottom: '#050c0b',
  },
  {
    name: 'Ember Dusk',
    colorTop: '#2c1108',
    colorMid: '#7c2d12',
    colorBottom: '#0c0604',
  },
];

export const ARTIFACT_EFFECTS: Array<{
  id: ArtifactEffect;
  name: string;
  description: string;
}> = [
  {
    id: 'bokeh',
    name: 'Floating Bokeh',
    description: 'Soft luminous orbs drifting smoothly with depth parallax',
  },
  {
    id: 'starfield',
    name: 'Starlight Drift',
    description: 'Crisp twinkling particles gliding across the frame',
  },
  {
    id: 'lightleak',
    name: 'Prism Light Leak',
    description: 'Anamorphic warm light sweep across scene transitions',
  },
  {
    id: 'scanlines',
    name: 'Broadcast Scanlines',
    description: 'Subtle horizontal monitor lines with rolling sync beam',
  },
  {
    id: 'grain',
    name: '35mm Film Grain',
    description: 'Organic cinema grain texture with soft edge vignette',
  },
  {
    id: 'grid',
    name: 'Perspective Grid',
    description: 'Smooth scrolling geometric motion wireframe horizon',
  },
  {
    id: 'flashblur',
    name: 'Beat Flash & Blur',
    description: 'Warm cut bloom with dreamy rack-focus softness on transitions',
  },
  {
    id: 'none',
    name: 'Clean Frame',
    description: 'Pure typography and backdrop without overlay artifacts',
  },
];

export const PRESET_TEMPLATES = [
  {
    name: 'Tech Product Launch',
    prompt: 'A sleek AI hardware product launch with minimalist precision lighting',
  },
  {
    name: 'Morning Coffee Story',
    prompt: 'A warm artisan coffee shop morning ritual with steam and cozy vibes',
  },
  {
    name: 'Fitness Promo Teaser',
    prompt: 'A high-energy athletic training teaser built around momentum and focus',
  },
  {
    name: 'Night City Showcase',
    prompt: 'A cinematic midnight urban architecture showcase after rain',
  },
  {
    name: 'Nordic Travel Reel',
    prompt: 'A tranquil twilight fjord expedition under northern lights',
  },
];

export const DEFAULT_PROJECT: VideoProject = {
  title: 'Architectural Launch Reel',
  musicMood: 'cinematic',
  globalArtifactIntensity: 0.75,
  scenes: [
    {
      id: 'scene-1',
      duration: 2.5,
      titleText: 'Designed for Speed',
      subtitleText: 'Precision motion rendered at sixty frames',
      colorTop: '#0f172a',
      colorMid: '#1e1b4b',
      colorBottom: '#07080d',
      bgImage: techHorizonImg,
      animation: 'zoom',
      artifact: 'bokeh',
      sticker: '◆',
    },
    {
      id: 'scene-2',
      duration: 2.5,
      titleText: 'Fluid Layer Artifacts',
      subtitleText: 'Light leaks, particles, and film grain',
      colorTop: '#081326',
      colorMid: '#1d1b4b',
      colorBottom: '#05070e',
      bgImage: neonMetropolisImg,
      animation: 'slide',
      artifact: 'lightleak',
      sticker: '✦',
    },
    {
      id: 'scene-3',
      duration: 2.5,
      titleText: 'Tactile Atmosphere',
      subtitleText: 'Every frame calibrated for crisp contrast',
      colorTop: '#081b21',
      colorMid: '#0f3638',
      colorBottom: '#050b0e',
      bgImage: emeraldAuroraImg,
      animation: 'fade',
      artifact: 'starfield',
      sticker: '◈',
    },
    {
      id: 'scene-4',
      duration: 2.5,
      titleText: 'Ready to Publish',
      subtitleText: 'Export WebM video or standalone artifact',
      colorTop: '#291a10',
      colorMid: '#452412',
      colorBottom: '#0f0906',
      bgImage: warmEspressoImg,
      animation: 'bounce',
      artifact: 'grain',
      sticker: '▶',
    },
  ],
};

export const TEASER_REEL_PROJECT: VideoProject = {
  title: 'Vertical Teaser Cut',
  musicMood: 'energetic',
  textStyle: 'teaser',
  watermarkText: 'STUDIO REEL',
  globalArtifactIntensity: 0.85,
  scenes: [
    {
      id: 'teaser-1',
      duration: 2.2,
      titleText: 'NEXT CHAPTER',
      subtitleText: 'Built for bold motion',
      colorTop: '#081326',
      colorMid: '#1d1b4b',
      colorBottom: '#05070e',
      bgImage: neonMetropolisImg,
      animation: 'zoom',
      artifact: 'flashblur',
      blurAmount: 0,
      flashOnCut: true,
      rackFocus: false,
      sticker: '',
    },
    {
      id: 'teaser-2',
      duration: 2.2,
      titleText: 'PURE FOCUS',
      subtitleText: 'Every cut on the beat',
      colorTop: '#0f172a',
      colorMid: '#1e1b4b',
      colorBottom: '#07080d',
      bgImage: techHorizonImg,
      animation: 'zoom',
      artifact: 'lightleak',
      blurAmount: 2,
      flashOnCut: true,
      rackFocus: false,
      sticker: '',
    },
    {
      id: 'teaser-3',
      duration: 2.6,
      titleText: 'GETTIN’ CLOSER',
      subtitleText: 'Soft focus transition',
      colorTop: '#081b21',
      colorMid: '#0f3638',
      colorBottom: '#050b0e',
      bgImage: emeraldAuroraImg,
      animation: 'fade',
      artifact: 'flashblur',
      blurAmount: 4,
      flashOnCut: true,
      rackFocus: true,
      sticker: '',
    },
    {
      id: 'teaser-4',
      duration: 3.0,
      titleText: 'SOON',
      subtitleText: 'Premiere access coming this week',
      badgeText: 'PREMIERE',
      colorTop: '#291a10',
      colorMid: '#452412',
      colorBottom: '#0f0906',
      bgImage: warmEspressoImg,
      animation: 'fade',
      artifact: 'bokeh',
      blurAmount: 14,
      flashOnCut: true,
      rackFocus: false,
      sticker: '◆',
    },
  ],
};
