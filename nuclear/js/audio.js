(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  /**
   * Web Audio Synthesizer for Nuclear Physics Lab:
   * - Crisp authentic Geiger-Mueller tube clicks when radioactive decays occur
   * - Subtle energetic thump / chime on Fission or Fusion events (when audio enabled)
   */
  class NuclearAudioEngine {
    constructor() {
      this.ctx = null;
      this.lastClickMs = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return true;
    }

    playGeigerClick() {
      const st = NuclearLab.state;
      if (st.mode !== 'radioactivity' || !st.radioactivity.geigerAudio || !st.playing) return;

      const nowMs = performance.now();
      // Prevent ultrasonic click saturation when hundreds of nuclei decay in the first 100ms
      if (nowMs - this.lastClickMs < 24) return;
      this.lastClickMs = nowMs;

      if (!this.ensureContext()) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1650 + Math.random() * 500, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.011);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.013);
    }
  }

  NuclearLab.audio = new NuclearAudioEngine();
})();
