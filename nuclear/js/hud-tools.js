(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  class HudTools {
    constructor() {
      this.canvas = document.getElementById('hud-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.formulaEl = document.getElementById('hud-equation-formula');
      this.consGridEl = document.getElementById('hud-conservation-grid');
      this.energyPillEl = document.getElementById('hud-energy-pill');
      this.chartTitleEl = document.getElementById('hud-chart-title');
      this.chartSubEl = document.getElementById('hud-chart-sub');
      this.quizBarEl = document.getElementById('hud-quiz-bar');
      this.quizFeedbackEl = document.getElementById('quiz-feedback');

      this.lastRxnSignature = '';
      this._setupCanvasResolution();
      window.addEventListener('resize', () => this._setupCanvasResolution());
    }

    _setupCanvasResolution() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(260, Math.round(rect.width || 490));
      const h = Math.max(115, Math.round(rect.height || 142));
      this.logicalW = w;
      this.logicalH = h;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _formatTermHTML(item, hideAsUnknown) {
      const coeffStr = item.coeff > 1 ? `<span class="coeff">${item.coeff}</span>` : '';
      if (item.sym === 'γ') {
        return `<span class="nuclide">${coeffStr}γ</span>`;
      }
      if (hideAsUnknown) {
        return `<span class="nuclide unknown">${coeffStr}<span class="az"><span class="a-top">A</span><span class="z-bot">Z</span></span>X</span>`;
      }
      return `<span class="nuclide">${coeffStr}<span class="az"><span class="a-top">${item.A}</span><span class="z-bot">${item.Z}</span></span>${item.sym}</span>`;
    }

    updateReactionBalancer(state) {
      const rxn = NuclearLab.getActiveReaction(state);
      const sig = JSON.stringify({
        t: rxn.title,
        r: rxn.reactants,
        p: rxn.products,
        q: state.quizHideProduct,
        ga: state.quizGuessA,
        gz: state.quizGuessZ,
      });

      if (sig === this.lastRxnSignature) return;
      this.lastRxnSignature = sig;

      // Energy Pill
      const absE = Math.abs(rxn.deltaEMeV).toFixed(2);
      if (rxn.deltaEMeV >= 0) {
        this.energyPillEl.className = 'energy-pill exo';
        this.energyPillEl.textContent = `TỎA: +${absE} MeV`;
      } else {
        this.energyPillEl.className = 'energy-pill endo';
        this.energyPillEl.textContent = `THU: −${absE} MeV`;
      }

      // Equation Formula HTML
      const leftHTML = rxn.reactants
        .map((it) => this._formatTermHTML(it, false))
        .join('<span class="rxn-op">+</span>');

      const rightHTML = rxn.products
        .map((it, idx) => this._formatTermHTML(it, state.quizHideProduct && idx === 0))
        .join('<span class="rxn-op">+</span>');

      this.formulaEl.innerHTML = `${leftHTML}<span class="rxn-arrow">⟶</span>${rightHTML}`;

      // Interactive Quiz Validation (for 1st product X)
      this.quizBarEl.classList.toggle('hidden', !state.quizHideProduct);
      if (state.quizHideProduct && rxn.products.length > 0) {
        const target = rxn.products[0];
        const ga = parseInt(state.quizGuessA, 10);
        const gz = parseInt(state.quizGuessZ, 10);
        if (Number.isNaN(ga) || Number.isNaN(gz)) {
          this.quizFeedbackEl.className = 'quiz-feedback';
          this.quizFeedbackEl.textContent = `Bảo toàn: ΣA=${rxn.sumABefore}, ΣZ=${rxn.sumZBefore}`;
        } else if (ga === target.A && gz === target.Z) {
          this.quizFeedbackEl.className = 'quiz-feedback ok';
          this.quizFeedbackEl.textContent = `✓ Đúng! Hạt X là ${target.A}_${target.Z}${target.sym}`;
        } else {
          this.quizFeedbackEl.className = 'quiz-feedback';
          this.quizFeedbackEl.textContent = `Chưa khớp (Kiểm tra lại ΣA, ΣZ)`;
        }
      }

      // 4 Conservation & Mass-Energy Readout Cells
      const aDisplay = state.quizHideProduct ? `ΣA_trước = ${rxn.sumABefore}` : `${rxn.sumABefore} = ${rxn.sumAAfter} ✓`;
      const zDisplay = state.quizHideProduct ? `ΣZ_trước = ${rxn.sumZBefore}` : `${rxn.sumZBefore} = ${rxn.sumZAfter} ✓`;
      const dmSign = rxn.deltaMU >= 0 ? '+' : '−';
      const deSign = rxn.deltaEMeV >= 0 ? '+' : '−';

      this.consGridEl.innerHTML = `
        <div class="cons-cell">
          <span>Bảo toàn số khối A</span>
          <strong>${aDisplay}</strong>
        </div>
        <div class="cons-cell">
          <span>Bảo toàn điện tích Z</span>
          <strong>${zDisplay}</strong>
        </div>
        <div class="cons-cell">
          <span>m_trước − m_sau</span>
          <strong>${dmSign}${Math.abs(rxn.deltaMU).toFixed(5)} u</strong>
        </div>
        <div class="cons-cell">
          <span>ΔE = Δm · 931.5</span>
          <strong style="color:${rxn.isExothermic ? '#6ee7b7' : '#fda4af'}">${deSign}${absE} MeV</strong>
        </div>
      `;
    }

    update(state) {
      this.updateReactionBalancer(state);

      const chartBox = document.getElementById('hud-chart-box');
      if (chartBox.classList.contains('hidden')) return;

      if (state.mode === 'rutherford') {
        this._drawRutherfordChart(state);
      } else if (state.mode === 'structure') {
        this._drawBindingCurveChart(state);
      } else if (state.mode === 'radioactivity') {
        this._drawRadioactivityChart(state);
      } else if (state.mode === 'fission') {
        this._drawFissionChart(state);
      } else if (state.mode === 'fusion') {
        this._drawFusionBarrierChart(state);
      }
    }

    _drawRutherfordChart(state) {
      const ctx = this.ctx;
      const W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const tel = state.telemetry;
      this.chartTitleEl.textContent = 'Phân bố góc tán xạ hạt α — N(θ)';
      this.chartSubEl.textContent = `Tổng hạt đã đo: ${tel.rutherfordTotal}`;

      const labels = ['Đi thẳng (0–25°)', 'Lệch vừa (25–60°)', 'Lệch lớn (60–90°)', 'Bật ngược (>90°)'];
      const colors = ['#38bdf8', '#34d399', '#fbbf24', '#fb7185'];
      const total = Math.max(1, tel.rutherfordTotal);

      const padL = 24, padR = 18, padT = 16, padB = 24;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const slotW = plotW / 4;

      for (let i = 0; i < 4; i++) {
        const count = tel.rutherfordBins[i];
        const pct = (count / total) * 100;
        // Nonlinear sqrt height boost so rare >90° backscatters remain clearly visible alongside 0-25°!
        const barH = tel.rutherfordTotal === 0 ? 2 : Math.max(3, Math.sqrt(count / total) * (plotH - 14));
        const bx = padL + i * slotW + slotW * 0.18;
        const bw = slotW * 0.64;
        const by = padT + plotH - barH;

        ctx.fillStyle = colors[i];
        ctx.fillRect(bx, by, bw, barH);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${count} (${pct.toFixed(1)}%)`, bx + bw * 0.5, Math.max(11, by - 4));

        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px Segoe UI, sans-serif';
        ctx.fillText(labels[i], bx + bw * 0.5, H - 6);
      }
      ctx.textAlign = 'left';
    }

    _drawBindingCurveChart(state) {
      const ctx = this.ctx;
      const W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const st = state.structure;
      const curInfo = NuclearLab.getNuclideInfo(st.Z, st.N);
      this.chartTitleEl.textContent = 'Đồ thị Năng lượng liên kết riêng E_lkr(A) (MeV/nucleon)';
      this.chartSubEl.textContent = `Đang chọn: ${curInfo.name} (${curInfo.bindingPerNucleonMeV.toFixed(2)} MeV/nucl)`;

      const padL = 32, padR = 16, padT = 12, padB = 22;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      const xOfA = (A) => padL + (Math.min(240, A) / 240) * plotW;
      const yOfEb = (eb) => padT + plotH - (Math.min(9.5, Math.max(0, eb)) / 9.5) * plotH;

      // Shade Peak Stability region (50 <= A <= 80)
      ctx.fillStyle = 'rgba(52, 211, 153, 0.11)';
      ctx.fillRect(xOfA(50), padT, xOfA(85) - xOfA(50), plotH);

      // Grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      for (let eb = 0; eb <= 9; eb += 3) {
        const gy = yOfEb(eb);
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(padL + plotW, gy);
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.font = '9.5px Segoe UI, sans-serif';
        ctx.fillText(`${eb}`, 12, gy + 3);
      }

      // Binding energy curve
      const pts = NuclearLab.BINDING_CURVE_POINTS;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(xOfA(1), yOfEb(0));
      pts.forEach((p) => {
        ctx.lineTo(xOfA(p.A), yOfEb(p.ebPerA));
      });
      ctx.stroke();

      // Key nuclide markers
      ['⁴He', '¹²C', '⁵⁶Fe', '²³⁵U'].forEach((lbl) => {
        const p = pts.find((item) => item.label === lbl);
        if (!p) return;
        const px = xOfA(p.A), py = yOfEb(p.ebPerA);
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '9.5px Segoe UI, sans-serif';
        ctx.fillText(lbl, px - 8, py - 6);
      });

      // Glowing marker for current selected (Z, N)
      const cx = xOfA(curInfo.A);
      const cy = yOfEb(curInfo.bindingPerNucleonMeV);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx, cy, 5.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#6ee7b7';
      ctx.font = '9.5px Segoe UI, sans-serif';
      ctx.fillText('Vùng bền vững (⁵⁶Fe)', xOfA(50) + 4, padT + plotH - 5);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Số khối A →', padL + plotW - 62, H - 5);
    }

    _drawRadioactivityChart(state) {
      const ctx = this.ctx;
      const W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const rad = state.radioactivity;
      if (rad.subMode === 'beams') {
        this.chartTitleEl.textContent = 'So sánh khả năng đâm xuyên & Bản chất tia phóng xạ';
        this.chartSubEl.textContent = 'α (+2e) • β⁻ (−e) • β⁺ (+e) • γ (0)';

        const rows = [
          { name: 'Tia α (⁴₂He²⁺)', color: '#facc15', stop: rad.shieldPaper ? 0.32 : rad.shieldAluminum ? 0.58 : rad.shieldLead ? 0.82 : 0.96 },
          { name: 'Tia β⁻, β⁺',     color: '#38bdf8', stop: rad.shieldAluminum ? 0.58 : rad.shieldLead ? 0.82 : 0.96 },
          { name: 'Tia γ (Photon)', color: '#c084fc', stop: rad.shieldLead ? 0.85 : 0.96 },
        ];

        const barStart = 96, barMaxW = W - 116;
        rows.forEach((r, idx) => {
          const y = 24 + idx * 36;
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '11px Segoe UI, sans-serif';
          ctx.fillText(r.name, 10, y + 11);

          ctx.fillStyle = 'rgba(30, 41, 59, 0.8)';
          ctx.fillRect(barStart, y, barMaxW, 14);
          ctx.fillStyle = r.color;
          ctx.fillRect(barStart, y, barMaxW * r.stop, 14);
        });

        // Draw shield markers on chart
        const drawGate = (frac, lbl, on) => {
          const gx = barStart + barMaxW * frac;
          ctx.strokeStyle = on ? '#fb7185' : 'rgba(148, 163, 184, 0.3)';
          ctx.lineWidth = on ? 2.5 : 1;
          ctx.beginPath();
          ctx.moveTo(gx, 16);
          ctx.lineTo(gx, H - 18);
          ctx.stroke();
          ctx.fillStyle = on ? '#fda4af' : '#64748b';
          ctx.font = '10px Segoe UI, sans-serif';
          ctx.fillText(lbl, gx - 14, H - 5);
        };
        drawGate(0.32, 'Giấy', rad.shieldPaper);
        drawGate(0.58, 'Nhôm', rad.shieldAluminum);
        drawGate(0.82, 'Chì', rad.shieldLead);
        return;
      }

      // Decay Curve N(t) = N0 * 2^(-t/T)
      const n0 = rad.initialN0;
      const tel = state.telemetry;
      this.chartTitleEl.textContent = 'Định luật phóng xạ N(t) = N₀ · 2⁻ᵗ/ᵀ (Lý thuyết vs Thực tế)';
      this.chartSubEl.textContent = `N_còn = ${tel.decayRemainingN} • N_con = ${n0 - tel.decayRemainingN}`;

      const padL = 36, padR = 16, padT = 12, padB = 22;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const maxT = Math.max(4.0, Math.ceil(tel.decayElapsedT + 0.3));

      // Grid at T, 2T, 3T, 4T
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      for (let k = 0; k <= 4; k++) {
        const gx = padL + (k / maxT) * plotW;
        ctx.beginPath();
        ctx.moveTo(gx, padT);
        ctx.lineTo(gx, padT + plotH);
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.font = '9.5px Segoe UI, sans-serif';
        ctx.fillText(k === 0 ? '0' : `${k}T`, gx - 6, H - 5);
      }

      // Theoretical N(t) = N0 * 2^(-u)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const u = (i / 120) * maxT;
        const px = padL + (i / 120) * plotW;
        const py = padT + plotH * (1 - Math.pow(2, -u));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Daughter growth curve N_con(t) = N0 * (1 - 2^(-u))
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const u = (i / 120) * maxT;
        const px = padL + (i / 120) * plotW;
        const py = padT + plotH * Math.pow(2, -u);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Monte Carlo simulated curve
      if (tel.decayHistory.length > 0) {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        tel.decayHistory.forEach((pt, idx) => {
          const px = padL + Math.min(1, pt.tOverT / maxT) * plotW;
          const py = padT + plotH * (1 - pt.nRem / n0);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      ctx.fillStyle = '#94a3b8';
      ctx.font = '9.5px Segoe UI, sans-serif';
      ctx.fillText('N₀', 8, padT + 8);
      ctx.fillText('N₀/2', 4, padT + plotH * 0.5 + 3);
      ctx.fillText('0', 14, padT + plotH);
    }

    _drawFissionChart(state) {
      const ctx = this.ctx;
      const W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const fis = state.fission;
      if (fis.subMode === 'single') {
        this.chartTitleEl.textContent = 'Giản đồ năng lượng biến dạng phân hạch ²³⁵U + n';
        this.chartSubEl.textContent = 'Tỏa ΔE ≈ +173.3 MeV (Động năng các mảnh + γ)';

        const padL = 28, padR = 20, padT = 18, padB = 22;
        const plotW = W - padL - padR, plotH = H - padT - padB;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = i / 100;
          // Fission activation hump (~6 MeV) followed by huge exothermic drop (-173 MeV)!
          const eNorm = 0.35 + 0.25 * Math.exp(-Math.pow((u - 0.28) / 0.11, 2)) - 0.52 / (1 + Math.exp(-(u - 0.52) * 14));
          const px = padL + u * plotW;
          const py = padT + plotH * (1 - eNorm);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10px Segoe UI, sans-serif';
        ctx.fillText('²³⁵U + n', padL + 4, padT + plotH * 0.58);
        ctx.fillText('Đỉnh biến dạng ²³⁶U*', padL + plotW * 0.16, padT + 14);
        ctx.fillStyle = '#6ee7b7';
        ctx.fillText('¹⁴¹Ba + ⁹²Kr + 3n (Bền hơn, tỏa ΔE)', padL + plotW * 0.52, padT + plotH - 8);
        return;
      }

      const tel = state.telemetry;
      this.chartTitleEl.textContent = 'Diễn biến Mật độ Neutron tự do & Công suất lò theo thời gian';
      this.chartSubEl.textContent = `k = ${tel.fissionKFactor.toFixed(2)} • Công suất: ~${tel.fissionPowerMW} MW`;

      const padL = 32, padR = 16, padT = 12, padB = 20;
      const plotW = W - padL - padR, plotH = H - padT - padB;

      // Critical target band (k = 1 steady level ~ 15 neutrons)
      const critY = padT + plotH * (1 - 15 / 55);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, critY);
      ctx.lineTo(padL + plotW, critY);
      ctx.stroke();
      ctx.setLineDash([]);

      const hist = tel.fissionHistory;
      if (hist.length > 1) {
        ctx.strokeStyle = tel.fissionKFactor > 1.08 ? '#fb7185' : tel.fissionKFactor < 0.92 ? '#94a3b8' : '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        hist.forEach((pt, idx) => {
          const px = padL + (idx / Math.max(1, hist.length - 1)) * plotW;
          const py = padT + plotH * (1 - Math.min(1, pt.nCount / 55));
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      ctx.fillStyle = '#6ee7b7';
      ctx.font = '9.5px Segoe UI, sans-serif';
      ctx.fillText('Mức tới hạn ổn định (k = 1)', padL + 6, critY - 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('t →', padL + plotW - 22, H - 5);
    }

    _drawFusionBarrierChart(state) {
      const ctx = this.ctx;
      const W = this.logicalW, H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const fus = state.fusion;
      const tel = state.telemetry;
      this.chartTitleEl.textContent = 'Rào thế tĩnh điện Coulomb & Giếng lực hạt nhân U(r)';
      this.chartSubEl.textContent = tel.fusionLastOutcome;

      const padL = 34, padR = 16, padT = 14, padB = 22;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const zeroY = padT + plotH * 0.62;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.beginPath();
      ctx.moveTo(padL, zeroY);
      ctx.lineTo(padL + plotW, zeroY);
      ctx.stroke();

      // Potential function U(r) for r in [0.8 .. 18 fm]:
      // Deep attractive nuclear well for r < 3.0 fm; Coulomb barrier peak at r = 3.2 fm (~1.0 normalized); +1/r tail for r > 3.2 fm
      const evalPotentialNorm = (rFm) => {
        if (rFm < 2.8) return -0.58;
        if (rFm < 3.3) {
          const f = (rFm - 2.8) / 0.5;
          return -0.58 + f * 1.58;
        }
        return 3.3 / rFm;
      };

      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const rFm = 1.0 + (i / 140) * 17.0;
        const uNorm = evalPotentialNorm(rFm);
        const px = padL + ((rFm - 1.0) / 17.0) * plotW;
        const py = zeroY - uNorm * (plotH * 0.54);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Kinetic Energy horizontal level corresponding to Plasma Temperature T (85 MK == barrier peak 1.0!)
      const eLevelNorm = Math.min(1.12, fus.tempMK / 85.0);
      const eLineY = zeroY - eLevelNorm * (plotH * 0.54);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = fus.tempMK >= 85 || fus.tunneling ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(padL, eLineY);
      ctx.lineTo(padL + plotW, eLineY);
      ctx.stroke();
      ctx.restore();

      // Live approaching D-T ball at telemetry.fusionDistFm
      const curR = Math.max(1.4, Math.min(17.8, tel.fusionDistFm));
      const ballX = padL + ((curR - 1.0) / 17.0) * plotW;
      const ballU = curR < 2.8 ? -0.52 : Math.min(eLevelNorm, evalPotentialNorm(curR));
      const ballY = zeroY - ballU * (plotH * 0.54);

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(ballX, ballY, 4.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fda4af';
      ctx.font = '9.5px Segoe UI, sans-serif';
      ctx.fillText('Đỉnh rào Coulomb', padL + 58, zeroY - 6);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText('Giếng hạt nhân', padL + 2, H - 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Khoảng cách r (fm) →', padL + plotW - 102, H - 6);
    }
  }

  NuclearLab.HudTools = HudTools;
})();
