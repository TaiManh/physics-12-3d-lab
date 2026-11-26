(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  /**
   * Mode 5: 3D Electromagnetic Wave & Dipole Antenna + Malus Wire-Grid Polarizer
   * Wave propagates along +X from Half-Wave Dipole Emitter (x = -2.85) to +2.95.
   * Electric field E oscillates in YZ plane (Cyan); Magnetic field B = (1/v)(x_hat x E) (Amber) is strictly 90 deg perpendicular & IN PHASE!
   */
  function createEMWaveSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    const X_START = -2.80;
    const X_END = 2.90;
    const SPAN_X = X_END - X_START;
    const CURVE_SAMPLES = 220;
    const NUM_VECTORS = 46;
    const E_SCALE = 0.72; // 1.0 V/m -> 0.72 world units

    // 1. Propagation Axis (+X) + Transverse Reference Planes & Subtle Space Grid
    const axisGroup = new THREE.Group();
    const xAxisMat = new THREE.LineBasicMaterial({ color: 0x94a3b8 });
    const xAxisLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(X_START - 0.1, 0, 0),
        new THREE.Vector3(X_END + 0.25, 0, 0),
      ]),
      xAxisMat
    );

    const xArrowCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.14, 16),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    xArrowCone.rotation.z = -Math.PI / 2;
    xArrowCone.position.set(X_END + 0.28, 0, 0);

    const floorGrid = new THREE.GridHelper(6.6, 18, 0x1e293b, 0x0d1626);
    floorGrid.position.set(0.05, -1.05, 0);

    axisGroup.add(xAxisLine, xArrowCone, floorGrid);
    group.add(axisGroup);

    // 2. 3D Half-Wave Dipole Emitter Antenna at x = -2.85
    const antennaGroup = new THREE.Group();
    antennaGroup.position.set(X_START - 0.05, 0, 0);

    const rodGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.62, 16);
    const upperRodMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
      metalness: 0.6,
      roughness: 0.25,
    });
    const lowerRodMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 0.4,
      metalness: 0.6,
      roughness: 0.25,
    });

    const upperRod = new THREE.Mesh(rodGeo, upperRodMat);
    upperRod.position.y = 0.35;
    const lowerRod = new THREE.Mesh(rodGeo, lowerRodMat);
    lowerRod.position.y = -0.35;

    const feedBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.10, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
    );

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.72, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 })
    );
    mast.position.set(-0.08, -0.68, 0);

    antennaGroup.add(upperRod, lowerRod, feedBox, mast);
    group.add(antennaGroup);

    // 3. Translucent Dielectric Block (when n > 1.00)
    const mediumMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.11,
      roughness: 0.15,
      depthWrite: false,
    });
    const mediumBox = new THREE.Mesh(new THREE.BoxGeometry(SPAN_X, 1.75, 1.75), mediumMat);
    mediumBox.position.set((X_START + X_END) * 0.5, 0, 0);
    const mediumEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(SPAN_X, 1.75, 1.75)),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32 })
    );
    mediumEdges.position.copy(mediumBox.position);
    group.add(mediumBox, mediumEdges);

    // 4. 3D Wire-Grid Polarizer / Malus Analyzer Disk at x = WaveLab.POLARIZER_X (0.40 m)
    const polarizerGroup = new THREE.Group();
    polarizerGroup.position.set(WaveLab.POLARIZER_X, 0, 0);

    const rimMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.032, 16, 48),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.25 })
    );
    rimMesh.rotation.y = Math.PI / 2;

    const glassDisk = new THREE.Mesh(
      new THREE.CircleGeometry(0.90, 48),
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    glassDisk.rotation.y = Math.PI / 2;

    // Rotating group showing the optical transmission axis (green double arrow) + fine wire slits
    const polarizerRotor = new THREE.Group();
    const axisArrowMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const axisBar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.72, 0.018), axisArrowMat);
    polarizerRotor.add(axisBar);

    const wireMat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.55 });
    for (let w = -0.75; w <= 0.751; w += 0.15) {
      if (Math.abs(w) < 0.02) continue;
      const halfLen = Math.sqrt(Math.max(0, 0.88 * 0.88 - w * w));
      const wg = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -halfLen, w),
        new THREE.Vector3(0, halfLen, w),
      ]);
      polarizerRotor.add(new THREE.Line(wg, wireMat));
    }

    polarizerGroup.add(rimMesh, glassDisk, polarizerRotor);
    group.add(polarizerGroup);

    // 5. E-Field (Cyan) & B-Field (Amber) Continuous 3D Wavefront Curves + Vector Arrows + Translucent Ribbons
    function buildFieldRibbon(curveColor, ribbonColor) {
      const curvePts = [];
      for (let i = 0; i <= CURVE_SAMPLES; i++) curvePts.push(new THREE.Vector3());
      const curveGeo = new THREE.BufferGeometry().setFromPoints(curvePts);
      const curveLine = new THREE.Line(
        curveGeo,
        new THREE.LineBasicMaterial({ color: curveColor, linewidth: 2 })
      );

      const ribPos = new Float32Array((CURVE_SAMPLES + 1) * 2 * 3);
      const ribIdx = [];
      for (let i = 0; i < CURVE_SAMPLES; i++) {
        const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
        ribIdx.push(a, b, c, b, d, c);
      }
      const ribGeo = new THREE.BufferGeometry();
      ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3));
      ribGeo.setIndex(ribIdx);
      const ribMesh = new THREE.Mesh(
        ribGeo,
        new THREE.MeshBasicMaterial({
          color: ribbonColor,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );

      return { curveLine, curveGeo, ribMesh, ribGeo };
    }

    const eFieldVis = buildFieldRibbon(0x38bdf8, 0x0ea5e9);
    const bFieldVis = buildFieldRibbon(0xfbbf24, 0xf59e0b);
    group.add(eFieldVis.curveLine, eFieldVis.ribMesh, bFieldVis.curveLine, bFieldVis.ribMesh);

    // Instanced or Lightweight Shaft+Cone Vector Arrows for E and B along X
    function buildVectorPool(count, hexColor) {
      const container = new THREE.Group();
      const shaftGeo = new THREE.CylinderGeometry(0.008, 0.008, 1.0, 8);
      shaftGeo.translate(0, 0.5, 0);
      const coneGeo = new THREE.ConeGeometry(0.026, 0.075, 10);
      coneGeo.translate(0, -0.035, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: hexColor,
        emissive: hexColor,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });

      const items = [];
      for (let i = 0; i < count; i++) {
        const arrow = new THREE.Group();
        const shaft = new THREE.Mesh(shaftGeo, mat);
        const tip = new THREE.Mesh(coneGeo, mat);
        arrow.add(shaft, tip);
        container.add(arrow);
        items.push({ arrow, shaft, tip });
      }
      return { container, items };
    }

    const eArrows = buildVectorPool(NUM_VECTORS, 0x38bdf8);
    const bArrows = buildVectorPool(NUM_VECTORS, 0xfbbf24);
    group.add(eArrows.container, bArrows.container);

    // 6. Poynting Energy Flux Pulses S = (1/mu0)(E x B) traveling along +X
    const NUM_POYNTING = 18;
    const poyntingSpheres = [];
    const poyntingGeo = new THREE.SphereGeometry(0.026, 12, 12);
    const poyntingMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 });
    const poyntingGroup = new THREE.Group();
    for (let i = 0; i < NUM_POYNTING; i++) {
      const m = new THREE.Mesh(poyntingGeo, poyntingMat.clone());
      poyntingGroup.add(m);
      poyntingSpheres.push(m);
    }
    group.add(poyntingGroup);

    // 7. Interactive 3D Field Probe M (showing live orthogonal triad E_M, B_M, k_M!)
    const probeGroup = new THREE.Group();
    const probeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.010, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.42 })
    );
    probeRing.rotation.y = Math.PI / 2;

    const probeHub = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 18, 18),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.7 })
    );

    const probeHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    probeHit.userData.dragType = 'emProbe';
    probeHub.userData.dragType = 'emProbe';
    sceneManager.registerHandle(probeHit);

    // Highlighted thick E_M and B_M vectors right inside Probe M plane
    const probeEVec = buildVectorPool(1, 0x7dd3fc);
    const probeBVec = buildVectorPool(1, 0xfde047);

    probeGroup.add(probeRing, probeHub, probeHit, probeEVec.container, probeBVec.container);
    group.add(probeGroup);

    sceneManager.scene.add(group);

    const upVec = new THREE.Vector3(0, 1, 0);
    const tmpDir = new THREE.Vector3();

    function orientArrow(item, x, vy, vz, minThreshold = 0.025) {
      const len = Math.hypot(vy, vz);
      if (len < minThreshold) {
        item.arrow.visible = false;
        return;
      }
      item.arrow.visible = true;
      item.arrow.position.set(x, 0, 0);
      tmpDir.set(0, vy / len, vz / len);
      item.arrow.quaternion.setFromUnitVectors(upVec, tmpDir);
      const shaftLen = Math.max(0.01, len - 0.06);
      item.shaft.scale.set(1, shaftLen, 1);
      item.tip.position.set(0, len, 0);
    }

    function update(state) {
      const em = state.emwave;
      const t = state.simTime;

      // Animate Dipole Antenna charge glow
      const srcField = WaveLab.computeEMFieldAt(em, X_START, t);
      const oscNorm = srcField.Ey / Math.max(0.2, em.ampE);
      upperRodMat.emissiveIntensity = 0.25 + Math.max(0, oscNorm) * 0.85;
      lowerRodMat.emissiveIntensity = 0.25 + Math.max(0, -oscNorm) * 0.85;

      // Dielectric Medium Block
      const showMed = em.mediumN > 1.005 || em.attenuation;
      mediumBox.visible = showMed;
      mediumEdges.visible = showMed;

      // Polarizer Disk
      polarizerGroup.visible = em.useAnalyzer;
      if (em.useAnalyzer) {
        // Rotate around +X axis so angle=0 is +Y and angle=90 is +Z
        polarizerRotor.rotation.x = (em.analyzerAngle * Math.PI) / 180;
      }

      // Update continuous E and B curves + ribbons
      eFieldVis.curveLine.visible = em.showE;
      eFieldVis.ribMesh.visible = em.showE;
      bFieldVis.curveLine.visible = em.showB;
      bFieldVis.ribMesh.visible = em.showB;

      const eCurveAttr = eFieldVis.curveGeo.attributes.position;
      const eRibArr = eFieldVis.ribGeo.attributes.position.array;
      const bCurveAttr = bFieldVis.curveGeo.attributes.position;
      const bRibArr = bFieldVis.ribGeo.attributes.position.array;

      for (let i = 0; i <= CURVE_SAMPLES; i++) {
        const x = X_START + (SPAN_X * i) / CURVE_SAMPLES;
        const f = WaveLab.computeEMFieldAt(em, x, t);

        const ey = f.Ey * E_SCALE;
        const ez = f.Ez * E_SCALE;
        const by = f.By * E_SCALE;
        const bz = f.Bz * E_SCALE;

        eCurveAttr.setXYZ(i, x, ey, ez);
        const rIdx = i * 6;
        eRibArr[rIdx] = x;     eRibArr[rIdx + 1] = 0;  eRibArr[rIdx + 2] = 0;
        eRibArr[rIdx + 3] = x; eRibArr[rIdx + 4] = ey; eRibArr[rIdx + 5] = ez;

        bCurveAttr.setXYZ(i, x, by, bz);
        bRibArr[rIdx] = x;     bRibArr[rIdx + 1] = 0;  bRibArr[rIdx + 2] = 0;
        bRibArr[rIdx + 3] = x; bRibArr[rIdx + 4] = by; bRibArr[rIdx + 5] = bz;
      }

      if (em.showE) {
        eCurveAttr.needsUpdate = true;
        eFieldVis.ribGeo.attributes.position.needsUpdate = true;
      }
      if (em.showB) {
        bCurveAttr.needsUpdate = true;
        bFieldVis.ribGeo.attributes.position.needsUpdate = true;
      }

      // Update E and B discrete 3D vector arrows
      eArrows.container.visible = em.showE;
      bArrows.container.visible = em.showB;
      for (let i = 0; i < NUM_VECTORS; i++) {
        const x = X_START + 0.1 + ((SPAN_X - 0.2) * i) / (NUM_VECTORS - 1);
        const f = WaveLab.computeEMFieldAt(em, x, t);
        if (em.showE) orientArrow(eArrows.items[i], x, f.Ey * E_SCALE, f.Ez * E_SCALE);
        if (em.showB) orientArrow(bArrows.items[i], x, f.By * E_SCALE, f.Bz * E_SCALE);
      }

      // Update Poynting Energy Flux Pulses traveling at phase speed v = lambdaEff * freqVisual
      poyntingGroup.visible = em.showPoynting;
      if (em.showPoynting) {
        const lambdaEff = em.lambdaVisual / Math.max(1.0, em.mediumN);
        const phaseSpeed = lambdaEff * em.freqVisual;
        for (let i = 0; i < NUM_POYNTING; i++) {
          const offset = ((i / NUM_POYNTING) * SPAN_X + t * phaseSpeed) % SPAN_X;
          const px = X_START + offset;
          const f = WaveLab.computeEMFieldAt(em, px, t);
          const sScale = Math.min(1.6, 0.35 + Math.sqrt(f.poyntingMag) * 1.1);
          const mesh = poyntingSpheres[i];
          mesh.visible = f.poyntingMag > 0.008;
          mesh.position.set(px, 0, 0);
          mesh.scale.setScalar(sScale);
        }
      }

      // Update Probe M
      probeGroup.visible = state.showProbe;
      if (state.showProbe) {
        probeGroup.position.set(em.probeX, 0, 0);
        const fM = WaveLab.computeEMFieldAt(em, em.probeX, t);
        orientArrow(probeEVec.items[0], 0, fM.Ey * E_SCALE, fM.Ez * E_SCALE, 0.01);
        orientArrow(probeBVec.items[0], 0, fM.By * E_SCALE, fM.Bz * E_SCALE, 0.01);
        probeEVec.items[0].shaft.scale.x = 1.8;
        probeEVec.items[0].shaft.scale.z = 1.8;
        probeBVec.items[0].shaft.scale.x = 1.8;
        probeBVec.items[0].shaft.scale.z = 1.8;
      }
    }

    function getLabels(state) {
      const em = state.emwave;
      const labels = [
        {
          id: 'em-antenna',
          text: 'Anten lưỡng cực phát',
          pos: new THREE.Vector3(X_START - 0.05, 0.78, 0),
          cls: 'source',
        },
        {
          id: 'em-dir',
          text: 'Hướng truyền v (Ox)',
          pos: new THREE.Vector3(X_END + 0.15, 0.16, 0),
          cls: '',
        },
      ];

      if (em.useAnalyzer) {
        labels.push({
          id: 'em-polarizer',
          text: `Kính phân cực (θ = ${em.analyzerAngle}°)`,
          pos: new THREE.Vector3(WaveLab.POLARIZER_X, 1.02, 0),
          cls: 'source',
        });
      }

      if (state.showProbe) {
        labels.push({
          id: 'em-probe',
          text: `Mặt phẳng dò M (x = ${em.probeX >= 0 ? '+' : ''}${em.probeX.toFixed(2)} m)`,
          pos: new THREE.Vector3(em.probeX, 0.96, 0),
          cls: 'probe',
        });
      }

      return labels;
    }

    return { group, update, getLabels };
  }

  WaveLab.createEMWaveSim = createEMWaveSim;
})();
