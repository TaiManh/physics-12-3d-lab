(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  /**
   * Mode 4: 3D Alternating Current (AC) Generator
   * Rotating rectangular coil (N turns, area S) between N and S poles, slip rings, carbon brushes,
   * rotating normal vector n, and glowing incandescent load bulb!
   */
  function createGeneratorSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    const CENTER_Y = 0.25;

    // 1. Stator Magnetic Poles: North (Left, -X) -> South (Right, +X) => B along +X!
    const northPole = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.85, 1.9),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 })
    );
    northPole.position.set(-2.15, CENTER_Y, -0.2);

    const southPole = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.85, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.38 })
    );
    southPole.position.set(2.15, CENTER_Y, -0.2);
    group.add(northPole, southPole);

    // Uniform horizontal B field lines (+X)
    for (let y = -0.35; y <= 0.86; y += 0.6) {
      for (let z = -0.75; z <= 0.36; z += 0.55) {
        const arr = new THREE.ArrowHelper(
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(-1.7, y, z),
          3.4,
          0x38bdf8,
          0.16,
          0.09
        );
        arr.line.material.transparent = true;
        arr.line.material.opacity = 0.28;
        group.add(arr);
      }
    }

    // 2. Rotating Rotor Frame + Normal Vector n + Slip Rings
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, CENTER_Y, -0.2);

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.3,
      metalness: 0.8,
      roughness: 0.22,
    });

    // Rectangular coil in YZ plane at angle = 0 (so normal vector n points along +X parallel to B -> Phi = Phi_max!)
    const coilFrame = new THREE.Group();
    const sideTop = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.6, 14), copperMat);
    sideTop.rotation.x = Math.PI / 2;
    sideTop.position.set(0, 0.82, 0);

    const sideBot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.6, 14), copperMat);
    sideBot.rotation.x = Math.PI / 2;
    sideBot.position.set(0, -0.82, 0);

    const sideBack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.64, 14), copperMat);
    sideBack.position.set(0, 0, -0.8);

    const sideFrontL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 12), copperMat);
    sideFrontL.position.set(0, 0.46, 0.8);
    const sideFrontR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 12), copperMat);
    sideFrontR.position.set(0, -0.46, 0.8);

    // Current direction arrows on top & bottom active conductors
    const curArrTop = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0.94, -0.45), 0.9, 0xfef08a, 0.2, 0.12);
    const curArrBot = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -0.94, 0.45), 0.9, 0xfef08a, 0.2, 0.12);

    coilFrame.add(sideTop, sideBot, sideBack, sideFrontL, sideFrontR, curArrTop, curArrBot);

    // Normal vector n perpendicular to coil plane (points along local +X!)
    const normalArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), 1.25, 0x34d399, 0.22, 0.14);

    // Axle & 2 Brass Slip Rings (Vành khuyên)
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 16, 36), brassMat);
    ring1.position.set(0, 0, 1.25);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 16, 36), brassMat);
    ring2.position.set(0, 0, 1.55);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 2.9, 14),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 })
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.4);

    rotorGroup.add(coilFrame, normalArrow, ring1, ring2, shaft);
    group.add(rotorGroup);

    // 3. Stationary Carbon Brushes (Chổi quét) + External Bulb Load
    const brushMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const brush1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.12), brushMat);
    brush1.position.set(0.32, CENTER_Y, 1.05);
    const brush2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.12), brushMat);
    brush2.position.set(-0.32, CENTER_Y, 1.35);

    const bulbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 18), brassMat);
    bulbBase.position.set(0, -0.55, 1.65);
    const bulbGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.2,
      transparent: true,
      opacity: 0.85,
    });
    const bulbGlass = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 24), bulbGlassMat);
    bulbGlass.position.set(0, -0.22, 1.65);

    group.add(brush1, brush2, bulbBase, bulbGlass);
    sceneManager.scene.add(group);

    let angleRad = 0;
    let histTimer = 0;

    function update(state, dt) {
      const gen = state.generator;
      const omega = 2 * Math.PI * gen.freqHz;
      if (state.playing) {
        angleRad = (angleRad + omega * dt * state.timeScale) % (Math.PI * 2);
      }

      // Rotate rotor around Z axis!
      // At angleRad = 0: coil is in YZ plane, normal n is +X || B => Phi = Phi_0 * cos(angleRad)
      rotorGroup.rotation.z = angleRad;
      normalArrow.visible = gen.showNormalVec;

      const sScale = 0.7 + (gen.areaCm2 / 80) * 0.45;
      coilFrame.scale.set(1, sScale, sScale);

      const sM2 = gen.areaCm2 * 1e-4;
      const phi0mWb = gen.turnsN * gen.magB * sM2 * 1e3;
      const E0 = omega * gen.turnsN * gen.magB * sM2;

      const phiInstant = phi0mWb * Math.cos(angleRad);
      const emfInstant = E0 * Math.sin(angleRad); // e(t) = -dPhi/dt = +E0 sin(wt)!

      state.telemetry.genFluxmWb = phiInstant;
      state.telemetry.genEmfV = emfInstant;

      // Flip induced current arrows every half-cycle when sin(angleRad) changes sign!
      const hasI = Math.abs(emfInstant) > E0 * 0.08;
      curArrTop.visible = hasI;
      curArrBot.visible = hasI;
      if (hasI) {
        const sgn = emfInstant >= 0 ? 1 : -1;
        curArrTop.position.z = -0.45 * sgn;
        curArrTop.setDirection(new THREE.Vector3(0, 0, sgn));
        curArrBot.position.z = 0.45 * sgn;
        curArrBot.setDirection(new THREE.Vector3(0, 0, -sgn));
      }

      // Pulse incandescent load bulb brightness by instantaneous power
      const normPower = E0 > 0.01 ? Math.pow(emfInstant / Math.max(0.5, E0), 2) : 0;
      bulbGlassMat.emissiveIntensity = 0.1 + normPower * 1.6;

      if (state.playing) {
        histTimer += dt;
        if (histTimer >= 0.035) {
          histTimer = 0;
          state.telemetry.genHistory.push({
            phiNorm: Math.cos(angleRad),
            emfNorm: Math.sin(angleRad),
          });
          if (state.telemetry.genHistory.length > 150) {
            state.telemetry.genHistory.shift();
          }
        }
      }
    }

    function getLabels(state) {
      const labels = [
        { id: 'gen-n', text: 'Cực Bắc (N)', pos: new THREE.Vector3(-2.15, 1.32, -0.2), cls: 'rose' },
        { id: 'gen-s', text: 'Cực Nam (S)', pos: new THREE.Vector3(2.15, 1.32, -0.2), cls: 'accent' },
        { id: 'gen-rings', text: 'Vành khuyên & Chổi quét', pos: new THREE.Vector3(0, 0.72, 1.45), cls: 'warn' },
      ];
      if (state.generator.showNormalVec) {
        const tipWorld = new THREE.Vector3(1.3, 0, 0)
          .applyAxisAngle(new THREE.Vector3(0, 0, 1), angleRad)
          .add(new THREE.Vector3(0, CENTER_Y, -0.2));
        labels.push({ id: 'gen-norm', text: 'Pháp tuyến n', pos: tipWorld, cls: 'good' });
      }
      return labels;
    }

    return { group, update, getLabels };
  }

  MagnetLab.createGeneratorSim = createGeneratorSim;
})();
