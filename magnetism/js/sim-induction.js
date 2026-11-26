(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  /**
   * Mode 3: 3D Electromagnetic Induction (Faraday's Law & Lenz's Law)
   * Features a draggable/oscillating 3D Bar Magnet, multi-turn Copper Coil, 3D Analog Galvanometer G,
   * and live opposing/supporting Induced Magnetic Field Vector B_c!
   */
  function createInductionSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    const COIL_X = 0.65;
    const AXIS_Y = 0.20;

    // 1. Helical Copper Coil + Translucent Bobbin at x = COIL_X
    const coilGroup = new THREE.Group();
    coilGroup.position.set(COIL_X, AXIS_Y, 0);

    const bobbin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 1.45, 32, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    bobbin.rotation.z = Math.PI / 2;
    coilGroup.add(bobbin);

    const helixPts = [];
    for (let i = 0; i <= 240; i++) {
      const f = i / 240;
      const ang = f * Math.PI * 2 * 16;
      helixPts.push(new THREE.Vector3(-0.70 + f * 1.40, Math.cos(ang) * 0.75, Math.sin(ang) * 0.75));
    }
    const helixCurve = new THREE.CatmullRomCurve3(helixPts);
    const coilMesh = new THREE.Mesh(
      new THREE.TubeGeometry(helixCurve, 240, 0.035, 10, false),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.22 })
    );
    coilGroup.add(coilMesh);

    // Animated Induced Current Beads flowing along the copper turns!
    const BEAD_COUNT = 22;
    const currentBeads = [];
    const beadGeo = new THREE.SphereGeometry(0.058, 10, 10);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < BEAD_COUNT; i++) {
      const bm = new THREE.Mesh(beadGeo, beadMat);
      bm.visible = false;
      coilGroup.add(bm);
      currentBeads.push({ mesh: bm, phase: i / BEAD_COUNT });
    }

    group.add(coilGroup);

    // 2. 3D Center-Zero Analog Galvanometer (Điện kế nhạy G) above/behind coil
    const galvGroup = new THREE.Group();
    galvGroup.position.set(COIL_X, 1.75, -0.55);

    const caseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 1.05, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
    );
    const dialFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 0.82),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    dialFace.position.z = 0.18;

    // Zero center tick + +/- scale arc
    const zeroTick = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.16, 0.01),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    zeroTick.position.set(0, 0.22, 0.185);

    const needlePivot = new THREE.Group();
    needlePivot.position.set(0, -0.26, 0.19);
    const needleBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.58, 0.012),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    needleBar.position.y = 0.28;
    needlePivot.add(needleBar);

    // Directional LEDs (+ green right, - amber left)
    const ledPosMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    const ledNegMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    const ledPos = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 14), ledPosMat);
    ledPos.position.set(0.45, -0.28, 0.20);
    const ledNeg = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 14), ledNegMat);
    ledNeg.position.set(-0.45, -0.28, 0.20);

    galvGroup.add(caseMesh, dialFace, zeroTick, needlePivot, ledPos, ledNeg);
    group.add(galvGroup);

    // Connecting wires from coil to galvanometer
    const wireLineMat = new THREE.LineBasicMaterial({ color: 0xd97706 });
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(COIL_X - 0.65, AXIS_Y + 0.72, 0),
          new THREE.Vector3(COIL_X - 0.45, 1.25, -0.55),
        ]),
        wireLineMat
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(COIL_X + 0.65, AXIS_Y + 0.72, 0),
          new THREE.Vector3(COIL_X + 0.45, 1.25, -0.55),
        ]),
        wireLineMat
      )
    );

    // 3. Draggable / Oscillating 3D Bar Magnet (N - S)
    const magnetGroup = new THREE.Group();
    const northMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.32 });
    const southMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.32 });

    const magRightHalf = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.42), northMat);
    magRightHalf.position.x = 0.425;
    const magLeftHalf = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.42), southMat);
    magLeftHalf.position.x = -0.425;

    // Subtle dipole loops attached to magnet so user sees flux lines cutting the coil!
    const fluxLoopMat = new THREE.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.32 });
    [-1, 1].forEach((s) => {
      const curve = new THREE.EllipseCurve(0, s * 0.62, 1.15, 0.52, 0, Math.PI * 2, false, 0);
      const pts = curve.getPoints(48).map((p) => new THREE.Vector3(p.x, p.y, 0));
      magnetGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), fluxLoopMat));
    });

    const magHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.9, 0.9),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    magHit.userData.dragType = 'barMagnet';
    magRightHalf.userData.dragType = 'barMagnet';
    magLeftHalf.userData.dragType = 'barMagnet';
    sceneManager.registerHandle(magHit);

    magnetGroup.add(magRightHalf, magLeftHalf, magHit);
    magnetGroup.position.set(-2.0, AXIS_Y, 0);
    group.add(magnetGroup);

    // 4. Lenz's Law Vector Arrows inside Coil: B_0 (External, Cyan) vs B_c (Induced, Emerald/Rose)
    const vecB0 = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(COIL_X, AXIS_Y + 0.12, 0), 1.0, 0x38bdf8, 0.22, 0.13);
    const vecBc = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(COIL_X, AXIS_Y - 0.12, 0), 1.0, 0x34d399, 0.24, 0.15);
    group.add(vecB0, vecBc);

    sceneManager.scene.add(group);

    let prevMagnetX = MagnetLab.state.induction.magnetX;
    let beadPhase = 0;
    let histTimer = 0;
    let smoothedVel = 0;

    function computeFluxAtX(ind, mx) {
      // Pole sign: when !flipMagnet, North (+X) faces right toward coil => B0 inside coil points +X (+1)
      const poleSign = ind.flipMagnet ? -1 : 1;
      const dx = (mx - COIL_X) / 1.05;
      const profile = 1.0 / Math.pow(1 + dx * dx, 1.5);
      const sM2 = ind.areaCm2 * 1e-4;
      return poleSign * ind.turnsN * ind.magnetStrengthB0 * sM2 * profile; // Weber (Wb)
    }

    function update(state, dt) {
      const ind = state.induction;
      const effDt = Math.max(0.001, dt * (state.playing ? state.timeScale : 0));

      // Flip magnet visual poles
      magRightHalf.material = ind.flipMagnet ? southMat : northMat;
      magLeftHalf.material = ind.flipMagnet ? northMat : southMat;

      // Scale coil radius visually by sqrt(areaCm2)
      const radScale = Math.sqrt(ind.areaCm2 / 25);
      coilGroup.scale.set(1, radScale, radScale);

      if (ind.autoMove && state.playing) {
        // Oscillate magnet smoothly from x = -2.35 into coil center x = +0.55 and back!
        const omega = ind.moveSpeed * 1.35;
        ind.magnetX = -0.90 + 1.45 * Math.sin(state.simTime * omega);
      }

      magnetGroup.position.set(ind.magnetX, AXIS_Y, 0);

      // Compute velocity & exact Faraday EMF e_c = -dPhi/dt
      const rawVel = dt > 1e-4 ? (ind.magnetX - prevMagnetX) / dt : 0;
      prevMagnetX = ind.magnetX;
      smoothedVel += (rawVel - smoothedVel) * Math.min(1, dt * 14);

      const fluxNow = computeFluxAtX(ind, ind.magnetX);
      const epsX = 0.005;
      const dPhidX = (computeFluxAtX(ind, ind.magnetX + epsX) - computeFluxAtX(ind, ind.magnetX - epsX)) / (2 * epsX);
      const emfV = -dPhidX * smoothedVel * 3.5; // Scaled realistic push speed (m/s)

      state.telemetry.inductionFluxWb = fluxNow;
      state.telemetry.inductionEmfV = emfV;
      state.telemetry.inductionVel = smoothedVel;

      // Deflect Galvanometer needle & glow LEDs
      const needleAngle = Math.max(-0.85, Math.min(0.85, -emfV * 0.32));
      needlePivot.rotation.z = needleAngle;
      ledPosMat.color.setHex(emfV > 0.08 ? 0x34d399 : 0x1e293b);
      ledNegMat.color.setHex(emfV < -0.08 ? 0xfbbf24 : 0x1e293b);

      // Animate Induced Current Beads around coil turns
      const hasCurrent = Math.abs(emfV) > 0.04;
      beadPhase = (beadPhase + dt * emfV * 0.35 + 10) % 1.0;
      for (const b of currentBeads) {
        b.mesh.visible = hasCurrent;
        if (hasCurrent) {
          const u = (b.phase + beadPhase) % 1.0;
          b.mesh.position.copy(helixCurve.getPointAt(u));
        }
      }

      // Lenz's Law Vectors B_0 vs B_c
      const b0DirX = ind.flipMagnet ? -1 : 1;
      vecB0.visible = ind.showLenzVectors;
      if (vecB0.visible) {
        const b0Len = Math.max(0.3, Math.min(1.35, Math.abs(fluxNow) * 8.5));
        vecB0.position.x = COIL_X - b0DirX * b0Len * 0.4;
        vecB0.setDirection(new THREE.Vector3(b0DirX, 0, 0));
        vecB0.setLength(b0Len, 0.20, 0.11);
      }

      // Induced B_c opposes dPhi/dt! Notice sign(dPhi/dt) = -sign(emfV)!
      // Wait: if Phi_x = + (B0 points +X) and dPhi_x/dt > 0 (approaching), then B_c must point -X!
      // Check: dPhi/dt > 0 => emfV = -dPhi/dt < 0 => sign(emfV) is -1 => bcDirX = sign(emfV) = -1!!
      // Let's verify all 4 cases!!
      // 1. N faces coil (B0 = +X), approaching => Phi_x > 0 increasing => dPhi_x/dt > 0 => B_c opposes increase => B_c = -X! (emfV < 0 => sign = -1 => -X! ✓)
      // 2. N faces coil (B0 = +X), receding   => Phi_x > 0 decreasing => dPhi_x/dt < 0 => B_c supports B0     => B_c = +X! (emfV > 0 => sign = +1 => +X! ✓)
      // 3. S faces coil (B0 = -X), approaching => Phi_x < 0 becoming more negative => dPhi_x/dt < 0 => B_c opposes (-X increase) => B_c = +X! (emfV > 0 => +X! ✓)
      // 4. S faces coil (B0 = -X), receding   => Phi_x < 0 becoming less negative => dPhi_x/dt > 0 => B_c supports (-X) => B_c = -X! (emfV < 0 => -X! ✓)
      // Mathematical beauty: B_c_x ALWAYS has the exact sign of (-dPhi_x/dt) = sign(emfV)!!
      vecBc.visible = ind.showLenzVectors && Math.abs(emfV) > 0.05;
      if (vecBc.visible) {
        const bcDirX = emfV >= 0 ? 1 : -1;
        const bcLen = Math.min(1.45, 0.35 + Math.abs(emfV) * 0.42);
        vecBc.position.x = COIL_X - bcDirX * bcLen * 0.4;
        vecBc.setDirection(new THREE.Vector3(bcDirX, 0, 0));
        vecBc.setLength(bcLen, 0.22, 0.14);
      }

      if (state.playing || Math.abs(smoothedVel) > 0.01) {
        histTimer += dt;
        if (histTimer >= 0.04) {
          histTimer = 0;
          state.telemetry.inductionHistory.push({
            phimWb: fluxNow * 1e3,
            emfV,
          });
          if (state.telemetry.inductionHistory.length > 140) {
            state.telemetry.inductionHistory.shift();
          }
        }
      }
    }

    function getLabels(state) {
      const ind = state.induction;
      const rightPoleTxt = ind.flipMagnet ? 'S' : 'N';
      const leftPoleTxt = ind.flipMagnet ? 'N' : 'S';
      const labels = [
        { id: 'ind-mag-r', text: `Cực ${rightPoleTxt}`, pos: new THREE.Vector3(ind.magnetX + 0.45, AXIS_Y + 0.36, 0), cls: ind.flipMagnet ? 'accent' : 'rose' },
        { id: 'ind-mag-l', text: `Cực ${leftPoleTxt}`, pos: new THREE.Vector3(ind.magnetX - 0.45, AXIS_Y + 0.36, 0), cls: ind.flipMagnet ? 'rose' : 'accent' },
        { id: 'ind-galv', text: `Điện kế G (e_c = ${state.telemetry.inductionEmfV.toFixed(2)} V)`, pos: new THREE.Vector3(COIL_X, 2.42, -0.55), cls: 'warn' },
      ];
      if (ind.showLenzVectors) {
        labels.push({ id: 'ind-b0', text: 'Từ trường nam châm B₀', pos: new THREE.Vector3(COIL_X, AXIS_Y + 0.95, 0), cls: 'accent' });
        if (vecBc.visible) {
          labels.push({ id: 'ind-bc', text: 'Từ trường cảm ứng B_c (Lenz)', pos: new THREE.Vector3(COIL_X, AXIS_Y - 0.95, 0), cls: 'good' });
        }
      }
      return labels;
    }

    return { group, update, getLabels };
  }

  MagnetLab.createInductionSim = createInductionSim;
})();
