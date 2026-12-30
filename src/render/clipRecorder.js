// 1-Click WebM Video Clip Exporter for Replay Theater & Auto-Director Highlight Reels.
// Composites the live 3D WebGL stage + golden lower-third director captions onto a clean
// 1280x720 max recording canvas and streams to MediaRecorder (.webm download).

import { pickSupportedMimeType } from '../game/highlightReel.js';
import { keepAwake } from './tween.js';

export function createClipRecorder({ stage, fps = 30 } = {}) {
  let state = null;

  function drawFrame() {
    if (!state) return;
    const { ctx, canvas, src, caption, sub } = state;
    // Render fresh frame so preserveDrawingBuffer=false never yields a blank copy.
    stage.render?.();
    ctx.fillStyle = '#0d0b10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);

    // Subtle cinema watermark + optional lower-third director caption baked into the WebM clip
    const w = canvas.width;
    const h = canvas.height;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 16, 0.72)';
    const badgeW = 196;
    ctx.fillRect(w - badgeW - 18, 16, badgeW, 28);
    ctx.strokeStyle = 'rgba(240, 207, 123, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(w - badgeW - 18, 16, badgeW, 28);
    ctx.fillStyle = '#f0cf7b';
    ctx.font = '700 12px Cinzel, Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('CRYPT SKIRMISH · REEL', w - badgeW - 6, 30);

    if (caption) {
      const boxH = sub ? 54 : 36;
      const boxY = h - boxH - 22;
      const grad = ctx.createLinearGradient(18, boxY, 440, boxY);
      grad.addColorStop(0, 'rgba(12, 10, 20, 0.9)');
      grad.addColorStop(1, 'rgba(12, 10, 20, 0.08)');
      ctx.fillStyle = grad;
      ctx.fillRect(18, boxY, Math.min(460, w - 36), boxH);
      ctx.fillStyle = '#f0cf7b';
      ctx.fillRect(18, boxY, 4, boxH);
      ctx.fillStyle = '#fff5dc';
      ctx.font = '700 16px Cinzel, Georgia, serif';
      ctx.fillText(caption, 32, boxY + 19);
      if (sub) {
        ctx.fillStyle = '#d4c9b4';
        ctx.font = '500 12px system-ui, sans-serif';
        ctx.fillText(sub, 32, boxY + 39);
      }
    }
    ctx.restore();
    keepAwake(150);
  }

  function start({ caption = '', sub = '', onTick = null } = {}) {
    if (state) return { ok: false, reason: 'Already recording' };
    if (typeof MediaRecorder === 'undefined') return { ok: false, reason: 'MediaRecorder is not supported in this browser.' };
    const src = stage?.dom;
    if (!src) return { ok: false, reason: '3D canvas unavailable.' };

    const scale = Math.min(1, 1280 / Math.max(1, src.width || 1280), 720 / Math.max(1, src.height || 720));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(320, Math.round((src.width || 1280) * scale));
    canvas.height = Math.max(180, Math.round((src.height || 720) * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') {
      return { ok: false, reason: 'Canvas video capture is not supported in this browser.' };
    }

    const mimeType = pickSupportedMimeType(MediaRecorder);
    const stream = canvas.captureStream(fps);
    const chunks = [];
    let recorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 })
        : new MediaRecorder(stream);
    } catch (err) {
      return { ok: false, reason: err?.message || 'Could not start MediaRecorder.' };
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const startedAt = performance.now();
    state = {
      canvas,
      ctx,
      src,
      stream,
      recorder,
      chunks,
      mimeType: mimeType || 'video/webm',
      caption,
      sub,
      startedAt,
      timer: 0,
    };

    drawFrame();
    recorder.start(200);
    state.timer = setInterval(() => {
      drawFrame();
      onTick?.((performance.now() - startedAt) / 1000);
    }, Math.round(1000 / fps));

    return { ok: true, mimeType: state.mimeType };
  }

  function setCaption(caption = '', sub = '') {
    if (!state) return;
    state.caption = caption;
    state.sub = sub;
  }

  function stop({ download = true } = {}) {
    if (!state) return Promise.resolve({ ok: false, reason: 'Not recording' });
    const cur = state;
    state = null;
    clearInterval(cur.timer);

    return new Promise((resolve) => {
      cur.recorder.onstop = () => {
        for (const tr of cur.stream.getTracks()) tr.stop();
        const blob = new Blob(cur.chunks, { type: cur.mimeType });
        const url = URL.createObjectURL(blob);
        const filename = `crypt-skirmish-highlight-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.webm`;
        if (download && typeof document !== 'undefined') {
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
        }
        resolve({
          ok: true,
          blob,
          url,
          filename,
          sizeKb: Math.round(blob.size / 1024),
          durationMs: Math.round(performance.now() - cur.startedAt),
        });
      };
      try { cur.recorder.stop(); } catch { resolve({ ok: false, reason: 'Recorder stopped early' }); }
    });
  }

  return { start, stop, setCaption, isRecording: () => !!state };
}
