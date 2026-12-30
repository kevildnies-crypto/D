import type { AspectRatio, VideoProject } from '../types/studio';
import { getCanvasDimensions, getCachedImage } from './canvasRenderer';

async function inlineImageAsDataUrl(src?: string): Promise<string | undefined> {
  if (!src) return undefined;
  if (src.startsWith('data:')) return src;

  return new Promise((resolve) => {
    const img = getCachedImage(src);
    const finalize = (loaded: HTMLImageElement) => {
      try {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = Math.round((960 * loaded.naturalHeight) / (loaded.naturalWidth || 16 / 9)) || 540;
        const cx = c.getContext('2d');
        if (!cx) return resolve(undefined);
        cx.drawImage(loaded, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.84));
      } catch {
        resolve(undefined);
      }
    };

    if (img && img.complete && img.naturalWidth > 0) {
      finalize(img);
    } else {
      const temp = new Image();
      temp.crossOrigin = 'anonymous';
      temp.onload = () => finalize(temp);
      temp.onerror = () => resolve(undefined);
      temp.src = src;
    }
  });
}

export async function buildStandaloneHtmlArtifact(
  project: VideoProject,
  aspectRatio: AspectRatio
): Promise<string> {
  // Inline any local backdrop images so the exported HTML artifact runs completely offline
  const inlinedScenes = await Promise.all(
    project.scenes.map(async (scene) => ({
      ...scene,
      bgImage: await inlineImageAsDataUrl(scene.bgImage),
    }))
  );

  const embeddedProject = {
    ...project,
    scenes: inlinedScenes,
  };

  const { width, height } = getCanvasDimensions(aspectRatio);
  const safeJson = JSON.stringify(embeddedProject).replace(/<\/script/gi, '<\\/script');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${project.title.replace(/</g, '&lt;')} — Playable Video Artifact</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      background: #07080d;
      color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      gap: 16px;
    }
    .frame {
      width: 100%;
      max-width: ${aspectRatio === '9:16' ? '380px' : aspectRatio === '1:1' ? '560px' : '920px'};
      background: #0d101a;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 24px 60px rgba(0,0,0,0.65);
    }
    canvas {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: ${width} / ${height};
      background: #05060b;
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 18px;
      background: #0f1320;
      border-top: 1px solid rgba(255,255,255,0.08);
    }
    button {
      background: #4f46e5;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    button.secondary {
      background: rgba(255,255,255,0.08);
      color: #e2e8f0;
    }
    input[type="range"] { flex: 1; accent-color: #818cf8; cursor: pointer; }
    .time { font-family: ui-monospace, monospace; font-size: 12px; color: #94a3b8; font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  <div class="frame">
    <canvas id="stage" width="${width}" height="${height}"></canvas>
    <div class="controls">
      <button id="toggleBtn">Pause</button>
      <button id="restartBtn" class="secondary">Restart</button>
      <input id="scrubber" type="range" min="0" max="10" step="0.01" value="0" />
      <span id="timeLabel" class="time">0.0s / 10.0s</span>
    </div>
  </div>
  <script>
    const PROJECT = ${safeJson};
    const canvas = document.getElementById('stage');
    const ctx = canvas.getContext('2d');
    const toggleBtn = document.getElementById('toggleBtn');
    const restartBtn = document.getElementById('restartBtn');
    const scrubber = document.getElementById('scrubber');
    const timeLabel = document.getElementById('timeLabel');

    const totalDuration = PROJECT.scenes.reduce((a, s) => a + (s.duration || 2.5), 0) || 10;
    scrubber.max = String(totalDuration);

    const imgs = new Map();
    PROJECT.scenes.forEach((s) => {
      if (s.bgImage) {
        const im = new Image();
        im.src = s.bgImage;
        imgs.set(s.bgImage, im);
      }
    });

    function seeded(i) {
      const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    }

    function getScene(t) {
      let acc = 0;
      for (let i = 0; i < PROJECT.scenes.length; i++) {
        const d = Math.max(0.5, PROJECT.scenes[i].duration || 2.5);
        if (t <= acc + d || i === PROJECT.scenes.length - 1) {
          const el = Math.max(0, t - acc);
          return { scene: PROJECT.scenes[i], progress: Math.min(1, el / d), elapsed: el };
        }
        acc += d;
      }
      return { scene: PROJECT.scenes[0], progress: 0, elapsed: 0 };
    }

    function drawArtifact(type, w, h, t, intensity) {
      if (!type || type === 'none') return;
      ctx.save();
      const a = Math.min(1, Math.max(0.15, intensity || 0.75));
      if (type === 'bokeh') {
        for (let i = 0; i < 18; i++) {
          const bx = seeded(i * 3 + 1) * w;
          const by = seeded(i * 3 + 2) * h;
          const r = (28 + seeded(i * 3 + 3) * 74) * (w / 1280);
          const x = ((bx + t * ((seeded(i * 5 + 1) - 0.5) * 46)) % (w + r * 2) + (w + r * 2)) % (w + r * 2) - r;
          const y = ((by + t * (-18 - seeded(i * 5 + 2) * 32)) % (h + r * 2) + (h + r * 2)) % (h + r * 2) - r;
          const p = 0.55 + 0.45 * Math.sin(t * 1.8 + i);
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(129, 140, 248, ' + (0.3 * p * a) + ')');
          g.addColorStop(1, 'rgba(129, 140, 248, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === 'starfield') {
        for (let i = 0; i < 60; i++) {
          const d = 0.4 + seeded(i * 7 + 1) * 1.4;
          const x = ((seeded(i * 7 + 2) * w + t * 26 * d) % w + w) % w;
          const y = ((seeded(i * 7 + 3) * h - t * 14 * d) % h + h) % h;
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i));
          ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * tw * a) + ')';
          ctx.beginPath();
          ctx.arc(x, y, (1.1 + d * 1.4) * (w / 1280), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === 'lightleak') {
        const sw = (Math.sin(t * 0.85) + 1) * 0.5;
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(w * (0.15 + sw * 0.7), h * 0.4, 0, w * (0.15 + sw * 0.7), h * 0.4, Math.max(w, h) * 0.65);
        g.addColorStop(0, 'rgba(251, 146, 60, ' + (0.32 * a) + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else if (type === 'flashblur') {
        const p = (Math.sin(t * 2.2) + 1) * 0.5;
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(w * (0.35 + p * 0.3), h * (0.3 + (1 - p) * 0.35), 0, w / 2, h / 2, Math.max(w, h) * 0.72);
        g.addColorStop(0, 'rgba(255, 224, 194, ' + (0.26 * a) + ')');
        g.addColorStop(0.5, 'rgba(244, 114, 182, ' + (0.14 * a) + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else if (type === 'scanlines') {
        ctx.fillStyle = 'rgba(0,0,0,' + (0.24 * a) + ')';
        for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
      } else if (type === 'grain') {
        const fb = Math.floor(t * 24);
        for (let i = 0; i < 200; i++) {
          ctx.fillStyle = 'rgba(255,255,255,' + (0.08 * a) + ')';
          ctx.fillRect(seeded(i * 11 + fb) * w, seeded(i * 17 + fb) * h, 2, 2);
        }
      } else if (type === 'grid') {
        ctx.strokeStyle = 'rgba(129, 140, 248, ' + (0.24 * a) + ')';
        const hy = h * 0.58;
        for (let c = -12; c <= 12; c++) {
          ctx.beginPath();
          ctx.moveTo(w / 2 + c * (w * 0.04), hy);
          ctx.lineTo(w / 2 + c * (w * 0.16), h);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    let playing = true;
    let currentTime = 0;
    let lastTs = performance.now();

    function render(now) {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (playing) {
        currentTime = (currentTime + dt) % totalDuration;
      }

      const w = canvas.width;
      const h = canvas.height;
      const { scene, progress, elapsed } = getScene(currentTime);
      const isTeaser = PROJECT.textStyle === 'teaser';
      const baseBlur = Math.max(0, Math.min(28, scene.blurAmount || 0));
      const rackExtra = scene.rackFocus ? Math.max(0, (progress - 0.35) / 0.65) * 18 : 0;
      const effBlur = Math.min(28, baseBlur + rackExtra);

      ctx.fillStyle = scene.colorBottom || '#07080d';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      if (effBlur > 0.2 && typeof ctx.filter === 'string') {
        ctx.filter = 'blur(' + effBlur.toFixed(1) + 'px)';
      }
      const im = scene.bgImage ? imgs.get(scene.bgImage) : null;
      if (im && im.complete && im.naturalWidth > 0) {
        const ir = im.naturalWidth / im.naturalHeight;
        const cr = w / h;
        const blurPad = effBlur > 0.2 ? 1.08 + effBlur * 0.008 : 1.02;
        const zoom = blurPad + progress * (isTeaser ? 0.12 : 0.08);
        let dw = w, dh = h;
        if (ir > cr) { dh = h * zoom; dw = dh * ir; } else { dw = w * zoom; dh = dw / ir; }
        ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, scene.colorTop || '#0f172a');
        grad.addColorStop(0.5, scene.colorMid || '#1e1b4b');
        grad.addColorStop(1, scene.colorBottom || '#07080d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();

      ctx.fillStyle = isTeaser ? 'rgba(5, 6, 12, 0.36)' : 'rgba(5, 6, 12, 0.45)';
      ctx.fillRect(0, 0, w, h);
      drawArtifact(scene.artifact, w, h, currentTime, PROJECT.globalArtifactIntensity);

      if (scene.flashOnCut && elapsed < 0.42) {
        const ft = 1 - elapsed / 0.42;
        const fa = Math.pow(ft, 2.1) * 0.65;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const fg = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, Math.max(w, h) * 0.85);
        fg.addColorStop(0, 'rgba(255, 245, 235, ' + fa + ')');
        fg.addColorStop(0.6, 'rgba(253, 186, 116, ' + (fa * 0.55) + ')');
        fg.addColorStop(1, 'rgba(244, 114, 182, ' + (fa * 0.25) + ')');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      const su = Math.min(w, h) / 720;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (scene.sticker) {
        ctx.font = Math.round((isTeaser ? 50 : 54) * su) + 'px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(scene.sticker, 0, -110 * su);
      }
      ctx.font = '700 ' + Math.round((isTeaser ? 72 : 54) * su) + 'px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.68)';
      ctx.shadowBlur = 24;
      const titleStr = isTeaser ? String(scene.titleText || '').toUpperCase() : scene.titleText;
      ctx.fillText(titleStr, 0, -10 * su, w * 0.88);
      if (scene.subtitleText) {
        ctx.font = (isTeaser ? '600 ' : '400 ') + Math.round((isTeaser ? 24 : 26) * su) + 'px sans-serif';
        ctx.fillStyle = isTeaser ? 'rgba(255,255,255,0.92)' : '#cbd5e1';
        const subStr = isTeaser ? String(scene.subtitleText || '').toUpperCase() : scene.subtitleText;
        ctx.fillText(subStr, 0, (isTeaser ? 88 : 70) * su, w * 0.82);
      }
      ctx.restore();

      if (PROJECT.watermarkText && String(PROJECT.watermarkText).trim()) {
        ctx.save();
        ctx.font = '700 ' + Math.round(20 * su) + 'px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(PROJECT.watermarkText).trim().toUpperCase(), w / 2, h - 30 * su);
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(0, h - 6, w, 6);
      ctx.fillStyle = '#818cf8';
      ctx.fillRect(0, h - 6, w * (currentTime / totalDuration), 6);

      scrubber.value = currentTime.toFixed(2);
      timeLabel.textContent = currentTime.toFixed(1) + 's / ' + totalDuration.toFixed(1) + 's';
      requestAnimationFrame(render);
    }

    toggleBtn.onclick = () => {
      playing = !playing;
      toggleBtn.textContent = playing ? 'Pause' : 'Play';
    };
    restartBtn.onclick = () => { currentTime = 0; playing = true; toggleBtn.textContent = 'Pause'; };
    scrubber.oninput = (e) => { playing = false; toggleBtn.textContent = 'Play'; currentTime = parseFloat(e.target.value); };
    requestAnimationFrame(render);
  </script>
</body>
</html>`;
}
