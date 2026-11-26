(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  // Fundamental constants (Vietnamese Physics 12 SGK standard values)
  const CONSTANTS = {
    MP_U: 1.00728,      // Proton rest mass (u)
    MN_U: 1.00866,      // Neutron rest mass (u)
    ME_U: 0.00055,      // Electron / Positron rest mass (u)
    U_TO_MEV: 931.5,    // 1 u*c^2 = 931.5 MeV
    R0_FM: 1.2,         // R = 1.2 * A^(1/3) fm
  };

  // Element symbols Z = 0 .. 96
  const ELEMENTS = [
    'n', 'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
    'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca',
    'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn',
    'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr',
    'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn',
    'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pr', 'Nd',
    'Pm', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb',
    'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg',
    'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Th',
    'Pa', 'U', 'Np', 'Pu', 'Am', 'Cm'
  ];

  // Bare NUCLEAR rest masses (in u) for key nuclides so Delta m & Reaction Q match SGK exercises accurately!
  const KNOWN_NUCLIDES = {
    '0-1':   { Z: 0,  A: 1,   sym: 'n',  name: 'Neutron',      massU: 1.00866 },
    '1-1':   { Z: 1,  A: 1,   sym: 'p',  name: 'Proton (¹H)',  massU: 1.00728 },
    '1-2':   { Z: 1,  A: 2,   sym: 'H',  name: 'Deuteri (²H)', massU: 2.01355 },
    '1-3':   { Z: 1,  A: 3,   sym: 'H',  name: 'Triti (³H)',   massU: 3.01550 },
    '2-3':   { Z: 2,  A: 3,   sym: 'He', name: 'Heli-3',       massU: 3.01493 },
    '2-4':   { Z: 2,  A: 4,   sym: 'He', name: 'Heli-4 (α)',   massU: 4.00150 },
    '3-6':   { Z: 3,  A: 6,   sym: 'Li', name: 'Liti-6',       massU: 6.01347 },
    '3-7':   { Z: 3,  A: 7,   sym: 'Li', name: 'Liti-7',       massU: 7.01436 },
    '4-9':   { Z: 4,  A: 9,   sym: 'Be', name: 'Beri-9',       massU: 9.00999 },
    '5-10':  { Z: 5,  A: 10,  sym: 'B',  name: 'Bo-10',        massU: 10.01019 },
    '6-12':  { Z: 6,  A: 12,  sym: 'C',  name: 'Cacbon-12',    massU: 11.99671 },
    '6-14':  { Z: 6,  A: 14,  sym: 'C',  name: 'Cacbon-14',    massU: 13.99995 },
    '7-14':  { Z: 7,  A: 14,  sym: 'N',  name: 'Nitơ-14',      massU: 13.99923 },
    '8-16':  { Z: 8,  A: 16,  sym: 'O',  name: 'Oxi-16',       massU: 15.99053 },
    '8-17':  { Z: 8,  A: 17,  sym: 'O',  name: 'Oxi-17',       massU: 16.99474 },
    '11-23': { Z: 11, A: 23,  sym: 'Na', name: 'Natri-23',     massU: 22.98373 },
    '13-27': { Z: 13, A: 27,  sym: 'Al', name: 'Nhôm-27',      massU: 26.97440 },
    '15-30': { Z: 15, A: 30,  sym: 'P',  name: 'Photpho-30',   massU: 29.97010 },
    '26-56': { Z: 26, A: 56,  sym: 'Fe', name: 'Sắt-56 (Bền nhất)', massU: 55.92067 },
    '27-60': { Z: 27, A: 60,  sym: 'Co', name: 'Coban-60',     massU: 59.91901 },
    '28-60': { Z: 28, A: 60,  sym: 'Ni', name: 'Niken-60',     massU: 59.91543 },
    '36-92': { Z: 36, A: 92,  sym: 'Kr', name: 'Kripton-92',   massU: 91.90645 },
    '38-94': { Z: 38, A: 94,  sym: 'Sr', name: 'Stronti-94',   massU: 93.89451 },
    '53-131':{ Z: 53, A: 131, sym: 'I',  name: 'Iốt-131',      massU: 130.87705 },
    '54-131':{ Z: 54, A: 131, sym: 'Xe', name: 'Xenon-131',    massU: 130.87545 },
    '54-140':{ Z: 54, A: 140, sym: 'Xe', name: 'Xenon-140',    massU: 139.89194 },
    '56-141':{ Z: 56, A: 141, sym: 'Ba', name: 'Bari-141',     massU: 140.88354 },
    '79-197':{ Z: 79, A: 197, sym: 'Au', name: 'Vàng-197',     massU: 196.92323 },
    '82-206':{ Z: 82, A: 206, sym: 'Pb', name: 'Chì-206',      massU: 205.92947 },
    '84-210':{ Z: 84, A: 210, sym: 'Po', name: 'Poloni-210',   massU: 209.93678 },
    '86-222':{ Z: 86, A: 222, sym: 'Rn', name: 'Radon-222',    massU: 221.97030 },
    '88-226':{ Z: 88, A: 226, sym: 'Ra', name: 'Radi-226',     massU: 225.97713 },
    '92-235':{ Z: 92, A: 235, sym: 'U',  name: 'Urani-235',    massU: 234.99342 },
    '92-238':{ Z: 92, A: 238, sym: 'U',  name: 'Urani-238',    massU: 238.00031 },
  };

  /**
   * Computes nuclear properties for any (Z, N): uses exact experimental table when available,
   * or Weizsaecker Semi-Empirical Binding Energy formula for arbitrary (Z, N) combinations!
   */
  function getNuclideInfo(Z, N) {
    Z = Math.max(0, Math.round(Z));
    N = Math.max(0, Math.round(N));
    const A = Math.max(1, Z + N);
    const key = `${Z}-${A}`;
    const sym = ELEMENTS[Z] || 'X';

    if (A === 1 && Z === 1) {
      return {
        Z: 1, N: 0, A: 1, sym: 'H', name: 'Hiđrô-1 (Proton)',
        massU: CONSTANTS.MP_U, rawNucleonMassU: CONSTANTS.MP_U,
        deltaMU: 0, bindingMeV: 0, bindingPerNucleonMeV: 0,
        radiusFm: CONSTANTS.R0_FM,
      };
    }

    const rawNucleonMassU = Z * CONSTANTS.MP_U + N * CONSTANTS.MN_U;
    let massU, name;

    if (KNOWN_NUCLIDES[key]) {
      massU = KNOWN_NUCLIDES[key].massU;
      name = KNOWN_NUCLIDES[key].name;
    } else {
      // Weizsaecker Semi-Empirical Binding Energy Formula (MeV)
      const aV = 15.75, aS = 17.8, aC = 0.711, aA = 23.7, aP = 11.18;
      let pairTerm = 0;
      if (Z % 2 === 0 && N % 2 === 0) pairTerm = aP / Math.sqrt(A);
      else if (Z % 2 === 1 && N % 2 === 1) pairTerm = -aP / Math.sqrt(A);

      const ebMeV = Math.max(
        0,
        aV * A -
        aS * Math.pow(A, 2 / 3) -
        aC * (Z * Math.max(0, Z - 1)) / Math.pow(A, 1 / 3) -
        aA * Math.pow(A - 2 * Z, 2) / A +
        pairTerm
      );
      const deltaM = ebMeV / CONSTANTS.U_TO_MEV;
      massU = rawNucleonMassU - deltaM;
      name = `${sym}-${A}`;
    }

    const deltaMU = Math.max(0, rawNucleonMassU - massU);
    const bindingMeV = deltaMU * CONSTANTS.U_TO_MEV;
    const bindingPerNucleonMeV = bindingMeV / A;
    const radiusFm = CONSTANTS.R0_FM * Math.pow(A, 1 / 3);

    return {
      Z, N, A, sym, name,
      massU,
      rawNucleonMassU,
      deltaMU,
      bindingMeV,
      bindingPerNucleonMeV,
      radiusFm,
    };
  }

  // Reference curve points for Binding Energy per Nucleon E_lkr(A) graph
  const BINDING_CURVE_POINTS = [
    { A: 2,   Z: 1,  label: '²H' },
    { A: 3,   Z: 1,  label: '³H' },
    { A: 4,   Z: 2,  label: '⁴He' },
    { A: 6,   Z: 3,  label: '⁶Li' },
    { A: 9,   Z: 4,  label: '⁹Be' },
    { A: 12,  Z: 6,  label: '¹²C' },
    { A: 16,  Z: 8,  label: '¹⁶O' },
    { A: 27,  Z: 13, label: '²⁷Al' },
    { A: 56,  Z: 26, label: '⁵⁶Fe' },
    { A: 92,  Z: 36, label: '⁹²Kr' },
    { A: 141, Z: 56, label: '¹⁴¹Ba' },
    { A: 197, Z: 79, label: '¹⁹⁷Au' },
    { A: 206, Z: 82, label: '²⁰⁶Pb' },
    { A: 235, Z: 92, label: '²³⁵U' },
    { A: 238, Z: 92, label: '²³⁸U' },
  ].map((pt) => {
    const info = getNuclideInfo(pt.Z, pt.A - pt.Z);
    return { ...pt, ebPerA: info.bindingPerNucleonMeV };
  });

  /**
   * Library of Nuclear Reactions for the HUD Conservation & Energy (Delta E) Balancer!
   * Includes Exothermic (Fission, Fusion, Alpha/Beta Decay, Cockcroft-Walton) AND Endothermic (Rutherford N-14)!
   */
  const REACTION_LIBRARY = {
    'fusion-dt': {
      id: 'fusion-dt',
      title: 'Nhiệt hạch D – T (Tỏa năng lượng lớn)',
      reactants: [
        { coeff: 1, A: 2, Z: 1, sym: 'H', massU: 2.01355 },
        { coeff: 1, A: 3, Z: 1, sym: 'H', massU: 3.01550 },
      ],
      products: [
        { coeff: 1, A: 4, Z: 2, sym: 'He', massU: 4.00150 },
        { coeff: 1, A: 1, Z: 0, sym: 'n',  massU: 1.00866 },
      ],
    },
    'fission-u235': {
      id: 'fission-u235',
      title: 'Phân hạch Urani-235 (Dây chuyền)',
      reactants: [
        { coeff: 1, A: 1,   Z: 0,  sym: 'n', massU: 1.00866 },
        { coeff: 1, A: 235, Z: 92, sym: 'U', massU: 234.99342 },
      ],
      products: [
        { coeff: 1, A: 141, Z: 56, sym: 'Ba', massU: 140.88354 },
        { coeff: 1, A: 92,  Z: 36, sym: 'Kr', massU: 91.90645 },
        { coeff: 3, A: 1,   Z: 0,  sym: 'n',  massU: 1.00866 },
      ],
    },
    'rutherford-n14': {
      id: 'rutherford-n14',
      title: 'Bắn phá Nitơ bằng hạt α (THU năng lượng)',
      reactants: [
        { coeff: 1, A: 4,  Z: 2, sym: 'He', massU: 4.00150 },
        { coeff: 1, A: 14, Z: 7, sym: 'N',  massU: 13.99923 },
      ],
      products: [
        { coeff: 1, A: 17, Z: 8, sym: 'O',  massU: 16.99474 },
        { coeff: 1, A: 1,  Z: 1, sym: 'p',  massU: 1.00728 },
      ],
    },
    'decay-po210': {
      id: 'decay-po210',
      title: 'Phóng xạ α của Poloni-210',
      reactants: [
        { coeff: 1, A: 210, Z: 84, sym: 'Po', massU: 209.93678 },
      ],
      products: [
        { coeff: 1, A: 206, Z: 82, sym: 'Pb', massU: 205.92947 },
        { coeff: 1, A: 4,   Z: 2,  sym: 'He', massU: 4.00150 },
      ],
    },
    'decay-c14': {
      id: 'decay-c14',
      title: 'Phóng xạ β⁻ của Cacbon-14 (Định tuổi cổ vật)',
      reactants: [
        { coeff: 1, A: 14, Z: 6, sym: 'C', massU: 13.99995 },
      ],
      products: [
        { coeff: 1, A: 14, Z: 7,  sym: 'N',  massU: 13.99923 },
        { coeff: 1, A: 0,  Z: -1, sym: 'e⁻', massU: 0.00055 },
      ],
    },
    'decay-co60': {
      id: 'decay-co60',
      title: 'Phóng xạ β⁻ + γ của Coban-60 (Xạ trị)',
      reactants: [
        { coeff: 1, A: 60, Z: 27, sym: 'Co', massU: 59.91901 },
      ],
      products: [
        { coeff: 1, A: 60, Z: 28, sym: 'Ni', massU: 59.91543 },
        { coeff: 1, A: 0,  Z: -1, sym: 'e⁻', massU: 0.00055 },
        { coeff: 1, A: 0,  Z: 0,  sym: 'γ',  massU: 0.00000 },
      ],
    },
    'decay-i131': {
      id: 'decay-i131',
      title: 'Phóng xạ β⁻ của Iốt-131 (Y học hạt nhân)',
      reactants: [
        { coeff: 1, A: 131, Z: 53, sym: 'I', massU: 130.87705 },
      ],
      products: [
        { coeff: 1, A: 131, Z: 54, sym: 'Xe', massU: 130.87545 },
        { coeff: 1, A: 0,   Z: -1, sym: 'e⁻', massU: 0.00055 },
      ],
    },
    'proton-li7': {
      id: 'proton-li7',
      title: 'Proton bắn phá Liti-7 tạo 2 hạt α',
      reactants: [
        { coeff: 1, A: 1, Z: 1, sym: 'p',  massU: 1.00728 },
        { coeff: 1, A: 7, Z: 3, sym: 'Li', massU: 7.01436 },
      ],
      products: [
        { coeff: 2, A: 4, Z: 2, sym: 'He', massU: 4.00150 },
      ],
    },
  };

  /**
   * Evaluates mass conservation, charge conservation, mass difference & Delta E (MeV) for any reaction object
   */
  function evaluateReaction(rxn) {
    const sumSide = (list) => {
      let sumA = 0, sumZ = 0, sumMass = 0;
      list.forEach((item) => {
        sumA += item.coeff * item.A;
        sumZ += item.coeff * item.Z;
        sumMass += item.coeff * item.massU;
      });
      return { sumA, sumZ, sumMass };
    };

    const before = sumSide(rxn.reactants);
    const after = sumSide(rxn.products);
    const deltaM = before.sumMass - after.sumMass;
    const deltaEMeV = deltaM * CONSTANTS.U_TO_MEV;

    return {
      title: rxn.title,
      reactants: rxn.reactants,
      products: rxn.products,
      sumABefore: before.sumA,
      sumAAfter: after.sumA,
      sumZBefore: before.sumZ,
      sumZAfter: after.sumZ,
      balancedA: before.sumA === after.sumA,
      balancedZ: before.sumZ === after.sumZ,
      massBeforeU: before.sumMass,
      massAfterU: after.sumMass,
      deltaMU: deltaM,
      deltaEMeV,
      isExothermic: deltaEMeV >= 0,
    };
  }

  NuclearLab.CONSTANTS = CONSTANTS;
  NuclearLab.ELEMENTS = ELEMENTS;
  NuclearLab.KNOWN_NUCLIDES = KNOWN_NUCLIDES;
  NuclearLab.BINDING_CURVE_POINTS = BINDING_CURVE_POINTS;
  NuclearLab.REACTION_LIBRARY = REACTION_LIBRARY;
  NuclearLab.getNuclideInfo = getNuclideInfo;
  NuclearLab.evaluateReaction = evaluateReaction;
})();
