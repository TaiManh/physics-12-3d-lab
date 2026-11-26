(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  const MODE_META = {
    rutherford: {
      title: 'Tán xạ hạt α của Rutherford',
      desc: 'Khám phá hạt nhân nguyên tử dương, kích thước siêu nhỏ qua lá vàng',
      frontLabel: 'Chính diện',
    },
    structure: {
      title: 'Cấu tạo Hạt nhân & Độ hụt khối Δm',
      desc: 'Lắp ghép Proton/Neutron, cân độ hụt khối và năng lượng liên kết riêng',
      frontLabel: 'Nhìn ngang cân',
    },
    radioactivity: {
      title: 'Hiện tượng Phóng xạ & Tia α, β, γ',
      desc: 'Phân rã ngẫu nhiên N(t), ống đếm Geiger và độ lệch trong điện/từ trường',
      frontLabel: 'Chính diện',
    },
    fission: {
      title: 'Phản ứng Phân hạch & Dây chuyền',
      desc: 'Phân hạch ²³⁵₉₂U và điều khiển hệ số nhân neutron k trong lò phản ứng',
      frontLabel: 'Nhìn ngang lò',
    },
    fusion: {
      title: 'Phản ứng Nhiệt hạch (D – T)',
      desc: 'Vượt rào thế tĩnh điện Coulomb ở hàng trăm triệu độ trong buồng Tokamak',
      frontLabel: 'Chính diện',
    },
  };

  const SUPERSCRIPTS = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹' };
  const SUBSCRIPTS   = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉' };

  function toSup(num) {
    return String(num).split('').map((c) => SUPERSCRIPTS[c] || c).join('');
  }
  function toSub(num) {
    return String(num).split('').map((c) => SUBSCRIPTS[c] || c).join('');
  }

  class UIController {
    constructor(sceneManager, sims, onModeChange) {
      this.sceneManager = sceneManager;
      this.sims = sims;
      this.onModeChange = onModeChange;

      this._bindGlobalBar();
      this._bindHudControls();
      this._bindRutherfordControls();
      this._bindStructureControls();
      this._bindRadioactivityControls();
      this._bindFissionControls();
      this._bindFusionControls();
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
      const st = NuclearLab.state;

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
        st[m] = NuclearLab.cloneDefaults(m);
        if (m === 'rutherford') this.sims.rutherford.resetStats();
        if (m === 'radioactivity') this.sims.radioactivity.resetSample(st);
        if (m === 'fission') this.sims.fission.resetReactor(st);
        if (m === 'fusion') this.sims.fusion.launchPair(st);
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
      const st = NuclearLab.state;

      // HUD View Mode Tabs (Both | Reaction Only | Chart Only)
      document.querySelectorAll('.hud-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          document.querySelectorAll('.hud-tab').forEach((t) => t.classList.toggle('active', t === tab));
          const mode = tab.dataset.hudtab;
          document.getElementById('hud-reaction-box').classList.toggle('hidden', mode === 'chart');
          document.getElementById('hud-chart-box').classList.toggle('hidden', mode === 'rxn');
          if (mode !== 'rxn' && NuclearLab.hud) {
            setTimeout(() => NuclearLab.hud._setupCanvasResolution(), 20);
          }
        });
      });

      const hudBody = document.getElementById('hud-body');
      const collapseBtn = document.getElementById('btn-collapse-hud');
      collapseBtn.addEventListener('click', () => {
        const collapsed = hudBody.classList.toggle('collapsed');
        collapseBtn.textContent = collapsed ? '▴' : '▾';
      });

      document.getElementById('hud-rxn-select').addEventListener('change', (e) => {
        st.reactionSelect = e.target.value;
      });

      document.getElementById('hud-quiz-toggle').addEventListener('change', (e) => {
        st.quizHideProduct = e.target.checked;
        st.quizGuessA = '';
        st.quizGuessZ = '';
        document.getElementById('quiz-input-a').value = '';
        document.getElementById('quiz-input-z').value = '';
      });

      document.getElementById('quiz-input-a').addEventListener('input', (e) => {
        st.quizGuessA = e.target.value;
      });
      document.getElementById('quiz-input-z').addEventListener('input', (e) => {
        st.quizGuessZ = e.target.value;
      });
    }

    _bindSlider(id, setter, fmt) {
      const el = document.getElementById(id);
      const badge = document.getElementById(`val-${id}`);
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        setter(v);
        if (badge) badge.textContent = fmt ? fmt(v) : String(v);
        this.updateStaticReadouts();
      });
    }

    _bindRutherfordControls() {
      const st = NuclearLab.state;
      document.getElementById('ruth-view-mode').addEventListener('change', (e) => {
        st.rutherford.viewMode = e.target.value;
        this.sims.rutherford.resetStats();
      });
      document.getElementById('ruth-atom-model').addEventListener('change', (e) => {
        st.rutherford.atomModel = e.target.value;
        this.sims.rutherford.resetStats();
      });
      document.getElementById('ruth-target-z').addEventListener('change', (e) => {
        st.rutherford.targetZ = parseInt(e.target.value, 10);
        this.sims.rutherford.resetStats();
        this.updateStaticReadouts();
      });
      this._bindSlider('ruth-energy', (v) => {
        st.rutherford.alphaMeV = v;
      }, (v) => v.toFixed(1));
      this._bindSlider('ruth-rate', (v) => (st.rutherford.beamRate = v), (v) => v.toFixed(0));
      document.getElementById('ruth-trails').addEventListener('change', (e) => {
        st.rutherford.showTrails = e.target.checked;
      });
      document.getElementById('btn-ruth-clear').addEventListener('click', () => {
        this.sims.rutherford.resetStats();
      });
    }

    _bindStructureControls() {
      const st = NuclearLab.state;
      this._bindSlider('struct-z', (v) => (st.structure.Z = Math.round(v)), (v) => v.toFixed(0));
      this._bindSlider('struct-n', (v) => (st.structure.N = Math.round(v)), (v) => v.toFixed(0));
      this._bindSlider('struct-split', (v) => (st.structure.splitAmount = v / 100), (v) => v.toFixed(0));
      document.getElementById('struct-shell').addEventListener('change', (e) => {
        st.structure.showShell = e.target.checked;
      });
    }

    _bindRadioactivityControls() {
      const st = NuclearLab.state;
      document.getElementById('radio-submode').addEventListener('change', (e) => {
        st.radioactivity.subMode = e.target.value;
        this._syncRadioSubmodeUI();
      });

      document.getElementById('btn-geiger-audio').addEventListener('click', () => {
        st.radioactivity.geigerAudio = !st.radioactivity.geigerAudio;
        if (st.radioactivity.geigerAudio) NuclearLab.audio.ensureContext();
        this.syncGeigerButton();
      });

      document.getElementById('radio-isotope').addEventListener('change', (e) => {
        st.radioactivity.isotope = e.target.value;
        this.sims.radioactivity.resetSample(st);
      });

      this._bindSlider('radio-n0', (v) => (st.radioactivity.initialN0 = Math.round(v)), (v) => v.toFixed(0));
      this._bindSlider('radio-halflife-sec', (v) => (st.radioactivity.halfLifeSimSec = v), (v) => v.toFixed(1));

      document.getElementById('btn-radio-reset-sample').addEventListener('click', () => {
        this.sims.radioactivity.resetSample(st);
      });

      document.getElementById('radio-field-type').addEventListener('change', (e) => {
        st.radioactivity.fieldType = e.target.value;
      });
      this._bindSlider('radio-field-strength', (v) => (st.radioactivity.fieldStrength = v), (v) => v.toFixed(1));

      document.getElementById('shield-paper').addEventListener('change', (e) => {
        st.radioactivity.shieldPaper = e.target.checked;
      });
      document.getElementById('shield-aluminum').addEventListener('change', (e) => {
        st.radioactivity.shieldAluminum = e.target.checked;
      });
      document.getElementById('shield-lead').addEventListener('change', (e) => {
        st.radioactivity.shieldLead = e.target.checked;
      });
    }

    _bindFissionControls() {
      const st = NuclearLab.state;
      document.getElementById('fission-submode').addEventListener('change', (e) => {
        st.fission.subMode = e.target.value;
        this._syncFissionSubmodeUI();
      });

      document.getElementById('fission-auto').addEventListener('change', (e) => {
        st.fission.autoRepeat = e.target.checked;
      });

      document.getElementById('btn-fission-fire').addEventListener('click', () => {
        st.playing = true;
        this.syncPlayButton();
        this.sims.fission.fireSingleNeutron();
      });

      this._bindSlider('fission-rods', (v) => (st.fission.controlRodInsert = v), (v) => v.toFixed(0));
      this._bindSlider('fission-enrich', (v) => (st.fission.enrichment = v), (v) => v.toFixed(0));

      document.getElementById('btn-reactor-trigger').addEventListener('click', () => {
        this.sims.fission.resetReactor(st);
      });
    }

    _bindFusionControls() {
      const st = NuclearLab.state;
      this._bindSlider('fusion-temp', (v) => (st.fusion.tempMK = v), (v) => v.toFixed(0));
      document.getElementById('fusion-tunneling').addEventListener('change', (e) => {
        st.fusion.tunneling = e.target.checked;
        this.updateStaticReadouts();
      });
      document.getElementById('fusion-cage').addEventListener('change', (e) => {
        st.fusion.showMagneticCage = e.target.checked;
      });
      document.getElementById('fusion-auto').addEventListener('change', (e) => {
        st.fusion.autoLaunch = e.target.checked;
      });
      document.getElementById('btn-fusion-launch').addEventListener('click', () => {
        st.playing = true;
        this.syncPlayButton();
        this.sims.fusion.launchPair(st);
      });
    }

    _bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        if (e.code === 'Space') {
          e.preventDefault();
          NuclearLab.state.playing = !NuclearLab.state.playing;
          this.syncPlayButton();
        } else if (e.key === '1') this.switchMode('rutherford');
        else if (e.key === '2') this.switchMode('structure');
        else if (e.key === '3') this.switchMode('radioactivity');
        else if (e.key === '4') this.switchMode('fission');
        else if (e.key === '5') this.switchMode('fusion');
        else if (e.key === 'r' || e.key === 'R') document.getElementById('btn-reset').click();
      });
    }

    switchMode(newMode) {
      const st = NuclearLab.state;
      if (!MODE_META[newMode]) return;
      st.mode = newMode;
      st.cameraPreset = 'perspective';

      // Keep HUD equation synced automatically when switching modes unless user locked a manual one
      if (st.reactionSelect !== 'auto') {
        st.reactionSelect = 'auto';
        document.getElementById('hud-rxn-select').value = 'auto';
      }

      document.querySelectorAll('.mode-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.mode === newMode);
      });
      document.querySelectorAll('.cam-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.cam === 'perspective');
      });

      ['rutherford', 'structure', 'radioactivity', 'fission', 'fusion'].forEach((m) => {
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
      const mode = NuclearLab.state.mode;
      const listEl = document.getElementById('preset-list');
      listEl.innerHTML = '';
      (NuclearLab.PRESETS[mode] || []).forEach((preset) => {
        const btn = document.createElement('button');
        btn.className = 'preset-chip';
        btn.textContent = preset.name;
        btn.addEventListener('click', () => {
          preset.apply(NuclearLab.state);
          if (mode === 'rutherford') this.sims.rutherford.resetStats();
          if (mode === 'radioactivity' && NuclearLab.state.radioactivity.subMode === 'decay') {
            this.sims.radioactivity.resetSample(NuclearLab.state);
          }
          if (mode === 'fusion') this.sims.fusion.launchPair(NuclearLab.state);
          this.syncFromState();
        });
        listEl.appendChild(btn);
      });
    }

    syncPlayButton() {
      const p = NuclearLab.state.playing;
      document.getElementById('play-icon').textContent = p ? '⏸' : '▶';
      document.getElementById('play-label').textContent = p ? 'Đang chạy' : 'Tạm dừng';
    }

    syncGeigerButton() {
      const on = NuclearLab.state.radioactivity.geigerAudio;
      const btn = document.getElementById('btn-geiger-audio');
      btn.classList.toggle('on', on);
      btn.textContent = on ? '🔊 Đang bật Geiger' : '🔇 Tắt tiếng';
    }

    _syncRadioSubmodeUI() {
      const isDecay = NuclearLab.state.radioactivity.subMode === 'decay';
      document.getElementById('radio-decay-controls').classList.toggle('hidden', !isDecay);
      document.getElementById('radio-beams-controls').classList.toggle('hidden', isDecay);
    }

    _syncFissionSubmodeUI() {
      const isSingle = NuclearLab.state.fission.subMode === 'single';
      document.getElementById('fission-single-controls').classList.toggle('hidden', !isSingle);
      document.getElementById('fission-reactor-controls').classList.toggle('hidden', isSingle);
    }

    syncFromState() {
      const s = NuclearLab.state;
      const setVal = (id, val, fmt) => {
        const el = document.getElementById(id);
        const badge = document.getElementById(`val-${id}`);
        if (el) el.value = val;
        if (badge) badge.textContent = fmt ? fmt(val) : String(val);
      };

      // 1. Rutherford
      document.getElementById('ruth-view-mode').value = s.rutherford.viewMode;
      document.getElementById('ruth-atom-model').value = s.rutherford.atomModel;
      document.getElementById('ruth-target-z').value = String(s.rutherford.targetZ);
      setVal('ruth-energy', s.rutherford.alphaMeV, (v) => v.toFixed(1));
      setVal('ruth-rate', s.rutherford.beamRate, (v) => v.toFixed(0));
      document.getElementById('ruth-trails').checked = s.rutherford.showTrails;

      // 2. Structure
      setVal('struct-z', s.structure.Z, (v) => v.toFixed(0));
      setVal('struct-n', s.structure.N, (v) => v.toFixed(0));
      const splitPct = Math.round((s.structure.splitAmount <= 1 ? s.structure.splitAmount * 100 : s.structure.splitAmount));
      setVal('struct-split', splitPct, (v) => v.toFixed(0));
      document.getElementById('struct-shell').checked = s.structure.showShell;

      // 3. Radioactivity
      document.getElementById('radio-submode').value = s.radioactivity.subMode;
      document.getElementById('radio-isotope').value = s.radioactivity.isotope;
      setVal('radio-n0', s.radioactivity.initialN0, (v) => v.toFixed(0));
      setVal('radio-halflife-sec', s.radioactivity.halfLifeSimSec, (v) => v.toFixed(1));
      document.getElementById('radio-field-type').value = s.radioactivity.fieldType;
      setVal('radio-field-strength', s.radioactivity.fieldStrength, (v) => v.toFixed(1));
      document.getElementById('shield-paper').checked = s.radioactivity.shieldPaper;
      document.getElementById('shield-aluminum').checked = s.radioactivity.shieldAluminum;
      document.getElementById('shield-lead').checked = s.radioactivity.shieldLead;
      this._syncRadioSubmodeUI();
      this.syncGeigerButton();

      // 4. Fission
      document.getElementById('fission-submode').value = s.fission.subMode;
      document.getElementById('fission-auto').checked = s.fission.autoRepeat;
      setVal('fission-rods', s.fission.controlRodInsert, (v) => v.toFixed(0));
      setVal('fission-enrich', s.fission.enrichment, (v) => v.toFixed(0));
      this._syncFissionSubmodeUI();

      // 5. Fusion
      setVal('fusion-temp', s.fusion.tempMK, (v) => v.toFixed(0));
      document.getElementById('fusion-tunneling').checked = s.fusion.tunneling;
      document.getElementById('fusion-cage').checked = s.fusion.showMagneticCage;
      document.getElementById('fusion-auto').checked = s.fusion.autoLaunch;

      this.syncPlayButton();
      this.updateStaticReadouts();
    }

    updateStaticReadouts() {
      const s = NuclearLab.state;

      // Rutherford closest approach r_min = (2 * Z * e^2 / (4*pi*eps0)) / K_alpha
      // Since e^2 / (4*pi*eps0) = 1.44 MeV*fm => r_min (fm) = 2.88 * Z / K_alpha (MeV)!
      const rMinFm = (2.88 * s.rutherford.targetZ) / Math.max(0.5, s.rutherford.alphaMeV);
      document.getElementById('ruth-derived-rmin').textContent = `${rMinFm.toFixed(1)} fm`;

      // Structure readouts
      const info = NuclearLab.getNuclideInfo(s.structure.Z, s.structure.N);
      document.getElementById('struct-derived-dm').textContent = `${info.deltaMU.toFixed(5)} u`;
      document.getElementById('struct-derived-eb').textContent = `${info.bindingPerNucleonMeV.toFixed(2)} MeV/nucl`;
      document.getElementById('struct-hero-sym').textContent = `${toSup(info.A)}${toSub(info.Z)}${info.sym}`;
      document.getElementById('struct-hero-name').textContent = info.name;
      document.getElementById('struct-hero-radius').textContent =
        `R = ${info.radiusFm.toFixed(2)} fm • E_lk = ${info.bindingMeV.toFixed(2)} MeV`;

      // Fusion kinetic energy ~ (3/2) k_B T (100 MK ~ 12.9 keV)
      const keKeV = s.fusion.tempMK * 0.129;
      const canFuse = s.fusion.tempMK >= 85 || (s.fusion.tunneling && s.fusion.tempMK >= 35);
      document.getElementById('fusion-derived-ke').textContent =
        `${keKeV.toFixed(1)} keV • ${canFuse ? 'Nhiệt hạch!' : 'Chưa đủ'}`;
    }

    updateLiveBanners(state) {
      const tel = state.telemetry;
      if (state.mode === 'rutherford') {
        const backPct = tel.rutherfordTotal > 0 ? ((tel.rutherfordBins[3] / tel.rutherfordTotal) * 100).toFixed(1) : '0.0';
        document.getElementById('ruth-derived-back').textContent = `${backPct}% (${tel.rutherfordBins[3]} hạt)`;
      } else if (state.mode === 'radioactivity') {
        const n0 = state.radioactivity.initialN0;
        const pct = Math.round((tel.decayRemainingN / Math.max(1, n0)) * 100);
        document.getElementById('radio-derived-rem').textContent = `${tel.decayRemainingN} / ${n0} (${pct}%)`;
        const iso = NuclearLab.RADIO_ISOTOPES[state.radioactivity.isotope];
        const realTime = (tel.decayElapsedT * iso.halfLifeVal).toFixed(0);
        document.getElementById('radio-derived-time').textContent =
          `${tel.decayElapsedT.toFixed(2)} T (~${realTime} ${iso.halfLifeUnit})`;
      } else if (state.mode === 'fission') {
        if (state.fission.subMode === 'single') {
          document.getElementById('fission-derived-k').textContent = '1 hạt ²³⁵U + ¹n';
          document.getElementById('fission-derived-power').textContent = '+173.3 MeV / lần';
        } else {
          const k = tel.fissionKFactor;
          const kTag = k > 1.08 ? 'Vượt tới hạn' : k < 0.92 ? 'Dưới tới hạn' : 'Tới hạn';
          document.getElementById('fission-derived-k').textContent = `k = ${k.toFixed(2)} (${kTag})`;
          document.getElementById('fission-derived-power').textContent =
            `${tel.fissionNeutrons} n • ~${tel.fissionPowerMW} MW`;
        }
      } else if (state.mode === 'fusion') {
        document.getElementById('fusion-derived-count').textContent = `${tel.fusionFusedCount} lần (+17.6 MeV)`;
      }
    }
  }

  NuclearLab.UIController = UIController;
})();
