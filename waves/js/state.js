(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  const DEFAULTS = {
    water: {
      freq: 4.0,          // Hz
      speed: 12.0,        // cm/s -> lambda = 3.0 cm
      dist: 10.0,         // cm
      phaseDeg: 0,        // degrees
      amp1: 5.0,          // mm
      amp2: 5.0,          // mm
      damping: false,
      showHyperbola: true,
      showCrossSection: false,
      sliceZ: 4.5,        // cm
      palette: 'ocean',
      probeX: 3.2,        // cm
      probeZ: 5.5,        // cm
      rulerAx: -4.5,
      rulerAz: -6.0,
      rulerBx: 1.5,
      rulerBz: -6.0,
    },
    sound: {
      freq: 343,          // Hz
      speed: 343,         // m/s
      dist: 2.5,          // m
      phaseDeg: 0,        // degrees
      amp1: 100,          // %
      amp2: 100,          // %
      audioEnabled: false,
      volume: 55,         // %
      viewMode: 'both',
      sliceY: -0.35,      // m
      showHyperbola: true,
      micX: 0.85,         // m
      micZ: 1.85,         // m
      rulerAx: -1.25,
      rulerAz: 0.0,
      rulerBx: 1.25,
      rulerBz: 0.0,
    },
    light: {
      sourceType: 'mono', // 'mono' | 'dual' | 'white'
      lambda1: 633,       // nm
      lambda2: 480,       // nm
      slitA: 0.50,        // mm
      screenD: 1.50,      // m
      mediumN: 1.00,
      diffraction: true,
      slitB: 80,          // um
      showRays: true,
      cursorXmm: 1.90,    // mm
      rulerAx: 0.0,
      rulerAz: 0.0,
      rulerBx: 3.80,
      rulerBz: 0.0,
    },
    standing: {
      boundary: 'fixed',  // 'fixed' (2 fixed ends) | 'free' (1 fixed, 1 free)
      freq: 30.0,         // Hz -> with v=40 m/s, L=2.0m => k=3 loops exact resonance!
      length: 2.00,       // m
      tension: 4.0,       // N
      density: 2.5,       // g/m => mu = 0.0025 kg/m => v = sqrt(4 / 0.0025) = 40.0 m/s
      driveAmp: 5.0,      // mm
      showEnvelope: true,
      showTraveling: false,
      audioEnabled: false,
      probeX: 1.00,       // m measured from Tuning Fork end A (0 .. L)
      rulerAx: 0.0,       // m from end A
      rulerAz: 0.0,
      rulerBx: 0.67,      // m from end A (1 loop = lambda/2 = 0.67m)
      rulerBz: 0.0,
    },
    emwave: {
      band: 'visible',          // 'radio' | 'microwave' | 'ir' | 'visible' | 'xray'
      polarization: 'linear-y', // 'linear-y' | 'linear-45' | 'circular-r' | 'elliptical'
      lambdaVisual: 2.40,       // m model scale
      freqVisual: 1.2,          // Hz visual oscillation
      ampE: 1.00,               // V/m normalized
      mediumN: 1.00,            // refractive index
      attenuation: false,       // conductive skin-depth decay
      useAnalyzer: false,       // Malus polarizer grid at x = 0.40 m
      analyzerAngle: 0,         // degrees from +Y axis
      showE: true,
      showB: true,
      showPoynting: true,
      probeX: 1.35,             // m along propagation axis [-2.6 .. +2.8]
      rulerAx: -2.00,
      rulerAz: 0.0,
      rulerBx: 0.40,
      rulerBz: 0.0,
    },
  };

  function cloneDefaults(mode) {
    return JSON.parse(JSON.stringify(DEFAULTS[mode]));
  }

  const state = {
    mode: 'water',          // 'water' | 'sound' | 'light' | 'standing' | 'emwave'
    playing: true,
    timeScale: 1.0,
    simTime: 0.0,
    showProbe: true,
    showRuler: false,
    cameraPreset: 'perspective',
    water: cloneDefaults('water'),
    sound: cloneDefaults('sound'),
    light: cloneDefaults('light'),
    standing: cloneDefaults('standing'),
    emwave: cloneDefaults('emwave'),
  };

  const PRESETS = {
    water: [
      {
        name: 'Hai nguồn cùng pha',
        apply: (s) => Object.assign(s.water, cloneDefaults('water'), { phaseDeg: 0, dist: 10.0, freq: 4.0, speed: 12.0 }),
      },
      {
        name: 'Hai nguồn ngược pha (180°)',
        apply: (s) => Object.assign(s.water, { phaseDeg: 180, amp1: 5.0, amp2: 5.0, showHyperbola: true }),
      },
      {
        name: 'Mặt cắt biên độ 3D',
        apply: (s) => Object.assign(s.water, { showCrossSection: true, sliceZ: 4.5, phaseDeg: 0 }),
      },
      {
        name: 'Sóng đơn 1 nguồn (A₂ = 0)',
        apply: (s) => Object.assign(s.water, { amp1: 6.5, amp2: 0.0, showHyperbola: false }),
      },
      {
        name: 'Khay sóng quang học',
        apply: (s) => Object.assign(s.water, { palette: 'shadowgraph', freq: 5.5, speed: 12.0, damping: true }),
      },
    ],
    sound: [
      {
        name: 'Giao thoa phòng nghe (Cùng pha)',
        apply: (s) => Object.assign(s.sound, { freq: 343, speed: 343, dist: 2.5, phaseDeg: 0, amp1: 100, amp2: 100, micX: 0.0, micZ: 1.8 }),
      },
      {
        name: 'Khử ồn chủ động ANC (180°)',
        apply: (s) => Object.assign(s.sound, { freq: 300, dist: 0.6, phaseDeg: 180, amp1: 100, amp2: 100, micX: 0.0, micZ: 2.0 }),
      },
      {
        name: 'Vị trí cực tiểu âm (Triệt tiêu)',
        apply: (s) => Object.assign(s.sound, { freq: 343, speed: 343, dist: 2.5, phaseDeg: 0, micX: 0.433, micZ: 1.8 }),
      },
      {
        name: 'Truyền âm trong khí Heli',
        apply: (s) => Object.assign(s.sound, { speed: 1007, freq: 500, dist: 3.2, phaseDeg: 0 }),
      },
    ],
    light: [
      {
        name: 'Laser Đỏ He-Ne (633 nm)',
        apply: (s) => Object.assign(s.light, cloneDefaults('light'), { sourceType: 'mono', lambda1: 633, mediumN: 1.0 }),
      },
      {
        name: 'Laser Lục (532 nm)',
        apply: (s) => Object.assign(s.light, { sourceType: 'mono', lambda1: 532, slitA: 0.5, screenD: 1.5, mediumN: 1.0 }),
      },
      {
        name: 'Vân trùng 2 bức xạ (Đỏ + Lam)',
        apply: (s) => Object.assign(s.light, { sourceType: 'dual', lambda1: 640, lambda2: 480, slitA: 0.5, screenD: 1.5, diffraction: false }),
      },
      {
        name: 'Ánh sáng trắng (Cầu vồng)',
        apply: (s) => Object.assign(s.light, { sourceType: 'white', slitA: 0.45, screenD: 1.6, mediumN: 1.0, diffraction: true, slitB: 65 }),
      },
      {
        name: 'Thí nghiệm trong Nước (n=1.33)',
        apply: (s) => Object.assign(s.light, { sourceType: 'mono', lambda1: 600, mediumN: 1.33, slitA: 0.5, screenD: 1.5 }),
      },
    ],
    standing: [
      {
        name: 'Âm cơ bản (k = 1 bó)',
        apply: (s) => Object.assign(s.standing, cloneDefaults('standing'), { boundary: 'fixed', freq: 10.0, probeX: 1.00 }),
      },
      {
        name: 'Họa âm bậc 3 (3 bó sóng)',
        apply: (s) => Object.assign(s.standing, cloneDefaults('standing'), { boundary: 'fixed', freq: 30.0, probeX: 1.00 }),
      },
      {
        name: 'Một cố định – Một tự do (35 Hz)',
        apply: (s) => Object.assign(s.standing, { boundary: 'free', length: 2.0, tension: 4.0, density: 2.5, freq: 35.0, probeX: 2.00 }),
      },
      {
        name: 'Tách Sóng tới & Phản xạ tại Nút',
        apply: (s) => Object.assign(s.standing, { boundary: 'fixed', length: 2.0, tension: 4.0, density: 2.5, freq: 30.0, showTraveling: true, probeX: 0.667 }),
      },
      {
        name: 'Lệch tần số cộng hưởng (25 Hz)',
        apply: (s) => Object.assign(s.standing, { boundary: 'fixed', length: 2.0, tension: 4.0, density: 2.5, freq: 25.0, showTraveling: false }),
      },
    ],
    emwave: [
      {
        name: 'Sóng phẳng phân cực thẳng',
        apply: (s) => Object.assign(s.emwave, cloneDefaults('emwave')),
      },
      {
        name: 'Phân cực tròn 3D (Xoắn ốc)',
        apply: (s) => Object.assign(s.emwave, cloneDefaults('emwave'), { polarization: 'circular-r' }),
      },
      {
        name: 'Định luật Malus (Kính chắn 60°)',
        apply: (s) => Object.assign(s.emwave, cloneDefaults('emwave'), { useAnalyzer: true, analyzerAngle: 60, probeX: 1.55 }),
      },
      {
        name: 'Chặn đứng hoàn toàn (θ = 90°)',
        apply: (s) => Object.assign(s.emwave, cloneDefaults('emwave'), { useAnalyzer: true, analyzerAngle: 90, probeX: 1.55 }),
      },
      {
        name: 'Khúc xạ chậm trong Thủy tinh (n=1.5)',
        apply: (s) => Object.assign(s.emwave, cloneDefaults('emwave'), { mediumN: 1.50, attenuation: true }),
      },
    ],
  };

  function wavelengthToRGB(nm) {
    const w = Math.max(380, Math.min(750, nm));
    let r = 0, g = 0, b = 0;

    if (w >= 380 && w < 440) {
      r = -(w - 440) / (440 - 380); g = 0; b = 1;
    } else if (w >= 440 && w < 490) {
      r = 0; g = (w - 440) / (490 - 440); b = 1;
    } else if (w >= 490 && w < 510) {
      r = 0; g = 1; b = -(w - 510) / (510 - 490);
    } else if (w >= 510 && w < 580) {
      r = (w - 510) / (580 - 510); g = 1; b = 0;
    } else if (w >= 580 && w < 645) {
      r = 1; g = -(w - 645) / (645 - 580); b = 0;
    } else {
      r = 1; g = 0; b = 0;
    }

    let factor = 1.0;
    if (w >= 380 && w < 420) {
      factor = 0.3 + (0.7 * (w - 380)) / (420 - 380);
    } else if (w > 700 && w <= 750) {
      factor = 0.3 + (0.7 * (750 - w)) / (750 - 700);
    }

    const gamma = 0.82;
    return {
      r: Math.pow(Math.max(0, r * factor), gamma),
      g: Math.pow(Math.max(0, g * factor), gamma),
      b: Math.pow(Math.max(0, b * factor), gamma),
      css: `rgb(${Math.round(Math.pow(Math.max(0, r * factor), gamma) * 255)}, ${Math.round(Math.pow(Math.max(0, g * factor), gamma) * 255)}, ${Math.round(Math.pow(Math.max(0, b * factor), gamma) * 255)})`,
    };
  }

  function computeTwoSourceField(params, x, z, t) {
    const { freq, speed, dist, phaseDeg, amp1, amp2, damping, z0 = 0 } = params;
    const lambda = speed / Math.max(0.001, freq);
    const k = (2 * Math.PI) / lambda;
    const omega = 2 * Math.PI * freq;
    const phi2 = (phaseDeg * Math.PI) / 180;

    const dx1 = x + dist * 0.5;
    const dz1 = z - z0;
    const dx2 = x - dist * 0.5;
    const dz2 = z - z0;

    const d1 = Math.sqrt(dx1 * dx1 + dz1 * dz1);
    const d2 = Math.sqrt(dx2 * dx2 + dz2 * dz2);

    const att1 = damping ? 1.0 / Math.sqrt(Math.max(0.6, d1 * 0.6)) : 1.0;
    const att2 = damping ? 1.0 / Math.sqrt(Math.max(0.6, d2 * 0.6)) : 1.0;

    const a1Eff = amp1 * att1;
    const a2Eff = amp2 * att2;

    const theta1 = omega * t - k * d1;
    const theta2 = omega * t - k * d2 + phi2;

    const u1 = a1Eff * Math.sin(theta1);
    const u2 = a2Eff * Math.sin(theta2);
    const uTotal = u1 + u2;

    const phaseDiffTotal = k * (d1 - d2) + phi2;
    const ampResultant = Math.sqrt(
      Math.max(0, a1Eff * a1Eff + a2Eff * a2Eff + 2 * a1Eff * a2Eff * Math.cos(phaseDiffTotal))
    );

    const deltaD = d2 - d1;
    const ratioLambda = deltaD / lambda;

    const effectiveOrder = (d2 - d1) / lambda - phi2 / (2 * Math.PI);
    const nearestInt = Math.round(effectiveOrder);
    const nearestHalf = Math.round(effectiveOrder - 0.5) + 0.5;

    let statusText = 'Dao động trung gian';
    let statusType = 'neutral';

    if (amp1 === 0 || amp2 === 0) {
      statusText = 'Sóng đơn (1 nguồn)';
      statusType = 'neutral';
    } else if (Math.abs(effectiveOrder - nearestInt) < 0.08) {
      statusText = `Cực đại (k = ${nearestInt === 0 ? '0' : (nearestInt > 0 ? '+' + nearestInt : nearestInt)})`;
      statusType = 'maxima';
    } else if (Math.abs(effectiveOrder - nearestHalf) < 0.08) {
      statusText = `Cực tiểu (${nearestHalf > 0 ? '+' : ''}${nearestHalf.toFixed(1)}λ)`;
      statusType = 'minima';
    }

    return {
      lambda,
      d1,
      d2,
      deltaD,
      ratioLambda,
      u1,
      u2,
      uTotal,
      a1Eff,
      a2Eff,
      ampResultant,
      phaseDiffTotal,
      statusText,
      statusType,
    };
  }

  function computeSingleWavelengthIntensity(xMm, lambdaNm, slitAMm, screenDM, mediumN, diffraction, slitBUm) {
    const lambdaEffMm = (lambdaNm * 1e-6) / Math.max(1.0, mediumN);
    const Dmm = screenDM * 1000.0;
    const fringeImm = (lambdaEffMm * Dmm) / Math.max(0.01, slitAMm);

    const argInterf = (Math.PI * xMm) / fringeImm;
    const cosTerm = Math.cos(argInterf);
    let intensity = cosTerm * cosTerm;

    let envelope = 1.0;
    if (diffraction) {
      const bMm = slitBUm * 1e-3;
      const beta = (Math.PI * bMm * xMm) / (lambdaEffMm * Dmm);
      if (Math.abs(beta) > 1e-5) {
        const sinc = Math.sin(beta) / beta;
        envelope = sinc * sinc;
      }
      intensity *= envelope;
    }

    return {
      intensity,
      envelope,
      fringeImm,
      lambdaEffNm: lambdaNm / mediumN,
      orderK: xMm / fringeImm,
    };
  }

  /**
   * Exact Melde's Standing Wave on Finite Driven String [0..L]
   * Tuning fork drives x=0 with amplitude A0; boundary at x=L is either 'fixed' (u=0) or 'free' (du/dx=0).
   */
  function computeStandingStringPoint(st, xFromLeft, t) {
    const L = Math.max(0.2, st.length);
    const x = Math.max(0, Math.min(L, xFromLeft));
    const muKgPerM = Math.max(0.0002, st.density * 1e-3);
    const speed = Math.sqrt(st.tension / muKgPerM);
    const lambda = speed / Math.max(0.5, st.freq);
    const k = (2 * Math.PI) / lambda;
    // Scale visual oscillation slightly above 25Hz so eye sees clear oscillation on 60Hz monitor while HUD shows true period
    const omega = 2 * Math.PI * st.freq;

    const alphaL = 0.17; // Light damping giving ~5.8x resonance Q amplification
    const alpha = alphaL / L;
    const dR = L - x;

    // Complex wave argument zR = uR + i*vR where uR = k*dR, vR = -alpha*dR
    const uR = k * dR, vR = -alpha * dR;
    const uL = k * L,  vL = -alpha * L;

    let dRe, dIm, nRe, nIm;
    let fExpRe, fExpIm, bExpRe, bExpIm;

    // e^{i(uR + i vR)} = e^{-vR}(cos uR + i sin uR), e^{-i(uR + i vR)} = e^{vR}(cos uR - i sin uR)
    const expPlus = Math.exp(-vR);
    const expMinus = Math.exp(vR);
    const cosUR = Math.cos(uR), sinUR = Math.sin(uR);

    if (st.boundary === 'fixed') {
      // D = sin(uL + i vL) = sin(uL)cosh(vL) + i cos(uL)sinh(vL)
      dRe = Math.sin(uL) * Math.cosh(vL);
      dIm = Math.cos(uL) * Math.sinh(vL);
      nRe = Math.sin(uR) * Math.cosh(vR);
      nIm = Math.cos(uR) * Math.sinh(vR);

      // Forward (+x, growing with -dR): -1/(2i) * e^{-i zR} = (i/2) * expMinus * (cosUR - i sinUR) = 0.5*expMinus*(sinUR + i cosUR)
      fExpRe = 0.5 * expMinus * sinUR;
      fExpIm = 0.5 * expMinus * cosUR;
      // Backward (-x): +1/(2i) * e^{+i zR} = (-i/2) * expPlus * (cosUR + i sinUR) = 0.5*expPlus*(sinUR - i cosUR)
      bExpRe = 0.5 * expPlus * sinUR;
      bExpIm = -0.5 * expPlus * cosUR;
    } else {
      // Free end: D = cos(uL + i vL) = cos(uL)cosh(vL) - i sin(uL)sinh(vL)
      dRe = Math.cos(uL) * Math.cosh(vL);
      dIm = -Math.sin(uL) * Math.sinh(vL);
      nRe = Math.cos(uR) * Math.cosh(vR);
      nIm = -Math.sin(uR) * Math.sinh(vR);

      // Forward (+x): 0.5 * e^{-i zR}
      fExpRe = 0.5 * expMinus * cosUR;
      fExpIm = -0.5 * expMinus * sinUR;
      // Backward (-x): 0.5 * e^{+i zR}
      bExpRe = 0.5 * expPlus * cosUR;
      bExpIm = 0.5 * expPlus * sinUR;
    }

    const dMagSq = Math.max(1e-6, dRe * dRe + dIm * dIm);
    // Complex division (A / D) = ((aRe*dRe + aIm*dIm) + i(aIm*dRe - aRe*dIm)) / dMagSq
    const totRe = (nRe * dRe + nIm * dIm) / dMagSq;
    const totIm = (nIm * dRe - nRe * dIm) / dMagSq;

    const fwdRe = (fExpRe * dRe + fExpIm * dIm) / dMagSq;
    const fwdIm = (fExpIm * dRe - fExpRe * dIm) / dMagSq;

    const bwdRe = (bExpRe * dRe + bExpIm * dIm) / dMagSq;
    const bwdIm = (bExpIm * dRe - bExpRe * dIm) / dMagSq;

    // Physical mm amplitude at prong (driveAmp mm), resonance multiplies by up to ~5.9x -> max ~29mm
    const cosWt = Math.cos(omega * t);
    const sinWt = Math.sin(omega * t);

    // Im((Re + i Im) * (cosWt + i sinWt)) = Re*sinWt + Im*cosWt
    const uTotalMm = st.driveAmp * (totRe * sinWt + totIm * cosWt);
    const uIncMm = st.driveAmp * (fwdRe * sinWt + fwdIm * cosWt);
    const uRefMm = st.driveAmp * (bwdRe * sinWt + bwdIm * cosWt);
    const envelopeMm = st.driveAmp * Math.hypot(totRe, totIm);

    const minDenom = Math.sinh(alphaL);
    const resonancePct = Math.min(1.0, minDenom / Math.sqrt(dMagSq));

    // Harmonic index check
    const halfWaves = L / (lambda * 0.5);
    let harmonicLabel = 'Lệch cộng hưởng';
    let isResonant = false;
    if (st.boundary === 'fixed') {
      const kInt = Math.round(halfWaves);
      if (kInt >= 1 && Math.abs(halfWaves - kInt) < 0.08) {
        harmonicLabel = `Cộng hưởng bậc k = ${kInt} (${kInt} bó)`;
        isResonant = true;
      }
    } else {
      const quarterWaves = L / (lambda * 0.25);
      const oddNearest = 2 * Math.round((quarterWaves - 1) * 0.5) + 1;
      if (oddNearest >= 1 && Math.abs(quarterWaves - oddNearest) < 0.16) {
        harmonicLabel = `Cộng hưởng (${oddNearest}·λ/4)`;
        isResonant = true;
      }
    }

    return {
      speed,
      lambda,
      uTotalMm,
      uIncMm,
      uRefMm,
      envelopeMm,
      resonancePct,
      harmonicLabel,
      isResonant,
    };
  }

  /**
   * Computes 3D Electromagnetic Wave (E_y, E_z) and (B_y, B_z) propagating along +X
   * with dielectric index n, optional conductive attenuation, and Malus polarizer at x = +0.40 m.
   */
  const POLARIZER_X = 0.40;

  function computeEMFieldAt(em, x, t) {
    const lambdaEff = em.lambdaVisual / Math.max(1.0, em.mediumN);
    const k = (2 * Math.PI) / lambdaEff;
    const omega = 2 * Math.PI * em.freqVisual;
    const theta = omega * t - k * (x + 2.8);

    const atten = em.attenuation && x > -2.8 ? Math.exp(-0.24 * (x + 2.8)) : 1.0;
    const E0 = em.ampE * atten;

    let Ey = 0, Ez = 0;
    if (em.polarization === 'linear-y') {
      Ey = E0 * Math.sin(theta);
      Ez = 0;
    } else if (em.polarization === 'linear-45') {
      const s = E0 * 0.70710678 * Math.sin(theta);
      Ey = s;
      Ez = s;
    } else if (em.polarization === 'circular-r') {
      Ey = E0 * Math.sin(theta);
      Ez = E0 * Math.cos(theta);
    } else {
      // Elliptical
      Ey = E0 * Math.sin(theta);
      Ez = E0 * 0.52 * Math.cos(theta);
    }

    // Apply Malus Wire-Grid Analyzer for x >= POLARIZER_X
    let malusFactor = 1.0;
    if (em.useAnalyzer && x >= POLARIZER_X) {
      const psi = (em.analyzerAngle * Math.PI) / 180;
      const cosP = Math.cos(psi);
      const sinP = Math.sin(psi);
      const eProj = Ey * cosP + Ez * sinP;
      Ey = eProj * cosP;
      Ez = eProj * sinP;

      if (em.polarization === 'linear-y') {
        malusFactor = cosP * cosP;
      } else if (em.polarization === 'linear-45') {
        const c = Math.cos(psi - Math.PI / 4);
        malusFactor = c * c;
      } else if (em.polarization === 'circular-r') {
        malusFactor = 0.5;
      } else {
        malusFactor = cosP * cosP * 0.79 + sinP * sinP * 0.21;
      }
    }

    // B = (n / c_norm) * (x_hat x E) => (0, -Ez, Ey) * nScale
    // Keep visual B scaled nicely (~0.75 * E) while noting B = E/v physically
    const bScale = 0.78 * Math.min(1.35, Math.sqrt(em.mediumN));
    const By = -Ez * bScale;
    const Bz = Ey * bScale;

    const poyntingMag = Ey * Ey + Ez * Ez;

    return {
      lambdaEff,
      speedMmPerNs: 3.0 / em.mediumN, // x 10^8 m/s
      Ey,
      Ez,
      By,
      Bz,
      poyntingMag,
      malusFactor,
    };
  }

  WaveLab.DEFAULTS = DEFAULTS;
  WaveLab.PRESETS = PRESETS;
  WaveLab.POLARIZER_X = POLARIZER_X;
  WaveLab.state = state;
  WaveLab.cloneDefaults = cloneDefaults;
  WaveLab.wavelengthToRGB = wavelengthToRGB;
  WaveLab.computeTwoSourceField = computeTwoSourceField;
  WaveLab.computeSingleWavelengthIntensity = computeSingleWavelengthIntensity;
  WaveLab.computeStandingStringPoint = computeStandingStringPoint;
  WaveLab.computeEMFieldAt = computeEMFieldAt;
})();
