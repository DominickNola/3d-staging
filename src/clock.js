/**
 * Deterministic master beat/bar/phrase clock for 3D Staging.
 * Adapted from Miami Night Out's StageClock with phrase tracking (4-bar & 8-bar)
 * and Beat-1 event hooks for quantized venue swaps and phrase-locked cameras.
 */
export function createStageClock(initialBpm = 124) {
  const state = {
    bpm: clampBpm(initialBpm),
    beatOriginMs: performance.now(),
    lastBar: -1,
    lastBeat: -1,
    lastPhrase4: -1,
    lastPhrase8: -1,
    paused: false,
    pausedTotalBeats: 0,
  };

  function clampBpm(val) {
    if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return 124;
    return Math.min(180, Math.max(70, Math.round(val)));
  }

  function getTotalBeats(nowMs) {
    if (state.paused) return state.pausedTotalBeats;
    const beatDurMs = 60000 / state.bpm;
    return Math.max(0, (nowMs - state.beatOriginMs) / beatDurMs);
  }

  function setBPM(nextBpm, nowMs = performance.now()) {
    const beats = getTotalBeats(nowMs);
    state.bpm = clampBpm(nextBpm);
    state.beatOriginMs = nowMs - beats * (60000 / state.bpm);
    state.pausedTotalBeats = beats;
    return state.bpm;
  }

  function changeBPM(delta, nowMs = performance.now()) {
    return setBPM(state.bpm + delta, nowMs);
  }

  function snapToBeatOne(nowMs = performance.now()) {
    state.beatOriginMs = nowMs;
    state.pausedTotalBeats = 0;
    state.lastBar = -1;
    state.lastBeat = -1;
    state.lastPhrase4 = -1;
    state.lastPhrase8 = -1;
  }

  function togglePause(nowMs = performance.now()) {
    if (!state.paused) {
      state.pausedTotalBeats = getTotalBeats(nowMs);
      state.paused = true;
    } else {
      state.beatOriginMs = nowMs - state.pausedTotalBeats * (60000 / state.bpm);
      state.paused = false;
    }
    return state.paused;
  }

  function tick(nowMs = performance.now()) {
    const totalBeats = getTotalBeats(nowMs);
    const beatIndex = Math.floor(totalBeats);
    const beatPhase = totalBeats % 1.0;        // 0..1 within current beat
    const beatInBar = beatIndex % 4;           // 0, 1, 2, 3
    const totalBars = Math.floor(totalBeats / 4);
    const barPhase = (totalBeats % 4) / 4;     // 0..1 within 1 bar

    // 4-bar (16-beat) and 8-bar (32-beat) musical phrases
    const phrase4Index = Math.floor(totalBeats / 16);
    const phrase4Phase = (totalBeats % 16) / 16;
    const phrase8Index = Math.floor(totalBeats / 32);
    const phrase8Phase = (totalBeats % 32) / 32;

    const beatChanged = beatIndex !== state.lastBeat;
    const barChanged = totalBars !== state.lastBar;
    const phrase4Changed = phrase4Index !== state.lastPhrase4;
    const phrase8Changed = phrase8Index !== state.lastPhrase8;

    state.lastBeat = beatIndex;
    state.lastBar = totalBars;
    state.lastPhrase4 = phrase4Index;
    state.lastPhrase8 = phrase8Index;

    // Punchy exponential kick envelope (1.0 on Beat 1/2/3/4, fast decay)
    const beatPulse = Math.pow(1.0 - beatPhase, 3.2);
    const downbeatPulse = beatInBar === 0 ? Math.pow(1.0 - beatPhase, 2.2) : 0;

    return {
      bpm: state.bpm,
      paused: state.paused,
      totalBeats,
      beatIndex,
      beatPhase,
      beatInBar,
      totalBars,
      barPhase,
      phrase4Index,
      phrase4Phase,
      phrase8Index,
      phrase8Phase,
      beatChanged,
      barChanged,
      phrase4Changed,
      phrase8Changed,
      beatPulse,
      downbeatPulse,
    };
  }

  return {
    state,
    setBPM,
    changeBPM,
    snapToBeatOne,
    togglePause,
    tick,
  };
}
