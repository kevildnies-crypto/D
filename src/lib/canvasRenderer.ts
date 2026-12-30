import type { ArtifactEffect, AspectRatio, Scene, VideoProject } from '../types/studio';

const imageCache = new Map<string, HTMLImageElement>();

export function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  if (!src) return null;
  const cached = imageCache.get(src);
  if (cached) {
    if (cached.complete && cached.naturalWidth > 0) {
      return cached;
    }
    return null;
  }

  const img = new Image();
  if (!src.startsWith('data:')) {
    img.crossOrigin = 'anonymous';
  }
  img.onload = () => {
    if (onLoad) onLoad();
  };
  img.src = src;
  imageCache.set(src, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getCanvasDimensions(aspectRatio: AspectRatio): { width: number; height: number } {
  if (aspectRatio === '9:16') return { width: 720, height: 1280 };
  if (aspectRatio === '1:1') return { width: 1080, height: 1080 };
  return { width: 1280, height: 720 };
}

export function getTotalDuration(scenes: Scene[]): number {
  const sum = scenes.reduce((acc, s) => acc + (Number(s.duration) || 2.5), 0);
  return sum > 0 ? sum : 10;
}

export function getSceneAtTime(scenes: Scene[], time: number): {
  sceneIndex: number;
  scene: Scene;
  sceneProgress: number;
  sceneElapsed: number;
} {
  if (scenes.length === 0) {
    throw new Error('Project must contain at least one scene');
  }
  let accumulated = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(0.5, scenes[i].duration || 2.5);
    if (time <= accumulated + dur || i === scenes.length - 1) {
      const elapsed = Math.max(0, time - accumulated);
      const progress = Math.min(1, Math.max(0, elapsed / dur));
      return {
        sceneIndex: i,
        scene: scenes[i],
        sceneProgress: progress,
        sceneElapsed: elapsed,
      };
    }
    accumulated += dur;
  }
  const last = scenes[scenes.length - 1];
  return {
    sceneIndex: scenes.length - 1,
    scene: last,
    sceneProgress: 1,
    sceneElapsed: last.duration,
  };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  zoomFactor = 1
) {
  const imgRatio = img.naturalWidth / img.naturalHeight || 16 / 9;
  const canvasRatio = width / height;
  let drawW = width;
  let drawH = height;

  if (imgRatio > canvasRatio) {
    drawH = height;
    drawW = height * imgRatio;
  } else {
    drawW = width;
    drawH = width / imgRatio;
  }

  drawW *= zoomFactor;
  drawH *= zoomFactor;

  const dx = (width - drawW) / 2;
  const dy = (height - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = testLine;
    }
  }
  if (current) lines.push(current);

  const totalHeight = (lines.length - 1) * lineHeight;
  const startY = y - totalHeight / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, x, startY + i * lineHeight);
  });
}

// Deterministic pseudo-random helper for smooth 60fps procedural artifacts
function seeded(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function drawMotionArtifact(
  ctx: CanvasRenderingContext2D,
  artifact: ArtifactEffect,
  width: number,
  height: number,
  time: number,
  intensity: number
) {
  if (!artifact || artifact === 'none' || intensity <= 0.01) return;

  ctx.save();
  const alphaScale = Math.min(1, Math.max(0.15, intensity));

  if (artifact === 'bokeh') {
    const count = 18;
    for (let i = 0; i < count; i++) {
      const baseX = seeded(i * 3 + 1) * width;
      const baseY = seeded(i * 3 + 2) * height;
      const radius = (28 + seeded(i * 3 + 3) * 74) * (width / 1280);
      const speedX = (seeded(i * 5 + 1) - 0.5) * 46;
      const speedY = -18 - seeded(i * 5 + 2) * 32;
      const x = ((baseX + time * speedX + Math.sin(time * 0.9 + i) * 28) % (width + radius * 2) + (width + radius * 2)) % (width + radius * 2) - radius;
      const y = ((baseY + time * speedY) % (height + radius * 2) + (height + radius * 2)) % (height + radius * 2) - radius;

      const pulse = 0.55 + 0.45 * Math.sin(time * 1.8 + i * 1.4);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      const hue = i % 3 === 0 ? '129, 140, 248' : i % 3 === 1 ? '56, 189, 248' : '244, 184, 120';
      grad.addColorStop(0, `rgba(${hue}, ${0.32 * pulse * alphaScale})`);
      grad.addColorStop(0.65, `rgba(${hue}, ${0.12 * pulse * alphaScale})`);
      grad.addColorStop(1, `rgba(${hue}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (artifact === 'starfield') {
    const count = 65;
    for (let i = 0; i < count; i++) {
      const depth = 0.4 + seeded(i * 7 + 1) * 1.4;
      const x = ((seeded(i * 7 + 2) * width + time * 26 * depth) % width + width) % width;
      const y = ((seeded(i * 7 + 3) * height - time * 14 * depth) % height + height) % height;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * (1.8 + depth) + i));
      const size = (1.1 + depth * 1.5) * (width / 1280);

      ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * twinkle * alphaScale})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();

      if (i % 7 === 0) {
        ctx.strokeStyle = `rgba(199, 210, 254, ${0.4 * twinkle * alphaScale})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - size * 3, y);
        ctx.lineTo(x + size * 3, y);
        ctx.moveTo(x, y - size * 3);
        ctx.lineTo(x, y + size * 3);
        ctx.stroke();
      }
    }
  } else if (artifact === 'lightleak') {
    const sweep = (Math.sin(time * 0.85) + 1) * 0.5;
    const leakX = width * (0.15 + sweep * 0.7);
    const leakY = height * (0.35 + Math.cos(time * 0.6) * 0.18);
    const r = Math.max(width, height) * 0.65;

    ctx.globalCompositeOperation = 'screen';
    const g1 = ctx.createRadialGradient(leakX, leakY, 0, leakX, leakY, r);
    g1.addColorStop(0, `rgba(251, 146, 60, ${0.34 * alphaScale})`);
    g1.addColorStop(0.45, `rgba(236, 72, 153, ${0.18 * alphaScale})`);
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const g2 = ctx.createLinearGradient(0, 0, width, height);
    g2.addColorStop(0, `rgba(99, 102, 241, ${0.22 * alphaScale * (1 - sweep)})`);
    g2.addColorStop(0.5, 'rgba(0,0,0,0)');
    g2.addColorStop(1, `rgba(56, 189, 248, ${0.24 * alphaScale * sweep})`);
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);
  } else if (artifact === 'scanlines') {
    const step = 6;
    ctx.fillStyle = `rgba(0, 0, 0, ${0.24 * alphaScale})`;
    for (let y = 0; y < height; y += step) {
      ctx.fillRect(0, y, width, 2);
    }

    const barY = ((time * 160) % (height + 160)) - 80;
    const barGrad = ctx.createLinearGradient(0, barY - 40, 0, barY + 40);
    barGrad.addColorStop(0, 'rgba(99, 102, 241, 0)');
    barGrad.addColorStop(0.5, `rgba(129, 140, 248, ${0.18 * alphaScale})`);
    barGrad.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, barY - 40, width, 80);
  } else if (artifact === 'grain') {
    const frameBucket = Math.floor(time * 24);
    const specks = 240;
    for (let i = 0; i < specks; i++) {
      const gx = seeded(i * 11 + frameBucket * 3) * width;
      const gy = seeded(i * 17 + frameBucket * 5) * height;
      const bright = seeded(i * 23 + frameBucket) > 0.5;
      ctx.fillStyle = bright
        ? `rgba(255, 255, 255, ${0.09 * alphaScale})`
        : `rgba(0, 0, 0, ${0.14 * alphaScale})`;
      ctx.fillRect(gx, gy, 2, 2);
    }
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.3,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${0.55 * alphaScale})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  } else if (artifact === 'grid') {
    const horizonY = height * 0.58;
    ctx.strokeStyle = `rgba(129, 140, 248, ${0.24 * alphaScale})`;
    ctx.lineWidth = 1.25;

    const cols = 14;
    for (let c = -cols; c <= cols; c++) {
      const topX = width / 2 + c * (width * 0.04);
      const bottomX = width / 2 + c * (width * 0.16);
      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(bottomX, height);
      ctx.stroke();
    }

    const rows = 9;
    const scroll = (time * 1.2) % 1;
    for (let r = 0; r < rows; r++) {
      const t = (r + scroll) / rows;
      const y = horizonY + Math.pow(t, 2) * (height - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (artifact === 'flashblur') {
    const pulse = (Math.sin(time * 2.2) + 1) * 0.5;
    ctx.globalCompositeOperation = 'screen';
    const warmGrad = ctx.createRadialGradient(
      width * (0.35 + pulse * 0.3),
      height * (0.3 + (1 - pulse) * 0.35),
      0,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    warmGrad.addColorStop(0, `rgba(255, 224, 194, ${0.26 * alphaScale})`);
    warmGrad.addColorStop(0.5, `rgba(244, 114, 182, ${0.14 * alphaScale})`);
    warmGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warmGrad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  project: VideoProject,
  aspectRatio: AspectRatio,
  currentTime: number,
  onImageReady?: () => void
) {
  const { width, height } = getCanvasDimensions(aspectRatio);
  const totalDuration = getTotalDuration(project.scenes);
  const { scene, sceneProgress, sceneElapsed } = getSceneAtTime(project.scenes, currentTime);
  const isTeaser = project.textStyle === 'teaser';

  // Compute dynamic Gaussian blur (base blur + optional rack-focus pull)
  const baseBlur = Math.max(0, Math.min(28, scene.blurAmount ?? 0));
  const rackExtra = scene.rackFocus
    ? Math.max(0, (sceneProgress - 0.35) / 0.65) * 18
    : 0;
  const effectiveBlur = Math.min(28, baseBlur + rackExtra);

  // Base clear
  ctx.fillStyle = scene.colorBottom || '#07080d';
  ctx.fillRect(0, 0, width, height);

  // Draw backdrop image (with smooth Ken Burns zoom + optional Gaussian blur) or multi-stop gradient
  const cachedImg = scene.bgImage ? getCachedImage(scene.bgImage, onImageReady) : null;
  ctx.save();
  if (effectiveBlur > 0.2 && typeof ctx.filter === 'string') {
    ctx.filter = `blur(${effectiveBlur.toFixed(1)}px)`;
  }
  if (cachedImg) {
    // Slightly overscale when blurred so soft edges never reveal dark border gaps
    const blurPad = effectiveBlur > 0.2 ? 1.08 + effectiveBlur * 0.008 : 1.02;
    const kenBurns = blurPad + sceneProgress * (isTeaser ? 0.12 : 0.08);
    drawCoverImage(ctx, cachedImg, width, height, kenBurns);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, scene.colorTop || '#0f172a');
    grad.addColorStop(0.5, scene.colorMid || '#1e1b4b');
    grad.addColorStop(1, scene.colorBottom || '#07080d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  // Measured contrast scrim so white typography always hits high readability
  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  if (isTeaser) {
    scrim.addColorStop(0, 'rgba(5, 6, 12, 0.24)');
    scrim.addColorStop(0.5, 'rgba(5, 6, 12, 0.38)');
    scrim.addColorStop(1, 'rgba(5, 6, 12, 0.62)');
  } else {
    scrim.addColorStop(0, 'rgba(5, 6, 12, 0.36)');
    scrim.addColorStop(0.5, 'rgba(5, 6, 12, 0.48)');
    scrim.addColorStop(1, 'rgba(5, 6, 12, 0.72)');
  }
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // Render smooth 60fps motion artifact layer
  drawMotionArtifact(
    ctx,
    scene.artifact || 'none',
    width,
    height,
    currentTime,
    project.globalArtifactIntensity ?? 0.75
  );

  // Optional warm cut flash / exposure bloom at scene start
  if (scene.flashOnCut && sceneElapsed < 0.42) {
    const flashT = 1 - sceneElapsed / 0.42;
    const flashAlpha = Math.pow(flashT, 2.1) * 0.65;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const fGrad = ctx.createRadialGradient(
      width / 2,
      height * 0.45,
      0,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.85
    );
    fGrad.addColorStop(0, `rgba(255, 245, 235, ${flashAlpha})`);
    fGrad.addColorStop(0.6, `rgba(253, 186, 116, ${flashAlpha * 0.55})`);
    fGrad.addColorStop(1, `rgba(244, 114, 182, ${flashAlpha * 0.25})`);
    ctx.fillStyle = fGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Smooth entry & exit crossfade envelope
  const fadeIn = Math.min(1, sceneProgress / (isTeaser ? 0.1 : 0.16));
  const fadeOut = sceneProgress > (isTeaser ? 0.92 : 0.88)
    ? Math.max(0, (1 - sceneProgress) / (isTeaser ? 0.08 : 0.12))
    : 1;
  const envelopeOpacity = Math.min(fadeIn, fadeOut);

  let scale = 1;
  let opacity = envelopeOpacity;
  let offsetY = 0;

  const eased = easeOutCubic(Math.min(1, sceneProgress * (isTeaser ? 2.1 : 1.4)));

  if (scene.animation === 'zoom') {
    scale = isTeaser
      ? 1.08 - eased * 0.08 + sceneProgress * 0.05
      : 0.94 + eased * 0.08 + sceneProgress * 0.04;
  } else if (scene.animation === 'slide') {
    offsetY = (1 - eased) * 44;
  } else if (scene.animation === 'bounce') {
    offsetY = Math.sin(sceneProgress * Math.PI * 3) * 14 * (1 - sceneProgress);
  } else if (scene.animation === 'fade') {
    opacity = envelopeOpacity;
  }

  const scaleUnit = Math.min(width, height) / 720;

  ctx.save();
  ctx.translate(width / 2, height / 2 + offsetY);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));

  // Optional Sticker / Emblem
  if (scene.sticker) {
    ctx.font = `${Math.round((isTeaser ? 50 : 58) * scaleUnit)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 18;
    ctx.fillText(scene.sticker, 0, -118 * scaleUnit);
  }

  // Optional crisp label badge (e.g. "PREMIERE", "EARLY ACCESS")
  if (scene.badgeText && scene.badgeText.trim()) {
    const label = scene.badgeText.trim().toUpperCase();
    ctx.save();
    ctx.font = `700 ${Math.round(18 * scaleUnit)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const padX = 16 * scaleUnit;
    const bw = ctx.measureText(label).width + padX * 2;
    const bh = 32 * scaleUnit;
    const by = (isTeaser ? -112 : -158) * scaleUnit;
    if (!scene.sticker || !isTeaser) {
      ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(79, 70, 229, 0.92)';
      ctx.beginPath();
      ctx.roundRect(-bw / 2, by - bh / 2, bw, bh, 8 * scaleUnit);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, by);
    }
    ctx.restore();
  }

  // Title text (supports typewriter reveal & bold uppercase teaser display)
  let visibleTitle = isTeaser ? scene.titleText.toUpperCase() : scene.titleText;
  if (scene.animation === 'typewriter') {
    const charCount = Math.max(
      1,
      Math.floor(visibleTitle.length * Math.min(1, sceneProgress * 1.8))
    );
    visibleTitle = visibleTitle.slice(0, charCount);
  }

  ctx.font = isTeaser
    ? `700 ${Math.round(74 * scaleUnit)}px "Plus Jakarta Sans", system-ui, sans-serif`
    : `700 ${Math.round(56 * scaleUnit)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = isTeaser ? 'rgba(0, 0, 0, 0.72)' : 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = isTeaser ? 28 : 24;
  drawWrappedText(
    ctx,
    visibleTitle,
    0,
    (isTeaser ? -8 : -12) * scaleUnit,
    width * (isTeaser ? 0.88 : 0.82),
    (isTeaser ? 78 : 66) * scaleUnit
  );

  // Subtitle text
  if (scene.subtitleText) {
    ctx.shadowBlur = 14;
    ctx.font = isTeaser
      ? `600 ${Math.round(24 * scaleUnit)}px "Plus Jakarta Sans", system-ui, sans-serif`
      : `400 ${Math.round(28 * scaleUnit)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = isTeaser ? 'rgba(255, 255, 255, 0.92)' : '#cbd5e1';
    drawWrappedText(
      ctx,
      isTeaser ? scene.subtitleText.toUpperCase() : scene.subtitleText,
      0,
      (isTeaser ? 94 : 74) * scaleUnit,
      width * 0.8,
      36 * scaleUnit
    );
  }

  ctx.restore();

  // Optional bottom creator watermark
  if (project.watermarkText && project.watermarkText.trim()) {
    ctx.save();
    ctx.font = `700 ${Math.round(20 * scaleUnit)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 10;
    ctx.fillText(project.watermarkText.trim().toUpperCase(), width / 2, height - 30 * scaleUnit);
    ctx.restore();
  }

  // Subtle bottom timeline progress line inside canvas
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(0, height - 6, width, 6);
  ctx.fillStyle = '#818cf8';
  ctx.fillRect(0, height - 6, width * Math.min(1, currentTime / totalDuration), 6);
}
