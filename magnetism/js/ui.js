(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  const MODE_META = {
    spectra: {
      title: 'Từ phổ & Đường sức từ 3D',
      desc: 'Khảo sát đường sức từ của dòng điện thẳng, vòng tròn, ống dây và nam châm',
      frontLabel: 'Chính diện',
    },
    force: {
      title: 'Lực từ F = BIL·sinθ & Lực Lorentz',
      desc: 'Quy tắc bàn tay trái lên đoạn dây mang dòng điện và hạt mang điện bay trong B',
      frontLabel: 'Nhìn ngang dây',
    },
    induction: {
      title: 'Cảm ứng điện từ Faraday & Định luật Lenz',
      desc: 'Kéo thả nam châm 3D qua cuộn dây nối Điện kế G, quan sát B_c chống lại ΔΦ',
      frontLabel: 'Chính diện',
    },
    generator: {
      title: 'Máy phát điện xoay chiều 3D',
      desc: 'Khung dây quay trong từ trường đều tạo suất điện động e(t) vuông pha với Φ(t)',
      frontLabel: 'Nhìn dọc trục',
    },
    transformer: {
      title: 'Máy biến áp 3D & Truyền tải từ thông',
      desc: 'Biến đổi điện áp xoay chiều U₂/U₁ = N₂/N₁ qua lõi thép kỹ thuật khép kín',
      frontLabel: 'Chính diện',
    },
  };

  class UIController {
    constructor(sceneManager, onModeChange) {
      this.sceneManager = sceneManager;
      this.onModeChange = onModeChange;

      this._bindGlobalBar();
      this._bindHudControls();
      this._bindSpectraControls();
      this._bindForceControls();
      this._bindInductionControls();
      this._bindGeneratorControls();
      this._bindTransformerControls();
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

    _bindGlobalBar() {
      const st = MagnetLab.state;

      document.querySelectorAll('.mode-tab').forEach((btn) => {
        btn.addEventListener('click', () => this.switchMode(btn.dataset.mode));
      });

      document.getElementById('btn-play').addEventListener('click', () => {
        st.playing = !st.playing;
        this.syncPlayButton();
      });

      document.getElementById('btn-step').addEventListener('click', () => {
        st.playing = false;
        st.simTime += 1 / 60;
        this.syncPlayButton();
      });

      document.querySelectorAll('.speed-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.timeScale = parseFloat(btn.dataset.speed);
          document.querySelectorAll('.speed-btn').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });

      document.querySelectorAll('.cam-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.cameraPreset = btn.dataset.cam;
          document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b === btn));
          this.sceneManager.setCameraPreset(st.mode, st.cameraPreset, false);
        });
      });

      document.getElementById('btn-reset').addEventListener('click', () => {
        const m = st.mode;
        st[m] = MagnetLab.cloneDefaults(m);
        st.quizSelectedIdx = -1;
        this.syncFromState();
        this.sceneManager.setCameraPreset(m, 'perspective', false);
      });

      document.getElementById('btn-toggle-panel').addEventListener('click', () => {
        document.getElementById('control-panel').classList.toggle('collapsed');
      });

      document.querySelectorAll('.mini-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
          const input = document.getElementById(pill.dataset.target);
          if (input) {
            input.value = pill.dataset.val;
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      });
    }

    _bindHudControls() {
      const st = MagnetLab.state;

      document.querySelectorAll('.hud-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          document.querySelectorAll('.hud-tab').forEach((t) => t.classList.toggle('active', t === tab));
          const mode = tab.dataset.hudtab;
          document.getElementById('hud-formula-box').classList.toggle('hidden', mode === 'chart');
          document.getElementById('hud-chart-box').classList.toggle('hidden', mode === 'formula');
          if (mode !== 'formula' && MagnetLab.hud) {
            setTimeout(() => MagnetLab.hud._setupCanvasResolution(), 20);
          }
        });
      });

      document.getElementById('hud-quiz-toggle').addEventListener('change', (e) => {
        st.quizOpen = e.target.checked;
        st.quizSelectedIdx = -1;
      });

      const hudBody = document.getElementById('hud-body');
      const collapseBtn = document.getElementById('btn-collapse-hud');
      collapseBtn.addEventListener('click', () => {
        const collapsed = hudBody.classList.toggle('collapsed');
        collapseBtn.textContent = collapsed ? '▴' : '▾';
      });
    }

    _bindSlider(id, setter, fmt) {
      const el = document.getElementById(id);
      const badge = document.getElementById(`val-${id}`);
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        setter(v);
        if (badge) badge.textContent = fmt ? fmt(v) : String(v);
      });
    }

    _bindSpectraControls() {
      const st = MagnetLab.state;
      document.getElementById('spec-source').addEventListener('change', (e) => {
        st.spectra.sourceType = e.target.value;
        st.quizSelectedIdx = -1;
        this._syncSpectraVisibility();
      });
      this._bindSlider('spec-current', (v) => (st.spectra.currentI = v), (v) => v.toFixed(1));
      this._bindSlider('spec-turns', (v) => (st.spectra.turnsN = Math.round(v)), (v) => v.toFixed(0));
      document.getElementById('btn-spec-reverse').addEventListener('click', () => {
        st.spectra.reverseDir = !st.spectra.reverseDir;
        st.quizSelectedIdx = -1;
      });
      document.getElementById('spec-needles').addEventListener('change', (e) => {
        st.spectra.showNeedles = e.target.checked;
      });
      document.getElementById('spec-probe').addEventListener('change', (e) => {
        st.spectra.showProbe = e.target.checked;
      });
    }

    _bindForceControls() {
      const st = MagnetLab.state;
      document.getElementById('force-submode').addEventListener('change', (e) => {
        st.force.subMode = e.target.value;
        st.quizSelectedIdx = -1;
        this._syncForceVisibility();
      });
      this._bindSlider('force-b', (v) => (st.force.magB = v), (v) => v.toFixed(2));
      document.getElementById('btn-force-rev-b').addEventListener('click', () => {
        st.force.reverseB = !st.force.reverseB;
        st.quizSelectedIdx = -1;
      });

      this._bindSlider('force-i', (v) => (st.force.currentI = v), (v) => v.toFixed(1));
      this._bindSlider('force-len', (v) => (st.force.wireLenCm = v), (v) => v.toFixed(0));
      this._bindSlider('force-angle', (v) => {
        st.force.angleDeg = v;
        st.quizSelectedIdx = -1;
      }, (v) => v.toFixed(0));
      document.getElementById('btn-force-rev-i').addEventListener('click', () => {
        st.force.reverseI = !st.force.reverseI;
        st.quizSelectedIdx = -1;
      });

      document.getElementById('force-charge').addEventListener('change', (e) => {
        st.force.chargeSign = parseInt(e.target.value, 10);
      });
      this._bindSlider('force-speed', (v) => (st.force.speedV = v), (v) => v.toFixed(1));
      this._bindSlider('force-pitch', (v) => (st.force.pitchDeg = v), (v) => v.toFixed(0));
    }

    _bindInductionControls() {
      const st = MagnetLab.state;
      document.getElementById('ind-auto').addEventListener('change', (e) => {
        st.induction.autoMove = e.target.checked;
        document.getElementById('ind-speed-wrap').classList.toggle('hidden', !e.target.checked);
      });
      this._bindSlider('ind-speed', (v) => (st.induction.moveSpeed = v), (v) => v.toFixed(1));
      document.getElementById('btn-ind-flip').addEventListener('click', () => {
        st.induction.flipMagnet = !st.induction.flipMagnet;
      });
      this._bindSlider('ind-turns', (v) => (st.induction.turnsN = Math.round(v)), (v) => v.toFixed(0));
      this._bindSlider('ind-area', (v) => (st.induction.areaCm2 = v), (v) => v.toFixed(0));
      this._bindSlider('ind-b0', (v) => (st.induction.magnetStrengthB0 = v), (v) => v.toFixed(2));
      document.getElementById('ind-lenz-vec').addEventListener('change', (e) => {
        st.induction.showLenzVectors = e.target.checked;
      });
    }

    _bindGeneratorControls() {
      const st = MagnetLab.state;
      this._bindSlider('gen-freq', (v) => (st.generator.freqHz = v), (v) => v.toFixed(1));
      this._bindSlider('gen-turns', (v) => (st.generator.turnsN = Math.round(v)), (v) => v.toFixed(0));
      this._bindSlider('gen-area', (v) => (st.generator.areaCm2 = v), (v) => v.toFixed(0));
      this._bindSlider('gen-b', (v) => (st.generator.magB = v), (v) => v.toFixed(2));
      this._bindSlider('gen-r', (v) => (st.generator.loadR = v), (v) => v.toFixed(0));
      document.getElementById('gen-normal').addEventListener('change', (e) => {
        st.generator.showNormalVec = e.target.checked;
      });
    }

    _bindTransformerControls() {
      const st = MagnetLab.state;
      document.getElementById('tr-source-mode').addEventListener('change', (e) => {
        st.transformer.sourceMode = e.target.value;
        if (e.target.value === 'dc') st.telemetry.dcTransientPulse = 1.0;
        this._syncTransformerVisibility();
      });
      document.getElementById('btn-tr-dc-switch').addEventListener('click', () => {
        st.transformer.dcSwitchClosed = !st.transformer.dcSwitchClosed;
        st.telemetry.dcTransientPulse = 1.0;
      });
      this._bindSlider('tr-u1', (v) => (st.transformer.u1Volts = v), (v) => v.toFixed(0));
      this._bindSlider('tr-n1', (v) => (st.transformer.n1Turns = Math.round(v)), (v) => v.toFixed(0));
      this._bindSlider('tr-n2', (v) => (st.transformer.n2Turns = Math.round(v)), (v) => v.toFixed(0));
      this._bindSlider('tr-r', (v) => (st.transformer.loadR = v), (v) => v.toFixed(0));
    }

    _bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        if (e.code === 'Space') {
          e.preventDefault();
          MagnetLab.state.playing = !MagnetLab.state.playing;
          this.syncPlayButton();
        } else if (e.key === '1') this.switchMode('spectra');
        else if (e.key === '2') this.switchMode('force');
        else if (e.key === '3') this.switchMode('induction');
        else if (e.key === '4') this.switchMode('generator');
        else if (e.key === '5') this.switchMode('transformer');
        else if (e.key === 'r' || e.key === 'R') document.getElementById('btn-reset').click();
      });
    }

    switchMode(newMode) {
      const st = MagnetLab.state;
      if (!MODE_META[newMode]) return;
      st.mode = newMode;
      st.cameraPreset = 'perspective';
      st.quizSelectedIdx = -1;

      document.querySelectorAll('.mode-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.mode === newMode);
      });
      document.querySelectorAll('.cam-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.cam === 'perspective');
      });

      ['spectra', 'force', 'induction', 'generator', 'transformer'].forEach((m) => {
        document.getElementById(`controls-${m}`).classList.toggle('hidden', m !== newMode);
      });

      const meta = MODE_META[newMode];
      document.getElementById('panel-mode-title').textContent = meta.title;
      document.getElementById('panel-mode-desc').textContent = meta.desc;
      document.getElementById('btn-cam-front').textContent = meta.frontLabel;

      this.renderPresets();
      this.syncFromState();
      if (this.onModeChange) this.onModeChange(newMode);
    }

    renderPresets() {
      const mode = MagnetLab.state.mode;
      const listEl = document.getElementById('preset-list');
      listEl.innerHTML = '';
      (MagnetLab.PRESETS[mode] || []).forEach((preset) => {
        const btn = document.createElement('button');
        btn.className = 'preset-chip';
        btn.textContent = preset.name;
        btn.addEventListener('click', () => {
          preset.apply(MagnetLab.state);
          MagnetLab.state.quizSelectedIdx = -1;
          this.syncFromState();
        });
        listEl.appendChild(btn);
      });
    }

    syncPlayButton() {
      const p = MagnetLab.state.playing;
      document.getElementById('play-icon').textContent = p ? '⏸' : '▶';
      document.getElementById('play-label').textContent = p ? 'Đang chạy' : 'Tạm dừng';
    }

    _syncSpectraVisibility() {
      const src = MagnetLab.state.spectra.sourceType;
      document.getElementById('spec-turns-wrap').classList.toggle('hidden', src !== 'loop' && src !== 'solenoid');
    }

    _syncForceVisibility() {
      const isWire = MagnetLab.state.force.subMode === 'wire';
      document.getElementById('force-wire-controls').classList.toggle('hidden', !isWire);
      document.getElementById('force-lorentz-controls').classList.toggle('hidden', isWire);
    }

    _syncTransformerVisibility() {
      const isDC = MagnetLab.state.transformer.sourceMode === 'dc';
      document.getElementById('btn-tr-dc-switch').classList.toggle('hidden', !isDC);
    }

    syncFromState() {
      const s = MagnetLab.state;
      const setVal = (id, val, fmt) => {
        const el = document.getElementById(id);
        const badge = document.getElementById(`val-${id}`);
        if (el) el.value = val;
        if (badge) badge.textContent = fmt ? fmt(val) : String(val);
      };

      // 1. Spectra
      document.getElementById('spec-source').value = s.spectra.sourceType;
      setVal('spec-current', s.spectra.currentI, (v) => v.toFixed(1));
      setVal('spec-turns', s.spectra.turnsN, (v) => v.toFixed(0));
      document.getElementById('spec-needles').checked = s.spectra.showNeedles;
      document.getElementById('spec-probe').checked = s.spectra.showProbe;
      this._syncSpectraVisibility();

      // 2. Force
      document.getElementById('force-submode').value = s.force.subMode;
      setVal('force-b', s.force.magB, (v) => v.toFixed(2));
      setVal('force-i', s.force.currentI, (v) => v.toFixed(1));
      setVal('force-len', s.force.wireLenCm, (v) => v.toFixed(0));
      setVal('force-angle', s.force.angleDeg, (v) => v.toFixed(0));
      document.getElementById('force-charge').value = String(s.force.chargeSign);
      setVal('force-speed', s.force.speedV, (v) => v.toFixed(1));
      setVal('force-pitch', s.force.pitchDeg, (v) => v.toFixed(0));
      this._syncForceVisibility();

      // 3. Induction
      document.getElementById('ind-auto').checked = s.induction.autoMove;
      document.getElementById('ind-speed-wrap').classList.toggle('hidden', !s.induction.autoMove);
      setVal('ind-speed', s.induction.moveSpeed, (v) => v.toFixed(1));
      setVal('ind-turns', s.induction.turnsN, (v) => v.toFixed(0));
      setVal('ind-area', s.induction.areaCm2, (v) => v.toFixed(0));
      setVal('ind-b0', s.induction.magnetStrengthB0, (v) => v.toFixed(2));
      document.getElementById('ind-lenz-vec').checked = s.induction.showLenzVectors;

      // 4. Generator
      setVal('gen-freq', s.generator.freqHz, (v) => v.toFixed(1));
      setVal('gen-turns', s.generator.turnsN, (v) => v.toFixed(0));
      setVal('gen-area', s.generator.areaCm2, (v) => v.toFixed(0));
      setVal('gen-b', s.generator.magB, (v) => v.toFixed(2));
      setVal('gen-r', s.generator.loadR, (v) => v.toFixed(0));
      document.getElementById('gen-normal').checked = s.generator.showNormalVec;

      // 5. Transformer
      document.getElementById('tr-source-mode').value = s.transformer.sourceMode;
      setVal('tr-u1', s.transformer.u1Volts, (v) => v.toFixed(0));
      setVal('tr-n1', s.transformer.n1Turns, (v) => v.toFixed(0));
      setVal('tr-n2', s.transformer.n2Turns, (v) => v.toFixed(0));
      setVal('tr-r', s.transformer.loadR, (v) => v.toFixed(0));
      this._syncTransformerVisibility();

      this.syncPlayButton();
    }
  }

  MagnetLab.UIController = UIController;
})();
