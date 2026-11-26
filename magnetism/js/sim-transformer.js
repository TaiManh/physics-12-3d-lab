(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  /**
   * Mode 5: 3D Ideal/Practical Transformer & Closed Laminated Silicon-Steel Core
   * Visually changes primary/secondary 3D copper windings (N1, N2), circulates alternating flux Phi(t)
   * inside the core, and demonstrates why DC yields U2 = 0 V except at switch make/break!
   */
  function createTransformerSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    const CORE_Y = 0.25;

    // 1. Closed Square Laminated Silicon-Steel Core
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0.2, CORE_Y, 0);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.78,
      roughness: 0.32,
    });

    // Left limb (x = -1.25), Right limb (x = +1.25), Top yoke (y = +1.15), Bottom yoke (y = -1.15)
    const limbGeo = new THREE.BoxGeometry(0.55, 2.85, 0.55);
    const yokeGeo = new THREE.BoxGeometry(1.95, 0.55, 0.55);

    const leftLimb = new THREE.Mesh(limbGeo, steelMat);
    leftLimb.position.x = -1.25;
    const rightLimb = new THREE.Mesh(limbGeo, steelMat);
    rightLimb.position.x = 1.25;
    const topYoke = new THREE.Mesh(yokeGeo, steelMat);
    topYoke.position.y = 1.15;
    const botYoke = new THREE.Mesh(yokeGeo, steelMat);
    botYoke.position.y = -1.15;

    // Subtle lamination edges
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.25 });
    [leftLimb, rightLimb, topYoke, botYoke].forEach((m) => {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), edgeMat);
      e.position.copy(m.position);
      coreGroup.add(m, e);
    });

    // 2. Circulating Magnetic Flux Loop Beads inside Iron Core!
    const coreLoopCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-1.25, -1.15, 0.30),
        new THREE.Vector3(-1.25, 1.15, 0.30),
        new THREE.Vector3(1.25, 1.15, 0.30),
        new THREE.Vector3(1.25, -1.15, 0.30),
      ],
      true,
      'catmullrom',
      0.15
    );
    const fluxLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(coreLoopCurve.getPoints(80)),
      new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 0.16, gapSize: 0.10 })
    );
    fluxLine.computeLineDistances();
    coreGroup.add(fluxLine);

    const FLUX_ARROWS = 12;
    const fluxCones = [];
    const fConeGeo = new THREE.ConeGeometry(0.065, 0.16, 10);
    fConeGeo.rotateX(Math.PI / 2);
    const fConeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let i = 0; i < FLUX_ARROWS; i++) {
      const c = new THREE.Mesh(fConeGeo, fConeMat);
      coreGroup.add(c);
      fluxCones.push(c);
    }

    // 3. Dynamic Primary (N1) & Secondary (N2) 3D Copper Windings
    const primaryCopperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.22 });
    const secondaryCopperMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.82, roughness: 0.22 });

    let primaryMesh = null;
    let secondaryMesh = null;
    let lastN1 = -1, lastN2 = -1;

    function buildCoilMesh(turnsVal, centerX, mat) {
      const visTurns = Math.max(4, Math.min(24, Math.round(turnsVal / 42)));
      const pts = [];
      const totalSamples = visTurns * 14;
      for (let i = 0; i <= totalSamples; i++) {
        const f = i / totalSamples;
        const ang = f * Math.PI * 2 * visTurns;
        pts.push(new THREE.Vector3(centerX + Math.cos(ang) * 0.44, -0.78 + f * 1.56, Math.sin(ang) * 0.44));
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), totalSamples, 0.032, 8, false);
      return new THREE.Mesh(geo, mat);
    }

    // 4. Left Input Source Box (AC / DC) + Right Output Load Bulb (U2)
    const srcBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.65, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
    );
    srcBox.position.set(-2.65, -0.35, 0);

    const bulbBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.24, 18),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.2 })
    );
    bulbBase.position.set(2.85, -0.52, 0);

    const bulbGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.1,
      transparent: true,
      opacity: 0.88,
    });
    const bulbGlass = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 24), bulbGlassMat);
    bulbGlass.position.set(2.85, -0.18, 0);

    coreGroup.add(srcBox, bulbBase, bulbGlass);
    group.add(coreGroup);
    sceneManager.scene.add(group);

    let fluxPhase = 0;

    function update(state, dt) {
      const tr = state.transformer;

      // Rebuild 3D windings when N1 or N2 slider changes
      if (tr.n1Turns !== lastN1) {
        lastN1 = tr.n1Turns;
        if (primaryMesh) {
          coreGroup.remove(primaryMesh);
          primaryMesh.geometry.dispose();
        }
        primaryMesh = buildCoilMesh(tr.n1Turns, -1.25, primaryCopperMat);
        coreGroup.add(primaryMesh);
      }

      if (tr.n2Turns !== lastN2) {
        lastN2 = tr.n2Turns;
        if (secondaryMesh) {
          coreGroup.remove(secondaryMesh);
          secondaryMesh.geometry.dispose();
        }
        secondaryMesh = buildCoilMesh(tr.n2Turns, 1.25, secondaryCopperMat);
        coreGroup.add(secondaryMesh);
      }

      // Decay DC switch transient pulse smoothly
      if (state.telemetry.dcTransientPulse > 0) {
        state.telemetry.dcTransientPulse = Math.max(0, state.telemetry.dcTransientPulse - dt * 2.2);
      }

      const isAC = tr.sourceMode === 'ac';
      const omega = 2 * Math.PI * tr.freqHz;

      let fluxRate = 0;
      if (isAC) {
        fluxRate = Math.cos(state.simTime * omega); // Alternating flux velocity!
      } else {
        fluxRate = state.telemetry.dcTransientPulse * (tr.dcSwitchClosed ? 1 : -1);
      }

      if (state.playing) {
        fluxPhase = (fluxPhase + dt * state.timeScale * fluxRate * 0.28 + 10) % 1.0;
      }

      const showFlux = isAC || tr.dcSwitchClosed || state.telemetry.dcTransientPulse > 0.05;
      fluxLine.visible = showFlux;
      for (let i = 0; i < FLUX_ARROWS; i++) {
        const cone = fluxCones[i];
        cone.visible = showFlux;
        if (!showFlux) continue;
        const u = (i / FLUX_ARROWS + fluxPhase) % 1.0;
        const p0 = coreLoopCurve.getPointAt(u);
        const tangent = coreLoopCurve.getTangentAt(u);
        if (fluxRate < -0.01) tangent.negate();
        cone.position.copy(p0);
        cone.lookAt(p0.clone().add(tangent));
      }

      // Output bulb glow according to Secondary Voltage U2!
      const ratio = tr.n2Turns / Math.max(1, tr.n1Turns);
      let u2Instant = 0;
      if (isAC) {
        u2Instant = tr.u1Volts * ratio * (0.45 + 0.55 * Math.abs(Math.sin(state.simTime * omega)));
      } else {
        u2Instant = tr.u1Volts * ratio * state.telemetry.dcTransientPulse;
      }
      bulbGlassMat.emissiveIntensity = Math.min(2.2, 0.05 + (u2Instant / 220) * 1.45);
      bulbGlassMat.color.setHex(u2Instant > 5 ? 0xfef08a : 0x475569);
    }

    function getLabels(state) {
      const tr = state.transformer;
      const ratio = tr.n2Turns / Math.max(1, tr.n1Turns);
      const u2 = tr.sourceMode === 'ac' ? (tr.u1Volts * ratio).toFixed(0) : (tr.u1Volts * ratio * state.telemetry.dcTransientPulse).toFixed(0);
      return [
        {
          id: 'tr-src',
          text: tr.sourceMode === 'ac' ? `Nguồn AC (U₁ = ${tr.u1Volts} V)` : `Pin DC (${tr.dcSwitchClosed ? 'Khóa K đóng' : 'Khóa K ngắt'})`,
          pos: new THREE.Vector3(-2.45, 0.35, 0),
          cls: tr.sourceMode === 'ac' ? 'accent' : 'warn',
        },
        { id: 'tr-n1', text: `Cuộn sơ cấp (N₁ = ${tr.n1Turns})`, pos: new THREE.Vector3(-1.05, 1.82, 0), cls: 'warn' },
        { id: 'tr-n2', text: `Cuộn thứ cấp (N₂ = ${tr.n2Turns})`, pos: new THREE.Vector3(1.45, 1.82, 0), cls: 'good' },
        { id: 'tr-load', text: `Tải thứ cấp (U₂ = ${u2} V)`, pos: new THREE.Vector3(3.05, 0.42, 0), cls: u2 > 1 ? 'good' : 'rose' },
      ];
    }

    return { group, update, getLabels };
  }

  MagnetLab.createTransformerSim = createTransformerSim;
})();
