(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  /**
   * Mode 2: 3D Magnetic Force on Current-Carrying Wire (F = BIL sinθ) & Lorentz Force on Charged Particle
   */
  function createForceSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    // ==================== SUBMODE A: SUSPENDED WIRE IN HORSESHOE MAGNET ====================
    const wireScene = new THREE.Group();
    group.add(wireScene);

    // Overhead support gantry
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 2.8), frameMat);
    topBar.position.set(0, 2.15, 0);
    const postBack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.0, 16), frameMat);
    postBack.position.set(-1.55, 0.15, 0);
    const armTop = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 0.18), frameMat);
    armTop.position.set(-0.75, 2.15, 0);
    wireScene.add(topBar, postBack, armTop);

    // Tilting Horseshoe Magnet Yoke (tilts around X so angle between B and wire (Z-axis) = angleDeg!)
    const magnetPivot = new THREE.Group();
    const northMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
    const southMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35 });

    // When B is +Y (!reverseB): North pole is at bottom (-Y) and South pole is at top (+Y) so B goes UP (+Y)!
    const bottomPole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 1.8), northMat);
    bottomPole.position.set(0, -1.15, 0);
    const topPole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 1.8), southMat);
    topPole.position.set(0, 1.15, 0);
    const backYoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.62, 1.8), frameMat);
    backYoke.position.set(-0.71, 0, 0);

    // Translucent B field arrows between poles
    const bArrows = [];
    for (let z = -0.6; z <= 0.61; z += 0.6) {
      const arr = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -0.9, z), 1.8, 0x38bdf8, 0.18, 0.10);
      magnetPivot.add(arr);
      bArrows.push(arr);
    }
    magnetPivot.add(bottomPole, topPole, backYoke);
    wireScene.add(magnetPivot);

    // Swinging Pendulum Assembly (2 suspension wires + active Copper Rod along Z + Vector Triad!)
    const swingPivot = new THREE.Group();
    swingPivot.position.set(0, 2.10, 0);

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      metalness: 0.8,
      roughness: 0.2,
    });
    const copperRod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.8, 20), copperMat);
    copperRod.rotation.x = Math.PI / 2;
    copperRod.position.set(0, -2.10, 0);

    const leadMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const lead1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.10, 8), leadMat);
    lead1.position.set(0, -1.05, -0.85);
    const lead2 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.10, 8), leadMat);
    lead2.position.set(0, -1.05, 0.85);

    // Bold 3D Left-Hand Rule Vector Triad attached to rod center!
    const triadGroup = new THREE.Group();
    triadGroup.position.set(0, -2.10, 0);
    const vecI = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 1.15, 0xfacc15, 0.22, 0.13);
    const vecB = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1.10, 0x38bdf8, 0.22, 0.13);
    const vecF = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(), 1.10, 0xf43f5e, 0.24, 0.15);
    triadGroup.add(vecI, vecB, vecF);

    swingPivot.add(copperRod, lead1, lead2, triadGroup);
    wireScene.add(swingPivot);

    // ==================== SUBMODE B: LORENTZ CHARGED PARTICLE SPIRAL / CIRCLE ====================
    const lorentzScene = new THREE.Group();
    group.add(lorentzScene);

    // Uniform vertical B-field grid of arrows
    const lorentzBArrows = [];
    for (let x = -2.0; x <= 2.01; x += 1.33) {
      for (let z = -2.0; z <= 2.01; z += 1.33) {
        const a = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, -1.5, z), 3.0, 0x1e40af, 0.18, 0.10);
        lorentzScene.add(a);
        lorentzBArrows.push(a);
      }
    }

    const PATH_PTS = 220;
    const pathArr = [];
    for (let i = 0; i <= PATH_PTS; i++) pathArr.push(new THREE.Vector3());
    const pathGeo = new THREE.BufferGeometry().setFromPoints(pathArr);
    const pathLine = new THREE.Line(pathGeo, new THREE.LineBasicMaterial({ color: 0x34d399 }));
    lorentzScene.add(pathLine);

    const particleMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.7 });
    const particleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), particleMat);
    const velArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 0.9, 0xfacc15, 0.2, 0.12);
    const lorForceArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 0.85, 0x34d399, 0.2, 0.12);
    lorentzScene.add(particleMesh, velArrow, lorForceArrow);

    sceneManager.scene.add(group);

    let currentSwingRad = 0;

    function evalLorentzPoint(fo, uParam) {
      const bSign = fo.reverseB ? -1 : 1;
      const pitchRad = (fo.pitchDeg * Math.PI) / 180;
      const vPerp = fo.speedV * Math.sin(pitchRad);
      const vPar = fo.speedV * Math.cos(pitchRad) * bSign;

      if (fo.chargeSign === 0 || vPerp < 0.02) {
        // Straight line trajectory!
        const s = (uParam - 0.5) * 4.4;
        const dir = new THREE.Vector3(Math.sin(pitchRad), Math.cos(pitchRad) * bSign, 0).normalize();
        return {
          pos: dir.clone().multiplyScalar(s),
          velDir: dir,
          forceDir: new THREE.Vector3(0, 0, 0),
        };
      }

      // Cyclotron radius R proportional to v_perp / B
      const R = Math.max(0.45, Math.min(2.1, (vPerp / Math.max(0.08, fo.magB)) * 0.26));
      // Rotation sense: F = q(v x B). With B = (0, bSign, 0), at pos=(R, y, 0), let omegaSign = -fo.chargeSign * bSign
      // Check: if phi(t) = omega * t, pos = (R cos phi, y, R sin phi), v = (-R omega sin phi, vPar, R omega cos phi).
      // v x B = (R omega cos phi * bSign - 0? Wait: v=(vx, vy, vz), B=(0, By, 0) => v x B = (-vz*By, 0, vx*By)).
      // At phi=0: pos=(R, y, 0), centripetal acceleration must point toward (-1, 0, 0)!
      // q * (v x B)_x = q * (-R * omega * 1 * bSign) = -q * bSign * R * omega.
      // For this to point inward (-X), we need q * bSign * omega > 0 => omegaSign = sign(q * bSign)!
      const omegaSign = fo.chargeSign * bSign;
      const totalTurns = Math.abs(fo.pitchDeg - 90) < 2 ? 1.0 : 2.6;
      const phi = uParam * Math.PI * 2 * totalTurns * omegaSign;
      const y = Math.abs(fo.pitchDeg - 90) < 2 ? 0 : (uParam - 0.5) * 2.8 * (vPar / Math.max(0.3, fo.speedV));

      const pos = new THREE.Vector3(R * Math.cos(phi), y, R * Math.sin(phi));
      const velDir = new THREE.Vector3(-Math.sin(phi) * omegaSign * Math.sin(pitchRad), Math.cos(pitchRad) * bSign, Math.cos(phi) * omegaSign * Math.sin(pitchRad)).normalize();
      const forceDir = new THREE.Vector3(-Math.cos(phi), 0, -Math.sin(phi)); // Always radially inward!
      return { pos, velDir, forceDir };
    }

    function update(state, dt) {
      const fo = state.force;
      const isWire = fo.subMode === 'wire';
      wireScene.visible = isWire;
      lorentzScene.visible = !isWire;

      const bSign = fo.reverseB ? -1 : 1;

      if (isWire) {
        // Update pole colors & B arrows
        bottomPole.material = bSign > 0 ? northMat : southMat;
        topPole.material = bSign > 0 ? southMat : northMat;
        bArrows.forEach((a) => {
          a.position.y = bSign > 0 ? -0.9 : 0.9;
          a.setDirection(new THREE.Vector3(0, bSign, 0));
        });

        // Tilt magnet around X so angle between B and wire (+Z) equals angleDeg!
        const tiltX = ((90 - fo.angleDeg) * Math.PI) / 180;
        magnetPivot.rotation.x = tiltX;

        // Scale copper rod & leads by wireLenCm
        const halfSpan = (fo.wireLenCm / 15.0) * 0.85;
        copperRod.scale.y = (halfSpan * 2) / 1.8;
        lead1.position.z = -halfSpan;
        lead2.position.z = halfSpan;

        // Compute force F = B * I * l * sin(angle) along X:
        const iSign = fo.reverseI ? -1 : 1;
        const lM = fo.wireLenCm / 100;
        const sinTh = Math.sin((fo.angleDeg * Math.PI) / 180);
        const fMag = fo.magB * fo.currentI * lM * sinTh;
        const fDirX = -iSign * bSign;

        // Smoothly damp pendulum swing angle toward equilibrium!
        const targetSwing = Math.atan2(fDirX * fMag, 0.28);
        currentSwingRad += (targetSwing - currentSwingRad) * Math.min(1, dt * 8);
        swingPivot.rotation.z = currentSwingRad;

        // Keep triad upright in world orientation at the rod's swung center!
        triadGroup.rotation.z = -currentSwingRad;
        vecI.visible = fo.currentI > 0.05;
        vecI.setDirection(new THREE.Vector3(0, 0, iSign));

        const worldBDir = new THREE.Vector3(0, bSign, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltX).normalize();
        vecB.setDirection(worldBDir);

        vecF.visible = fMag > 0.002;
        if (vecF.visible) {
          vecF.setDirection(new THREE.Vector3(fDirX >= 0 ? 1 : -1, 0, 0));
          vecF.setLength(Math.min(1.6, 0.4 + fMag * 4.2), 0.24, 0.15);
        }
      } else {
        // Submode B: Lorentz Particle
        lorentzBArrows.forEach((a) => {
          a.position.y = bSign > 0 ? -1.5 : 1.5;
          a.setDirection(new THREE.Vector3(0, bSign, 0));
        });

        particleMat.color.setHex(fo.chargeSign > 0 ? 0xf43f5e : fo.chargeSign < 0 ? 0x38bdf8 : 0x94a3b8);
        particleMat.emissive.setHex(fo.chargeSign > 0 ? 0xbe123c : fo.chargeSign < 0 ? 0x0284c7 : 0x475569);

        const attr = pathGeo.attributes.position;
        for (let i = 0; i <= PATH_PTS; i++) {
          const pt = evalLorentzPoint(fo, i / PATH_PTS).pos;
          attr.setXYZ(i, pt.x, pt.y, pt.z);
        }
        attr.needsUpdate = true;

        const uNow = (state.simTime * 0.22 * fo.speedV) % 1.0;
        const cur = evalLorentzPoint(fo, uNow);
        particleMesh.position.copy(cur.pos);

        velArrow.position.copy(cur.pos);
        velArrow.setDirection(cur.velDir);

        lorForceArrow.visible = cur.forceDir.lengthSq() > 0.1;
        if (lorForceArrow.visible) {
          lorForceArrow.position.copy(cur.pos);
          lorForceArrow.setDirection(cur.forceDir);
        }
      }
    }

    function getLabels(state) {
      const fo = state.force;
      if (fo.subMode === 'wire') {
        const rodWorldPos = new THREE.Vector3();
        triadGroup.getWorldPosition(rodWorldPos);
        const iSign = fo.reverseI ? -1 : 1;
        const bSign = fo.reverseB ? -1 : 1;
        const fMag = fo.magB * fo.currentI * (fo.wireLenCm / 100) * Math.sin((fo.angleDeg * Math.PI) / 180);
        const fSign = -iSign * bSign;

        const labels = [
          { id: 'fo-b', text: 'Vectơ B', pos: rodWorldPos.clone().add(new THREE.Vector3(0, 1.15 * bSign, 0)), cls: 'accent' },
          { id: 'fo-i', text: `Dòng I (${fo.currentI.toFixed(1)} A)`, pos: rodWorldPos.clone().add(new THREE.Vector3(0, 0.2, 1.1 * iSign)), cls: 'warn' },
        ];
        if (fMag > 0.002) {
          labels.push({
            id: 'fo-f',
            text: `Lực từ F = ${fMag.toFixed(3)} N`,
            pos: rodWorldPos.clone().add(new THREE.Vector3(fSign * (0.55 + Math.min(1.4, fMag * 3.8)), 0.25, 0)),
            cls: 'rose',
          });
        }
        return labels;
      }

      return [
        { id: 'lor-v', text: 'Vận tốc v', pos: particleMesh.position.clone().add(new THREE.Vector3(0, 0.35, 0)), cls: 'warn' },
        { id: 'lor-b', text: `Từ trường đều B (${fo.magB.toFixed(2)} T)`, pos: new THREE.Vector3(-1.33, 1.75, -1.33), cls: 'accent' },
      ];
    }

    return { group, update, getLabels };
  }

  MagnetLab.createForceSim = createForceSim;
})();
