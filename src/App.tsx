/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  FileCode2,
  Film,
  Image as ImageIcon,
  Layers,
  Monitor,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Sliders,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type {
  AnimationStyle,
  ArtifactEffect,
  AspectRatio,
  MusicMood,
  SavedArtifact,
  Scene,
  TextStyle,
  VideoProject,
} from './types/studio';
import {
  ARTIFACT_EFFECTS,
  DEFAULT_PROJECT,
  GRADIENT_PRESETS,
  PRESET_TEMPLATES,
  STUDIO_BACKDROPS,
  TEASER_REEL_PROJECT,
} from './lib/studioAssets';
import {
  getCanvasDimensions,
  getSceneAtTime,
  getTotalDuration,
  renderVideoFrame,
} from './lib/canvasRenderer';
import { buildStandaloneHtmlArtifact } from './lib/artifactExporter';
import { ArtifactPreviewModal } from './components/ArtifactPreviewModal';

const STORAGE_KEY_PROJECT = 'video_studio_active_project_v2';
const STORAGE_KEY_ARTIFACTS = 'video_studio_saved_artifacts_v1';

type SidebarTab = 'scenes' | 'artifacts' | 'media' | 'ai' | 'audio';

function createInitialProject(): VideoProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROJECT);
    if (raw) {
      const parsed = JSON.parse(raw) as VideoProject;
      if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PROJECT;
}

function createInitialSavedArtifacts(): SavedArtifact[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ARTIFACTS);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedArtifact[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [
    {
      id: 'starter-teaser',
      name: TEASER_REEL_PROJECT.title,
      createdAt: '9:16 Teaser Preset',
      aspectRatio: '9:16',
      project: TEASER_REEL_PROJECT,
    },
    {
      id: 'starter-reel',
      name: DEFAULT_PROJECT.title,
      createdAt: '16:9 Studio Starter',
      aspectRatio: '16:9',
      project: DEFAULT_PROJECT,
    },
  ];
}

export default function App() {
  const [project, setProject] = useState<VideoProject>(createInitialProject);
  const [savedArtifacts, setSavedArtifacts] = useState<SavedArtifact[]>(
    createInitialSavedArtifacts
  );
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [activeTab, setActiveTab] = useState<SidebarTab>('scenes');
  const [selectedSceneIndex, setSelectedSceneIndex] = useState<number>(0);

  // AI Generation states
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  // Audio state
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const synthTimerRef = useRef<number | null>(null);

  // Canvas & Recording state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const isLoopingRef = useRef<boolean>(true);
  const isRecordingRef = useRef<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingProgress, setRecordingProgress] = useState<number>(0);

  // Artifact preview modal state
  const [previewArtifact, setPreviewArtifact] = useState<{
    title: string;
    project: VideoProject;
    aspectRatio: AspectRatio;
  } | null>(null);

  const totalDuration = getTotalDuration(project.scenes);
  const playbackInfo = getSceneAtTime(project.scenes, currentTime);
  const editedScene = project.scenes[selectedSceneIndex] || project.scenes[0];

  // Persist project & artifacts cleanly
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROJECT, JSON.stringify(project));
    } catch {
      // ignore storage quota
    }
  }, [project]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ARTIFACTS, JSON.stringify(savedArtifacts));
    } catch {
      // ignore storage quota
    }
  }, [savedArtifacts]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    isLoopingRef.current = isLooping;
  }, [isLooping]);

  const showToast = useCallback((msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3500);
  }, []);

  // Web Audio Synthesizer for background mood
  const stopAudioSynth = useCallback(() => {
    if (synthTimerRef.current) {
      clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
  }, []);

  const startAudioSynth = useCallback(
    (mood: MusicMood) => {
      stopAudioSynth();
      try {
        if (!audioCtxRef.current) {
          const AudioCtx =
            window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume();
        }

        const playChord = () => {
          if (!isPlayingRef.current || isMuted) return;
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          let baseFreq = 220;
          if (mood === 'upbeat') baseFreq = 330;
          if (mood === 'cinematic') baseFreq = 164.81;
          if (mood === 'energetic') baseFreq = 261.63;
          if (mood === 'ambient') baseFreq = 196;

          osc.type = mood === 'cinematic' ? 'sawtooth' : mood === 'lofi' ? 'sine' : 'triangle';
          const notes = [baseFreq, baseFreq * 1.25, baseFreq * 1.5, baseFreq * 2];
          notes.forEach((freq, idx) => {
            osc.frequency.setValueAtTime(freq, now + idx * 0.4);
          });

          gain.gain.setValueAtTime(0.018, now);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.75);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 1.75);
        };

        playChord();
        synthTimerRef.current = window.setInterval(playChord, 1800);
      } catch {
        // ignore audio errors
      }
    },
    [isMuted, stopAudioSynth]
  );

  useEffect(() => {
    if (isPlaying && !isMuted) {
      startAudioSynth(project.musicMood);
    } else {
      stopAudioSynth();
    }
    return () => stopAudioSynth();
  }, [isPlaying, isMuted, project.musicMood, startAudioSynth, stopAudioSynth]);

  // Smooth 60fps requestAnimationFrame Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = getCanvasDimensions(aspectRatio);
    canvas.width = width;
    canvas.height = height;

    let rafId = 0;
    let lastTs = performance.now();
    let lastUiSync = 0;

    const drawFrame = () => {
      renderVideoFrame(ctx, project, aspectRatio, timeRef.current, () => {
        if (!isPlayingRef.current) {
          renderVideoFrame(ctx, project, aspectRatio, timeRef.current);
        }
      });
    };

    // Immediate render when project/time/aspectRatio changes while paused
    drawFrame();

    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      if (isPlayingRef.current) {
        let nextTime = timeRef.current + dt;
        if (nextTime >= totalDuration) {
          if (isLoopingRef.current && !isRecordingRef.current) {
            nextTime = nextTime % totalDuration;
          } else {
            nextTime = totalDuration;
            timeRef.current = nextTime;
            setCurrentTime(nextTime);
            setIsPlaying(false);
            isPlayingRef.current = false;
            drawFrame();
            return;
          }
        }
        timeRef.current = nextTime;
        drawFrame();

        if (now - lastUiSync > 45) {
          lastUiSync = now;
          setCurrentTime(nextTime);
        }
        rafId = requestAnimationFrame(loop);
      }
    };

    if (isPlaying) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, project, aspectRatio, totalDuration]);

  // Keep canvas crisp when scrubbing while paused
  useEffect(() => {
    if (isPlaying) return;
    timeRef.current = currentTime;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      renderVideoFrame(ctx, project, aspectRatio, currentTime, () => {
        renderVideoFrame(ctx, project, aspectRatio, timeRef.current);
      });
    }
  }, [currentTime, isPlaying, project, aspectRatio]);

  // AI Script Generation
  const handleGenerateScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;

    setIsGenerating(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate storyboard');

      const generatedScenes: Scene[] = (data.scenes || []).map(
        (s: Partial<Scene>, idx: number) => ({
          id: `ai-scene-${Date.now()}-${idx}`,
          duration: Number(s.duration) || 2.5,
          titleText: s.titleText || `Scene ${idx + 1}`,
          subtitleText: s.subtitleText || '',
          colorTop: s.colorTop || '#0f172a',
          colorMid: s.colorMid || '#1e1b4b',
          colorBottom: s.colorBottom || '#07080d',
          animation: (['fade', 'zoom', 'slide', 'bounce', 'typewriter'].includes(
            String(s.animation)
          )
            ? s.animation
            : 'zoom') as AnimationStyle,
          artifact: ([
            'none',
            'bokeh',
            'starfield',
            'lightleak',
            'scanlines',
            'grain',
            'grid',
            'flashblur',
          ].includes(String(s.artifact))
            ? s.artifact
            : 'bokeh') as ArtifactEffect,
          sticker: s.sticker || '◆',
        })
      );

      setProject((prev) => ({
        ...prev,
        title: data.title || aiPrompt.slice(0, 40),
        musicMood: (['lofi', 'upbeat', 'cinematic', 'ambient', 'energetic'].includes(
          data.musicMood
        )
          ? data.musicMood
          : 'cinematic') as MusicMood,
        scenes: generatedScenes.length > 0 ? generatedScenes : prev.scenes,
      }));
      timeRef.current = 0;
      setCurrentTime(0);
      setSelectedSceneIndex(0);
      setIsPlaying(false);
      setActiveTab('scenes');
      showToast('Generated 10-second storyboard with motion artifacts.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error generating storyboard');
    } finally {
      setIsGenerating(false);
    }
  };

  // AI Atmospheric Backdrop Generation
  const handleGenerateAiImage = async () => {
    setIsGeneratingImage(true);
    setErrorMsg('');
    try {
      const promptText = `${editedScene.titleText} — ${editedScene.subtitleText}`;
      const res = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate backdrop');

      setProject((prev) => {
        const updated = [...prev.scenes];
        updated[selectedSceneIndex] = {
          ...updated[selectedSceneIndex],
          bgImage: data.imageUrl,
        };
        return { ...prev, scenes: updated };
      });
      showToast(`Applied custom AI backdrop to Scene ${selectedSceneIndex + 1}.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error generating backdrop');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Save current project snapshot to Artifacts library
  const handleSaveArtifact = () => {
    const newArtifact: SavedArtifact = {
      id: `artifact-${Date.now()}`,
      name: project.title || 'Untitled Reel',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      aspectRatio,
      project: JSON.parse(JSON.stringify(project)),
    };
    setSavedArtifacts((prev) => [newArtifact, ...prev.slice(0, 11)]);
    setActiveTab('artifacts');
    showToast('Saved runnable artifact to your studio library.');
  };

  // Download standalone HTML5 Canvas Artifact
  const handleDownloadHtmlArtifact = async (
    targetProject: VideoProject = project,
    targetRatio: AspectRatio = aspectRatio
  ) => {
    try {
      const html = await buildStandaloneHtmlArtifact(targetProject, targetRatio);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(targetProject.title || 'video-artifact')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-artifact.html`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded standalone playable HTML artifact.');
    } catch {
      setErrorMsg('Could not build standalone HTML artifact.');
    }
  };

  // Export WebM Video using 60fps canvas captureStream
  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsRecording(true);
    isRecordingRef.current = true;
    setRecordingProgress(0);
    timeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(true);
    isPlayingRef.current = true;

    try {
      const stream = canvas.captureStream(60);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(project.title || 'video')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}-10s.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setIsRecording(false);
        isRecordingRef.current = false;
        showToast('Exported 60fps WebM video successfully.');
      };

      recorder.start();

      const durationMs = totalDuration * 1000;
      const startedAt = Date.now();
      const progTimer = window.setInterval(() => {
        const pct = Math.min(100, Math.round(((Date.now() - startedAt) / durationMs) * 100));
        setRecordingProgress(pct);
        if (pct >= 100) clearInterval(progTimer);
      }, 200);

      window.setTimeout(() => {
        clearInterval(progTimer);
        setRecordingProgress(100);
        if (recorder.state !== 'inactive') recorder.stop();
        setIsPlaying(false);
        isPlayingRef.current = false;
      }, durationMs);
    } catch {
      setErrorMsg('WebM video recording is not supported in this browser.');
      setIsRecording(false);
      isRecordingRef.current = false;
      setIsPlaying(false);
    }
  };

  const updateActiveSceneField = <K extends keyof Scene>(field: K, value: Scene[K]) => {
    setProject((prev) => {
      const updated = [...prev.scenes];
      updated[selectedSceneIndex] = {
        ...updated[selectedSceneIndex],
        [field]: value,
      };
      return { ...prev, scenes: updated };
    });
  };

  const applyArtifactToAllScenes = (artifact: ArtifactEffect) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => ({ ...s, artifact })),
    }));
    showToast('Applied motion artifact to all scenes.');
  };

  const addScene = () => {
    if (project.scenes.length >= 6) return;
    const newScene: Scene = {
      id: `scene-${Date.now()}`,
      duration: 2.0,
      titleText: 'New Scene',
      subtitleText: 'Add a concise caption',
      colorTop: '#0f172a',
      colorMid: '#1e1b4b',
      colorBottom: '#07080d',
      animation: 'fade',
      artifact: 'bokeh',
      sticker: '✦',
    };
    setProject((prev) => ({ ...prev, scenes: [...prev.scenes, newScene] }));
    setSelectedSceneIndex(project.scenes.length);
  };

  const removeScene = (index: number) => {
    if (project.scenes.length <= 1) return;
    const updated = project.scenes.filter((_, idx) => idx !== index);
    setProject((prev) => ({ ...prev, scenes: updated }));
    if (selectedSceneIndex >= updated.length) {
      setSelectedSceneIndex(updated.length - 1);
    }
  };

  const jumpToScene = (idx: number) => {
    setSelectedSceneIndex(idx);
    let t = 0;
    for (let i = 0; i < idx; i++) {
      t += project.scenes[i].duration;
    }
    setIsPlaying(false);
    timeRef.current = t;
    setCurrentTime(t);
  };

  const currentArtifactMeta =
    ARTIFACT_EFFECTS.find((a) => a.id === playbackInfo.scene.artifact) || ARTIFACT_EFFECTS[0];

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-100 flex flex-col">
      {/* Top Bar: Clean single-row contract */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#07080d]/90 backdrop-blur-xl px-6 h-16 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
            <Film className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={project.title}
            onChange={(e) => setProject((prev) => ({ ...prev, title: e.target.value }))}
            aria-label="Project title"
            className="bg-transparent text-base font-semibold tracking-tight text-white focus:outline-none focus-visible:ring-1 focus-visible:ring-indigo-400 rounded px-1.5 py-0.5 truncate max-w-[260px]"
          />
        </div>

        {/* Aspect Ratio Segmented Control */}
        <div
          className="hidden md:flex items-center gap-1 p-1 bg-white/5 border border-white/10 rounded-lg"
          role="group"
          aria-label="Canvas aspect ratio"
        >
          <button
            onClick={() => setAspectRatio('16:9')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              aspectRatio === '16:9'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            16:9
          </button>
          <button
            onClick={() => setAspectRatio('9:16')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              aspectRatio === '9:16'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            9:16
          </button>
          <button
            onClick={() => setAspectRatio('1:1')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              aspectRatio === '1:1'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            1:1
          </button>
        </div>

        {/* Primary Export Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => handleDownloadHtmlArtifact(project, aspectRatio)}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            HTML Artifact
          </button>
          <button
            onClick={handleExportVideo}
            disabled={isRecording}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isRecording ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Exporting {recordingProgress}%
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Export WebM
              </>
            )}
          </button>
        </div>
      </header>

      {/* Alerts */}
      {(errorMsg || successMsg) && (
        <div className="max-w-[1400px] mx-auto w-full px-6 pt-4">
          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-200 px-4 py-2.5 rounded-xl text-xs flex items-center justify-between">
              <span>{errorMsg}</span>
              <button
                onClick={() => setErrorMsg('')}
                className="text-red-300 hover:text-white px-2"
              >
                Dismiss
              </button>
            </div>
          )}
          {successMsg && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 px-4 py-2.5 rounded-xl text-xs flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Inspector & Controls */}
        <section className="lg:col-span-5 bg-slate-900/70 border border-white/10 rounded-2xl p-5 flex flex-col gap-5">
          {/* Segmented Navigation Tabs */}
          <div className="grid grid-cols-5 gap-1 p-1 bg-black/40 rounded-xl border border-white/10">
            {[
              { id: 'scenes', label: 'Scenes', icon: Layers },
              { id: 'artifacts', label: 'Artifacts', icon: Sparkles },
              { id: 'media', label: 'Visuals', icon: ImageIcon },
              { id: 'ai', label: 'Script', icon: Wand2 },
              { id: 'audio', label: 'Audio', icon: Music },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as SidebarTab)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Scene Selector Strip (shared across Scenes, Artifacts, Visuals) */}
          {(activeTab === 'scenes' || activeTab === 'artifacts' || activeTab === 'media') && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  Storyboard ({project.scenes.length} scenes · {totalDuration.toFixed(1)}s)
                </span>
                {activeTab === 'scenes' && (
                  <button
                    onClick={addScene}
                    disabled={project.scenes.length >= 6}
                    className="flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add scene
                  </button>
                )}
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {project.scenes.map((scene, idx) => (
                  <button
                    key={scene.id}
                    onClick={() => jumpToScene(idx)}
                    className={`px-3 py-2 rounded-lg border text-left transition-colors shrink-0 ${
                      selectedSceneIndex === idx
                        ? 'bg-indigo-600/20 border-indigo-500/60 text-white'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">Scene {idx + 1}</div>
                    <div className="text-[11px] font-mono tabular-nums opacity-75">
                      {scene.duration.toFixed(1)}s
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 1: SCENES */}
          {activeTab === 'scenes' && (
            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Edit Scene {selectedSceneIndex + 1}
                </h2>
                {project.scenes.length > 1 && (
                  <button
                    onClick={() => removeScene(selectedSceneIndex)}
                    className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1.5">
                    Duration (seconds)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="6"
                    value={editedScene.duration}
                    onChange={(e) =>
                      updateActiveSceneField(
                        'duration',
                        Math.max(0.5, Math.min(8, parseFloat(e.target.value) || 2.5))
                      )
                    }
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1.5">Emblem / Emoji</label>
                  <input
                    type="text"
                    maxLength={4}
                    value={editedScene.sticker}
                    onChange={(e) => updateActiveSceneField('sticker', e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white text-center focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Headline</label>
                <input
                  type="text"
                  value={editedScene.titleText}
                  onChange={(e) => updateActiveSceneField('titleText', e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Subtitle</label>
                <input
                  type="text"
                  value={editedScene.subtitleText}
                  onChange={(e) => updateActiveSceneField('subtitleText', e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Motion Curve</label>
                <select
                  value={editedScene.animation}
                  onChange={(e) =>
                    updateActiveSceneField('animation', e.target.value as AnimationStyle)
                  }
                  className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="zoom">Smooth Zoom</option>
                  <option value="slide">Slide Up</option>
                  <option value="fade">Cross Fade</option>
                  <option value="bounce">Spring Bounce</option>
                  <option value="typewriter">Typewriter Reveal</option>
                </select>
              </div>

              {/* Teaser / Reel Look Controls */}
              <div className="pt-3 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300">
                    Teaser Style &amp; Transitions
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setProject(JSON.parse(JSON.stringify(TEASER_REEL_PROJECT)));
                      setAspectRatio('9:16');
                      setSelectedSceneIndex(0);
                      timeRef.current = 0;
                      setCurrentTime(0);
                      setIsPlaying(true);
                      showToast('Loaded Vertical 9:16 Teaser Cut.');
                    }}
                    className="text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap"
                  >
                    Load 9:16 teaser preset
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(['editorial', 'teaser'] as TextStyle[]).map((style) => {
                    const active = (project.textStyle || 'editorial') === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setProject((prev) => ({ ...prev, textStyle: style }))}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                          active
                            ? 'bg-indigo-600/20 border-indigo-500/60 text-white'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {style === 'teaser' ? 'Bold Teaser (Caps)' : 'Editorial Clean'}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Bottom Watermark</label>
                    <input
                      type="text"
                      value={project.watermarkText || ''}
                      placeholder="STUDIO REEL"
                      onChange={(e) =>
                        setProject((prev) => ({ ...prev, watermarkText: e.target.value }))
                      }
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Badge Label</label>
                    <input
                      type="text"
                      value={editedScene.badgeText || ''}
                      placeholder="PREMIERE"
                      onChange={(e) => updateActiveSceneField('badgeText', e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>Backdrop Blur</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {Math.round(editedScene.blurAmount ?? 0)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={editedScene.blurAmount ?? 0}
                    onChange={(e) =>
                      updateActiveSceneField('blurAmount', parseFloat(e.target.value))
                    }
                    className="studio-scrubber w-full cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => updateActiveSceneField('flashOnCut', !editedScene.flashOnCut)}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      editedScene.flashOnCut
                        ? 'bg-indigo-600/20 border-indigo-500/60 text-white'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {editedScene.flashOnCut ? 'Flash on Cut: On' : 'Flash on Cut: Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateActiveSceneField('rackFocus', !editedScene.rackFocus)}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      editedScene.rackFocus
                        ? 'bg-indigo-600/20 border-indigo-500/60 text-white'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {editedScene.rackFocus ? 'Rack Focus: On' : 'Rack Focus: Off'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ARTIFACTS (Motion Overlay Effects + Saved Runnable Artifacts) */}
          {activeTab === 'artifacts' && (
            <div className="pt-4 border-t border-white/10 space-y-5">
              {/* Motion Artifact Overlays */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    Scene {selectedSceneIndex + 1} Motion Artifact
                  </h2>
                  <button
                    onClick={() => applyArtifactToAllScenes(editedScene.artifact)}
                    className="text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap"
                  >
                    Apply to all scenes
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ARTIFACT_EFFECTS.map((effect) => {
                    const selected = editedScene.artifact === effect.id;
                    return (
                      <button
                        key={effect.id}
                        onClick={() => updateActiveSceneField('artifact', effect.id)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          selected
                            ? 'bg-indigo-600/20 border-indigo-500/60 text-white'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <div className="text-xs font-semibold">{effect.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                          {effect.description}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                    <span className="flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5" />
                      Artifact Intensity
                    </span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {Math.round(project.globalArtifactIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={project.globalArtifactIntensity}
                    onChange={(e) =>
                      setProject((prev) => ({
                        ...prev,
                        globalArtifactIntensity: parseFloat(e.target.value),
                      }))
                    }
                    className="studio-scrubber w-full cursor-pointer"
                  />
                </div>
              </div>

              {/* Saved Runnable Artifacts */}
              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Saved Video Artifacts</h3>
                    <p className="text-xs text-slate-400">
                      Run smooth 60fps previews or export standalone HTML players
                    </p>
                  </div>
                  <button
                    onClick={handleSaveArtifact}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save snapshot
                  </button>
                </div>

                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                  {savedArtifacts.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/10 bg-white/[0.03]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {item.aspectRatio} · {item.project.scenes.length} scenes · {item.createdAt}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() =>
                            setPreviewArtifact({
                              title: item.name,
                              project: item.project,
                              aspectRatio: item.aspectRatio,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                        >
                          Run
                        </button>
                        <button
                          onClick={() => {
                            setProject(JSON.parse(JSON.stringify(item.project)));
                            setAspectRatio(item.aspectRatio);
                            setSelectedSceneIndex(0);
                            timeRef.current = 0;
                            setCurrentTime(0);
                            showToast(`Loaded "${item.name}" into editor.`);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-[11px] font-medium transition-colors whitespace-nowrap"
                        >
                          Load
                        </button>
                        <button
                          onClick={() =>
                            handleDownloadHtmlArtifact(item.project, item.aspectRatio)
                          }
                          title="Download standalone HTML artifact"
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {savedArtifacts.length > 1 && (
                          <button
                            onClick={() =>
                              setSavedArtifacts((prev) => prev.filter((a) => a.id !== item.id))
                            }
                            title="Delete artifact"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: VISUALS */}
          {activeTab === 'media' && (
            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Scene {selectedSceneIndex + 1} Backdrop
                  </h2>
                  <p className="text-xs text-slate-400">
                    Choose a studio photograph or generate a custom backdrop
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            updateActiveSceneField('bgImage', reader.result);
                            showToast(`Uploaded backdrop for Scene ${selectedSceneIndex + 1}.`);
                          }
                        };
                        reader.readAsDataURL(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    onClick={handleGenerateAiImage}
                    disabled={isGeneratingImage}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isGeneratingImage ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Backdrop
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {STUDIO_BACKDROPS.map((backdrop) => {
                  const active = editedScene.bgImage === backdrop.imageUrl;
                  return (
                    <button
                      key={backdrop.id}
                      onClick={() => {
                        updateActiveSceneField('bgImage', backdrop.imageUrl);
                        updateActiveSceneField('colorTop', backdrop.colorTop);
                        updateActiveSceneField('colorMid', backdrop.colorMid);
                        updateActiveSceneField('colorBottom', backdrop.colorBottom);
                      }}
                      className={`group relative rounded-xl overflow-hidden border text-left transition-colors ${
                        active
                          ? 'border-indigo-500 ring-1 ring-indigo-500'
                          : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="aspect-video w-full bg-gradient-to-br from-slate-800 to-slate-950 relative">
                        <img
                          src={backdrop.imageUrl}
                          alt={backdrop.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                        <span className="absolute bottom-2 left-2.5 right-2.5 text-[11px] font-medium text-white truncate">
                          {backdrop.name}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 pt-2">
                <span className="text-xs font-medium text-slate-400 block">
                  Clean Gradient Palettes
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {GRADIENT_PRESETS.map((grad) => (
                    <button
                      key={grad.name}
                      onClick={() => {
                        updateActiveSceneField('bgImage', undefined);
                        updateActiveSceneField('colorTop', grad.colorTop);
                        updateActiveSceneField('colorMid', grad.colorMid);
                        updateActiveSceneField('colorBottom', grad.colorBottom);
                      }}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-slate-200 font-medium transition-colors"
                    >
                      <span
                        className="w-5 h-5 rounded-md border border-white/20 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${grad.colorTop}, ${grad.colorMid})`,
                        }}
                      />
                      <span className="truncate">{grad.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AI SCRIPT */}
          {activeTab === 'ai' && (
            <form onSubmit={handleGenerateScript} className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-white">AI Storyboard Builder</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Describe your topic to generate four timed scenes with matching motion artifacts.
                </p>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Video concept</label>
                <textarea
                  rows={4}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g., Minimalist wireless headphones launch with smooth dark lighting..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="space-y-2">
                <span className="text-xs text-slate-400 block">Starter prompts</span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.name}
                      type="button"
                      onClick={() => setAiPrompt(tpl.prompt)}
                      className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 rounded-lg text-slate-300 transition-colors"
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={isGenerating || !aiPrompt.trim()}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-xl font-semibold text-xs transition-colors disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Generating Storyboard...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    Generate 10s Storyboard
                  </>
                )}
              </button>
            </form>
          )}

          {/* TAB 5: AUDIO */}
          {activeTab === 'audio' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Synthesized Soundtrack</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Choose the live Web Audio chord texture played during preview
                </p>
              </div>

              <div className="space-y-2">
                {(
                  [
                    {
                      id: 'cinematic',
                      label: 'Cinematic Orchestral',
                      desc: 'Deep dramatic swells and warm sustained pads',
                    },
                    {
                      id: 'upbeat',
                      label: 'Upbeat Teaser',
                      desc: 'Bright rhythmic harmonic progression',
                    },
                    {
                      id: 'lofi',
                      label: 'Lo-Fi Calm',
                      desc: 'Warm sine-wave chords for relaxed storytelling',
                    },
                    {
                      id: 'energetic',
                      label: 'Energetic Pulse',
                      desc: 'Crisp electronic arpeggiated tones',
                    },
                    {
                      id: 'ambient',
                      label: 'Spacious Ambient',
                      desc: 'Floating minimalist tonal atmosphere',
                    },
                  ] as Array<{ id: MusicMood; label: string; desc: string }>
                ).map((mood) => {
                  const selected = project.musicMood === mood.id;
                  return (
                    <button
                      key={mood.id}
                      onClick={() => setProject((prev) => ({ ...prev, musicMood: mood.id }))}
                      className={`w-full p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between ${
                        selected
                          ? 'bg-indigo-600/20 border-indigo-500/60 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold">{mood.label}</div>
                        <div className="text-[11px] text-slate-400">{mood.desc}</div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-indigo-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Live 60fps Canvas Preview & Timeline */}
        <section className="lg:col-span-7 flex flex-col gap-5">
          {/* Canvas Stage */}
          <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs text-slate-400 truncate">
                Scene {playbackInfo.sceneIndex + 1} of {project.scenes.length}
                <span aria-hidden="true"> · </span>
                {currentArtifactMeta.name}
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{aspectRatio}</span>
              </div>
              <button
                onClick={() =>
                  setPreviewArtifact({
                    title: project.title || 'Live Preview Artifact',
                    project,
                    aspectRatio,
                  })
                }
                className="text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0"
              >
                Launch artifact player
              </button>
            </div>

            <div className="bg-black/70 rounded-xl border border-white/10 flex items-center justify-center p-4 min-h-[340px]">
              <div
                className={`overflow-hidden rounded-lg bg-black shadow-2xl ${
                  aspectRatio === '9:16'
                    ? 'w-[280px] aspect-[9/16]'
                    : aspectRatio === '1:1'
                      ? 'w-[390px] aspect-square'
                      : 'w-full aspect-video'
                }`}
              >
                <canvas ref={canvasRef} className="w-full h-full block" />
              </div>
            </div>
          </div>

          {/* Playback & Timeline Scrubber */}
          <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (!isPlaying && currentTime >= totalDuration) {
                      timeRef.current = 0;
                      setCurrentTime(0);
                    }
                    setIsPlaying((prev) => !prev);
                  }}
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    timeRef.current = 0;
                    setCurrentTime(0);
                  }}
                  aria-label="Restart timeline"
                  className="p-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsLooping((prev) => !prev)}
                  aria-label="Toggle loop playback"
                  title={isLooping ? 'Loop enabled' : 'Loop disabled'}
                  className={`p-2.5 rounded-lg border transition-colors ${
                    isLooping
                      ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <Repeat className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsMuted((prev) => !prev)}
                  aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                  className={`p-2.5 rounded-lg border transition-colors ${
                    isMuted
                      ? 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                      : 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300'
                  }`}
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>

              <div className="text-sm font-mono tabular-nums font-medium text-slate-200">
                {currentTime.toFixed(1)}s{' '}
                <span className="text-slate-500">/ {totalDuration.toFixed(1)}s</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.02}
                value={currentTime}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setIsPlaying(false);
                  timeRef.current = val;
                  setCurrentTime(val);
                }}
                aria-label="Timeline scrubber"
                className="studio-scrubber w-full cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500">
                <span>0.0s</span>
                <span>{(totalDuration * 0.25).toFixed(1)}s</span>
                <span>{(totalDuration * 0.5).toFixed(1)}s</span>
                <span>{(totalDuration * 0.75).toFixed(1)}s</span>
                <span>{totalDuration.toFixed(1)}s</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <ArtifactPreviewModal
        isOpen={Boolean(previewArtifact)}
        onClose={() => setPreviewArtifact(null)}
        title={previewArtifact?.title || ''}
        project={previewArtifact?.project || project}
        aspectRatio={previewArtifact?.aspectRatio || aspectRatio}
        onDownloadHtml={() =>
          handleDownloadHtmlArtifact(
            previewArtifact?.project || project,
            previewArtifact?.aspectRatio || aspectRatio
          )
        }
      />
    </div>
  );
}
