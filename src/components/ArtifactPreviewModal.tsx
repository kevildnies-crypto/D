import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw, X } from 'lucide-react';
import type { AspectRatio, VideoProject } from '../types/studio';
import { getCanvasDimensions, getTotalDuration, renderVideoFrame } from '../lib/canvasRenderer';

interface ArtifactPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  project: VideoProject;
  aspectRatio: AspectRatio;
  onDownloadHtml: () => void;
}

export const ArtifactPreviewModal: React.FC<ArtifactPreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  project,
  aspectRatio,
  onDownloadHtml,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [displayTime, setDisplayTime] = useState(0);
  const timeRef = useRef(0);
  const isPlayingRef = useRef(true);
  const totalDuration = getTotalDuration(project.scenes);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    if (!isOpen) return;
    timeRef.current = 0;
    setDisplayTime(0);
    setIsPlaying(true);
    isPlayingRef.current = true;

    let rafId = 0;
    let lastTs = performance.now();
    let lastUiUpdate = 0;

    const { width, height } = getCanvasDimensions(aspectRatio);
    if (canvasRef.current) {
      canvasRef.current.width = width;
      canvasRef.current.height = height;
    }

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      if (isPlayingRef.current) {
        timeRef.current = (timeRef.current + dt) % totalDuration;
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        renderVideoFrame(ctx, project, aspectRatio, timeRef.current);
      }

      if (now - lastUiUpdate > 50) {
        lastUiUpdate = now;
        setDisplayTime(timeRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, project, aspectRatio, totalDuration]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Artifact player: ${title}`}
    >
      <div className="w-full max-w-4xl bg-slate-950 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-white truncate">{title}</h2>
            <p className="text-xs text-slate-400">
              Standalone 60fps artifact player · {aspectRatio} · {totalDuration.toFixed(1)}s loop
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onDownloadHtml}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download HTML Artifact
            </button>
            <button
              onClick={onClose}
              aria-label="Close artifact player"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-black/70 flex items-center justify-center p-6">
          <div
            className={`overflow-hidden rounded-xl border border-white/10 bg-black ${
              aspectRatio === '9:16'
                ? 'w-[280px] aspect-[9/16]'
                : aspectRatio === '1:1'
                  ? 'w-[400px] aspect-square'
                  : 'w-full max-w-3xl aspect-video'
            }`}
          >
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex items-center gap-4 bg-slate-900/60">
          <button
            onClick={() => setIsPlaying((prev) => !prev)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            onClick={() => {
              timeRef.current = 0;
              setDisplayTime(0);
              setIsPlaying(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart
          </button>

          <input
            type="range"
            min={0}
            max={totalDuration}
            step={0.02}
            value={displayTime}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              setIsPlaying(false);
              timeRef.current = val;
              setDisplayTime(val);
            }}
            aria-label="Seek artifact timeline"
            className="studio-scrubber flex-1 cursor-pointer"
          />

          <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
            {displayTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
          </span>
        </div>
      </div>
    </div>
  );
};
