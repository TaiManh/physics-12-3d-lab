(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  /**
   * Mode 1: 3D Magnetic Spectra & Field Lines
   * Sources: Straight Wire, Circular Loop, Solenoid, Bar Magnet, Horseshoe Magnet
   * Includes 3D Compass Needle Grid (iron filings) + Draggable 3D Tesla Probe M!
   */
  function createSpectraSim(sceneManager) {
    const group = new THREE.Group();

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
      metalness: 0.78,
      roughness: 0.24,
    });
    const northMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.25 });
    const southMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35, metalness: 0.25 });

    // Translucent Horizontal Observation Plane (y = 0)
    const glassPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 5.6),
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    glassPlane.rotation.x = -Math.PI / 2;
    group.add(glassPlane);

    // --- 5 Source Hardware Visual Groups ---
    // 1. Straight Vertical Wire
    const wireGroup = new THREE.Group();
    const wireRod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.8, 20), copperMat);
    const iArrowCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.38, 18),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    iArrowCone.position.y = 1.65;
    wireGroup.add(wireRod, iArrowCone);

    // 2. Circular Current Loop (in YZ plane, centered at 0, radius 1.15)
    const loopGroup = new THREE.Group();
    const loopTorus = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.075, 20, 56), copperMat);
    loopTorus.rotation.y = Math.PI / 2;
    loopGroup.add(loopTorus);

    // 3. Cylindrical Solenoid along X (length 2.8, radius 0.75)
    const solenoidGroup = new THREE.Group();
    const helixPts = [];
    const HELIX_TURNS = 14;
    for (let i = 0; i <= 220; i++) {
      const f = i / 220;
      const ang = f * Math.PI * 2 * HELIX_TURNS;
      helixPts.push(new THREE.Vector3(-1.4 + f * 2.8, Math.cos(ang) * 0.75, Math.sin(ang) * 0.75));
    }
    const solGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 220, 0.042, 10, false);
    const solMesh = new THREE.Mesh(solGeo, copperMat);
    solenoidGroup.add(solMesh);

    // 4. Bar Magnet (along X: Red N on +X, Blue S on -X when !reverseDir)
    const barGroup = new THREE.Group();
    const barN = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.48, 0.52), northMat);
    barN.position.x = 0.525;
    const barS = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.48, 0.52), southMat);
    barS.position.x = -0.525;
    barGroup.add(barN, barS);

    // 5. Horseshoe Magnet (U-magnet with poles at z = -0.85 and z = +0.85)
    const horseGroup = new THREE.Group();
    const armN = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.44, 0.36), northMat);
    armN.position.set(0.2, 0, -0.78);
    const armS = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.44, 0.36), southMat);
    armS.position.set(0.2, 0, 0.78);
    const yoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.44, 1.92),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.35 })
    );
    yoke.position.set(-0.65, 0, 0);
    horseGroup.add(armN, armS, yoke);

    group.add(wireGroup, loopGroup, solenoidGroup, barGroup, horseGroup);

    // --- 3D Magnetic Field Vector Evaluator (in visualization units) ---
    function evalFieldVec(sp, p) {
      const sign = sp.reverseDir ? -1 : 1;
      const scaleI = sp.currentI / 6.0;
      const out = new THREE.Vector3();

      if (sp.sourceType === 'wire') {
        // Current along +Y * sign => B = sign * (-z, 0, x) / r^2 (Right-hand rule: +Y x r = (z, 0, -x)? Wait!)
        // Check Right-Hand Rule: I = (0, +1, 0), r = (x, 0, z) => I x r = (z, 0, -x)!
        // Top-down view (+Y towards eye): +X is right, +Z is down on screen; CCW from +X goes toward -Z!
        // At (+1, 0, 0), I x r = (0, 0, -1) -> goes toward -Z (CCW when viewed from +Y)! Exact!
        const rSq = Math.max(0.18, p.x * p.x + p.z * p.z);
        out.set(p.z, 0, -p.x).multiplyScalar((sign * scaleI) / rSq);
      } else if (sp.sourceType === 'loop') {
        // Magnetic dipole along +X * sign with ring singularity softening at R = 1.15 in YZ
        const x = p.x, rho = Math.hypot(p.y, p.z);
        // Superpose 8 segments around YZ circle of radius 1.15 using Biot-Savart!
        const R = 1.15;
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          const cy = R * Math.cos(ang), cz = R * Math.sin(ang);
          // Tangent dl so magnetic field inside points +X when sign=+1: dl = (0, -sin(ang), cos(ang)) * sign
          const dly = -Math.sin(ang) * sign, dlz = Math.cos(ang) * sign;
          const rx = p.x, ry = p.y - cy, rz = p.z - cz;
          const d3 = Math.pow(Math.max(0.22, rx * rx + ry * ry + rz * rz), 1.5);
          // dl x r = (dly*rz - dlz*ry, dlz*rx - 0, 0 - dly*rx)
          out.x += (dly * rz - dlz * ry) / d3;
          out.y += (dlz * rx) / d3;
          out.z += (-dly * rx) / d3;
        }
        out.multiplyScalar(scaleI * 0.35 * (sp.turnsN / 120));
      } else if (sp.sourceType === 'solenoid' || sp.sourceType === 'bar') {
        // Sum of two magnetic monopoles (+q_m at +poleX, -q_m at -poleX) outside + strong uniform +X inside solenoid!
        const halfL = sp.sourceType === 'solenoid' ? 1.35 : 0.95;
        const nPos = new THREE.Vector3(halfL * sign, 0, 0);
        const sPos = new THREE.Vector3(-halfL * sign, 0, 0);

        const rN = p.clone().sub(nPos);
        const rS = p.clone().sub(sPos);
        const dN3 = Math.pow(Math.max(0.28, rN.lengthSq()), 1.5);
        const dS3 = Math.pow(Math.max(0.28, rS.lengthSq()), 1.5);

        out.addScaledVector(rN, 1 / dN3).addScaledVector(rS, -1 / dS3);

        // Inside solenoid/magnet core, field runs from S to N (+X * sign) forming closed loops!
        const radialYZ = Math.hypot(p.y, p.z);
        if (Math.abs(p.x) < halfL && radialYZ < (sp.sourceType === 'solenoid' ? 0.68 : 0.32)) {
          out.set(sign * 3.8, 0, 0);
        }
        out.multiplyScalar(scaleI);
      } else {
        // Horseshoe magnet: N pole at (0.35, 0, -0.78*sign), S pole at (0.35, 0, +0.78*sign)
        const zPol = sign;
        const pN = new THREE.Vector3(0.45, 0, -0.75 * zPol);
        const pS = new THREE.Vector3(0.45, 0, 0.75 * zPol);
        const rN = p.clone().sub(pN);
        const rS = p.clone().sub(pS);
        out.addScaledVector(rN, 1 / Math.pow(Math.max(0.25, rN.lengthSq()), 1.5));
        out.addScaledVector(rS, -1 / Math.pow(Math.max(0.25, rS.lengthSq()), 1.5));
        if (p.x > -0.35 && p.x < 0.95 && Math.abs(p.z) < 0.65 && Math.abs(p.y) < 0.32) {
          out.add(new THREE.Vector3(0, 0, 2.5 * zPol));
        }
        out.multiplyScalar(scaleI);
      }
      return out;
    }

    // --- Dynamic 3D Field Lines + Directional Pulse Beads ---
    const MAX_LINES = 14;
    const PTS_PER_LINE = 64;
    const fieldLines = [];
    const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    const beadGeo = new THREE.ConeGeometry(0.055, 0.14, 10);
    beadGeo.rotateX(Math.PI / 2);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

    for (let i = 0; i < MAX_LINES; i++) {
      const pts = [];
      for (let k = 0; k < PTS_PER_LINE; k++) pts.push(new THREE.Vector3());
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, lineMat);
      const bead = new THREE.Mesh(beadGeo, beadMat);
      group.add(line, bead);
      fieldLines.push({ line, geo, bead, cachedPts: pts });
    }

    // --- 3D Compass Needle Grid (11 x 9 on XZ plane) ---
    const needlesGroup = new THREE.Group();
    const needles = [];
    const nHalfGeo = new THREE.ConeGeometry(0.032, 0.13, 8);
    nHalfGeo.rotateX(Math.PI / 2);
    nHalfGeo.translate(0, 0, 0.065);
    const sHalfGeo = new THREE.ConeGeometry(0.032, 0.13, 8);
    sHalfGeo.rotateX(-Math.PI / 2);
    sHalfGeo.translate(0, 0, -0.065);
    const redTipMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
    const whiteTailMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });

    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        const x = ix * 0.58;
        const z = iz * 0.58;
        if (Math.hypot(x, z) < 0.35) continue;
        const ng = new THREE.Group();
        ng.position.set(x, 0.02, z);
        ng.add(new THREE.Mesh(nHalfGeo, redTipMat), new THREE.Mesh(sHalfGeo, whiteTailMat));
        needlesGroup.add(ng);
        needles.push(ng);
      }
    }
    group.add(needlesGroup);

    // --- Interactive Draggable 3D Tesla Hall Probe M ---
    const probeGroup = new THREE.Group();
    const probeBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.20, 0.08, 20),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.55 })
    );
    const probeArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.14, 0), 0.75, 0x34d399, 0.18, 0.11);
    const probeHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    probeHit.userData.dragType = 'teslaProbe';
    probeBase.userData.dragType = 'teslaProbe';
    sceneManager.registerHandle(probeHit);
    probeGroup.add(probeBase, probeArrow, probeHit);
    group.add(probeGroup);

    sceneManager.scene.add(group);

    let lastFieldSig = '';

    function rebuildFieldCurves(sp) {
      const sign = sp.reverseDir ? -1 : 1;

      if (sp.sourceType === 'wire') {
        // Concentric circles at different radii & heights!
        const radii = [0.48, 0.88, 1.35, 1.88, 2.42, 0.88, 1.45, 0.88, 1.45];
        const heights = [0, 0, 0, 0, 0, 0.95, 0.95, -0.95, -0.95];
        for (let i = 0; i < MAX_LINES; i++) {
          const fl = fieldLines[i];
          if (i >= radii.length) {
            fl.line.visible = false;
            fl.bead.visible = false;
            continue;
          }
          fl.line.visible = true;
          fl.bead.visible = true;
          const R = radii[i], y = heights[i];
          const attr = fl.geo.attributes.position;
          for (let k = 0; k < PTS_PER_LINE; k++) {
            const ang = (k / (PTS_PER_LINE - 1)) * Math.PI * 2 * (-sign);
            fl.cachedPts[k].set(Math.cos(ang) * R, y, Math.sin(ang) * R);
            attr.setXYZ(k, fl.cachedPts[k].x, fl.cachedPts[k].y, fl.cachedPts[k].z);
          }
          attr.needsUpdate = true;
        }
        return;
      }

      // Streamline integration for Loop, Solenoid, Bar Magnet, Horseshoe Magnet
      const seeds = [];
      if (sp.sourceType === 'horseshoe') {
        const zStart = -0.58 * sign;
        for (let ix = -0.15; ix <= 0.85; ix += 0.25) {
          seeds.push(new THREE.Vector3(ix, 0, zStart));
          seeds.push(new THREE.Vector3(ix, 0.28, zStart));
          seeds.push(new THREE.Vector3(ix, -0.28, zStart));
        }
      } else {
        // Seed inside/near North end so lines trace closed/clean dipolar loops!
        const offsets = [-0.52, -0.34, -0.18, -0.05, 0.05, 0.18, 0.34, 0.52];
        offsets.forEach((off) => {
          seeds.push(new THREE.Vector3(0, 0, off));
          if (Math.abs(off) > 0.2) seeds.push(new THREE.Vector3(0, off, 0));
        });
      }

      for (let i = 0; i < MAX_LINES; i++) {
        const fl = fieldLines[i];
        if (i >= seeds.length) {
          fl.line.visible = false;
          fl.bead.visible = false;
          continue;
        }
        fl.line.visible = true;
        fl.bead.visible = true;

        const cur = seeds[i].clone();
        const attr = fl.geo.attributes.position;
        const stepLen = sp.sourceType === 'horseshoe' ? 0.055 : 0.12;

        for (let k = 0; k < PTS_PER_LINE; k++) {
          fl.cachedPts[k].copy(cur);
          attr.setXYZ(k, cur.x, cur.y, cur.z);
          const b = evalFieldVec(sp, cur);
          if (b.lengthSq() > 1e-6) {
            b.normalize();
            cur.addScaledVector(b, stepLen);
          }
        }
        attr.needsUpdate = true;
      }
    }

    function update(state) {
      const sp = state.spectra;
      const sign = sp.reverseDir ? -1 : 1;

      wireGroup.visible = sp.sourceType === 'wire';
      loopGroup.visible = sp.sourceType === 'loop';
      solenoidGroup.visible = sp.sourceType === 'solenoid';
      barGroup.visible = sp.sourceType === 'bar';
      horseGroup.visible = sp.sourceType === 'horseshoe';

      // Flip magnet poles or current arrow visually when reverseDir toggles!
      iArrowCone.rotation.x = sign > 0 ? 0 : Math.PI;
      iArrowCone.position.y = sign > 0 ? 1.65 : -1.65;
      barGroup.rotation.y = sign > 0 ? 0 : Math.PI;
      armN.position.z = -0.78 * sign;
      armS.position.z = 0.78 * sign;

      const sig = `${sp.sourceType}|${sp.reverseDir}`;
      if (sig !== lastFieldSig) {
        lastFieldSig = sig;
        rebuildFieldCurves(sp);
      }

      // Animate directional beads along field lines
      const t = (state.simTime * 0.42) % 1.0;
      for (const fl of fieldLines) {
        if (!fl.bead.visible) continue;
        const idxF = t * (PTS_PER_LINE - 2);
        const idx0 = Math.floor(idxF);
        const frac = idxF - idx0;
        const p0 = fl.cachedPts[idx0];
        const p1 = fl.cachedPts[idx0 + 1];
        fl.bead.position.lerpVectors(p0, p1, frac);
        const dir = p1.clone().sub(p0);
        if (dir.lengthSq() > 1e-6) {
          fl.bead.lookAt(fl.bead.position.clone().add(dir));
        }
      }

      // Orient 3D compass needles
      needlesGroup.visible = sp.showNeedles;
      if (sp.showNeedles) {
        for (const ng of needles) {
          const b = evalFieldVec(sp, ng.position);
          b.y = 0;
          if (b.lengthSq() > 1e-6) {
            ng.lookAt(ng.position.clone().add(b));
          }
        }
      }

      // Update Draggable Tesla Probe M
      probeGroup.visible = sp.showProbe;
      probeGroup.position.set(sp.probeX, 0, sp.probeZ);
      const bAtProbe = evalFieldVec(sp, probeGroup.position);
      const bMag = bAtProbe.length();
      state.telemetry.probeBMilliT = Math.min(85, bMag * 4.5);

      if (bMag > 1e-5) {
        probeArrow.setDirection(bAtProbe.clone().normalize());
        probeArrow.setLength(Math.min(1.15, 0.35 + bMag * 0.25), 0.18, 0.11);
      }
    }

    function getLabels(state) {
      const sp = state.spectra;
      const sign = sp.reverseDir ? -1 : 1;
      const labels = [];

      if (sp.sourceType === 'wire') {
        labels.push({
          id: 'sp-wire',
          text: `Dòng điện I = ${sp.currentI.toFixed(1)} A (${sign > 0 ? '↑ Đi lên' : '↓ Đi xuống'})`,
          pos: new THREE.Vector3(0, 2.05, 0),
          cls: 'warn',
        });
      } else if (sp.sourceType === 'bar') {
        labels.push({ id: 'sp-n', text: 'Bắc (N)', pos: new THREE.Vector3(0.65 * sign, 0.42, 0), cls: 'rose' });
        labels.push({ id: 'sp-s', text: 'Nam (S)', pos: new THREE.Vector3(-0.65 * sign, 0.42, 0), cls: 'accent' });
      } else if (sp.sourceType === 'horseshoe') {
        labels.push({ id: 'sp-hn', text: 'Cực N', pos: new THREE.Vector3(0.45, 0.38, -0.78 * sign), cls: 'rose' });
        labels.push({ id: 'sp-hs', text: 'Cực S', pos: new THREE.Vector3(0.45, 0.38, 0.78 * sign), cls: 'accent' });
      } else if (sp.sourceType === 'solenoid') {
        labels.push({ id: 'sp-sol', text: `Ống dây Solenoid (N = ${sp.turnsN} vòng)`, pos: new THREE.Vector3(0, 1.05, 0), cls: 'warn' });
      } else {
        labels.push({ id: 'sp-loop', text: `Khung dây tròn (N = ${sp.turnsN} vòng)`, pos: new THREE.Vector3(0, 1.38, 0), cls: 'warn' });
      }

      if (sp.showProbe) {
        labels.push({
          id: 'sp-probe',
          text: 'Cảm biến B (M)',
          pos: new THREE.Vector3(sp.probeX, 0.65, sp.probeZ),
          cls: 'good',
        });
      }
      return labels;
    }

    return { group, update, getLabels };
  }

  MagnetLab.createSpectraSim = createSpectraSim;
})();
