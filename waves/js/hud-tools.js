(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  class HudTools {
    constructor() {
      this.canvas = document.getElementById('hud-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.titleEl = document.getElementById('hud-title');
      this.pillEl = document.getElementById('hud-status-pill');
      this.metricsEl = document.getElementById('hud-metrics');
      this.legendEl = document.getElementById('hud-legend');

      this.isDraggingGraph = false;
      this._setupCanvasResolution();
      this._bindGraphScrubbing();

      window.addEventListener('resize', () => this._setupCanvasResolution());
    }

    _setupCanvasResolution() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(260, Math.round(rect.width || 448));
      const h = Math.max(118, Math.round(rect.height || 165));
      this.logicalW = w;
      this.logicalH = h;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _bindGraphScrubbing() {
      const scrub = (clientX) => {
        if (WaveLab.state.mode !== 'light') return;
        const rect = this.canvas.getBoundingClientRect();
        const padX = 28;
        const plotW = rect.width - padX * 2;
        const rel = Math.max(0, Math.min(1, (clientX - rect.left - padX) / plotW));
        WaveLab.state.light.cursorXmm = -12.0 + rel * 24.0;
        WaveLab.state.showProbe = true;
        const probeBtn = document.getElementById('btn-toggle-probe');
        if (probeBtn) probeBtn.classList.add('active');
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        if (WaveLab.state.mode !== 'light') return;
        this.isDraggingGraph = true;
        this.canvas.setPointerCapture(e.pointerId);
        scrub(e.clientX);
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (this.isDraggingGraph) scrub(e.clientX);
      });

      const stop = () => {
        this.isDraggingGraph = false;
      };
      this.canvas.addEventListener('pointerup', stop);
      this.canvas.addEventListener('pointercancel', stop);
    }

    _setMetrics(items) {
      this.metricsEl.innerHTML = items
        .map(
          (it) => `
          <div class="hud-metric">
            <span>${it.label}</span>
            <strong>${it.value}</strong>
          </div>`
        )
        .join('');
    }

    _setPill(text, type) {
      this.pillEl.textContent = text;
      this.pillEl.className = `interference-pill ${type === 'minima' ? 'minima' : type === 'neutral' ? 'neutral' : ''}`;
    }

    update(state) {
      if (state.mode === 'water') {
        this._renderOscilloscope(state, 'water');
      } else if (state.mode === 'sound') {
        this._renderOscilloscope(state, 'sound');
      } else if (state.mode === 'light') {
        this._renderLightIntensity(state);
      } else if (state.mode === 'standing') {
        this._renderStandingHud(state);
      } else if (state.mode === 'emwave') {
        this._renderEMWaveHud(state);
      }
    }

    _renderOscilloscope(state, mode) {
      const ctx = this.ctx;
      const W = this.logicalW;
      const H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      let params, xM, zM, unitDist, unitAmp;
      if (mode === 'water') {
        const w = state.water;
        params = w;
        xM = w.probeX;
        zM = w.probeZ;
        unitDist = 'cm';
        unitAmp = 'mm';
        this.titleEl.textContent = 'Dao động ký tại Đầu dò M (u₁, u₂, u_M)';
      } else {
        const s = state.sound;
        params = {
          freq: s.freq,
          speed: s.speed,
          dist: s.dist,
          phaseDeg: s.phaseDeg,
          amp1: s.amp1 / 100,
          amp2: s.amp2 / 100,
          damping: false,
        };
        xM = s.micX;
        zM = s.micZ;
        unitDist = 'm';
        unitAmp = 'p/p₀';
        this.titleEl.textContent = 'Dao động âm thu tại Micro M';
      }

      const tNow = state.simTime;
      const fieldNow = WaveLab.computeTwoSourceField(params, xM, zM, tNow);

      this._setPill(fieldNow.statusText, fieldNow.statusType);
      this._setMetrics([
        { label: 'Khoảng cách d₁, d₂', value: `${fieldNow.d1.toFixed(2)} / ${fieldNow.d2.toFixed(2)} ${unitDist}` },
        { label: 'Hiệu đường đi Δd', value: `${fieldNow.deltaD >= 0 ? '+' : ''}${fieldNow.deltaD.toFixed(2)} ${unitDist}` },
        { label: 'Tỉ số Δd / λ', value: `${fieldNow.ratioLambda >= 0 ? '+' : ''}${fieldNow.ratioLambda.toFixed(2)} λ` },
        { label: 'Biên độ tổng A_M', value: `${fieldNow.ampResultant.toFixed(2)} ${unitAmp}` },
      ]);

      this.legendEl.innerHTML = `
        <span class="legend-item"><span class="legend-line" style="background:#38bdf8"></span>Sóng nguồn S₁</span>
        <span class="legend-item"><span class="legend-line" style="background:#fbbf24"></span>Sóng nguồn S₂</span>
        <span class="legend-item"><span class="legend-line" style="background:#34d399; height:3.5px"></span>Tổng hợp u_M(t)</span>
      `;

      const padL = 34, padR = 14, padT = 14, padB = 20;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const midY = padT + plotH * 0.5;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = padT + (plotH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.moveTo(padL, midY);
      ctx.lineTo(padL + plotW, midY);
      ctx.stroke();

      const period = 1.0 / Math.max(0.1, params.freq);
      const windowSpan = period * 2.6;
      const phaseTimeCenter = mode === 'sound'
        ? (tNow * (1.8 + params.freq * 0.0035)) / params.freq
        : tNow;

      const tStart = phaseTimeCenter - windowSpan * 0.75;
      const maxScale = Math.max(0.5, (params.amp1 + params.amp2) * 1.08);
      const samples = 180;

      const drawWave = (selector, color, width, dashed) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const frac = i / samples;
          const tSample = tStart + frac * windowSpan;
          const f = WaveLab.computeTwoSourceField(params, xM, zM, tSample);
          const val = selector(f);
          const px = padL + frac * plotW;
          const py = midY - (val / maxScale) * (plotH * 0.44);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawWave((f) => f.u1, '#38bdf8', 1.5, true);
      drawWave((f) => f.u2, '#fbbf24', 1.5, true);
      drawWave((f) => f.uTotal, '#34d399', 2.6, false);

      const nowX = padL + 0.75 * plotW;
      const fNowPlot = WaveLab.computeTwoSourceField(params, xM, zM, phaseTimeCenter);
      const nowY = midY - (fNowPlot.uTotal / maxScale) * (plotH * 0.44);

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.beginPath();
      ctx.moveTo(nowX, padT);
      ctx.lineTo(nowX, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.arc(nowX, nowY, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px Segoe UI, sans-serif';
      ctx.fillText('+A', 6, padT + 8);
      ctx.fillText('0', 14, midY + 3);
      ctx.fillText('−A', 6, padT + plotH);
      ctx.fillText('t →', padL + plotW - 18, H - 5);
    }

    _renderLightIntensity(state) {
      const ctx = this.ctx;
      const W = this.logicalW;
      const H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const l = state.light;
      this.titleEl.textContent = 'Phân bố cường độ sáng I(x) trên màn E (Kéo để dò)';

      const padL = 28, padR = 28;
      const plotW = W - padL - padR;
      const stripTop = 6, stripH = 26;
      const graphTop = 42, graphH = H - graphTop - 22;
      const graphBottom = graphTop + graphH;

      const res1 = WaveLab.computeSingleWavelengthIntensity(
        l.cursorXmm, l.lambda1, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB
      );

      if (l.sourceType === 'mono') {
        const kNear = Math.round(res1.orderK);
        const kHalf = Math.round(res1.orderK - 0.5) + 0.5;
        let status = 'Vùng chuyển tiếp';
        let stType = 'neutral';
        if (Math.abs(res1.orderK - kNear) < 0.1) {
          status = kNear === 0 ? 'Vân sáng trung tâm (k = 0)' : `Vân sáng bậc k = ${kNear > 0 ? '+' + kNear : kNear}`;
          stType = 'maxima';
        } else if (Math.abs(res1.orderK - kHalf) < 0.1) {
          status = `Vân tối (${kHalf > 0 ? '+' : ''}${kHalf.toFixed(1)} i)`;
          stType = 'minima';
        }
        this._setPill(status, stType);
        this._setMetrics([
          { label: 'Khoảng vân i', value: `${res1.fringeImm.toFixed(2)} mm` },
          { label: 'Tọa độ x_M', value: `${l.cursorXmm >= 0 ? '+' : ''}${l.cursorXmm.toFixed(2)} mm` },
          { label: 'Tỉ số x_M / i', value: `${res1.orderK >= 0 ? '+' : ''}${res1.orderK.toFixed(2)} i` },
          { label: 'Cường độ I / I₀', value: `${(res1.intensity * 100).toFixed(0)}%` },
        ]);
      } else if (l.sourceType === 'dual') {
        const res2 = WaveLab.computeSingleWavelengthIntensity(
          l.cursorXmm, l.lambda2, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB
        );
        const m1 = Math.abs(res1.orderK - Math.round(res1.orderK)) < 0.1;
        const m2 = Math.abs(res2.orderK - Math.round(res2.orderK)) < 0.1;
        if (m1 && m2) {
          this._setPill(`Vân trùng! (k₁=${Math.round(res1.orderK)}, k₂=${Math.round(res2.orderK)})`, 'maxima');
        } else if (m1) {
          this._setPill(`Vân sáng λ₁ (k₁=${Math.round(res1.orderK)})`, 'neutral');
        } else if (m2) {
          this._setPill(`Vân sáng λ₂ (k₂=${Math.round(res2.orderK)})`, 'neutral');
        } else {
          this._setPill('Hỗn hợp 2 bức xạ', 'neutral');
        }
        this._setMetrics([
          { label: 'Khoảng vân i₁, i₂', value: `${res1.fringeImm.toFixed(2)} / ${res2.fringeImm.toFixed(2)} mm` },
          { label: 'Tọa độ x_M', value: `${l.cursorXmm >= 0 ? '+' : ''}${l.cursorXmm.toFixed(2)} mm` },
          { label: 'Bậc k₁ (λ₁)', value: `${res1.orderK.toFixed(2)}` },
          { label: 'Bậc k₂ (λ₂)', value: `${res2.orderK.toFixed(2)}` },
        ]);
      } else {
        const resMid = WaveLab.computeSingleWavelengthIntensity(
          l.cursorXmm, 555, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB
        );
        if (Math.abs(l.cursorXmm) < 0.12) {
          this._setPill('Vân sáng trắng trung tâm (k = 0)', 'maxima');
        } else {
          this._setPill('Phổ tán sắc giao thoa bậc cao', 'neutral');
        }
        this._setMetrics([
          { label: 'i_tím → i_đỏ', value: `${((380e-6 * l.screenD * 1000) / (l.mediumN * l.slitA)).toFixed(2)}–${((750e-6 * l.screenD * 1000) / (l.mediumN * l.slitA)).toFixed(2)} mm` },
          { label: 'Tọa độ x_M', value: `${l.cursorXmm >= 0 ? '+' : ''}${l.cursorXmm.toFixed(2)} mm` },
          { label: 'Bậc tại 555nm', value: `${resMid.orderK.toFixed(2)}` },
          { label: 'Chiết suất n', value: `${l.mediumN.toFixed(2)}` },
        ]);
      }

      const cols = Math.floor(plotW);
      for (let px = 0; px < cols; px++) {
        const xMm = -12.0 + (px / cols) * 24.0;
        let r = 0, g = 0, b = 0;

        if (l.sourceType === 'mono') {
          const c = WaveLab.wavelengthToRGB(l.lambda1);
          const inten = WaveLab.computeSingleWavelengthIntensity(
            xMm, l.lambda1, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB
          ).intensity;
          r = c.r * inten; g = c.g * inten; b = c.b * inten;
        } else if (l.sourceType === 'dual') {
          const c1 = WaveLab.wavelengthToRGB(l.lambda1);
          const c2 = WaveLab.wavelengthToRGB(l.lambda2);
          const i1 = WaveLab.computeSingleWavelengthIntensity(
            xMm, l.lambda1, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB
          ).intensity;
          const i2 = WaveLab.computeSingleWavelengthIntensity(
            xMm, l.lambda2, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB
          ).intensity;
          r = Math.min(1, (c1.r * i1 + c2.r * i2) * 0.9);
          g = Math.min(1, (c1.g * i1 + c2.g * i2) * 0.9);
          b = Math.min(1, (c1.b * i1 + c2.b * i2) * 0.9);
        } else {
          let sr = 0, sg = 0, sb = 0, nr = 0, ng = 0, nb = 0;
          for (let wl = 390; wl <= 740; wl += 25) {
            const cw = WaveLab.wavelengthToRGB(wl);
            const iw = WaveLab.computeSingleWavelengthIntensity(
              xMm, wl, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB
            ).intensity;
            sr += cw.r * iw; sg += cw.g * iw; sb += cw.b * iw;
            nr += cw.r; ng += cw.g; nb += cw.b;
          }
          r = sr / nr; g = sg / ng; b = sb / nb;
        }

        ctx.fillStyle = `rgb(${Math.round(Math.min(1, r) * 255)}, ${Math.round(Math.min(1, g) * 255)}, ${Math.round(Math.min(1, b) * 255)})`;
        ctx.fillRect(padL + px, stripTop, 1.5, stripH);
      }

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.strokeRect(padL, stripTop, plotW, stripH);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let m = -12; m <= 12; m += 4) {
        const gx = padL + ((m + 12) / 24) * plotW;
        ctx.beginPath();
        ctx.moveTo(gx, graphTop);
        ctx.lineTo(gx, graphBottom);
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${m}mm`, gx, H - 5);
      }
      ctx.textAlign = 'left';

      const samples = 260;
      const plotCurve = (evalFn, strokeColor, fillAlphaColor, width, dashed = false) => {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const frac = i / samples;
          const xMm = -12.0 + frac * 24.0;
          const val = Math.max(0, Math.min(1, evalFn(xMm)));
          const px = padL + frac * plotW;
          const py = graphBottom - val * (graphH - 4);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        if (dashed) ctx.setLineDash([4, 4]);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = width;
        ctx.stroke();

        if (fillAlphaColor) {
          ctx.lineTo(padL + plotW, graphBottom);
          ctx.lineTo(padL, graphBottom);
          ctx.closePath();
          ctx.fillStyle = fillAlphaColor;
          ctx.fill();
        }
        ctx.restore();
      };

      if (l.sourceType === 'mono') {
        const c1 = WaveLab.wavelengthToRGB(l.lambda1);
        if (l.diffraction) {
          plotCurve(
            (x) => WaveLab.computeSingleWavelengthIntensity(x, l.lambda1, l.slitA, l.screenD, l.mediumN, true, l.slitB).envelope,
            'rgba(148, 163, 184, 0.55)',
            null,
            1.3,
            true
          );
        }
        const rgbaFill = `rgba(${Math.round(c1.r * 255)}, ${Math.round(c1.g * 255)}, ${Math.round(c1.b * 255)}, 0.24)`;
        plotCurve(
          (x) => WaveLab.computeSingleWavelengthIntensity(x, l.lambda1, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB).intensity,
          c1.css,
          rgbaFill,
          2.1
        );
        this.legendEl.innerHTML = `
          <span class="legend-item"><span class="legend-line" style="background:${c1.css}"></span>Cường độ I(x) (${l.lambda1} nm)</span>
          ${l.diffraction ? '<span class="legend-item"><span class="legend-line" style="background:#94a3b8"></span>Bao hình nhiễu xạ sinc²</span>' : ''}
        `;
      } else if (l.sourceType === 'dual') {
        const c1 = WaveLab.wavelengthToRGB(l.lambda1);
        const c2 = WaveLab.wavelengthToRGB(l.lambda2);
        plotCurve(
          (x) => WaveLab.computeSingleWavelengthIntensity(x, l.lambda1, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB).intensity,
          c1.css,
          null,
          1.8
        );
        plotCurve(
          (x) => WaveLab.computeSingleWavelengthIntensity(x, l.lambda2, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB).intensity,
          c2.css,
          null,
          1.8
        );
        this.legendEl.innerHTML = `
          <span class="legend-item"><span class="legend-line" style="background:${c1.css}"></span>I₁(x) (${l.lambda1} nm)</span>
          <span class="legend-item"><span class="legend-line" style="background:${c2.css}"></span>I₂(x) (${l.lambda2} nm)</span>
        `;
      } else {
        plotCurve(
          (x) => WaveLab.computeSingleWavelengthIntensity(x, 650, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB).intensity,
          '#ef4444',
          null,
          1.4
        );
        plotCurve(
          (x) => WaveLab.computeSingleWavelengthIntensity(x, 535, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB).intensity,
          '#22c55e',
          null,
          1.4
        );
        plotCurve(
          (x) => WaveLab.computeSingleWavelengthIntensity(x, 445, l.slitA, l.screenD, l.mediumN, l.diffraction, l.slitB).intensity,
          '#3b82f6',
          null,
          1.4
        );
        this.legendEl.innerHTML = `
          <span class="legend-item"><span class="legend-line" style="background:#ef4444"></span>Phổ Đỏ</span>
          <span class="legend-item"><span class="legend-line" style="background:#22c55e"></span>Phổ Lục</span>
          <span class="legend-item"><span class="legend-line" style="background:#3b82f6"></span>Phổ Lam</span>
        `;
      }

      const cursorPx = padL + ((l.cursorXmm + 12.0) / 24.0) * plotW;
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cursorPx, stripTop);
      ctx.lineTo(cursorPx, graphBottom);
      ctx.stroke();
    }

    /**
     * Mode 4 HUD: Standing Wave Oscilloscope decomposing Incident (+x), Reflected (-x) & Total String Motion at M
     */
    _renderStandingHud(state) {
      const ctx = this.ctx;
      const W = this.logicalW;
      const H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const st = state.standing;
      this.titleEl.textContent = 'Dao động tại điểm M: Sóng tới + Sóng phản xạ = Sóng dừng';

      const visualRate = Math.min(st.freq, 2.2 + st.freq * 0.065);
      const tVisualNow = (state.simTime * visualRate) / Math.max(0.5, st.freq);
      const ptNow = WaveLab.computeStandingStringPoint(st, st.probeX, tVisualNow);

      // Classify whether M sits on a Node, Antinode, or intermediate point
      const dR = st.length - st.probeX;
      const halfLam = ptNow.lambda * 0.5;
      const distInHalfLam = st.boundary === 'fixed' ? dR / halfLam : dR / halfLam - 0.5;
      const nearNode = Math.abs(distInHalfLam - Math.round(distInHalfLam));
      const nearAnti = Math.abs(distInHalfLam - 0.5 - Math.round(distInHalfLam - 0.5));

      if (nearNode < 0.08) {
        this._setPill('Nút sóng (Ngược pha → Triệt tiêu)', 'minima');
      } else if (nearAnti < 0.09) {
        this._setPill('Bụng sóng (Cùng pha → Cực đại)', 'maxima');
      } else {
        this._setPill(ptNow.harmonicLabel, ptNow.isResonant ? 'maxima' : 'neutral');
      }

      this._setMetrics([
        { label: 'Bước sóng λ', value: `${ptNow.lambda.toFixed(2)} m` },
        { label: 'Khoảng nút λ/2', value: `${(ptNow.lambda * 0.5).toFixed(2)} m` },
        { label: 'Vị trí x_M (từ A)', value: `${st.probeX.toFixed(2)} m` },
        { label: 'Biên độ tại M', value: `${ptNow.envelopeMm.toFixed(1)} mm` },
      ]);

      this.legendEl.innerHTML = `
        <span class="legend-item"><span class="legend-line" style="background:#22d3ee"></span>Sóng tới u_tới(t)</span>
        <span class="legend-item"><span class="legend-line" style="background:#fbbf24"></span>Sóng phản xạ u_px(t)</span>
        <span class="legend-item"><span class="legend-line" style="background:#34d399; height:3.5px"></span>Sóng dừng u_M(t)</span>
      `;

      const padL = 34, padR = 14, padT = 14, padB = 20;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const midY = padT + plotH * 0.5;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = padT + (plotH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.moveTo(padL, midY);
      ctx.lineTo(padL + plotW, midY);
      ctx.stroke();

      const period = 1.0 / Math.max(0.5, st.freq);
      const windowSpan = period * 2.5;
      const tStart = tVisualNow - windowSpan * 0.75;
      // Peak reference = resonant antinode amplitude (~5.9 * driveAmp)
      const maxScale = Math.max(4.0, st.driveAmp * 6.1);
      const samples = 170;

      const drawComp = (sel, col, lw, dash) => {
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        if (dash) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const frac = i / samples;
          const p = WaveLab.computeStandingStringPoint(st, st.probeX, tStart + frac * windowSpan);
          const px = padL + frac * plotW;
          const py = midY - (sel(p) / maxScale) * (plotH * 0.45);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawComp((p) => p.uIncMm, '#22d3ee', 1.5, true);
      drawComp((p) => p.uRefMm, '#fbbf24', 1.5, true);
      drawComp((p) => p.uTotalMm, '#34d399', 2.6, false);

      const nowX = padL + 0.75 * plotW;
      const nowY = midY - (ptNow.uTotalMm / maxScale) * (plotH * 0.45);
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.arc(nowX, nowY, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    /**
     * Mode 5 HUD: Dual Panel — Left: In-phase E(t) & B(t) Waveforms | Right: 2D Polarization Hodograph (E ⊥ B)
     */
    _renderEMWaveHud(state) {
      const ctx = this.ctx;
      const W = this.logicalW;
      const H = this.logicalH;
      ctx.clearRect(0, 0, W, H);

      const em = state.emwave;
      this.titleEl.textContent = 'Đồng pha E(t), B(t) & Giản đồ Phân cực ngang tại M';

      const fNow = WaveLab.computeEMFieldAt(em, em.probeX, state.simTime);
      const afterPol = em.useAnalyzer && em.probeX >= WaveLab.POLARIZER_X;

      if (afterPol && fNow.malusFactor < 0.02) {
        this._setPill('Bị kính phân cực chặn đứng (I = 0)', 'minima');
      } else if (afterPol) {
        this._setPill(`Sau kính phân cực (I = ${(fNow.malusFactor * 100).toFixed(0)}% I₀)`, 'maxima');
      } else if (em.polarization === 'circular-r') {
        this._setPill('Phân cực tròn (E ⊥ B quay đều)', 'maxima');
      } else if (em.polarization === 'elliptical') {
        this._setPill('Phân cực Elip (E ⊥ B)', 'neutral');
      } else {
        this._setPill('Phân cực thẳng (E, B đồng pha)', 'maxima');
      }

      this._setMetrics([
        { label: 'Bước sóng λ\' = λ₀/n', value: `${fNow.lambdaEff.toFixed(2)} m` },
        { label: 'Vị trí dò x_M', value: `${em.probeX >= 0 ? '+' : ''}${em.probeX.toFixed(2)} m` },
        { label: 'Truyền qua Malus', value: `${(fNow.malusFactor * 100).toFixed(0)}%` },
        { label: 'Độ lệch pha (E, B)', value: '0° (Cùng pha)' },
      ]);

      this.legendEl.innerHTML = `
        <span class="legend-item"><span class="legend-line" style="background:#38bdf8"></span>Điện trường E(t)</span>
        <span class="legend-item"><span class="legend-line" style="background:#fbbf24"></span>Từ trường B(t)</span>
        <span class="legend-item"><span class="legend-line" style="background:#34d399"></span>Quỹ đạo mũi vectơ E (YZ)</span>
      `;

      // Left 62%: Time-domain E(t) & B(t) waveform
      const timeL = 24, timeW = Math.floor(W * 0.60) - 24;
      const padT = 14, plotH = H - 32;
      const midY = padT + plotH * 0.5;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(timeL, midY);
      ctx.lineTo(timeL + timeW, midY);
      ctx.stroke();

      const period = 1.0 / Math.max(0.2, em.freqVisual);
      const span = period * 2.2;
      const tStart = state.simTime - span * 0.8;
      const maxE = Math.max(0.4, em.ampE * 1.15);

      // Project E onto dominant transverse direction so scalar waveform shows true oscillation phase
      const psiDom = afterPol
        ? (em.analyzerAngle * Math.PI) / 180
        : em.polarization === 'linear-45' ? Math.PI / 4 : 0;
      const cDom = Math.cos(psiDom), sDom = Math.sin(psiDom);

      const drawScalar = (fn, col, lw, dash) => {
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        if (dash) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i <= 130; i++) {
          const frac = i / 130;
          const f = WaveLab.computeEMFieldAt(em, em.probeX, tStart + frac * span);
          const val = fn(f);
          const px = timeL + frac * timeW;
          const py = midY - (val / maxE) * (plotH * 0.44);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawScalar((f) => f.Ey * cDom + f.Ez * sDom, '#38bdf8', 2.3, false);
      // Corresponding perpendicular B component (-By*sDom + Bz*cDom) is strictly in phase with E_dom!
      drawScalar((f) => -f.By * sDom + f.Bz * cDom, '#fbbf24', 1.8, true);

      // Right 36%: 2D Transverse Hodograph looking down +X (Horizontal = Oz, Vertical = Oy)
      const hodoSize = Math.min(plotH, Math.floor(W * 0.34));
      const hodoCx = W - hodoSize * 0.5 - 16;
      const hodoCy = midY;
      const radius = hodoSize * 0.43;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      ctx.arc(hodoCx, hodoCy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(hodoCx - radius - 4, hodoCy);
      ctx.lineTo(hodoCx + radius + 4, hodoCy);
      ctx.moveTo(hodoCx, hodoCy - radius - 4);
      ctx.lineTo(hodoCx, hodoCy + radius + 4);
      ctx.stroke();

      // Trace 1 full cycle of E-tip locus in green
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const f = WaveLab.computeEMFieldAt(em, em.probeX, (i / 72) * period);
        const hx = hodoCx + (f.Ez / maxE) * radius;
        const hy = hodoCy - (f.Ey / maxE) * radius;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.stroke();

      // Instantaneous orthogonal vectors E (cyan) & B (amber)
      const exPx = hodoCx + (fNow.Ez / maxE) * radius;
      const eyPx = hodoCy - (fNow.Ey / maxE) * radius;
      const bxPx = hodoCx + (fNow.Bz / maxE) * radius;
      const byPx = hodoCy - (fNow.By / maxE) * radius;

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(hodoCx, hodoCy);
      ctx.lineTo(exPx, eyPx);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(exPx, eyPx, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(hodoCx, hodoCy);
      ctx.lineTo(bxPx, byPx);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(bxPx, byPx, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px Segoe UI, sans-serif';
      ctx.fillText('Oy', hodoCx + 4, hodoCy - radius + 8);
      ctx.fillText('Oz', hodoCx + radius - 12, hodoCy - 4);
    }
  }

  WaveLab.HudTools = HudTools;
})();
