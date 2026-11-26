(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  /**
   * Mode 4: 3D Standing Waves on an Elastic String & Tuning Fork (Melde's Experiment)
   * World scale: 1 Three.js unit = 1 meter.
   * String spans horizontally from x = -L/2 (Tuning Fork prong A) to x = +L/2 (Pulley / Sliding Ring B) at y = 0.28.
   */
  function createStandingSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    const STRING_Y = 0.28;
    const SAMPLES = 240;

    // 1. Laboratory Optical/Mechanical Bench & Metric Scale
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.55,
      roughness: 0.38,
    });
    const benchBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.10, 0.36), benchMat);
    benchBeam.position.set(0, -0.32, 0);
    group.add(benchBeam);

    const floorGrid = new THREE.GridHelper(4.4, 16, 0x1e293b, 0x0f172a);
    floorGrid.position.set(0, -0.38, 0);
    group.add(floorGrid);

    // 2. 3D Tuning Fork (Âm thoa) on Wooden Acoustic Resonance Box at left end A
    const forkAssembly = new THREE.Group();

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.55,
      metalness: 0.08,
    });
    const soundBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.20), woodMat);
    soundBox.position.set(-0.20, -0.18, 0);

    // Dark acoustic cavity opening facing right
    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.13, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x090d16 })
    );
    cavity.position.set(-0.04, -0.18, 0);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.16,
    });

    // Tuning fork stem + U-base + 2 horizontal prongs (so upper prong vibrates vertically along Y!)
    const forkStem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.26, 16), steelMat);
    forkStem.position.set(-0.22, 0.04, 0);

    // Rotate U-fork sideways so its two tines point toward +X and vibrate up/down (transverse string excitation)
    const uBase = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.028), steelMat);
    uBase.position.set(-0.22, STRING_Y - 0.055, 0);

    // Upper prong (attached to string at x = 0 local) and lower prong (counter-oscillating!)
    const prongGeo = new THREE.BoxGeometry(0.22, 0.022, 0.026);
    prongGeo.translate(0.11, 0, 0); // Pivot at base x = -0.22
    const upperProng = new THREE.Mesh(prongGeo, steelMat);
    upperProng.position.set(-0.22, STRING_Y, 0);

    const lowerProng = new THREE.Mesh(prongGeo, steelMat);
    lowerProng.position.set(-0.22, STRING_Y - 0.11, 0);

    const clampRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.02, 0.006, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5 })
    );
    clampRing.position.set(0, STRING_Y, 0);

    forkAssembly.add(soundBox, cavity, forkStem, uBase, upperProng, lowerProng, clampRing);
    group.add(forkAssembly);

    // 3. Right Boundary Assembly B:
    //    (a) Fixed End: Pulley + vertical taut cord + hanging brass weight (F)
    const fixedEndGroup = new THREE.Group();
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.08), benchMat);
    pillar.position.set(0.06, -0.02, 0);

    const pulleyWheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.026, 28),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.75, roughness: 0.25 })
    );
    pulleyWheel.rotation.x = Math.PI / 2;
    pulleyWheel.position.set(0.065, STRING_Y - 0.065, 0);

    const verticalCord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.42, 8),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    verticalCord.position.set(0.13, STRING_Y - 0.27, 0);

    const weightMass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.062, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.7, roughness: 0.28 })
    );
    weightMass.position.set(0.13, STRING_Y - 0.50, 0);

    fixedEndGroup.add(pillar, pulleyWheel, verticalCord, weightMass);
    group.add(fixedEndGroup);

    //    (b) Free End: Frictionless Vertical Rod + Golden Sliding Ring
    const freeEndGroup = new THREE.Group();
    const guideRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.82, 16),
      steelMat
    );
    guideRod.position.set(0, STRING_Y - 0.12, 0);

    const freeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.008, 14, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        metalness: 0.8,
        roughness: 0.2,
      })
    );
    freeRing.rotation.y = Math.PI / 2;
    freeRing.position.set(0, STRING_Y, 0);

    freeEndGroup.add(guideRod, freeRing);
    group.add(freeEndGroup);

    // 4. Vibrating Elastic String (3D Multi-Segment Tube / Thick Glowing Curve)
    // Build a smooth cylinder-ribbon mesh along SAMPLES+1 points so the string has real 3D thickness & shading!
    const RADIAL_SEGS = 8;
    const stringVertCount = (SAMPLES + 1) * RADIAL_SEGS;
    const stringPositions = new Float32Array(stringVertCount * 3);
    const stringNormals = new Float32Array(stringVertCount * 3);
    const stringIndices = [];

    for (let i = 0; i < SAMPLES; i++) {
      for (let r = 0; r < RADIAL_SEGS; r++) {
        const rNext = (r + 1) % RADIAL_SEGS;
        const a = i * RADIAL_SEGS + r;
        const b = (i + 1) * RADIAL_SEGS + r;
        const c = (i + 1) * RADIAL_SEGS + rNext;
        const d = i * RADIAL_SEGS + rNext;
        stringIndices.push(a, b, d, b, c, d);
      }
    }

    const stringGeo = new THREE.BufferGeometry();
    stringGeo.setAttribute('position', new THREE.BufferAttribute(stringPositions, 3));
    stringGeo.setAttribute('normal', new THREE.BufferAttribute(stringNormals, 3));
    stringGeo.setIndex(stringIndices);

    const stringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.2,
    });
    const stringMesh = new THREE.Mesh(stringGeo, stringMat);
    group.add(stringMesh);

    // Equilibrium dashed axis line
    const eqGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1, STRING_Y, 0),
      new THREE.Vector3(1, STRING_Y, 0),
    ]);
    const eqLine = new THREE.Line(
      eqGeo,
      new THREE.LineDashedMaterial({ color: 0x475569, dashSize: 0.06, gapSize: 0.04 })
    );
    group.add(eqLine);

    // 5. Standing-Wave Upper & Lower Envelope Curves + Translucent Loop Spindle Ribbon
    function createCurveLine(color, dashed = false) {
      const pts = [];
      for (let i = 0; i <= SAMPLES; i++) pts.push(new THREE.Vector3());
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = dashed
        ? new THREE.LineDashedMaterial({ color, dashSize: 0.045, gapSize: 0.03, transparent: true, opacity: 0.85 })
        : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
      return new THREE.Line(geo, mat);
    }

    const envUpperLine = createCurveLine(0xa78bfa, true);
    const envLowerLine = createCurveLine(0xa78bfa, true);

    // Translucent ribbon filling between +Envelope and -Envelope so loops ("bó sóng") look sculptural in 3D!
    const ribbonPos = new Float32Array((SAMPLES + 1) * 2 * 3);
    const ribbonIndices = [];
    for (let i = 0; i < SAMPLES; i++) {
      const i0 = i * 2, i1 = i * 2 + 1, i2 = (i + 1) * 2, i3 = (i + 1) * 2 + 1;
      ribbonIndices.push(i0, i1, i2, i1, i3, i2);
    }
    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPos, 3));
    ribbonGeo.setIndex(ribbonIndices);
    const ribbonMesh = new THREE.Mesh(
      ribbonGeo,
      new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    group.add(envUpperLine, envLowerLine, ribbonMesh);

    // Traveling Incident (+x) & Reflected (-x) component lines
    const incWaveLine = createCurveLine(0x22d3ee, false);
    const refWaveLine = createCurveLine(0xfbbf24, false);
    // Offset slightly in Z so they don't z-fight with main string
    incWaveLine.position.z = 0.035;
    refWaveLine.position.z = -0.035;
    group.add(incWaveLine, refWaveLine);

    // 6. Pool of Node (Rose) and Antinode (Emerald) 3D Markers
    const MAX_MARKERS = 24;
    const nodeSpheres = [];
    const antinodeRings = [];
    const nodeGeo = new THREE.SphereGeometry(0.022, 16, 16);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 0.65,
    });
    const antiGeo = new THREE.RingGeometry(0.022, 0.034, 24);
    const antiMat = new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide });

    for (let i = 0; i < MAX_MARKERS; i++) {
      const ns = new THREE.Mesh(nodeGeo, nodeMat);
      ns.visible = false;
      group.add(ns);
      nodeSpheres.push(ns);

      const ar = new THREE.Mesh(antiGeo, antiMat);
      ar.visible = false;
      group.add(ar);
      antinodeRings.push(ar);
    }

    // 7. Interactive 3D String Probe M (draggable along string X)
    const probeGroup = new THREE.Group();
    const probeSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 20, 20),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x059669,
        emissiveIntensity: 0.7,
      })
    );
    const probeStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.60, 8),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.5 })
    );
    probeStem.position.y = -0.30;

    const probeHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    probeHit.userData.dragType = 'standingProbe';
    probeSphere.userData.dragType = 'standingProbe';
    sceneManager.registerHandle(probeHit);

    probeGroup.add(probeSphere, probeStem, probeHit);
    group.add(probeGroup);

    sceneManager.scene.add(group);

    // Cached node/antinode positions for crisp HTML labels
    let activeFeatureLabels = [];

    function update(state) {
      const st = state.standing;
      const L = st.length;
      const leftX = -L * 0.5;
      const rightX = L * 0.5;

      // Clamp probeX inside [0, L]
      st.probeX = Math.max(0, Math.min(L, st.probeX));

      // Visual vertical scale: convert mm string displacement -> meters (0.0095 m per mm => ~26cm peak loops)
      const yScale = 0.0095;
      // Slow visual oscillation smoothly at high Hz so human eye sees crisp standing loops on 60Hz display
      const visualRate = Math.min(st.freq, 2.2 + st.freq * 0.065);
      const tVisual = (state.simTime * visualRate) / Math.max(0.5, st.freq);

      // Update bench width & boundaries
      benchBeam.scale.x = Math.max(1.0, (L + 0.9) / 3.4);
      forkAssembly.position.x = leftX;

      fixedEndGroup.visible = st.boundary === 'fixed';
      freeEndGroup.visible = st.boundary === 'free';
      fixedEndGroup.position.x = rightX;
      freeEndGroup.position.x = rightX;

      // Scale brass hanging weight according to tension F
      const wScale = 0.75 + (st.tension / 16.0) * 0.65;
      weightMass.scale.set(wScale, wScale, wScale);

      // Equilibrium line
      const eqAttr = eqLine.geometry.attributes.position;
      eqAttr.setXYZ(0, leftX, STRING_Y, 0);
      eqAttr.setXYZ(1, rightX, STRING_Y, 0);
      eqAttr.needsUpdate = true;
      eqLine.computeLineDistances();

      // Animate Tuning Fork prongs at x = 0
      const pt0 = WaveLab.computeStandingStringPoint(st, 0, tVisual);
      const forkTipY = pt0.uTotalMm * yScale;
      upperProng.rotation.z = Math.atan2(forkTipY, 0.22);
      lowerProng.rotation.z = -Math.atan2(forkTipY, 0.22);
      clampRing.position.y = STRING_Y + forkTipY;

      // Update 3D Tube String + Envelopes + Traveling Waves
      const posArr = stringGeo.attributes.position.array;
      const normArr = stringGeo.attributes.normal.array;
      const envUpAttr = envUpperLine.geometry.attributes.position;
      const envLoAttr = envLowerLine.geometry.attributes.position;
      const ribArr = ribbonGeo.attributes.position.array;
      const incAttr = incWaveLine.geometry.attributes.position;
      const refAttr = refWaveLine.geometry.attributes.position;

      const tubeRadius = 0.0085 + (st.density / 8.0) * 0.004;

      for (let i = 0; i <= SAMPLES; i++) {
        const frac = i / SAMPLES;
        const xLocal = frac * L;
        const wx = leftX + xLocal;

        const pt = WaveLab.computeStandingStringPoint(st, xLocal, tVisual);
        const wy = STRING_Y + pt.uTotalMm * yScale;
        const envH = pt.envelopeMm * yScale;

        for (let r = 0; r < RADIAL_SEGS; r++) {
          const ang = (r / RADIAL_SEGS) * Math.PI * 2;
          const ny = Math.cos(ang);
          const nz = Math.sin(ang);
          const vIdx = (i * RADIAL_SEGS + r) * 3;

          posArr[vIdx] = wx;
          posArr[vIdx + 1] = wy + ny * tubeRadius;
          posArr[vIdx + 2] = nz * tubeRadius;

          normArr[vIdx] = 0;
          normArr[vIdx + 1] = ny;
          normArr[vIdx + 2] = nz;
        }

        envUpAttr.setXYZ(i, wx, STRING_Y + envH, 0);
        envLoAttr.setXYZ(i, wx, STRING_Y - envH, 0);

        const rIdx = i * 6;
        ribArr[rIdx] = wx;     ribArr[rIdx + 1] = STRING_Y + envH; ribArr[rIdx + 2] = 0;
        ribArr[rIdx + 3] = wx; ribArr[rIdx + 4] = STRING_Y - envH; ribArr[rIdx + 5] = 0;

        if (st.showTraveling) {
          incAttr.setXYZ(i, wx, STRING_Y + pt.uIncMm * yScale, 0);
          refAttr.setXYZ(i, wx, STRING_Y + pt.uRefMm * yScale, 0);
        }

        if (i === SAMPLES && st.boundary === 'free') {
          freeRing.position.y = wy;
        }
      }

      stringGeo.attributes.position.needsUpdate = true;
      stringGeo.attributes.normal.needsUpdate = true;

      envUpperLine.visible = st.showEnvelope;
      envLowerLine.visible = st.showEnvelope;
      ribbonMesh.visible = st.showEnvelope;
      if (st.showEnvelope) {
        envUpAttr.needsUpdate = true;
        envLoAttr.needsUpdate = true;
        envUpperLine.computeLineDistances();
        envLowerLine.computeLineDistances();
        ribbonGeo.attributes.position.needsUpdate = true;
      }

      incWaveLine.visible = st.showTraveling;
      refWaveLine.visible = st.showTraveling;
      if (st.showTraveling) {
        incAttr.needsUpdate = true;
        refAttr.needsUpdate = true;
      }

      // Update Node (N) and Antinode (B) 3D Markers measured from Right Boundary B!
      // Nodes occur at dR = m*(lambda/2) for fixed end, or dR = (m + 0.5)*(lambda/2) for free end!
      nodeSpheres.forEach((m) => (m.visible = false));
      antinodeRings.forEach((m) => (m.visible = false));
      activeFeatureLabels = [];

      if (st.showEnvelope) {
        const halfLam = pt0.lambda * 0.5;
        let nIdx = 0, aIdx = 0;

        for (let m = 0; m < MAX_MARKERS; m++) {
          const nodeDR = st.boundary === 'fixed' ? m * halfLam : (m + 0.5) * halfLam;
          if (nodeDR <= L + 0.005 && nIdx < MAX_MARKERS) {
            const nx = rightX - nodeDR;
            nodeSpheres[nIdx].position.set(nx, STRING_Y, 0);
            nodeSpheres[nIdx].visible = true;
            if (nIdx < 7) {
              activeFeatureLabels.push({
                id: `st-node-${nIdx}`,
                text: `N${nIdx + 1}`,
                pos: new THREE.Vector3(nx, STRING_Y - 0.07, 0),
                cls: 'below',
              });
            }
            nIdx++;
          }

          const antiDR = st.boundary === 'fixed' ? (m + 0.5) * halfLam : m * halfLam;
          if (antiDR <= L - 0.02 && aIdx < MAX_MARKERS) {
            const ax = rightX - antiDR;
            const envAtA = WaveLab.computeStandingStringPoint(st, L - antiDR, tVisual).envelopeMm * yScale;
            antinodeRings[aIdx].position.set(ax, STRING_Y, 0);
            antinodeRings[aIdx].visible = true;
            if (aIdx < 6) {
              activeFeatureLabels.push({
                id: `st-anti-${aIdx}`,
                text: `B${aIdx + 1}`,
                pos: new THREE.Vector3(ax, STRING_Y + envHClamp(envAtA) + 0.05, 0),
                cls: 'source',
              });
            }
            aIdx++;
          }
        }
      }

      // Update Probe M
      probeGroup.visible = state.showProbe;
      if (state.showProbe) {
        const ptM = WaveLab.computeStandingStringPoint(st, st.probeX, tVisual);
        const mx = leftX + st.probeX;
        const my = STRING_Y + ptM.uTotalMm * yScale;
        probeGroup.position.set(mx, my, 0);
      }
    }

    function envHClamp(h) {
      return Math.max(0.05, Math.min(0.38, h));
    }

    function getLabels(state) {
      const st = state.standing;
      const L = st.length;
      const leftX = -L * 0.5;
      const rightX = L * 0.5;

      const labels = [
        {
          id: 'standing-fork',
          text: `Âm thoa A (${st.freq.toFixed(1)} Hz)`,
          pos: new THREE.Vector3(leftX - 0.12, STRING_Y + 0.16, 0),
          cls: 'source',
        },
        {
          id: 'standing-end',
          text: st.boundary === 'fixed' ? `Đầu cố định B (F = ${st.tension.toFixed(1)} N)` : 'Đầu tự do B (Khuyên trượt)',
          pos: new THREE.Vector3(rightX + 0.08, STRING_Y + 0.16, 0),
          cls: '',
        },
        ...activeFeatureLabels,
      ];

      if (state.showProbe) {
        labels.push({
          id: 'standing-probe',
          text: `M (x = ${st.probeX.toFixed(2)} m)`,
          pos: probeGroup.position.clone().add(new THREE.Vector3(0, 0.12, 0)),
          cls: 'probe',
        });
      }

      return labels;
    }

    return { group, update, getLabels };
  }

  WaveLab.createStandingSim = createStandingSim;
})();
