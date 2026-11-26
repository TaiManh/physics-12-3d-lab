(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  const MODE_META = {
    water: {
      title: 'Sóng trên mặt chất lỏng',
      desc: 'Khay sóng 3D với hai nguồn kết hợp S₁, S₂',
      frontBtnLabel: 'Góc nghiêng thấp',
      probeBtnLabel: '📍 Đầu dò M',
    },
    sound: {
      title: 'Giao thoa sóng âm 3D',
      desc: 'Trường hạt dao động dọc, áp suất âm & Micro Web Audio',
      frontBtnLabel: 'Góc chính diện',
      probeBtnLabel: '🎤 Micro M',
    },
    light: {
      title: 'Giao thoa ánh sáng Y-âng',
      desc: 'Bàn quang học 3D: Laser, hai khe hẹp S₁S₂ và màn hứng E',
      frontBtnLabel: 'Nhìn thẳng màn E',
      probeBtnLabel: '📍 Con trỏ màn',
    },
    standing: {
      title: 'Sóng dừng & Âm thoa (Melde)',
      desc: 'Âm thoa kích thích sóng dừng trên dây đàn hồi 2 đầu cố định / tự do',
      frontBtnLabel: 'Nhìn ngang',
      probeBtnLabel: '📍 Đầu dò M',
    },
    emwave: {
      title: 'Sóng điện từ & Phân cực 3D',
      desc: 'Anten lưỡng cực phát sóng ngang E ⊥ B ⊥ v và kính phân cực Malus',
      frontBtnLabel: 'Dọc trục Ox',
      probeBtnLabel: '📍 Đầu dò M',
    },
  };

  class UIController {
    constructor(sceneManager, onModeChange) {
      this.sceneManager = sceneManager;
      this.onModeChange = onModeChange;
      this._bindGlobalControls();
      this._bindWaterControls();
      this._bindSoundControls();
      this._bindLightControls();
      this._bindStandingControls();
      this._bindEMWaveControls();
      this._bindKeyboard();

      this.renderPresets();
      this.syncFromState();
      this._observeTopBarOffset();
    }

    _observeTopBarOffset() {
      const topBar = document.getElementById('top-bar');
      const panel = document.getElementById('control-panel');
      const hint = document.getElementById('interaction-hint');
      const updateOffsets = () => {
        if (!topBar || !panel) return;
        const bottom = topBar.getBoundingClientRect().bottom;
        panel.style.top = `${Math.round(bottom + 10)}px`;
        if (hint) hint.style.top = `${Math.round(bottom + 10)}px`;
      };
      updateOffsets();
      window.addEventListener('resize', updateOffsets);
      if (window.ResizeObserver && topBar) {
        new ResizeObserver(updateOffsets).observe(topBar);
      }
    }

    _bindGlobalControls() {
      const state = WaveLab.state;

      document.querySelectorAll('.mode-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.switchMode(btn.dataset.mode);
        });
      });

      document.getElementById('btn-play').addEventListener('click', () => {
        state.playing = !state.playing;
        this.syncPlayButton();
      });

      document.getElementById('btn-step').addEventListener('click', () => {
        state.playing = false;
        state.simTime += 1 / 60;
        this.syncPlayButton();
      });

      document.querySelectorAll('.speed-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.timeScale = parseFloat(btn.dataset.speed);
          document.querySelectorAll('.speed-btn').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });

      document.querySelectorAll('.cam-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.cameraPreset = btn.dataset.cam;
          document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b === btn));
          this.sceneManager.setCameraPreset(state.mode, state.cameraPreset, false);
        });
      });

      const probeBtn = document.getElementById('btn-toggle-probe');
      probeBtn.addEventListener('click', () => {
        state.showProbe = !state.showProbe;
        probeBtn.classList.toggle('active', state.showProbe);
      });

      const rulerBtn = document.getElementById('btn-toggle-ruler');
      rulerBtn.addEventListener('click', () => {
        state.showRuler = !state.showRuler;
        rulerBtn.classList.toggle('active', state.showRuler);
      });

      document.getElementById('btn-reset').addEventListener('click', () => {
        const m = state.mode;
        state[m] = WaveLab.cloneDefaults(m);
        this.syncFromState();
        this.sceneManager.setCameraPreset(m, 'perspective', false);
      });

      const panel = document.getElementById('control-panel');
      document.getElementById('btn-toggle-panel').addEventListener('click', () => {
        panel.classList.toggle('collapsed');
      });

      const hudBody = document.getElementById('hud-body');
      const hudBtn = document.getElementById('btn-collapse-hud');
      hudBtn.addEventListener('click', () => {
        const collapsed = hudBody.classList.toggle('collapsed');
        hudBtn.textContent = collapsed ? '▴' : '▾';
      });

      document.querySelectorAll('.mini-pill:not(.harmonic-snap)').forEach((pill) => {
        pill.addEventListener('click', () => {
          const input = document.getElementById(pill.dataset.target);
          if (input) {
            input.value = pill.dataset.val;
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      });
    }

    _bindSlider(id, getterSetter, formatFn) {
      const el = document.getElementById(id);
      const badge = document.getElementById(`val-${id}`);
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        getterSetter(v);
        if (badge) badge.textContent = formatFn ? formatFn(v) : String(v);
        this.updateDerivedReadouts();
      });
    }

    _bindWaterControls() {
      const s = WaveLab.state;
      this._bindSlider('water-freq', (v) => (s.water.freq = v), (v) => v.toFixed(1));
      this._bindSlider('water-speed', (v) => (s.water.speed = v), (v) => v.toFixed(1));
      this._bindSlider('water-dist', (v) => (s.water.dist = v), (v) => v.toFixed(1));
      this._bindSlider('water-phase', (v) => (s.water.phaseDeg = v), (v) => v.toFixed(0));
      this._bindSlider('water-amp1', (v) => (s.water.amp1 = v), (v) => v.toFixed(1));
      this._bindSlider('water-amp2', (v) => (s.water.amp2 = v), (v) => v.toFixed(1));
      this._bindSlider('water-slice-z', (v) => (s.water.sliceZ = v), (v) => v.toFixed(1));

      document.getElementById('water-damping').addEventListener('change', (e) => {
        s.water.damping = e.target.checked;
      });
      document.getElementById('water-hyperbola').addEventListener('change', (e) => {
        s.water.showHyperbola = e.target.checked;
      });
      document.getElementById('water-cross-section').addEventListener('change', (e) => {
        s.water.showCrossSection = e.target.checked;
        document.getElementById('water-slice-wrap').classList.toggle('hidden', !e.target.checked);
      });
      document.getElementById('water-palette').addEventListener('change', (e) => {
        s.water.palette = e.target.value;
      });
    }

    _bindSoundControls() {
      const s = WaveLab.state;
      this._bindSlider('sound-freq', (v) => (s.sound.freq = v), (v) => v.toFixed(0));
      this._bindSlider('sound-dist', (v) => (s.sound.dist = v), (v) => v.toFixed(1));
      this._bindSlider('sound-phase', (v) => (s.sound.phaseDeg = v), (v) => v.toFixed(0));
      this._bindSlider('sound-amp1', (v) => (s.sound.amp1 = v), (v) => v.toFixed(0));
      this._bindSlider('sound-amp2', (v) => (s.sound.amp2 = v), (v) => v.toFixed(0));
      this._bindSlider('sound-volume', (v) => (s.sound.volume = v), (v) => v.toFixed(0));
      this._bindSlider('sound-slice-y', (v) => (s.sound.sliceY = v), (v) => v.toFixed(2));

      document.getElementById('sound-medium').addEventListener('change', (e) => {
        s.sound.speed = parseFloat(e.target.value);
        this.updateDerivedReadouts();
      });

      document.getElementById('btn-sound-audio').addEventListener('click', () => {
        s.sound.audioEnabled = !s.sound.audioEnabled;
        if (s.sound.audioEnabled) WaveLab.audioEngine.ensureContext();
        this.syncAudioButtons();
      });

      document.getElementById('sound-view-mode').addEventListener('change', (e) => {
        s.sound.viewMode = e.target.value;
        document.getElementById('sound-slice-wrap').classList.toggle('hidden', e.target.value === 'particles');
      });

      document.getElementById('sound-hyperbola').addEventListener('change', (e) => {
        s.sound.showHyperbola = e.target.checked;
      });
    }

    _bindLightControls() {
      const s = WaveLab.state;
      this._bindSlider('light-lambda1', (v) => (s.light.lambda1 = v), (v) => v.toFixed(0));
      this._bindSlider('light-lambda2', (v) => (s.light.lambda2 = v), (v) => v.toFixed(0));
      this._bindSlider('light-slit-a', (v) => (s.light.slitA = v), (v) => v.toFixed(2));
      this._bindSlider('light-screen-d', (v) => {
        s.light.screenD = v;
        if (s.mode === 'light' && s.cameraPreset === 'front') {
          this.sceneManager.setCameraPreset('light', 'front', false);
        }
      }, (v) => v.toFixed(2));
      this._bindSlider('light-medium-n', (v) => (s.light.mediumN = v), (v) => v.toFixed(2));
      this._bindSlider('light-slit-b', (v) => (s.light.slitB = v), (v) => v.toFixed(0));

      document.getElementById('light-source-type').addEventListener('change', (e) => {
        s.light.sourceType = e.target.value;
        this._syncLightSourceVisibility();
        this.updateDerivedReadouts();
      });

      document.getElementById('light-diffraction').addEventListener('change', (e) => {
        s.light.diffraction = e.target.checked;
        document.getElementById('light-slit-b-wrap').classList.toggle('hidden', !e.target.checked);
      });

      document.getElementById('light-show-rays').addEventListener('change', (e) => {
        s.light.showRays = e.target.checked;
      });
    }

    _bindStandingControls() {
      const s = WaveLab.state;
      this._bindSlider('standing-freq', (v) => (s.standing.freq = v), (v) => v.toFixed(1));
      this._bindSlider('standing-length', (v) => (s.standing.length = v), (v) => v.toFixed(2));
      this._bindSlider('standing-tension', (v) => (s.standing.tension = v), (v) => v.toFixed(1));
      this._bindSlider('standing-density', (v) => (s.standing.density = v), (v) => v.toFixed(1));
      this._bindSlider('standing-amp', (v) => (s.standing.driveAmp = v), (v) => v.toFixed(1));

      document.getElementById('standing-boundary').addEventListener('change', (e) => {
        s.standing.boundary = e.target.value;
        this.updateDerivedReadouts();
      });

      document.getElementById('standing-envelope').addEventListener('change', (e) => {
        s.standing.showEnvelope = e.target.checked;
      });

      document.getElementById('standing-traveling').addEventListener('change', (e) => {
        s.standing.showTraveling = e.target.checked;
      });

      document.getElementById('btn-standing-audio').addEventListener('click', () => {
        s.standing.audioEnabled = !s.standing.audioEnabled;
        if (s.standing.audioEnabled) WaveLab.audioEngine.ensureContext();
        this.syncAudioButtons();
      });

      // Harmonic Snap Buttons: calculate exact resonant frequency f_n for current L, F, mu, and boundary!
      document.querySelectorAll('.harmonic-snap').forEach((btn) => {
        btn.addEventListener('click', () => {
          const n = parseInt(btn.dataset.n, 10);
          const st = s.standing;
          const v = Math.sqrt(st.tension / (st.density * 1e-3));
          let fRes = st.boundary === 'fixed'
            ? (n * v) / (2 * st.length)
            : ((2 * n - 1) * v) / (4 * st.length);
          fRes = Math.max(5.0, Math.min(80.0, Math.round(fRes * 2) / 2));
          st.freq = fRes;
          this.syncFromState();
        });
      });
    }

    _bindEMWaveControls() {
      const s = WaveLab.state;
      this._bindSlider('em-lambda', (v) => (s.emwave.lambdaVisual = v), (v) => v.toFixed(2));
      this._bindSlider('em-freq', (v) => (s.emwave.freqVisual = v), (v) => v.toFixed(1));
      this._bindSlider('em-amp', (v) => (s.emwave.ampE = v), (v) => v.toFixed(2));
      this._bindSlider('em-medium-n', (v) => (s.emwave.mediumN = v), (v) => v.toFixed(2));
      this._bindSlider('em-analyzer-angle', (v) => (s.emwave.analyzerAngle = v), (v) => v.toFixed(0));

      document.getElementById('em-band').addEventListener('change', (e) => {
        const band = e.target.value;
        s.emwave.band = band;
        // Adjust visual wavelength & frequency subtly to reflect longer (radio) vs shorter (X-ray) waves!
        const bandMap = {
          radio:     { lam: 3.80, f: 0.7 },
          microwave: { lam: 3.00, f: 1.0 },
          ir:        { lam: 2.50, f: 1.2 },
          visible:   { lam: 2.10, f: 1.4 },
          xray:      { lam: 1.35, f: 2.0 },
        };
        if (bandMap[band]) {
          s.emwave.lambdaVisual = bandMap[band].lam;
          s.emwave.freqVisual = bandMap[band].f;
          this.syncFromState();
        }
      });

      document.getElementById('em-polarization').addEventListener('change', (e) => {
        s.emwave.polarization = e.target.value;
        this.updateDerivedReadouts();
      });

      document.getElementById('em-attenuation').addEventListener('change', (e) => {
        s.emwave.attenuation = e.target.checked;
      });

      document.getElementById('em-use-analyzer').addEventListener('change', (e) => {
        s.emwave.useAnalyzer = e.target.checked;
        document.getElementById('em-analyzer-wrap').classList.toggle('hidden', !e.target.checked);
      });

      document.getElementById('em-show-e').addEventListener('change', (e) => {
        s.emwave.showE = e.target.checked;
      });
      document.getElementById('em-show-b').addEventListener('change', (e) => {
        s.emwave.showB = e.target.checked;
      });
      document.getElementById('em-show-poynting').addEventListener('change', (e) => {
        s.emwave.showPoynting = e.target.checked;
      });
    }

    _bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        if (e.code === 'Space') {
          e.preventDefault();
          WaveLab.state.playing = !WaveLab.state.playing;
          this.syncPlayButton();
        } else if (e.key === '1') {
          this.switchMode('water');
        } else if (e.key === '2') {
          this.switchMode('sound');
        } else if (e.key === '3') {
          this.switchMode('light');
        } else if (e.key === '4') {
          this.switchMode('standing');
        } else if (e.key === '5') {
          this.switchMode('emwave');
        } else if (e.key === 'r' || e.key === 'R') {
          document.getElementById('btn-reset').click();
        }
      });
    }

    switchMode(newMode) {
      const state = WaveLab.state;
      if (!MODE_META[newMode]) return;
      state.mode = newMode;
      state.cameraPreset = 'perspective';

      document.querySelectorAll('.mode-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.mode === newMode);
      });
      document.querySelectorAll('.cam-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.cam === 'perspective');
      });

      ['water', 'sound', 'light', 'standing', 'emwave'].forEach((m) => {
        document.getElementById(`controls-${m}`).classList.toggle('hidden', m !== newMode);
      });

      const meta = MODE_META[newMode];
      document.getElementById('panel-mode-title').textContent = meta.title;
      document.getElementById('panel-mode-desc').textContent = meta.desc;
      document.getElementById('btn-cam-front').textContent = meta.frontBtnLabel;
      document.getElementById('btn-toggle-probe').textContent = meta.probeBtnLabel;

      this.renderPresets();
      this.syncFromState();
      if (this.onModeChange) this.onModeChange(newMode);
    }

    renderPresets() {
      const mode = WaveLab.state.mode;
      const listEl = document.getElementById('preset-list');
      listEl.innerHTML = '';
      (WaveLab.PRESETS[mode] || []).forEach((preset) => {
        const btn = document.createElement('button');
        btn.className = 'preset-chip';
        btn.textContent = preset.name;
        btn.addEventListener('click', () => {
          preset.apply(WaveLab.state);
          this.syncFromState();
        });
        listEl.appendChild(btn);
      });
    }

    syncPlayButton() {
      const playing = WaveLab.state.playing;
      document.getElementById('play-icon').textContent = playing ? '⏸' : '▶';
      document.getElementById('play-label').textContent = playing ? 'Đang chạy' : 'Tạm dừng';
    }

    syncAudioButtons() {
      const sOn = WaveLab.state.sound.audioEnabled;
      const sBtn = document.getElementById('btn-sound-audio');
      sBtn.classList.toggle('on', sOn);
      sBtn.textContent = sOn ? '🔊 Đang phát âm' : '🔇 Đang tắt tiếng';

      const stOn = WaveLab.state.standing.audioEnabled;
      const stBtn = document.getElementById('btn-standing-audio');
      stBtn.classList.toggle('on', stOn);
      stBtn.textContent = stOn ? '🔔 Đang ngân âm' : '🔇 Đang tắt tiếng';
    }

    _syncLightSourceVisibility() {
      const st = WaveLab.state.light.sourceType;
      document.getElementById('light-lambda1-wrap').classList.toggle('hidden', st === 'white');
      document.getElementById('light-lambda2-wrap').classList.toggle('hidden', st !== 'dual');
    }

    syncFromState() {
      const s = WaveLab.state;
      const setVal = (id, val, fmt) => {
        const el = document.getElementById(id);
        const badge = document.getElementById(`val-${id}`);
        if (el) el.value = val;
        if (badge) badge.textContent = fmt ? fmt(val) : String(val);
      };

      // 1. Water
      setVal('water-freq', s.water.freq, (v) => v.toFixed(1));
      setVal('water-speed', s.water.speed, (v) => v.toFixed(1));
      setVal('water-dist', s.water.dist, (v) => v.toFixed(1));
      setVal('water-phase', s.water.phaseDeg, (v) => v.toFixed(0));
      setVal('water-amp1', s.water.amp1, (v) => v.toFixed(1));
      setVal('water-amp2', s.water.amp2, (v) => v.toFixed(1));
      setVal('water-slice-z', s.water.sliceZ, (v) => v.toFixed(1));
      document.getElementById('water-damping').checked = s.water.damping;
      document.getElementById('water-hyperbola').checked = s.water.showHyperbola;
      document.getElementById('water-cross-section').checked = s.water.showCrossSection;
      document.getElementById('water-slice-wrap').classList.toggle('hidden', !s.water.showCrossSection);
      document.getElementById('water-palette').value = s.water.palette;

      // 2. Sound
      setVal('sound-freq', s.sound.freq, (v) => v.toFixed(0));
      setVal('sound-dist', s.sound.dist, (v) => v.toFixed(1));
      setVal('sound-phase', s.sound.phaseDeg, (v) => v.toFixed(0));
      setVal('sound-amp1', s.sound.amp1, (v) => v.toFixed(0));
      setVal('sound-amp2', s.sound.amp2, (v) => v.toFixed(0));
      setVal('sound-volume', s.sound.volume, (v) => v.toFixed(0));
      setVal('sound-slice-y', s.sound.sliceY, (v) => v.toFixed(2));
      document.getElementById('sound-medium').value = String(s.sound.speed);
      document.getElementById('sound-view-mode').value = s.sound.viewMode;
      document.getElementById('sound-slice-wrap').classList.toggle('hidden', s.sound.viewMode === 'particles');
      document.getElementById('sound-hyperbola').checked = s.sound.showHyperbola;

      // 3. Light
      document.getElementById('light-source-type').value = s.light.sourceType;
      setVal('light-lambda1', s.light.lambda1, (v) => v.toFixed(0));
      setVal('light-lambda2', s.light.lambda2, (v) => v.toFixed(0));
      setVal('light-slit-a', s.light.slitA, (v) => v.toFixed(2));
      setVal('light-screen-d', s.light.screenD, (v) => v.toFixed(2));
      setVal('light-medium-n', s.light.mediumN, (v) => v.toFixed(2));
      setVal('light-slit-b', s.light.slitB, (v) => v.toFixed(0));
      document.getElementById('light-diffraction').checked = s.light.diffraction;
      document.getElementById('light-slit-b-wrap').classList.toggle('hidden', !s.light.diffraction);
      document.getElementById('light-show-rays').checked = s.light.showRays;
      this._syncLightSourceVisibility();

      // 4. Standing Wave
      document.getElementById('standing-boundary').value = s.standing.boundary;
      setVal('standing-freq', s.standing.freq, (v) => v.toFixed(1));
      setVal('standing-length', s.standing.length, (v) => v.toFixed(2));
      setVal('standing-tension', s.standing.tension, (v) => v.toFixed(1));
      setVal('standing-density', s.standing.density, (v) => v.toFixed(1));
      setVal('standing-amp', s.standing.driveAmp, (v) => v.toFixed(1));
      document.getElementById('standing-envelope').checked = s.standing.showEnvelope;
      document.getElementById('standing-traveling').checked = s.standing.showTraveling;

      // 5. EM Wave
      document.getElementById('em-band').value = s.emwave.band;
      document.getElementById('em-polarization').value = s.emwave.polarization;
      setVal('em-lambda', s.emwave.lambdaVisual, (v) => v.toFixed(2));
      setVal('em-freq', s.emwave.freqVisual, (v) => v.toFixed(1));
      setVal('em-amp', s.emwave.ampE, (v) => v.toFixed(2));
      setVal('em-medium-n', s.emwave.mediumN, (v) => v.toFixed(2));
      setVal('em-analyzer-angle', s.emwave.analyzerAngle, (v) => v.toFixed(0));
      document.getElementById('em-attenuation').checked = s.emwave.attenuation;
      document.getElementById('em-use-analyzer').checked = s.emwave.useAnalyzer;
      document.getElementById('em-analyzer-wrap').classList.toggle('hidden', !s.emwave.useAnalyzer);
      document.getElementById('em-show-e').checked = s.emwave.showE;
      document.getElementById('em-show-b').checked = s.emwave.showB;
      document.getElementById('em-show-poynting').checked = s.emwave.showPoynting;

      this.syncAudioButtons();
      this.syncPlayButton();
      this.updateDerivedReadouts();
    }

    updateDerivedReadouts() {
      const s = WaveLab.state;

      // 1. Water
      const wLambda = s.water.speed / Math.max(0.01, s.water.freq);
      document.getElementById('water-derived-lambda').textContent = `${wLambda.toFixed(2)} cm`;
      if (s.water.amp1 > 0 && s.water.amp2 > 0) {
        const phaseFrac = s.water.phaseDeg / 360.0;
        const eps = 1e-6;
        const mMin = Math.ceil(-s.water.dist / wLambda - phaseFrac + eps);
        const mMax = Math.floor(s.water.dist / wLambda - phaseFrac - eps);
        const count = Math.max(0, mMax - mMin + 1);
        document.getElementById('water-derived-maxima').textContent = `${count} cực đại`;
      } else {
        document.getElementById('water-derived-maxima').textContent = 'Sóng đơn';
      }

      // 2. Sound
      const sLambda = s.sound.speed / Math.max(1, s.sound.freq);
      document.getElementById('sound-derived-lambda').textContent = `${sLambda.toFixed(2)} m`;
      document.getElementById('sound-derived-speed').textContent = `${s.sound.speed} m/s`;

      // 3. Light
      const c1 = WaveLab.wavelengthToRGB(s.light.lambda1);
      const c2 = WaveLab.wavelengthToRGB(s.light.lambda2);
      document.getElementById('swatch-lambda1').style.background = c1.css;
      document.getElementById('swatch-lambda2').style.background = c2.css;

      if (s.light.sourceType === 'white') {
        const iMin = (380e-6 * s.light.screenD * 1000) / (s.light.mediumN * s.light.slitA);
        const iMax = (750e-6 * s.light.screenD * 1000) / (s.light.mediumN * s.light.slitA);
        document.getElementById('light-derived-fringe').textContent = `${iMin.toFixed(2)}–${iMax.toFixed(2)} mm`;
        document.getElementById('light-derived-lambda-eff').textContent = 'Phổ liên tục';
      } else {
        const lambdaEff = s.light.lambda1 / s.light.mediumN;
        const fringeI = (lambdaEff * 1e-6 * s.light.screenD * 1000) / s.light.slitA;
        document.getElementById('light-derived-fringe').textContent = `${fringeI.toFixed(2)} mm`;
        document.getElementById('light-derived-lambda-eff').textContent = `${Math.round(lambdaEff)} nm`;
      }

      // 4. Standing Wave
      const stInfo = WaveLab.computeStandingStringPoint(s.standing, s.standing.probeX, 0);
      document.getElementById('standing-derived-v-lambda').textContent =
        `${stInfo.speed.toFixed(1)} m/s • ${stInfo.lambda.toFixed(2)} m`;
      document.getElementById('standing-derived-harmonic').textContent = stInfo.harmonicLabel;

      // 5. EM Wave
      const vEm = 3.0 / Math.max(1.0, s.emwave.mediumN);
      document.getElementById('em-derived-speed').textContent = `${vEm.toFixed(2)} × 10⁸ m/s`;
      document.getElementById('em-derived-phase').textContent =
        s.emwave.polarization === 'circular-r' ? 'Xoắn ốc (E ⊥ B)' : 'Đồng pha (Δφ = 0°)';
    }

    updateLiveMeters(relMicAmp, standingResPct) {
      if (WaveLab.state.mode === 'sound') {
        const pct = Math.round(relMicAmp * 100);
        document.getElementById('sound-mic-meter').style.width = `${pct}%`;
        document.getElementById('sound-mic-percent').textContent = `${pct}%`;
      } else if (WaveLab.state.mode === 'standing') {
        const pct = Math.round((standingResPct || 0) * 100);
        document.getElementById('standing-res-meter').style.width = `${pct}%`;
        document.getElementById('standing-res-percent').textContent = `${pct}%`;
      }
    }
  }

  WaveLab.UIController = UIController;
})();
