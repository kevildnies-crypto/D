export type AnimationStyle = 'fade' | 'zoom' | 'slide' | 'bounce' | 'typewriter';

export type ArtifactEffect =
  | 'none'
  | 'bokeh'
  | 'starfield'
  | 'lightleak'
  | 'scanlines'
  | 'grain'
  | 'grid'
  | 'flashblur';

export type TextStyle = 'editorial' | 'teaser';

export type MusicMood = 'lofi' | 'upbeat' | 'cinematic' | 'ambient' | 'energetic';

export type AspectRatio = '16:9' | '9:16' | '1:1';

export interface Scene {
  id: string;
  duration: number;
  titleText: string;
  subtitleText: string;
  badgeText?: string;
  colorTop: string;
  colorMid: string;
  colorBottom: string;
  bgImage?: string;
  animation: AnimationStyle;
  artifact: ArtifactEffect;
  blurAmount?: number; // 0 to 24px
  rackFocus?: boolean; // sharpen-to-blur or blur-in transition
  flashOnCut?: boolean; // warm exposure flash at start of scene
  sticker: string;
}

export interface VideoProject {
  title: string;
  musicMood: MusicMood;
  textStyle?: TextStyle;
  watermarkText?: string;
  globalArtifactIntensity: number; // 0.2 to 1.0
  scenes: Scene[];
}

export interface SavedArtifact {
  id: string;
  name: string;
  createdAt: string;
  aspectRatio: AspectRatio;
  project: VideoProject;
}
