(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  class HudTools {
    constructor() {
      this.canvas = document.getElementById('hud-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.formulaLineEl = document.getElementById('hud-formula-line');
      this.resultPillEl = document.getElementById('hud-result-pill');
      this.metricsGridEl = document.getElementById('hud-metrics-grid');
      this.quizBoxEl = document.getElementById('hud-quiz-box');
      this.quizQEl = document.getElementById('hud-quiz-question');
      this.quizOptsEl = document.getElementById('hud-quiz-options');
      this.quizStatusEl = document.getElementById('hud-quiz-status');
      this.chartTitleEl = document.getElementById('hud-chart-title');
      this.chartSubEl = document.getElementById('hud-chart-sub');

      this.lastQuizSig = '';
      this.lastFormulaSig = '';

      this._setupCanvasResolution();
      window.addEventListener('resize', () => this._setupCanvasResolution());
    }

    _setupCanvasResolution() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(260, Math.round(rect.width || 495));
      const h = Math.max(115, Math.round(rect.height || 138));
      this.logicalW = w;
      this.logicalH = h;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    updateFormulaAndQuiz(state) {
      const info = MagnetLab.evaluateModeFormulaAndQuiz(state);

      // Update Formula & Metrics cleanly
      const fSig = info.formulaHTML + '|' + info.pillText + '|' + JSON.stringify(info.cells);
      if (fSig !== this.lastFormulaSig) {
        this.lastFormulaSig = fSig;
        this.formulaLineEl.innerHTML = info.formulaHTML;
        this.resultPillEl.textContent = info.pillText;
        this.metricsGridEl.innerHTML = info.cells
          .map((c) => `<div class="metric-cell"><span>${c.label}</span><strong>${c.value}</strong></div>`)
          .join('');
      }

      // Interactive Rule/Concept Quiz
      this.quizBoxEl.classList.toggle('hidden', !state.quizOpen);
      if (state.quizOpen && info.quiz) {
        const qSig = `${state.mode}|${info.quiz.q}|${info.quiz.correct}|${state.quizSelectedIdx}`;
        if (qSig !== this.lastQuizSig) {
          this.lastQuizSig = qSig;
          this.quizQEl.textContent = info.quiz.q;
          this.quizOptsEl.innerHTML = '';

          info.quiz.options.forEach((optText, idx) => {
            const btn = document.createElement('button');
            btn.className = 'quiz-opt-btn';
            if (state.quizSelectedIdx === idx) {
              btn.classList.add(idx === info.quiz.correct ? 'correct' : 'wrong');
            }
            btn.textContent = `${idx === 0 ? 'A' : idx === 1 ? 'B' : 'C'}. ${optText}`;
            btn.addEventListener('click', () => {
              state.quizSelectedIdx = idx;
            });
            this.quizOptsEl.appendChild(btn);
          });

          if (state.quizSelectedIdx < 0) {
            this.quizStatusEl.textContent = 'Chọn 1 đáp án để đối chiếu với mô hình 3D!';
            this.quizStatusEl.style.color = '#fde68a';
          } else if (state.quizSelectedIdx === info.quiz.correct) {
            this.quizStatusEl.textContent = '✓ Chính xác! Hoàn toàn khớp với chiều trên mô hình 3D.';
            this.quizStatusEl.style.color = '#34d399';
          } else {
            this.quizStatusEl.textContent = '✗ Chưa khớp — hãy xoay camera quan sát lại chiều các vectơ 3D!';
            this.quizStatusEl.style.color = '#fda4af';
          }
        }
      }
    }

    update(state) {
      this.updateFormulaAndQuiz(state);

      const chartBox = document.getElementById('hud-chart-box');
      if (chartBox.classList.contains('hidden')) return;

      if (state.mode === 'spectra') this._drawSpectraChart(state);
      else if (state.mode === 'force') this._drawForceChart(state);
      else if (state.mode === 'induction') this._drawInductionChart(state);
      else if (state.mode === 'generator') this._drawGeneratorChart(state);
      else if (state.mode === 'transformer') this._drawTransformerChart(state);
    }

    _drawSpectraChart(state) {
      const ctx = this.ctx, W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const sp = state.spectra;
      const padL = 36, padR = 18, padT = 14, padB = 22;
      const plotW = W - padL - padR, plotH = H - padT - padB;

      if (sp.sourceType === 'wire') {
        this.chartTitleEl.textContent = 'Sự suy giảm cảm ứng từ B(r) = 2·10⁻⁷·I / r theo khoảng cách';
        const curRcm = Math.max(2.0, Math.min(20.0, Math.hypot(sp.probeX, sp.probeZ) * 5.0));
        this.chartSubEl.textContent = `Đầu dò M tại r = ${curRcm.toFixed(1)} cm`;

        const maxBuT = (2e-7 * sp.currentI / 0.02) * 1e6; // at r = 2 cm
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const rCm = 2.0 + (i / 100) * 18.0;
          const bVal = (2e-7 * sp.currentI / (rCm * 0.01)) * 1e6;
          const px = padL + (i / 100) * plotW;
          const py = padT + plotH * (1 - Math.min(1, bVal / Math.max(1, maxBuT)));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        const bProbe = (2e-7 * sp.currentI / (curRcm * 0.01)) * 1e6;
        const mx = padL + ((curRcm - 2.0) / 18.0) * plotW;
        const my = padT + plotH * (1 - Math.min(1, bProbe / Math.max(1, maxBuT)));
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(mx, my, 4.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '9.5px Segoe UI, sans-serif';
        ctx.fillText('B(r)', 6, padT + 8);
        ctx.fillText('r (2 → 20 cm) →', padL + plotW - 88, H - 5);
      } else {
        this.chartTitleEl.textContent = 'Phân bố độ lớn cảm ứng từ B(x) dọc theo trục chính Ox';
        this.chartSubEl.textContent = sp.sourceType === 'solenoid' ? 'Đều trong lòng ống dây' : 'Cực đại gần cực / tâm';

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const u = (i / 120) * 2 - 1; // -1 .. +1
          let bNorm = 0;
          if (sp.sourceType === 'solenoid') {
            bNorm = 0.88 / (1 + Math.pow(Math.abs(u) / 0.52, 6));
          } else {
            bNorm = 0.9 / Math.pow(1 + u * u * 3.5, 1.5);
          }
          const px = padL + (i / 120) * plotW;
          const py = padT + plotH * (1 - bNorm);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '9.5px Segoe UI, sans-serif';
        ctx.fillText('B_max', 4, padT + 10);
        ctx.fillText('Trục Ox (− → +)', padL + plotW - 86, H - 5);
      }
    }

    _drawForceChart(state) {
      const ctx = this.ctx, W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const fo = state.force;
      const deg = fo.subMode === 'wire' ? fo.angleDeg : fo.pitchDeg;
      const maxDeg = fo.subMode === 'wire' ? 180 : 90;

      this.chartTitleEl.textContent = fo.subMode === 'wire'
        ? 'Sự phụ thuộc Lực từ F(θ) = B·I·ℓ·sinθ vào góc hợp bởi B và I'
        : 'Sự phụ thuộc Lực Lorentz f_L(θ) = |q|·v·B·sinθ vào góc bắn';
      this.chartSubEl.textContent = `Góc hiện tại: θ = ${deg}°`;

      const padL = 32, padR = 18, padT = 14, padB = 22;
      const plotW = W - padL - padR, plotH = H - padT - padB;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.beginPath();
      ctx.moveTo(padL, padT + plotH);
      ctx.lineTo(padL + plotW, padT + plotH);
      ctx.stroke();

      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * maxDeg;
        const val = Math.sin((a * Math.PI) / 180);
        const px = padL + (i / 120) * plotW;
        const py = padT + plotH * (1 - val * 0.88);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const curPx = padL + (deg / maxDeg) * plotW;
      const curPy = padT + plotH * (1 - Math.sin((deg * Math.PI) / 180) * 0.88);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(curPx, curPy, 4.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '9.5px Segoe UI, sans-serif';
      ctx.fillText('F_max', 4, padT + 10);
      ctx.fillText('0°', padL - 4, H - 5);
      ctx.fillText(`${maxDeg}°`, padL + plotW - 18, H - 5);
    }

    _drawInductionChart(state) {
      const ctx = this.ctx, W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      this.chartTitleEl.textContent = 'Đồ thị Từ thông Φ(t) (xanh) & Suất điện động cảm ứng e_c(t) (vàng)';
      this.chartSubEl.textContent = 'e_c = −dΦ/dt';

      const padL = 28, padR = 14, padT = 12, padB = 18;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const midY = padT + plotH * 0.5;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.beginPath();
      ctx.moveTo(padL, midY);
      ctx.lineTo(padL + plotW, midY);
      ctx.stroke();

      const hist = state.telemetry.inductionHistory;
      if (hist.length > 1) {
        const drawSeries = (sel, scale, color, dashed) => {
          ctx.save();
          if (dashed) ctx.setLineDash([4, 4]);
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          hist.forEach((pt, idx) => {
            const px = padL + (idx / Math.max(1, hist.length - 1)) * plotW;
            const norm = Math.max(-1, Math.min(1, sel(pt) / scale));
            const py = midY - norm * (plotH * 0.44);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.restore();
        };

        drawSeries((p) => p.phimWb, 0.35, '#38bdf8', false);
        drawSeries((p) => p.emfV, 2.5, '#fbbf24', false);
      }

      ctx.fillStyle = '#38bdf8';
      ctx.font = '9.5px Segoe UI, sans-serif';
      ctx.fillText('— Φ(t)', padL + 4, H - 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('— e_c(t)', padL + 52, H - 4);
    }

    _drawGeneratorChart(state) {
      const ctx = this.ctx, W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      this.chartTitleEl.textContent = 'Quan hệ vuông pha (π/2) giữa Từ thông Φ(t) và Suất điện động e(t)';
      this.chartSubEl.textContent = 'Φ cực đại ⇔ e = 0';

      const padL = 28, padR = 14, padT = 12, padB = 18;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const midY = padT + plotH * 0.5;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.beginPath();
      ctx.moveTo(padL, midY);
      ctx.lineTo(padL + plotW, midY);
      ctx.stroke();

      const hist = state.telemetry.genHistory;
      if (hist.length > 1) {
        const plotNorm = (key, col, dash) => {
          ctx.save();
          if (dash) ctx.setLineDash([5, 4]);
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          hist.forEach((pt, idx) => {
            const px = padL + (idx / Math.max(1, hist.length - 1)) * plotW;
            const py = midY - pt[key] * (plotH * 0.43);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.restore();
        };
        plotNorm('phiNorm', '#38bdf8', true);
        plotNorm('emfNorm', '#fbbf24', false);
      }

      ctx.fillStyle = '#38bdf8';
      ctx.font = '9.5px Segoe UI, sans-serif';
      ctx.fillText('-- Φ(t) = Φ₀·cos(ωt)', padL + 4, H - 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('— e(t) = E₀·sin(ωt)', padL + 124, H - 4);
    }

    _drawTransformerChart(state) {
      const ctx = this.ctx, W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const tr = state.transformer;
      const ratio = tr.n2Turns / Math.max(1, tr.n1Turns);
      const isAC = tr.sourceMode === 'ac';

      this.chartTitleEl.textContent = 'Đối chiếu Điện áp sơ cấp u₁(t) (xanh) và Điện áp thứ cấp u₂(t) (vàng)';
      this.chartSubEl.textContent = isAC ? `Tỉ số N₂/N₁ = ${ratio.toFixed(2)}` : 'Chế độ DC (ΔΦ/Δt = 0 → u₂ = 0)';

      const padL = 28, padR = 14, padT = 12, padB = 18;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const midY = padT + plotH * 0.5;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.beginPath();
      ctx.moveTo(padL, midY);
      ctx.lineTo(padL + plotW, midY);
      ctx.stroke();

      const maxRefV = Math.max(250, tr.u1Volts * Math.max(1, ratio) * 1.05);
      const omega = 2 * Math.PI * tr.freqHz;

      const drawWave = (evalFn, col, lw, dash) => {
        ctx.save();
        if (dash) ctx.setLineDash([4, 4]);
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const frac = i / 140;
          const tSample = state.simTime - 2.0 + frac * 2.0;
          const v = evalFn(tSample);
          const px = padL + frac * plotW;
          const py = midY - (v / maxRefV) * (plotH * 0.44);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };

      if (isAC) {
        drawWave((t) => tr.u1Volts * Math.sin(omega * t), '#38bdf8', 1.8, true);
        drawWave((t) => tr.u1Volts * ratio * Math.sin(omega * t), '#34d399', 2.4, false);
      } else {
        const u1DC = tr.dcSwitchClosed ? tr.u1Volts : 0;
        drawWave(() => u1DC, '#38bdf8', 1.8, true);
        drawWave((t) => {
          const age = state.simTime - t;
          const pulse = age < 0.25 ? state.telemetry.dcTransientPulse * Math.exp(-age * 8) : 0;
          return tr.u1Volts * ratio * pulse;
        }, '#fb7185', 2.4, false);
      }

      ctx.fillStyle = '#38bdf8';
      ctx.font = '9.5px Segoe UI, sans-serif';
      ctx.fillText('-- u₁(t) Sơ cấp', padL + 4, H - 4);
      ctx.fillStyle = isAC ? '#34d399' : '#fb7185';
      ctx.fillText('— u₂(t) Thứ cấp', padL + 98, H - 4);
    }
  }

  MagnetLab.HudTools = HudTools;
})();
