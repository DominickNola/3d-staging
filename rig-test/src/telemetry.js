/**
 * Real-Time GPU / FPS Telemetry, 2-Minute Thermal Soak Timer & Benchmark Report Exporter
 */
const WINDOW_SIZE = 240; // ~4 seconds at 60fps for rolling 1%-Low & Avg
const SOAK_DURATION_SEC = 120; // 2-minute sustained soak

export class RigTelemetry {
  constructor(renderer) {
    this.renderer = renderer;
    this.gpuString = this._detectGPU(renderer);
    this.frameTimes = []; // rolling ms samples
    this.worstSpikeMs = 0;
    this.lastFrameMs = 16.67;

    // 2-minute sustained soak state
    this.soakActive = false;
    this.soakElapsed = 0;
    this.soakSamples = [];
    this.soakFirst15AvgFps = null;
    this.soakDone = false;
  }

  _detectGPU(renderer) {
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || 'WebGL2 GPU';
      }
      return gl.getParameter(gl.RENDERER) || 'WebGL2 GPU';
    } catch {
      return 'WebGL2 GPU';
    }
  }

  resetStats() {
    this.frameTimes.length = 0;
    this.worstSpikeMs = 0;
  }

  startSoak() {
    this.soakActive = true;
    this.soakDone = false;
    this.soakElapsed = 0;
    this.soakSamples = [];
    this.soakFirst15AvgFps = null;
    this.resetStats();
  }

  stopSoak() {
    this.soakActive = false;
  }

  recordFrame(frameMs) {
    if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 2000) return;
    this.lastFrameMs = frameMs;
    if (frameMs > this.worstSpikeMs) this.worstSpikeMs = frameMs;

    this.frameTimes.push(frameMs);
    if (this.frameTimes.length > WINDOW_SIZE) {
      this.frameTimes.shift();
    }

    if (this.soakActive) {
      this.soakElapsed += frameMs / 1000;
      this.soakSamples.push(frameMs);

      if (this.soakFirst15AvgFps === null && this.soakElapsed >= 15) {
        const sum = this.soakSamples.reduce((a, b) => a + b, 0);
        this.soakFirst15AvgFps = 1000 / (sum / this.soakSamples.length);
      }

      if (this.soakElapsed >= SOAK_DURATION_SEC) {
        this.soakElapsed = SOAK_DURATION_SEC;
        this.soakActive = false;
        this.soakDone = true;
      }
    }
  }

  getMetrics({ activeTriangles = 0, activeSplats = 0 } = {}) {
    const samples = this.frameTimes;
    const n = samples.length;
    const curFps = this.lastFrameMs > 0 ? 1000 / this.lastFrameMs : 0;

    let avgMs = this.lastFrameMs;
    let onePctLowFps = curFps;
    if (n > 0) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += samples[i];
      avgMs = sum / n;

      // 1%-Low FPS = average of the slowest 1% frames (at least 1 frame)
      const sorted = samples.slice().sort((a, b) => b - a);
      const slowCount = Math.max(1, Math.ceil(n * 0.01));
      let slowSum = 0;
      for (let i = 0; i < slowCount; i++) slowSum += sorted[i];
      onePctLowFps = 1000 / (slowSum / slowCount);
    }

    const avgFps = avgMs > 0 ? 1000 / avgMs : 0;
    const info = this.renderer.info;
    const canvas = this.renderer.domElement;
    const jsHeapMb =
      performance && performance.memory
        ? Math.round(performance.memory.usedJSHeapSize / (1024 * 1024))
        : null;

    // Soak thermal throttle delta (if soak ran >= 15s)
    let soakDeltaPct = null;
    if (this.soakFirst15AvgFps && this.soakFirst15AvgFps > 0 && this.soakSamples.length > 60) {
      const tail = this.soakSamples.slice(-180);
      const tailAvgFps = 1000 / (tail.reduce((a, b) => a + b, 0) / tail.length);
      soakDeltaPct = Math.round(((tailAvgFps - this.soakFirst15AvgFps) / this.soakFirst15AvgFps) * 100);
    }

    return {
      curFps: Math.round(curFps),
      avgFps: Math.round(avgFps * 10) / 10,
      onePctLowFps: Math.round(onePctLowFps * 10) / 10,
      worstSpikeMs: Math.round(this.worstSpikeMs * 10) / 10,
      frameTimeMs: Math.round(avgMs * 10) / 10,
      drawCalls: info.render.calls,
      renderedTris: info.render.triangles,
      activeTriangles,
      activeSplats,
      textures: info.memory.textures,
      geometries: info.memory.geometries,
      jsHeapMb,
      bufferW: canvas.width,
      bufferH: canvas.height,
      soakActive: this.soakActive,
      soakDone: this.soakDone,
      soakElapsed: this.soakElapsed,
      soakDeltaPct,
    };
  }

  formatReport(state, metrics) {
    const soakLine = this.soakDone || this.soakActive
      ? `${Math.round(metrics.soakElapsed)}s / ${SOAK_DURATION_SEC}s${metrics.soakDeltaPct !== null ? ` (thermal drift: ${metrics.soakDeltaPct > 0 ? '+' : ''}${metrics.soakDeltaPct}%)` : ''}`
      : 'Not run';

    const memStr = `Textures: ${metrics.textures} | Geoms: ${metrics.geometries}${metrics.jsHeapMb !== null ? ` | JS Heap: ${metrics.jsHeapMb} MB` : ''}`;

    return [
      `=== 3D STAGING RIG BENCHMARK REPORT ===`,
      `GPU: ${this.gpuString}`,
      `Device/UA: ${navigator.platform || 'Browser'} | DPR: ${(window.devicePixelRatio || 1).toFixed(2)}`,
      `Resolution Mode: ${state.resMode} (${metrics.bufferW}x${metrics.bufferH} px)`,
      `Character Tier: T${state.tier} (${state.tierLabel}) | Main Dancers: ${state.mainCount} | GPU Crowd: ${state.crowdCount}`,
      `DJ Booth Mode: ${state.djMode} | Stage FX: ${state.fullFx ? 'FULL STAGE FX' : 'BARE'} | Camera: ${state.camMode}`,
      `Motion: ${state.bpm} BPM | Move: ${state.moveKey.toUpperCase()} | Layers: ${state.layerLabel}`,
      `FPS: Avg ${metrics.avgFps} | 1%-Low ${metrics.onePctLowFps} | Cur ${metrics.curFps}`,
      `Frame Time: ${metrics.frameTimeMs} ms | Worst Spike: ${metrics.worstSpikeMs} ms`,
      `GPU Load: ${metrics.drawCalls} draw calls | ${metrics.renderedTris.toLocaleString()} rendered tris (${metrics.activeTriangles.toLocaleString()} cast tris) | ${metrics.activeSplats.toLocaleString()} splats`,
      `Memory: ${memStr}`,
      `2-Min Soak: ${soakLine}`,
    ].join('\n');
  }
}
