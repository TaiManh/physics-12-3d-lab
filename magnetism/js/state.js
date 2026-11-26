(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  const MU0 = 4 * Math.PI * 1e-7; // T*m/A

  const DEFAULTS = {
    spectra: {
      sourceType: 'wire',     // 'bar' | 'horseshoe' | 'wire' | 'loop' | 'solenoid'
      currentI: 6.0,          // A (1.0 .. 15.0 A)
      reverseDir: false,      // Reverse current I or swap N-S poles
      turnsN: 120,            // For loop / solenoid (1 .. 400)
      geomParamCm: 8.0,       // Radius R (cm) for loop, or length l (20cm ref) / probe distance
      showNeedles: true,      // 3D compass needle array (iron filings orientation)
      showProbe: true,        // Draggable 3D Tesla Hall sensor M
      probeX: 1.2,            // world units (1 unit = 5 cm => 6 cm)
      probeZ: 0.8,
    },
    force: {
      subMode: 'wire',        // 'wire' (Cân từ F = BIL sinθ) | 'lorentz' (Hạt điện tích q trong B)
      magB: 0.25,             // Tesla (0.05 .. 0.60 T)
      reverseB: false,        // false: B upwards (+Y), true: B downwards (-Y)
      // Submode A: Current-carrying wire
      currentI: 4.0,          // A (0.0 .. 8.0 A)
      reverseI: false,        // false: +Z, true: -Z
      wireLenCm: 15.0,        // cm (5 .. 25 cm)
      angleDeg: 90,           // angle θ = (B, I) in [0° .. 180°]
      // Submode B: Lorentz charged particle
      chargeSign: 1,          // +1 (Proton/Positron), -1 (Electron), 0 (Neutron)
      speedV: 2.0,            // x 10^6 m/s (0.5 .. 4.0)
      pitchDeg: 90,           // 90° = circular orbit, 35°..85° = 3D helix, 0° = straight line!
    },
    induction: {
      turnsN: 200,            // Coil turns N (50 .. 500)
      areaCm2: 25,            // Coil cross-sectional area S (10 .. 60 cm^2)
      magnetStrengthB0: 0.40, // Peak B at pole (0.10 .. 0.80 T)
      flipMagnet: false,      // false: North pole faces coil (+X), true: South pole faces coil
      autoMove: true,         // Auto oscillate magnet vs manual mouse drag!
      moveSpeed: 1.4,         // Oscillation / push speed
      magnetX: -2.1,          // Position along coil axis [-3.2 .. +3.2]; coil centered at x = +0.5
      showLenzVectors: true,  // Display B_0 and opposing/supporting B_cam_ung!
    },
    generator: {
      turnsN: 100,            // turns
      areaCm2: 40,            // cm^2
      magB: 0.50,             // Tesla
      freqHz: 1.0,            // Visual rotation Hz (0.2 .. 3.0 Hz; HUD shows exact ω = 2πf)
      loadR: 10,              // Ohm
      showNormalVec: true,    // Show rotating normal vector n
    },
    transformer: {
      sourceMode: 'ac',       // 'ac' (Xoay chiều) | 'dc' (Một chiều + Khóa K)
      dcSwitchClosed: true,   // For DC transient pulse demonstration!
      u1Volts: 220,           // V (RMS in AC, DC Volts in DC)
      n1Turns: 400,           // Primary turns (100 .. 1000)
      n2Turns: 200,           // Secondary turns (100 .. 1000)
      loadR: 55,              // Ohm
      freqHz: 1.2,            // Visual flux cycle rate
    },
  };

  function cloneDefaults(mode) {
    return JSON.parse(JSON.stringify(DEFAULTS[mode]));
  }

  const state = {
    mode: 'spectra',          // 'spectra' | 'force' | 'induction' | 'generator' | 'transformer'
    playing: true,
    timeScale: 1.0,
    simTime: 0.0,
    cameraPreset: 'perspective',

    quizOpen: false,
    quizSelectedIdx: -1,

    spectra: cloneDefaults('spectra'),
    force: cloneDefaults('force'),
    induction: cloneDefaults('induction'),
    generator: cloneDefaults('generator'),
    transformer: cloneDefaults('transformer'),

    // Live runtime telemetry populated by active 3D simulation for HUD formulas & charts
    telemetry: {
      probeBMilliT: 0.02,
      inductionFluxWb: 0,
      inductionEmfV: 0,
      inductionVel: 0,
      inductionHistory: [],     // [{ phimWb, emfV }]
      genFluxmWb: 0,
      genEmfV: 0,
      genHistory: [],           // [{ phi, emf }]
      dcTransientPulse: 0,      // Decaying transient when toggling DC switch K!
    },
  };

  const PRESETS = {
    spectra: [
      {
        name: 'Dòng điện thẳng dài (Nắm tay phải)',
        apply: (s) => Object.assign(s.spectra, cloneDefaults('spectra'), { sourceType: 'wire', currentI: 8.0, reverseDir: false }),
      },
      {
        name: 'Ống dây hình trụ Solenoid',
        apply: (s) => Object.assign(s.spectra, { sourceType: 'solenoid', currentI: 6.0, turnsN: 200, reverseDir: false }),
      },
      {
        name: 'Khung dây tròn mang dòng điện',
        apply: (s) => Object.assign(s.spectra, { sourceType: 'loop', currentI: 8.0, turnsN: 50, reverseDir: false }),
      },
      {
        name: 'Nam châm thẳng (Vào Nam ra Bắc)',
        apply: (s) => Object.assign(s.spectra, { sourceType: 'bar', currentI: 8.0, reverseDir: false }),
      },
      {
        name: 'Nam châm chữ U (Từ trường đều)',
        apply: (s) => Object.assign(s.spectra, { sourceType: 'horseshoe', currentI: 8.0, reverseDir: false }),
      },
    ],
    force: [
      {
        name: 'Cân từ cực đại (θ = 90°)',
        apply: (s) => Object.assign(s.force, cloneDefaults('force'), { subMode: 'wire', angleDeg: 90, currentI: 5.0, magB: 0.30 }),
      },
      {
        name: 'Đảo chiều dòng I (Lực F đổi chiều)',
        apply: (s) => Object.assign(s.force, { subMode: 'wire', reverseI: !s.force.reverseI, currentI: 5.0 }),
      },
      {
        name: 'Dây song song đường sức (θ = 0° → F = 0)',
        apply: (s) => Object.assign(s.force, { subMode: 'wire', angleDeg: 0, currentI: 6.0 }),
      },
      {
        name: 'Lực Lorentz: Quỹ đạo tròn (θ = 90°)',
        apply: (s) => Object.assign(s.force, { subMode: 'lorentz', chargeSign: 1, pitchDeg: 90, magB: 0.30, speedV: 2.0 }),
      },
      {
        name: 'Lực Lorentz: Xoắn ốc 3D (θ = 60°)',
        apply: (s) => Object.assign(s.force, { subMode: 'lorentz', chargeSign: -1, pitchDeg: 60, magB: 0.30, speedV: 2.2 }),
      },
    ],
    induction: [
      {
        name: 'Nam châm dao động tự động (Lenz)',
        apply: (s) => Object.assign(s.induction, cloneDefaults('induction'), { autoMove: true, moveSpeed: 1.5 }),
      },
      {
        name: 'Tự cầm chuột kéo Nam châm 3D!',
        apply: (s) => Object.assign(s.induction, { autoMove: false, magnetX: -1.6 }),
      },
      {
        name: 'Đảo cực Nam châm (Cực S hướng vào)',
        apply: (s) => Object.assign(s.induction, { flipMagnet: true, autoMove: true }),
      },
      {
        name: 'Tăng gấp đôi số vòng (N = 450)',
        apply: (s) => Object.assign(s.induction, { turnsN: 450, moveSpeed: 1.8, autoMove: true }),
      },
    ],
    generator: [
      {
        name: 'Máy phát chuẩn (f = 1 Hz • Dễ quan sát)',
        apply: (s) => Object.assign(s.generator, cloneDefaults('generator'), { freqHz: 1.0 }),
      },
      {
        name: 'Quay chậm soi vị trí trung hòa (0.4 Hz)',
        apply: (s) => Object.assign(s.generator, { freqHz: 0.4, showNormalVec: true }),
      },
      {
        name: 'Tăng tốc độ quay gấp đôi → E₀ gấp đôi',
        apply: (s) => Object.assign(s.generator, { freqHz: 2.0, turnsN: 150 }),
      },
    ],
    transformer: [
      {
        name: 'Máy hạ áp (220V → 110V, N₂ < N₁)',
        apply: (s) => Object.assign(s.transformer, cloneDefaults('transformer'), { sourceMode: 'ac', u1Volts: 220, n1Turns: 400, n2Turns: 200 }),
      },
      {
        name: 'Máy tăng áp (110V → 220V, N₂ > N₁)',
        apply: (s) => Object.assign(s.transformer, { sourceMode: 'ac', u1Volts: 110, n1Turns: 300, n2Turns: 600 }),
      },
      {
        name: 'Bẫy lý thuyết: Cấp điện một chiều DC!',
        apply: (s) => {
          Object.assign(s.transformer, { sourceMode: 'dc', dcSwitchClosed: true, u1Volts: 220 });
          s.telemetry.dcTransientPulse = 1.0;
        },
      },
    ],
  };

  /**
   * Computes live Formula Substitution & Context-Sensitive Physics Rule Quiz for the HUD!
   */
  function evaluateModeFormulaAndQuiz(st) {
    if (st.mode === 'spectra') {
      const sp = st.spectra;
      const distM = Math.max(0.02, Math.hypot(sp.probeX, sp.probeZ) * 0.05); // 1 world unit = 5 cm = 0.05 m
      let formulaHTML = '', pillText = '', cells = [], quiz = null;

      if (sp.sourceType === 'wire') {
        const B_T = (2e-7 * sp.currentI) / distM;
        const B_uT = B_T * 1e6;
        formulaHTML = `B = 2·10⁻⁷ · <span class="hl-num">${sp.currentI.toFixed(1)}</span> / <span class="hl-num">${distM.toFixed(2)}</span> = <span class="hl-res">${B_uT.toFixed(1)} μT</span>`;
        pillText = `B_M = ${B_uT.toFixed(1)} μT`;
        cells = [
          { label: 'Dòng điện I', value: `${sp.currentI.toFixed(1)} A (${sp.reverseDir ? 'Đi xuống' : 'Đi lên'})` },
          { label: 'Khoảng cách r', value: `${(distM * 100).toFixed(1)} cm` },
          { label: 'Quy tắc chiều', value: 'Nắm tay phải' },
          { label: 'Độ lớn B tại M', value: `${B_uT.toFixed(1)} μT` },
        ];
        quiz = {
          q: `Dòng điện thẳng đang đi ${sp.reverseDir ? 'XUỐNG (−Oy)' : 'LÊN (+Oy)'}. Nhìn từ trên xuống, đường sức từ quay chiều nào?`,
          options: ['Ngược chiều kim đồng hồ', 'Cùng chiều kim đồng hồ'],
          correct: sp.reverseDir ? 1 : 0,
        };
      } else if (sp.sourceType === 'solenoid') {
        const lenM = 0.25;
        const B_mT = (4 * Math.PI * 1e-7 * (sp.turnsN / lenM) * sp.currentI) * 1e3;
        formulaHTML = `B = 4π·10⁻⁷ · (<span class="hl-num">${sp.turnsN}</span>/<span class="hl-num">0.25</span>) · <span class="hl-num">${sp.currentI.toFixed(1)}</span> = <span class="hl-res">${B_mT.toFixed(2)} mT</span>`;
        pillText = `Trong ống: ${B_mT.toFixed(2)} mT`;
        cells = [
          { label: 'Số vòng N / ℓ', value: `${sp.turnsN} vòng / 25cm` },
          { label: 'Cường độ I', value: `${sp.currentI.toFixed(1)} A` },
          { label: 'Trong lòng ống', value: 'Từ trường đều' },
          { label: 'Cảm ứng từ B', value: `${B_mT.toFixed(2)} mT` },
        ];
        quiz = {
          q: 'Từ trường bên trong lòng ống dây hình trụ dài (Solenoid) có đặc điểm gì?',
          options: ['Đều: các đường sức song song, cách đều nhau', 'Bằng 0 tại trục ống dây'],
          correct: 0,
        };
      } else if (sp.sourceType === 'loop') {
        const R = 0.08;
        const B_mT = (2 * Math.PI * 1e-7 * sp.turnsN * sp.currentI / R) * 1e3;
        formulaHTML = `B_tâm = 2π·10⁻⁷ · <span class="hl-num">${sp.turnsN}</span> · <span class="hl-num">${sp.currentI.toFixed(1)}</span> / <span class="hl-num">0.08</span> = <span class="hl-res">${B_mT.toFixed(2)} mT</span>`;
        pillText = `Tâm vòng: ${B_mT.toFixed(2)} mT`;
        cells = [
          { label: 'Bán kính R', value: '8.0 cm' },
          { label: 'Số vòng N', value: `${sp.turnsN} vòng` },
          { label: 'Dòng điện I', value: `${sp.currentI.toFixed(1)} A` },
          { label: 'B tại tâm O', value: `${B_mT.toFixed(2)} mT` },
        ];
        quiz = {
          q: 'Nếu tăng đồng thời số vòng N gấp đôi và cường độ dòng điện I gấp đôi thì B tại tâm khung tròn thay đổi thế nào?',
          options: ['Tăng gấp 4 lần', 'Tăng gấp 2 lần'],
          correct: 0,
        };
      } else {
        const bProbe = st.telemetry.probeBMilliT;
        formulaHTML = `Đường sức từ nam châm: <span class="hl-res">Ra cực Bắc (N) • Vào cực Nam (S)</span>`;
        pillText = `Tại M: ${bProbe.toFixed(2)} mT`;
        cells = [
          { label: 'Loại nam châm', value: sp.sourceType === 'bar' ? 'Nam châm thẳng' : 'Nam châm chữ U' },
          { label: 'Chiều đường sức', value: 'Ra Bắc (N) → Vào Nam (S)' },
          { label: 'Tính chất đường sức', value: 'Đường cong khép kín' },
          { label: 'Cảm ứng từ B_M', value: `${bProbe.toFixed(2)} mT` },
        ];
        quiz = {
          q: 'Ở bên ngoài thanh nam châm, các đường sức từ có chiều như thế nào?',
          options: ['Đi ra từ cực Bắc (N) và đi vào cực Nam (S)', 'Đi ra từ cực Nam (S) và đi vào cực Bắc (N)'],
          correct: 0,
        };
      }
      return { formulaHTML, pillText, cells, quiz };
    }

    if (st.mode === 'force') {
      const fo = st.force;
      if (fo.subMode === 'wire') {
        const lM = fo.wireLenCm / 100;
        const sinTh = Math.sin((fo.angleDeg * Math.PI) / 180);
        const F = fo.magB * fo.currentI * lM * sinTh;
        // Direction: B is +Y (if !reverseB) or -Y; I is +Z (if !reverseI) or -Z => I x B = (+Z) x (+Y) = -X (Left) or +X (Right)!
        const bSign = fo.reverseB ? -1 : 1;
        const iSign = fo.reverseI ? -1 : 1;
        // (+Z) x (+Y) = -X; let's check: i=(0,0,iSign), b=(0,bSign,0) => i x b = (-iSign*bSign, 0, 0)
        const fDirX = -iSign * bSign * (sinTh > 1e-3 ? 1 : 0);
        const dirText = F < 1e-4 ? 'F = 0 (Không lệch)' : (fDirX > 0 ? 'Sang Phải (+Ox)' : 'Sang Trái (−Ox)');

        return {
          formulaHTML: `F = B·I·ℓ·sinθ = <span class="hl-num">${fo.magB.toFixed(2)}</span> · <span class="hl-num">${fo.currentI.toFixed(1)}</span> · <span class="hl-num">${lM.toFixed(2)}</span> · sin(<span class="hl-num">${fo.angleDeg}°</span>) = <span class="hl-res">${F.toFixed(3)} N</span>`,
          pillText: `F = ${F.toFixed(3)} N`,
          cells: [
            { label: 'Cảm ứng từ B', value: `${fo.magB.toFixed(2)} T (${fo.reverseB ? '↓ −Oy' : '↑ +Oy'})` },
            { label: 'Dòng điện I & ℓ', value: `${fo.currentI.toFixed(1)} A • ${fo.wireLenCm.toFixed(0)} cm` },
            { label: 'Góc θ = (B, I)', value: `${fo.angleDeg}° (sinθ = ${sinTh.toFixed(2)})` },
            { label: 'Hướng lực từ F', value: dirText },
          ],
          quiz: {
            q: 'Theo Quy tắc bàn tay trái (đặt bàn tay trái hứng B xuyên lòng bàn tay, chiều từ cổ tay đến ngón tay theo I), lực từ F hiện đang hướng đi đâu?',
            options: ['Sang Trái (−Ox)', 'Sang Phải (+Ox)', 'Bằng 0 (Dây không chịu lực từ)'],
            correct: F < 1e-4 ? 2 : (fDirX < 0 ? 0 : 1),
          },
        };
      } else {
        // Lorentz force f_L = |q| * v * B * sin(pitch) (in elementary charge units: |q|=1.6e-19 C, m_p=1.67e-27 kg)
        const sinP = Math.sin((fo.pitchDeg * Math.PI) / 180);
        const qAbs = Math.abs(fo.chargeSign) * 1.6e-19;
        const vReal = fo.speedV * 1e6;
        const fL = qAbs * vReal * fo.magB * sinP;
        const fL_pN = fL * 1e12; // picoNewtons (10^-12 N)
        const trajType = fo.chargeSign === 0 || sinP < 0.02 ? 'Thẳng đều' : Math.abs(fo.pitchDeg - 90) < 2 ? 'Tròn đều' : 'Xoắn ốc 3D';
        return {
          formulaHTML: `f_L = |q|·v·B·sinθ = <span class="hl-num">${fo.chargeSign === 0 ? '0' : '1.6·10⁻¹⁹'}</span> · <span class="hl-num">${fo.speedV.toFixed(1)}·10⁶</span> · <span class="hl-num">${fo.magB.toFixed(2)}</span> · sin(<span class="hl-num">${fo.pitchDeg}°</span>) = <span class="hl-res">${ (fL * 1e13).toFixed(2) }·10⁻¹³ N</span>`,
          pillText: `Quỹ đạo: ${trajType}`,
          cells: [
            { label: 'Điện tích hạt', value: fo.chargeSign > 0 ? '+e (Dương)' : fo.chargeSign < 0 ? '−e (Electron)' : 'q = 0 (Trung hòa)' },
            { label: 'Vận tốc v', value: `${fo.speedV.toFixed(1)} × 10⁶ m/s` },
            { label: 'Góc bắn (v, B)', value: `${fo.pitchDeg}°` },
            { label: 'Dạng quỹ đạo', value: trajType },
          ],
          quiz: {
            q: 'Lực Lorentz tác dụng lên hạt mang điện chuyển động trong từ trường đều có sinh công làm thay đổi động năng của hạt không?',
            options: ['Không sinh công (vì f_L luôn vuông góc với v)', 'Có sinh công làm hạt tăng tốc liên tục'],
            correct: 0,
          },
        };
      }
    }

    if (st.mode === 'induction') {
      const ind = st.induction;
      const phiMwb = st.telemetry.inductionFluxWb * 1e3;
      const emfV = st.telemetry.inductionEmfV;
      const vel = st.telemetry.inductionVel;
      // Moving toward coil center (x = +0.5): if magnetX < 0.5 and vel > 0 => approaching => |Phi| increasing!
      const distToCoil = 0.5 - ind.magnetX;
      const approaching = Math.abs(vel) > 0.05 && (distToCoil * vel > 0);
      const receding = Math.abs(vel) > 0.05 && (distToCoil * vel < 0);

      let lenzState = 'Đứng yên (ΔΦ = 0 → i_c = 0)';
      if (approaching) lenzState = 'Lại gần (|Φ| tăng → B_c ngược B₀)';
      else if (receding) lenzState = 'Ra xa (|Φ| giảm → B_c cùng B₀)';

      return {
        formulaHTML: `e_c = −N · ΔΦ / Δt &nbsp;|&nbsp; Φ = <span class="hl-num">${phiMwb >= 0 ? '+' : ''}${phiMwb.toFixed(2)} mWb</span> &nbsp;⟶&nbsp; e_c = <span class="hl-res">${emfV >= 0 ? '+' : ''}${emfV.toFixed(2)} V</span>`,
        pillText: `e_c = ${emfV >= 0 ? '+' : ''}${emfV.toFixed(2)} V`,
        cells: [
          { label: 'Số vòng & Tiết diện', value: `N=${ind.turnsN} • S=${ind.areaCm2} cm²` },
          { label: 'Từ thông Φ tức thời', value: `${phiMwb.toFixed(2)} mWb` },
          { label: 'Định luật Lenz', value: lenzState },
          { label: 'Suất điện động e_c', value: `${emfV.toFixed(2)} V` },
        ],
        quiz: {
          q: 'Theo Định luật Lenz, khi đưa cực Bắc (N) của nam châm LẠI GẦN cuộn dây (từ thông tăng), đầu cuộn dây đối diện nam châm sẽ xuất hiện cực từ gì?',
          options: ['Cực Bắc (N) để đẩy nam châm, chống lại sự tăng từ thông', 'Cực Nam (S) để hút nam châm lại gần hơn'],
          correct: 0,
        },
      };
    }

    if (st.mode === 'generator') {
      const gen = st.generator;
      const sM2 = gen.areaCm2 * 1e-4;
      const omega = 2 * Math.PI * gen.freqHz;
      const phi0mWb = gen.turnsN * gen.magB * sM2 * 1e3; // mWb
      const E0 = omega * gen.turnsN * gen.magB * sM2;    // Volts
      const Erms = E0 / Math.SQRT2;
      const Irms = Erms / Math.max(1, gen.loadR);

      return {
        formulaHTML: `E₀ = ω·N·B·S = <span class="hl-num">${omega.toFixed(2)}</span>·<span class="hl-num">${gen.turnsN}</span>·<span class="hl-num">${gen.magB.toFixed(2)}</span>·<span class="hl-num">${sM2.toFixed(4)}</span> = <span class="hl-res">${E0.toFixed(2)} V</span> &nbsp;(E_hd = <span class="hl-res">${Erms.toFixed(2)} V</span>)`,
        pillText: `E_hd = ${Erms.toFixed(2)} V`,
        cells: [
          { label: 'Từ thông cực đại Φ₀', value: `${phi0mWb.toFixed(1)} mWb` },
          { label: 'Biên độ E₀', value: `${E0.toFixed(2)} V` },
          { label: 'Hiệu dụng E = E₀/√2', value: `${Erms.toFixed(2)} V` },
          { label: 'Dòng hiệu dụng I', value: `${Irms.toFixed(2)} A` },
        ],
        quiz: {
          q: 'Khi khung dây máy phát đi qua vị trí mặt phẳng khung VUÔNG GÓC với đường sức từ (vị trí trung hòa, Φ cực đại), suất điện động tức thời e có độ lớn bằng bao nhiêu?',
          options: ['e = 0 (Vì tốc độ biến thiên từ thông bằng 0)', 'e = E₀ (Cực đại)'],
          correct: 0,
        },
      };
    }

    // Mode 5: Transformer
    const tr = st.transformer;
    const ratio = tr.n2Turns / Math.max(1, tr.n1Turns);
    const isAC = tr.sourceMode === 'ac';
    const u2Effective = isAC
      ? tr.u1Volts * ratio
      : Math.abs(st.telemetry.dcTransientPulse) * tr.u1Volts * ratio;
    const i2Effective = u2Effective / Math.max(1, tr.loadR);
    const i1Effective = isAC ? i2Effective * ratio : (tr.dcSwitchClosed ? tr.u1Volts / 25 : 0);

    const typeLabel = !isAC
      ? 'Nguồn DC (U₂ ổn định = 0 V!)'
      : Math.abs(ratio - 1) < 0.02 ? 'Biến áp cách ly (1:1)' : ratio > 1 ? 'Máy TĂNG ÁP (N₂ > N₁)' : 'Máy HẠ ÁP (N₂ < N₁)';

    return {
      formulaHTML: isAC
        ? `U₂ = U₁ · (N₂ / N₁) = <span class="hl-num">${tr.u1Volts}</span> · (<span class="hl-num">${tr.n2Turns}</span> / <span class="hl-num">${tr.n1Turns}</span>) = <span class="hl-res">${u2Effective.toFixed(1)} V</span>`
        : `Nguồn DC một chiều không đổi: ΔΦ/Δt = 0 &nbsp;⟶&nbsp; <span class="hl-res">U₂ = ${u2Effective.toFixed(1)} V</span>`,
      pillText: isAC ? `${typeLabel.split(' ')[1]} ${u2Effective.toFixed(0)} V` : 'DC: U₂ = 0 V',
      cells: [
        { label: 'Tỉ số vòng N₂ / N₁', value: `${tr.n2Turns}/${tr.n1Turns} = ${ratio.toFixed(2)}` },
        { label: 'Điện áp U₁ → U₂', value: `${tr.u1Volts} V → ${u2Effective.toFixed(1)} V` },
        { label: 'Dòng điện I₁ → I₂', value: `${i1Effective.toFixed(2)} A → ${i2Effective.toFixed(2)} A` },
        { label: 'Phân loại chế độ', value: typeLabel },
      ],
      quiz: {
        q: 'Vì sao máy biến áp KHÔNG biến đổi được điện áp của nguồn điện một chiều không đổi (DC ổn định)?',
        options: ['Vì dòng DC không đổi tạo từ thông Φ không biến thiên (ΔΦ/Δt = 0) nên không sinh ra cảm ứng ở cuộn thứ cấp', 'Vì lõi thép máy biến áp ngăn cản từ trường một chiều'],
        correct: 0,
      },
    };
  }

  MagnetLab.MU0 = MU0;
  MagnetLab.DEFAULTS = DEFAULTS;
  MagnetLab.PRESETS = PRESETS;
  MagnetLab.state = state;
  MagnetLab.cloneDefaults = cloneDefaults;
  MagnetLab.evaluateModeFormulaAndQuiz = evaluateModeFormulaAndQuiz;
})();
