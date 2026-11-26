(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  /**
   * Real-time Web Audio Synthesizer for:
   * - Mode 2 ('sound'): Acoustic interference at 3D Microphone M
   * - Mode 4 ('standing'): Tuning fork + resonant string hum (scaled up into audible octave when f < 80 Hz)
   */
  class SoundAudioEngine {
    constructor() {
      this.ctx = null;
      this.osc = null;
      this.harmonicOsc = null;
      this.harmonicGain = null;
      this.micGain = null;
      this.masterGain = null;
      this.lastRelativeAmp = 0;
      this.lastStandingRes = 1.0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();

        this.osc = this.ctx.createOscillator();
        this.osc.type = 'sine';
        this.osc.frequency.value = 343;

        this.harmonicOsc = this.ctx.createOscillator();
        this.harmonicOsc.type = 'sine';
        this.harmonicOsc.frequency.value = 686;

        this.harmonicGain = this.ctx.createGain();
        this.harmonicGain.gain.value = 0.08;

        this.micGain = this.ctx.createGain();
        this.micGain.gain.value = 0.0;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.35;

        this.osc.connect(this.micGain);
        this.harmonicOsc.connect(this.harmonicGain);
        this.harmonicGain.connect(this.micGain);
        this.micGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.osc.start();
        this.harmonicOsc.start();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return true;
    }

    update(state) {
      // 1. Always compute live Microphone amplitude for Sound mode
      const s = state.sound;
      const field = WaveLab.computeTwoSourceField(
        {
          freq: s.freq,
          speed: s.speed,
          dist: s.dist,
          phaseDeg: s.phaseDeg,
          amp1: s.amp1 / 100,
          amp2: s.amp2 / 100,
          damping: false,
          z0: 0,
        },
        s.micX,
        s.micZ,
        state.simTime
      );
      const normMicAmp = Math.min(1.0, field.ampResultant / 2.0);
      this.lastRelativeAmp = normMicAmp;

      // 2. Always compute live Resonance % for Standing Wave mode
      const stPt = WaveLab.computeStandingStringPoint(state.standing, state.standing.probeX, state.simTime);
      this.lastStandingRes = stPt.resonancePct;

      const playSoundMode = state.mode === 'sound' && s.audioEnabled && state.playing;
      const playStandingMode = state.mode === 'standing' && state.standing.audioEnabled && state.playing;

      if (!playSoundMode && !playStandingMode) {
        if (this.ctx && this.micGain) {
          this.micGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.025);
        }
        return normMicAmp;
      }

      if (!this.ensureContext()) return normMicAmp;
      const now = this.ctx.currentTime;

      if (playSoundMode) {
        this.osc.frequency.setTargetAtTime(s.freq, now, 0.02);
        this.harmonicOsc.frequency.setTargetAtTime(s.freq * 2, now, 0.02);
        this.harmonicGain.gain.setTargetAtTime(0.08, now, 0.02);
        this.masterGain.gain.setTargetAtTime((s.volume / 100) * 0.42, now, 0.025);
        this.micGain.gain.setTargetAtTime(normMicAmp, now, 0.02);
      } else if (playStandingMode) {
        // Mechanical string frequencies (10..80 Hz) are sub-bass on laptop speakers;
        // multiply acoustic pitch by 4x (40..320 Hz) + warm 2nd/3rd overtone so tuning fork resonance rings clearly!
        const audibleFreq = Math.max(90, state.standing.freq * 4.0);
        this.osc.frequency.setTargetAtTime(audibleFreq, now, 0.02);
        this.harmonicOsc.frequency.setTargetAtTime(audibleFreq * 2.0, now, 0.02);
        this.harmonicGain.gain.setTargetAtTime(0.22, now, 0.02);
        this.masterGain.gain.setTargetAtTime(0.28, now, 0.025);
        this.micGain.gain.setTargetAtTime(0.22 + 0.78 * stPt.resonancePct, now, 0.03);
      }

      return normMicAmp;
    }
  }

  WaveLab.audioEngine = new SoundAudioEngine();
})();
