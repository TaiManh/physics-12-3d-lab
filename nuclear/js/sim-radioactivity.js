(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  /**
   * Mode 3: 3D Radioactivity & Radiation Properties
   * - Submode 'decay': 3D Monte Carlo Radioactive Lattice (up to 512 nuclei) + 3D Geiger-Mueller Tube & Audio
   * - Submode 'beams': Alpha, Beta-, Beta+, Gamma beams in Electric (E) / Magnetic (B) fields + Paper/Al/Pb shields!
   */
  function createRadioactivitySim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    // ==================== SUBMODE A: MONTE CARLO DECAY LATTICE ====================
    const decayGroup = new THREE.Group();
    group.add(decayGroup);

    const MAX_NUCLEI = 512; // 8 x 8 x 8 3D crystal block
    const atomGeo = new THREE.SphereGeometry(0.105, 14, 14);
    const parentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const daughterMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.65,
      metalness: 0.2,
    });

    const latticeNuclei = [];
    const spacing = 0.26;
    for (let i = 0; i < MAX_NUCLEI; i++) {
      const ix = i % 8;
      const iy = Math.floor(i / 8) % 8;
      const iz = Math.floor(i / 64);
      const mesh = new THREE.Mesh(atomGeo, parentMat);
      mesh.position.set(
        -1.15 + (ix - 3.5) * spacing,
        0.15 + (iy - 3.5) * spacing,
        (iz - 3.5) * spacing
      );
      decayGroup.add(mesh);
      latticeNuclei.push({ mesh, decayed: false });
    }

    // 3D Geiger-Mueller Detector Tube on the right (+2.15, 0.15, 0)
    const geigerGroup = new THREE.Group();
    geigerGroup.position.set(2.15, 0.15, 0);

    const gmBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.35, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.28 })
    );
    gmBody.rotation.z = Math.PI / 2;

    const gmWindow = new THREE.Mesh(
      new THREE.CircleGeometry(0.29, 24),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    gmWindow.rotation.y = -Math.PI / 2;
    gmWindow.position.x = -0.68;

    const gmLampMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const gmLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), gmLampMat);
    gmLamp.position.set(0.25, 0.40, 0);

    const gmStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.25, 1.8, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
    );
    gmStand.position.set(0.1, -1.1, 0);

    geigerGroup.add(gmBody, gmWindow, gmLamp, gmStand);
    decayGroup.add(geigerGroup);

    // Flying emitted decay particles in Submode A
    const MAX_EMITTED = 48;
    const emittedPool = [];
    const emitGeo = new THREE.SphereGeometry(0.055, 10, 10);
    const alphaEmitMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const betaEmitMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const gammaEmitMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });

    for (let i = 0; i < MAX_EMITTED; i++) {
      const m = new THREE.Mesh(emitGeo, alphaEmitMat);
      m.visible = false;
      decayGroup.add(m);
      emittedPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }
    let emitCursor = 0;
    let gmLampFlash = 0;
    let historySampleTimer = 0;

    function resetSample(state) {
      const rad = state.radioactivity;
      const n0 = rad.initialN0;
      for (let i = 0; i < MAX_NUCLEI; i++) {
        const item = latticeNuclei[i];
        item.mesh.visible = i < n0;
        item.decayed = false;
        item.mesh.material = parentMat;
      }
      state.telemetry.decayElapsedT = 0;
      state.telemetry.decayRemainingN = n0;
      state.telemetry.decayHistory = [{ tOverT: 0, nRem: n0 }];
      historySampleTimer = 0;
    }

    // ==================== SUBMODE B: RADIATION BEAMS IN E/B + SHIELDS ====================
    const beamsGroup = new THREE.Group();
    group.add(beamsGroup);

    // Lead source container at x = -3.35
    const sourceBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.85, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 })
    );
    sourceBlock.position.set(-3.35, 0, 0);
    const boreHole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.3, 16),
      new THREE.MeshBasicMaterial({ color: 0x090d16 })
    );
    boreHole.rotation.z = Math.PI / 2;
    boreHole.position.set(-2.90, 0, 0);
    beamsGroup.add(sourceBlock, boreHole);

    // Electric Field Capacitor Plates (y = +1.45 positive red, y = -1.45 negative blue, spanning x in [-2.3, +0.1])
    const ePlatesGroup = new THREE.Group();
    const posPlate = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.08, 1.3),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.35 })
    );
    posPlate.position.set(-1.15, 1.42, 0);

    const negPlate = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.08, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.35 })
    );
    negPlate.position.set(-1.15, -1.42, 0);

    const eFieldLinesMat = new THREE.LineDashedMaterial({ color: 0xfca5a5, dashSize: 0.12, gapSize: 0.1, transparent: true, opacity: 0.35 });
    for (let x = -2.0; x <= -0.3; x += 0.55) {
      const l = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 1.38, 0), new THREE.Vector3(x, -1.38, 0)]),
        eFieldLinesMat
      );
      l.computeLineDistances();
      ePlatesGroup.add(l);
    }
    ePlatesGroup.add(posPlate, negPlate);
    beamsGroup.add(ePlatesGroup);

    // Magnetic Field Poles (North at z = -1.15, South at z = +1.15 -> B along +Z so v(+X) x B(+Z) = -Y for +q!)
    // Wait: let's place N at z = +1.15 and S at z = -1.15 so B points -Z: then (+X) x (-Z) = +Y (+q alpha/beta+ go UP, -q beta- goes DOWN — super clear!)
    const bPolesGroup = new THREE.Group();
    const nPole = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.6, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xef4444, transparent: true, opacity: 0.35 })
    );
    nPole.position.set(-1.15, 0, 1.15);
    const sPole = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.6, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.35 })
    );
    sPole.position.set(-1.15, 0, -1.15);
    bPolesGroup.add(nPole, sPole);
    beamsGroup.add(bPolesGroup);

    // 3 Absorber Shielding Slabs: Paper (x = +0.55), Aluminum (x = +1.55), Lead (x = +2.65)
    const paperSlab = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 2.7, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8, transparent: true, opacity: 0.9 })
    );
    paperSlab.position.set(0.55, 0, 0);

    const alSlab = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 2.7, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.22 })
    );
    alSlab.position.set(1.55, 0, 0);

    const pbSlab = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 2.7, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.55 })
    );
    pbSlab.position.set(2.65, 0, 0);

    beamsGroup.add(paperSlab, alSlab, pbSlab);

    // Continuous Trajectory Curves + Animated Particles along the 4 Beams (alpha, beta-, beta+, gamma)
    const BEAM_DEFS = [
      { key: 'alpha', color: 0xfacc15, size: 0.085, qSign: +1, curvScale: 0.24, zOff: -0.18, label: 'Tia α (⁴₂He²⁺)' },
      { key: 'beta-', color: 0x38bdf8, size: 0.052, qSign: -1, curvScale: 0.82, zOff: -0.06, label: 'Tia β⁻ (e⁻)' },
      { key: 'beta+', color: 0xf472b6, size: 0.052, qSign: +1, curvScale: 0.82, zOff: +0.06, label: 'Tia β⁺ (e⁺)' },
      { key: 'gamma', color: 0xc084fc, size: 0.058, qSign:  0, curvScale: 0.00, zOff: +0.18, label: 'Tia γ (Photon)' },
    ];

    const beamCurves = BEAM_DEFS.map((def) => {
      const pts = [];
      for (let i = 0; i <= 90; i++) pts.push(new THREE.Vector3());
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: def.color }));
      beamsGroup.add(line);

      const dots = [];
      const dGeo = new THREE.SphereGeometry(def.size, 12, 12);
      const dMat = new THREE.MeshBasicMaterial({ color: def.color });
      for (let k = 0; k < 10; k++) {
        const dm = new THREE.Mesh(dGeo, dMat);
        beamsGroup.add(dm);
        dots.push(dm);
      }
      return { def, line, geo, dots, endPos: new THREE.Vector3() };
    });

    sceneManager.scene.add(group);
    resetSample(NuclearLab.state);

    let lastN0 = NuclearLab.state.radioactivity.initialN0;
    let lastIso = NuclearLab.state.radioactivity.isotope;

    function evalBeamPath(def, rad, sFrac) {
      // Parametric distance x from -2.85 to maxStopX
      let maxX = 3.85;
      if (def.key === 'alpha') {
        if (rad.shieldPaper) maxX = Math.min(maxX, 0.53);
        if (rad.shieldAluminum) maxX = Math.min(maxX, 1.50);
        if (rad.shieldLead) maxX = Math.min(maxX, 2.44);
      } else if (def.key === 'beta-' || def.key === 'beta+') {
        if (rad.shieldAluminum) maxX = Math.min(maxX, 1.50);
        if (rad.shieldLead) maxX = Math.min(maxX, 2.44);
      } else if (def.key === 'gamma') {
        // Lead attenuates most gamma, let faint tail pass or stop inside thick lead
        if (rad.shieldLead) maxX = Math.min(maxX, 2.75);
      }

      const x = -2.85 + sFrac * (maxX - (-2.85));
      let y = 0;

      // Field region is [-2.30, +0.05]
      if (rad.fieldType !== 'none' && def.qSign !== 0 && x > -2.30) {
        // In E-field (+ plate top, - plate bottom => E points -Y): +q pushed DOWN (-Y), -q pushed UP (+Y)
        // In B-field (B points -Z): v(+X) x B(-Z) = +Y => +q pushed UP (+Y), -q pushed DOWN (-Y)
        const dirSign = rad.fieldType === 'electric' ? -def.qSign : +def.qSign;
        const accel = dirSign * def.curvScale * rad.fieldStrength * 0.28;
        const dxInField = Math.min(x, 0.05) - (-2.30);
        const yAtExit = 0.5 * accel * dxInField * dxInField;
        const slopeAtExit = accel * dxInField;

        if (x <= 0.05) {
          y = yAtExit;
        } else {
          y = yAtExit + slopeAtExit * (x - 0.05);
        }
      }

      // Clamp if hitting capacitor plates!
      if (rad.fieldType === 'electric' && x >= -2.30 && x <= 0.05) {
        y = Math.max(-1.36, Math.min(1.36, y));
      } else {
        y = Math.max(-2.1, Math.min(2.1, y));
      }

      return new THREE.Vector3(x, y, def.zOff);
    }

    function update(state, dt) {
      const rad = state.radioactivity;
      const isDecay = rad.subMode === 'decay';
      decayGroup.visible = isDecay;
      beamsGroup.visible = !isDecay;

      if (rad.initialN0 !== lastN0 || rad.isotope !== lastIso) {
        lastN0 = rad.initialN0;
        lastIso = rad.isotope;
        resetSample(state);
      }

      const effDt = state.playing ? Math.min(0.05, dt * state.timeScale) : 0;

      if (isDecay) {
        if (effDt > 0 && state.telemetry.decayRemainingN > 0) {
          const Tsim = Math.max(1.0, rad.halfLifeSimSec);
          const dTOverT = effDt / Tsim;
          state.telemetry.decayElapsedT += dTOverT;

          // Exact discrete probability over step dTOverT: p = 1 - 2^(-dTOverT)
          const pStep = 1 - Math.pow(2, -dTOverT);
          const isoInfo = NuclearLab.RADIO_ISOTOPES[rad.isotope] || NuclearLab.RADIO_ISOTOPES.Po210;

          let remCount = 0;
          for (let i = 0; i < rad.initialN0; i++) {
            const nuc = latticeNuclei[i];
            if (!nuc.decayed) {
              if (Math.random() < pStep) {
                nuc.decayed = true;
                nuc.mesh.material = daughterMat;

                // Spawn flying radiation particle
                const em = emittedPool[emitCursor % MAX_EMITTED];
                emitCursor++;
                em.mesh.position.copy(nuc.mesh.position);
                em.mesh.material =
                  isoInfo.mode === 'alpha' ? alphaEmitMat : isoInfo.mode === 'gamma' ? gammaEmitMat : betaEmitMat;
                em.mesh.visible = true;
                em.life = 1.0;

                // Bias 35% of particles toward the Geiger-Mueller detector (+X) for crisp detector flashes!
                if (Math.random() < 0.4) {
                  em.vel.set(4.5 + Math.random() * 1.5, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6);
                  gmLampFlash = 1.0;
                  NuclearLab.audio.playGeigerClick();
                } else {
                  const th = Math.random() * Math.PI * 2;
                  const ph = Math.acos(2 * Math.random() - 1);
                  em.vel.set(
                    Math.sin(ph) * Math.cos(th) * 4.2,
                    Math.cos(ph) * 4.2,
                    Math.sin(ph) * Math.sin(th) * 4.2
                  );
                }
              } else {
                remCount++;
              }
            }
          }
          state.telemetry.decayRemainingN = remCount;

          historySampleTimer += dTOverT;
          if (historySampleTimer >= 0.06 || remCount === 0) {
            historySampleTimer = 0;
            state.telemetry.decayHistory.push({
              tOverT: state.telemetry.decayElapsedT,
              nRem: remCount,
            });
            if (state.telemetry.decayHistory.length > 160) {
              state.telemetry.decayHistory.shift();
            }
          }
        }

        // Update flying decay particles & Geiger lamp
        for (const em of emittedPool) {
          if (em.life > 0) {
            em.life -= effDt * 1.6;
            em.mesh.position.addScaledVector(em.vel, effDt);
            if (em.life <= 0 || em.mesh.position.x > 2.0) {
              em.life = 0;
              em.mesh.visible = false;
            }
          }
        }

        gmLampFlash = Math.max(0, gmLampFlash - effDt * 7.5);
        gmLampMat.color.setHex(gmLampFlash > 0.15 ? 0x4ade80 : 0x334155);
      } else {
        // Submode B: Beams in E / B + Absorbers
        ePlatesGroup.visible = rad.fieldType === 'electric';
        bPolesGroup.visible = rad.fieldType === 'magnetic';
        paperSlab.visible = rad.shieldPaper;
        alSlab.visible = rad.shieldAluminum;
        pbSlab.visible = rad.shieldLead;

        for (const bc of beamCurves) {
          const posAttr = bc.geo.attributes.position;
          for (let i = 0; i <= 90; i++) {
            const pt = evalBeamPath(bc.def, rad, i / 90);
            posAttr.setXYZ(i, pt.x, pt.y, pt.z);
            if (i === 90) bc.endPos.copy(pt);
          }
          posAttr.needsUpdate = true;

          for (let k = 0; k < bc.dots.length; k++) {
            const frac = ((k / bc.dots.length) + state.simTime * 0.55) % 1.0;
            const pt = evalBeamPath(bc.def, rad, frac);
            // Wavy wiggle on gamma photons!
            if (bc.def.key === 'gamma') {
              pt.y += Math.sin(frac * 36.0 - state.simTime * 16.0) * 0.045;
            }
            bc.dots[k].position.copy(pt);
          }
        }
      }
    }

    function getLabels(state) {
      const rad = state.radioactivity;
      if (rad.subMode === 'decay') {
        const iso = NuclearLab.RADIO_ISOTOPES[rad.isotope] || NuclearLab.RADIO_ISOTOPES.Po210;
        return [
          { id: 'rad-sample', text: `Mẫu ${iso.label.split(' ')[0]} (Vàng: Mẹ • Xám: Con)`, pos: new THREE.Vector3(-1.15, 1.38, 0), cls: 'warn' },
          { id: 'rad-gm', text: 'Ống đếm phóng xạ Geiger-Müller', pos: new THREE.Vector3(2.15, 0.85, 0), cls: 'good' },
        ];
      }

      const labels = [
        { id: 'beam-src', text: 'Nguồn phóng xạ trong hộp Chì', pos: new THREE.Vector3(-3.35, 0.65, 0), cls: '' },
      ];
      if (rad.fieldType === 'electric') {
        labels.push({ id: 'e-pos', text: 'Bản tụ Dương (+) • Hút tia β⁻', pos: new THREE.Vector3(-1.15, 1.62, 0), cls: 'warn' });
        labels.push({ id: 'e-neg', text: 'Bản tụ Âm (−) • Hút tia α, β⁺', pos: new THREE.Vector3(-1.15, -1.62, 0), cls: 'accent' });
      } else if (rad.fieldType === 'magnetic') {
        labels.push({ id: 'b-field', text: 'Từ trường đều B (Lực Lorentz)', pos: new THREE.Vector3(-1.15, 1.05, 0), cls: 'accent' });
      }
      if (rad.shieldPaper) labels.push({ id: 'sh-paper', text: 'Giấy (Chặn α)', pos: new THREE.Vector3(0.55, 1.55, 0), cls: '' });
      if (rad.shieldAluminum) labels.push({ id: 'sh-al', text: 'Nhôm (Chặn β)', pos: new THREE.Vector3(1.55, 1.55, 0), cls: 'accent' });
      if (rad.shieldLead) labels.push({ id: 'sh-pb', text: 'Chì dày (Cản γ)', pos: new THREE.Vector3(2.65, 1.55, 0), cls: 'warn' });

      beamCurves.forEach((bc, idx) => {
        labels.push({
          id: `beam-tip-${idx}`,
          text: bc.def.label,
          pos: bc.endPos.clone().add(new THREE.Vector3(0.18, 0.08, 0)),
          cls: idx === 0 ? 'warn' : idx === 3 ? 'good' : 'accent',
        });
      });
      return labels;
    }

    return { group, update, getLabels, resetSample };
  }

  NuclearLab.createRadioactivitySim = createRadioactivitySim;
})();
