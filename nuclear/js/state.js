(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  const RADIO_ISOTOPES = {
    Po210: { key: 'Po210', label: '²¹⁰₈₄Po (Phóng xạ α, T = 138 ngày)', halfLifeVal: 138, halfLifeUnit: 'ngày', mode: 'alpha', rxnId: 'decay-po210' },
    I131:  { key: 'I131',  label: '¹³¹₅₃I (Phóng xạ β⁻, T = 8.0 ngày)',  halfLifeVal: 8.0, halfLifeUnit: 'ngày', mode: 'beta-', rxnId: 'decay-i131' },
    Co60:  { key: 'Co60',  label: '⁶⁰₂₇Co (Phóng xạ β⁻+γ, T = 5.27 năm)', halfLifeVal: 5.27, halfLifeUnit: 'năm', mode: 'gamma', rxnId: 'decay-co60' },
    C14:   { key: 'C14',   label: '¹⁴₆C (Định tuổi cổ vật, T = 5730 năm)', halfLifeVal: 5730, halfLifeUnit: 'năm', mode: 'beta-', rxnId: 'decay-c14' },
  };

  const DEFAULTS = {
    rutherford: {
      viewMode: 'atomic',     // 'atomic' (single nucleus 3D closeup) | 'apparatus' (gold foil + ZnS ring)
      atomModel: 'rutherford',// 'rutherford' | 'thomson' (plum pudding)
      alphaMeV: 5.0,          // 2.0 .. 10.0 MeV
      targetZ: 79,            // 79 (Au), 47 (Ag), 29 (Cu), 13 (Al)
      beamRate: 65,           // particles intensity
      showTrails: true,
    },
    structure: {
      Z: 2,                   // Default He-4 (SGK classic example: 2p + 2n -> He-4, Delta E = 28.3 MeV)
      N: 2,
      splitAmount: 0.0,       // 0.0 = bound nucleus, 1.0 = separated Z protons + N neutrons on mass scale!
      showShell: true,
      animateJiggle: true,
    },
    radioactivity: {
      subMode: 'decay',       // 'decay' (Monte Carlo 3D lattice + Geiger) | 'beams' (alpha/beta/gamma in E/B + absorbers)
      isotope: 'Po210',
      initialN0: 400,         // 100 .. 512 nuclei in 3D block
      halfLifeSimSec: 6.0,    // Real seconds corresponding to 1 half-life T in simulation
      geigerAudio: false,
      // Sub-mode B ('beams') controls:
      fieldType: 'electric',  // 'none' | 'electric' | 'magnetic'
      fieldStrength: 1.0,     // 0.0 .. 2.0
      shieldPaper: false,
      shieldAluminum: false,
      shieldLead: false,
    },
    fission: {
      subMode: 'single',      // 'single' (single U-235 liquid-drop fission) | 'reactor' (chain reaction + control rods)
      controlRodInsert: 50,   // % insertion (0% = supercritical k>1, ~52% = critical k=1, 90% = subcritical k<1)
      enrichment: 65,         // % fissile U-235 density in core
      autoRepeat: true,
    },
    fusion: {
      tempMK: 120,            // Million Kelvin (5 .. 220 MK; threshold ~ 85 MK classically)
      tunneling: false,       // Quantum tunneling boost at moderate temperatures
      autoLaunch: true,
      showMagneticCage: true,
    },
  };

  function cloneDefaults(mode) {
    return JSON.parse(JSON.stringify(DEFAULTS[mode]));
  }

  const state = {
    mode: 'rutherford',       // 'rutherford' | 'structure' | 'radioactivity' | 'fission' | 'fusion'
    playing: true,
    timeScale: 1.0,
    simTime: 0.0,
    cameraPreset: 'perspective',

    // Reaction Balancer HUD state: 'auto' syncs to active simulation, or user can select any reaction / quiz X!
    reactionSelect: 'auto',   // 'auto' | key in REACTION_LIBRARY
    quizHideProduct: false,   // Hide 1st product as ?X for classroom interactive balancing check!
    quizGuessA: '',
    quizGuessZ: '',

    rutherford: cloneDefaults('rutherford'),
    structure: cloneDefaults('structure'),
    radioactivity: cloneDefaults('radioactivity'),
    fission: cloneDefaults('fission'),
    fusion: cloneDefaults('fusion'),

    // Shared runtime telemetry written by active 3D simulations for the 2D HUD graphs
    telemetry: {
      rutherfordBins: [0, 0, 0, 0], // [0-25°, 25-60°, 60-90°, >90°]
      rutherfordTotal: 0,
      decayElapsedT: 0,             // Elapsed time in units of Half-life (t / T)
      decayRemainingN: 400,
      decayHistory: [],             // [{ tOverT, nRem }]
      fissionNeutrons: 1,
      fissionPowerMW: 0,
      fissionKFactor: 1.0,
      fissionHistory: [],           // [{ t, nCount, power }]
      fusionDistFm: 18.0,
      fusionFusedCount: 0,
      fusionLastOutcome: 'Đang tiến lại gần...',
    },
  };

  const PRESETS = {
    rutherford: [
      {
        name: 'Tán xạ trên Lá Vàng (⁷⁹Au)',
        apply: (s) => Object.assign(s.rutherford, cloneDefaults('rutherford'), { viewMode: 'atomic', atomModel: 'rutherford', targetZ: 79, alphaMeV: 5.0 }),
      },
      {
        name: 'Toàn cảnh Màn huỳnh quang ZnS',
        apply: (s) => Object.assign(s.rutherford, { viewMode: 'apparatus', atomModel: 'rutherford', targetZ: 79, alphaMeV: 5.0 }),
      },
      {
        name: 'So sánh Mô hình Thomson',
        apply: (s) => Object.assign(s.rutherford, { viewMode: 'atomic', atomModel: 'thomson', targetZ: 79 }),
      },
      {
        name: 'Hạt α năng lượng thấp (2.5 MeV)',
        apply: (s) => Object.assign(s.rutherford, { viewMode: 'atomic', atomModel: 'rutherford', alphaMeV: 2.5, targetZ: 79 }),
      },
      {
        name: 'Lá Nhôm nhẹ (¹³Al — ít bật ngược)',
        apply: (s) => Object.assign(s.rutherford, { viewMode: 'atomic', atomModel: 'rutherford', targetZ: 13, alphaMeV: 6.0 }),
      },
    ],
    structure: [
      {
        name: 'Hạt α — Heli ⁴₂He (SGK)',
        apply: (s) => Object.assign(s.structure, { Z: 2, N: 2, splitAmount: 0 }),
      },
      {
        name: 'Tách ⁴₂He cân Độ hụt khối Δm',
        apply: (s) => Object.assign(s.structure, { Z: 2, N: 2, splitAmount: 1.0 }),
      },
      {
        name: 'Cacbon ¹²₆C (Chuẩn amu)',
        apply: (s) => Object.assign(s.structure, { Z: 6, N: 6, splitAmount: 0 }),
      },
      {
        name: 'Sắt ⁵⁶₂₆Fe (Bền vững nhất)',
        apply: (s) => Object.assign(s.structure, { Z: 26, N: 30, splitAmount: 0 }),
      },
      {
        name: 'Urani ²³⁵₉₂U (Hạt nhân nặng)',
        apply: (s) => Object.assign(s.structure, { Z: 92, N: 143, splitAmount: 0 }),
      },
    ],
    radioactivity: [
      {
        name: 'Mẫu phân rã ²¹⁰Po (Định luật N(t))',
        apply: (s) => Object.assign(s.radioactivity, cloneDefaults('radioactivity'), { subMode: 'decay', isotope: 'Po210' }),
      },
      {
        name: 'Định tuổi cổ vật ¹⁴C (T = 5730 năm)',
        apply: (s) => Object.assign(s.radioactivity, { subMode: 'decay', isotope: 'C14' }),
      },
      {
        name: 'Tia α, β⁻, β⁺, γ trong Điện trường E',
        apply: (s) => Object.assign(s.radioactivity, { subMode: 'beams', fieldType: 'electric', fieldStrength: 1.2, shieldPaper: false, shieldAluminum: false, shieldLead: false }),
      },
      {
        name: 'Tia phóng xạ trong Từ trường B',
        apply: (s) => Object.assign(s.radioactivity, { subMode: 'beams', fieldType: 'magnetic', fieldStrength: 1.2 }),
      },
      {
        name: 'Thử tấm chắn Giấy + Nhôm + Chì',
        apply: (s) => Object.assign(s.radioactivity, { subMode: 'beams', fieldType: 'none', shieldPaper: true, shieldAluminum: true, shieldLead: true }),
      },
    ],
    fission: [
      {
        name: 'Cận cảnh 1 hạt ²³⁵U phân hạch',
        apply: (s) => Object.assign(s.fission, { subMode: 'single', autoRepeat: true }),
      },
      {
        name: 'Lò phản ứng k = 1 (Ổn định)',
        apply: (s) => Object.assign(s.fission, { subMode: 'reactor', controlRodInsert: 52, enrichment: 65 }),
      },
      {
        name: 'Dây chuyền k > 1 (Rút thanh ĐK)',
        apply: (s) => Object.assign(s.fission, { subMode: 'reactor', controlRodInsert: 12, enrichment: 80 }),
      },
      {
        name: 'Dập lò khẩn cấp k < 1 (Hạ 100%)',
        apply: (s) => Object.assign(s.fission, { subMode: 'reactor', controlRodInsert: 95, enrichment: 65 }),
      },
    ],
    fusion: [
      {
        name: 'Nhiệt hạch D + T ở 120 triệu K',
        apply: (s) => Object.assign(s.fusion, { tempMK: 120, tunneling: false, autoLaunch: true }),
      },
      {
        name: 'Nhiệt độ thấp 35 triệu K (Bật lại!)',
        apply: (s) => Object.assign(s.fusion, { tempMK: 35, tunneling: false, autoLaunch: true }),
      },
      {
        name: 'Hiệu ứng Xuyên hầm lượng tử (55 MK)',
        apply: (s) => Object.assign(s.fusion, { tempMK: 55, tunneling: true, autoLaunch: true }),
      },
      {
        name: 'Plasma cực nóng 200 triệu K',
        apply: (s) => Object.assign(s.fusion, { tempMK: 200, tunneling: false, autoLaunch: true }),
      },
    ],
  };

  /**
   * Resolves the currently active nuclear reaction to display in the HUD Conservation & Delta E Table!
   */
  function getActiveReaction(st) {
    if (st.reactionSelect !== 'auto' && NuclearLab.REACTION_LIBRARY[st.reactionSelect]) {
      return NuclearLab.evaluateReaction(NuclearLab.REACTION_LIBRARY[st.reactionSelect]);
    }

    if (st.mode === 'structure') {
      const info = NuclearLab.getNuclideInfo(st.structure.Z, st.structure.N);
      const reactants = [{ coeff: info.Z, A: 1, Z: 1, sym: 'p', massU: NuclearLab.CONSTANTS.MP_U }];
      if (info.N > 0) {
        reactants.push({ coeff: info.N, A: 1, Z: 0, sym: 'n', massU: NuclearLab.CONSTANTS.MN_U });
      }
      return NuclearLab.evaluateReaction({
        title: `Tổng hợp hạt nhân ${info.name} từ các nucleon tự do`,
        reactants,
        products: [{ coeff: 1, A: info.A, Z: info.Z, sym: info.sym, massU: info.massU }],
      });
    }

    if (st.mode === 'radioactivity') {
      const iso = RADIO_ISOTOPES[st.radioactivity.isotope] || RADIO_ISOTOPES.Po210;
      return NuclearLab.evaluateReaction(NuclearLab.REACTION_LIBRARY[iso.rxnId]);
    }

    if (st.mode === 'fission') {
      return NuclearLab.evaluateReaction(NuclearLab.REACTION_LIBRARY['fission-u235']);
    }

    if (st.mode === 'fusion') {
      return NuclearLab.evaluateReaction(NuclearLab.REACTION_LIBRARY['fusion-dt']);
    }

    // Default in Mode 1 (Rutherford): Rutherford's historic first artificial nuclear reaction (Endothermic!)
    return NuclearLab.evaluateReaction(NuclearLab.REACTION_LIBRARY['rutherford-n14']);
  }

  NuclearLab.RADIO_ISOTOPES = RADIO_ISOTOPES;
  NuclearLab.DEFAULTS = DEFAULTS;
  NuclearLab.PRESETS = PRESETS;
  NuclearLab.state = state;
  NuclearLab.cloneDefaults = cloneDefaults;
  NuclearLab.getActiveReaction = getActiveReaction;
})();
