import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// API endpoint to generate 10-second video script / scenes
app.post('/api/generate-script', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Create a 10-second video storyboard for this topic: "${prompt}".
Divide the video into 4 sequential scenes whose durations sum to 10.0 seconds (e.g., 2.5, 2.5, 2.5, 2.5).
For each scene provide:
- duration (number)
- titleText (short punchy 2-5 word headline)
- subtitleText (concise 4-8 word caption)
- colorTop, colorMid, colorBottom (dark rich hex colors like #0f172a, #1e1b4b, #312e81 suitable for white text overlay)
- animation ('fade' | 'zoom' | 'slide' | 'bounce' | 'typewriter')
- artifact ('bokeh' | 'grain' | 'scanlines' | 'lightleak' | 'starfield' | 'grid')
- sticker (single emoji)
Also provide title (short project title) and musicMood ('lofi' | 'upbeat' | 'cinematic' | 'ambient' | 'energetic').`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            musicMood: { type: 'string' },
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  duration: { type: 'number' },
                  titleText: { type: 'string' },
                  subtitleText: { type: 'string' },
                  colorTop: { type: 'string' },
                  colorMid: { type: 'string' },
                  colorBottom: { type: 'string' },
                  animation: { type: 'string' },
                  artifact: { type: 'string' },
                  sticker: { type: 'string' },
                },
                required: [
                  'duration',
                  'titleText',
                  'subtitleText',
                  'colorTop',
                  'colorMid',
                  'colorBottom',
                  'animation',
                  'artifact',
                  'sticker',
                ],
              },
            },
          },
          required: ['title', 'musicMood', 'scenes'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      throw new Error('No response generated from Gemini');
    }
    const data = JSON.parse(jsonText);
    res.json(data);
  } catch (error: any) {
    console.error('Error generating script:', error);
    res.status(500).json({ error: error.message || 'Failed to generate script' });
  }
});

// API endpoint to generate bespoke SVG atmospheric backdrop art using Gemini color & composition
app.post('/api/generate-image', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Design a rich dark atmospheric gradient and geometric light composition for a video scene about: "${prompt}".
Return JSON with 3 deep background hex colors (bgStart, bgMid, bgEnd), 2 luminous accent hex colors (accent1, accent2), and a motif ('orbs' | 'waves' | 'beams' | 'rings'). Keep background colors dark enough for crisp white foreground typography.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            bgStart: { type: 'string' },
            bgMid: { type: 'string' },
            bgEnd: { type: 'string' },
            accent1: { type: 'string' },
            accent2: { type: 'string' },
            motif: { type: 'string' },
          },
          required: ['bgStart', 'bgMid', 'bgEnd', 'accent1', 'accent2', 'motif'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    const bgStart = /^#[0-9a-fA-F]{6}$/.test(parsed.bgStart) ? parsed.bgStart : '#090b16';
    const bgMid = /^#[0-9a-fA-F]{6}$/.test(parsed.bgMid) ? parsed.bgMid : '#161b33';
    const bgEnd = /^#[0-9a-fA-F]{6}$/.test(parsed.bgEnd) ? parsed.bgEnd : '#05060b';
    const accent1 = /^#[0-9a-fA-F]{6}$/.test(parsed.accent1) ? parsed.accent1 : '#6366f1';
    const accent2 = /^#[0-9a-fA-F]{6}$/.test(parsed.accent2) ? parsed.accent2 : '#38bdf8';
    const motif = parsed.motif || 'orbs';

    let motifMarkup = '';
    if (motif === 'beams') {
      motifMarkup = `
        <polygon points="180,0 540,0 920,720 420,720" fill="${accent1}" opacity="0.22" filter="url(#blur)" />
        <polygon points="740,0 1080,0 1280,720 880,720" fill="${accent2}" opacity="0.18" filter="url(#blur)" />
      `;
    } else if (motif === 'rings') {
      motifMarkup = `
        <circle cx="640" cy="360" r="240" fill="none" stroke="${accent1}" stroke-width="3" opacity="0.35" />
        <circle cx="640" cy="360" r="360" fill="none" stroke="${accent2}" stroke-width="2" opacity="0.2" />
        <circle cx="640" cy="360" r="180" fill="${accent1}" opacity="0.22" filter="url(#blur)" />
      `;
    } else if (motif === 'waves') {
      motifMarkup = `
        <path d="M0,480 C320,340 640,620 1280,410 L1280,720 L0,720 Z" fill="${accent1}" opacity="0.26" filter="url(#blur)" />
        <path d="M0,560 C420,420 840,640 1280,500 L1280,720 L0,720 Z" fill="${accent2}" opacity="0.22" filter="url(#blur)" />
      `;
    } else {
      motifMarkup = `
        <circle cx="320" cy="220" r="260" fill="${accent1}" opacity="0.28" filter="url(#blur)" />
        <circle cx="960" cy="490" r="300" fill="${accent2}" opacity="0.24" filter="url(#blur)" />
      `;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgStart}" />
          <stop offset="50%" stop-color="${bgMid}" />
          <stop offset="100%" stop-color="${bgEnd}" />
        </linearGradient>
        <filter id="blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="55" />
        </filter>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)" />
      ${motifMarkup}
    </svg>`;

    const imageUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    res.json({ imageUrl, palette: { bgStart, bgMid, bgEnd, accent1, accent2, motif } });
  } catch (error: any) {
    console.error('Error generating visual backdrop:', error);
    res.status(500).json({ error: error.message || 'Failed to generate visual backdrop' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-vite-client-ws',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code.replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR WebSocket disabled */'
              );
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
