(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  /**
   * Mode 1: 3D Rutherford Alpha Scattering Simulation
   * Supports:
   * - 'atomic': Closeup 3D nucleus (+Ze) vs Thomson Plum-Pudding sphere + hyperbolic Coulomb trajectories
   * - 'apparatus': Lead collimator source -> Thin Gold Foil -> Circular ZnS Fluorescent Screen with flashes!
   */
  function createRutherfordSim(sceneManager) {
    const group = new THREE.Group();

    // --- Sub-scene A: Atomic Closeup ---
    const atomicGroup = new THREE.Group();

    // Rutherford concentrated positive nucleus
    const nucleusMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.4,
    });
    const nucleusMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 28, 28), nucleusMat);

    // Outer translucent electron cloud boundary
    const cloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.06,
        wireframe: true,
      })
    );

    // Thomson Plum-Pudding positive diffuse sphere + embedded electrons
    const thomsonGroup = new THREE.Group();
    const puddingSphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 32, 32),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xbe123c,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    thomsonGroup.add(puddingSphere);
    const eGeo = new THREE.SphereGeometry(0.055, 12, 12);
    const eMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let i = 0; i < 18; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 18);
      const th = Math.PI * (1 + Math.sqrt(5)) * i;
      const rad = 1.35 * Math.cbrt((i + 1) / 18);
      const em = new THREE.Mesh(eGeo, eMat);
      em.position.set(rad * Math.sin(phi) * Math.cos(th), rad * Math.cos(phi), rad * Math.sin(phi) * Math.sin(th));
      thomsonGroup.add(em);
    }

    atomicGroup.add(nucleusMesh, cloudMesh, thomsonGroup);
    group.add(atomicGroup);

    // --- Sub-scene B: Macroscopic Apparatus (Lead Gun + Gold Foil + ZnS Screen Ring) ---
    const apparatusGroup = new THREE.Group();
    const leadBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.7, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 })
    );
    leadBox.position.set(-3.4, 0, 0);

    const collimatorTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 0.65, 18),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.2 })
    );
    collimatorTube.rotation.z = Math.PI / 2;
    collimatorTube.position.set(-2.75, 0, 0);

    // Thin Gold Foil at center (0,0,0)
    const goldFoil = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 1.35, 1.15),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.35,
        metalness: 0.85,
        roughness: 0.18,
        transparent: true,
        opacity: 0.85,
      })
    );

    // Circular ZnS Fluorescent Screen Ring (with small entrance gap on left)
    const screenGeo = new THREE.CylinderGeometry(2.85, 2.85, 1.1, 64, 1, true, -Math.PI * 0.43, Math.PI * 1.86);
    // Rotate so gap is at -X (angle = -PI/2 around Y -> let's orient gap to -X)
    const znsScreen = new THREE.Mesh(
      screenGeo,
      new THREE.MeshStandardMaterial({
        color: 0x0f291e,
        emissive: 0x064e3b,
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.5,
      })
    );
    znsScreen.rotation.y = -Math.PI * 0.5;

    apparatusGroup.add(leadBox, collimatorTube, goldFoil, znsScreen);
    group.add(apparatusGroup);

    // --- Pool of Dynamic 3D Alpha Particles + Trail Lines + ZnS Scintillation Flashes ---
    const MAX_PARTICLES = 60;
    const TRAIL_LEN = 26;
    const alphaGeo = new THREE.SphereGeometry(0.065, 14, 14);
    const alphaMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
    });

    const particles = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const mesh = new THREE.Mesh(alphaGeo, alphaMat);
      mesh.visible = false;

      const trailPts = [];
      for (let t = 0; t < TRAIL_LEN; t++) trailPts.push(new THREE.Vector3());
      const trailGeo = new THREE.BufferGeometry().setFromPoints(trailPts);
      const trailLine = new THREE.Line(
        trailGeo,
        new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55 })
      );
      trailLine.visible = false;

      group.add(mesh, trailLine);
      particles.push({
        mesh,
        trailLine,
        trailGeo,
        history: [],
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        counted: false,
      });
    }

    // Scintillation flashes on ZnS screen in 'apparatus' mode
    const MAX_FLASHES = 24;
    const flashes = [];
    const flashGeo = new THREE.SphereGeometry(0.09, 12, 12);
    for (let i = 0; i < MAX_FLASHES; i++) {
      const fm = new THREE.Mesh(
        flashGeo,
        new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0 })
      );
      fm.visible = false;
      apparatusGroup.add(fm);
      flashes.push({ mesh: fm, life: 0 });
    }
    let flashCursor = 0;

    sceneManager.scene.add(group);

    let spawnTimer = 0;

    function resetStats() {
      const tel = NuclearLab.state.telemetry;
      tel.rutherfordBins = [0, 0, 0, 0];
      tel.rutherfordTotal = 0;
    }

    function spawnAlpha(ruth) {
      const slot = particles.find((p) => !p.active);
      if (!slot) return;

      slot.active = true;
      slot.counted = false;
      slot.history.length = 0;

      // Bias impact parameter sampling slightly so user sees both straight-through AND rare dramatic >90 deg backscatters!
      const isCloseShot = Math.random() < 0.26;
      const maxRadius = ruth.viewMode === 'apparatus' ? 0.16 : (isCloseShot ? 0.38 : 1.85);
      const rImpact = Math.sqrt(Math.random()) * maxRadius;
      const phi = Math.random() * Math.PI * 2;

      const startX = ruth.viewMode === 'apparatus' ? -2.45 : -3.8;
      slot.pos.set(startX, rImpact * Math.cos(phi), rImpact * Math.sin(phi));

      const vMag = 3.2 + ruth.alphaMeV * 0.35;
      slot.vel.set(vMag, 0, 0);
      slot.mesh.position.copy(slot.pos);
      slot.mesh.visible = true;
    }

    function recordScatteringAngle(velVec) {
      const speed = velVec.length();
      if (speed < 1e-4) return;
      const cosTheta = Math.max(-1, Math.min(1, velVec.x / speed));
      const deg = (Math.acos(cosTheta) * 180) / Math.PI;
      const tel = NuclearLab.state.telemetry;
      tel.rutherfordTotal++;
      if (deg < 25) tel.rutherfordBins[0]++;
      else if (deg < 60) tel.rutherfordBins[1]++;
      else if (deg < 90) tel.rutherfordBins[2]++;
      else tel.rutherfordBins[3]++;
    }

    function update(state, dt) {
      const ruth = state.rutherford;
      const isApparatus = ruth.viewMode === 'apparatus';
      const isThomson = ruth.atomModel === 'thomson';

      atomicGroup.visible = !isApparatus;
      apparatusGroup.visible = isApparatus;

      nucleusMesh.visible = !isThomson;
      cloudMesh.visible = !isThomson;
      thomsonGroup.visible = isThomson;

      // Scale nucleus visual size slightly by Z^(1/3)
      const zScale = Math.cbrt(ruth.targetZ / 79);
      nucleusMesh.scale.setScalar(0.7 + 0.4 * zScale);

      if (!state.playing) return;
      const effDt = Math.min(0.035, dt * state.timeScale);

      spawnTimer += effDt * (8 + ruth.beamRate * 0.25);
      while (spawnTimer >= 1.0) {
        spawnTimer -= 1.0;
        spawnAlpha(ruth);
      }

      // Coulomb repulsion constant scaled cleanly to 3D viewport
      // Higher Z => stronger repulsion; Higher alphaMeV => higher v^2 so less deflection!
      const coulombK = (ruth.targetZ / 79) * 3.8;
      const subSteps = 4;
      const subDt = effDt / subSteps;

      for (const p of particles) {
        if (!p.active) continue;

        for (let s = 0; s < subSteps; s++) {
          const rSq = p.pos.lengthSq();
          const r = Math.sqrt(rSq);

          if (!isThomson) {
            if (isApparatus) {
              // At foil crossing near x=0, apply impulse according to Rutherford cross-section
              if (Math.abs(p.pos.x) < 0.08 && !p.counted) {
                // Sample realistic Rutherford scattering angle with occasional large-angle scatter for visibility
                const u = Math.random();
                const strength = (ruth.targetZ / 79) * (5.0 / ruth.alphaMeV);
                let theta = 0;
                if (u < 0.72) theta = Math.random() * 0.16 * strength;
                else if (u < 0.91) theta = (0.18 + Math.random() * 0.65) * Math.min(1.6, strength);
                else theta = Math.min(Math.PI * 0.96, (0.9 + Math.random() * 2.1) * Math.min(1.4, strength));

                const azim = Math.random() * Math.PI * 2;
                const v = p.vel.length();
                p.vel.set(
                  v * Math.cos(theta),
                  v * Math.sin(theta) * Math.cos(azim),
                  v * Math.sin(theta) * Math.sin(azim)
                );
                recordScatteringAngle(p.vel);
                p.counted = true;
              }
            } else {
              // Exact 3D Coulomb inverse-square acceleration: a = +C * r_vec / r^3
              const softR = Math.max(0.11, r);
              const accelMag = coulombK / (softR * softR * softR);
              p.vel.x += p.pos.x * accelMag * subDt;
              p.vel.y += p.pos.y * accelMag * subDt;
              p.vel.z += p.pos.z * accelMag * subDt;
            }
          } else {
            // Thomson Plum-Pudding: extremely weak linear restoring/repulsive field inside diffuse sphere R=2.1 -> < 0.5 deg!
            if (r < 2.1) {
              const weakMag = 0.05 * (ruth.targetZ / 79);
              p.vel.y += p.pos.y * weakMag * subDt;
              p.vel.z += p.pos.z * weakMag * subDt;
            }
          }

          p.pos.addScaledVector(p.vel, subDt);
        }

        p.mesh.position.copy(p.pos);
        p.mesh.scale.setScalar(isApparatus ? 0.75 : 1.0);

        p.history.push(p.pos.clone());
        if (p.history.length > TRAIL_LEN) p.history.shift();

        p.trailLine.visible = ruth.showTrails && p.history.length > 1;
        if (p.trailLine.visible) {
          const posAttr = p.trailGeo.attributes.position;
          for (let i = 0; i < TRAIL_LEN; i++) {
            const pt = p.history[Math.min(i, p.history.length - 1)];
            posAttr.setXYZ(i, pt.x, pt.y, pt.z);
          }
          posAttr.needsUpdate = true;
        }

        // Check bounds / ZnS screen hit
        const distOrigin = p.pos.length();
        if (isApparatus && p.counted && Math.hypot(p.pos.x, p.pos.z) >= 2.80) {
          // Trigger green ZnS scintillation flash!
          const fl = flashes[flashCursor % MAX_FLASHES];
          flashCursor++;
          fl.mesh.position.copy(p.pos);
          fl.mesh.visible = true;
          fl.life = 1.0;

          p.active = false;
          p.mesh.visible = false;
          p.trailLine.visible = false;
        } else if (distOrigin > 4.6) {
          if (!p.counted) {
            recordScatteringAngle(p.vel);
            p.counted = true;
          }
          p.active = false;
          p.mesh.visible = false;
          p.trailLine.visible = false;
        }
      }

      // Fade ZnS flashes
      for (const fl of flashes) {
        if (fl.life > 0) {
          fl.life = Math.max(0, fl.life - effDt * 2.2);
          fl.mesh.material.opacity = fl.life;
          fl.mesh.scale.setScalar(0.6 + (1 - fl.life) * 1.3);
          if (fl.life <= 0) fl.mesh.visible = false;
        }
      }
    }

    function getLabels(state) {
      const ruth = state.rutherford;
      if (ruth.viewMode === 'apparatus') {
        return [
          { id: 'ruth-gun', text: 'Nguồn phát chùm hạt α', pos: new THREE.Vector3(-3.35, 0.55, 0), cls: 'warn' },
          { id: 'ruth-foil', text: `Lá kim loại mỏng (Z = ${ruth.targetZ})`, pos: new THREE.Vector3(0, 0.88, 0), cls: 'accent' },
          { id: 'ruth-screen', text: 'Màn huỳnh quang ZnS', pos: new THREE.Vector3(1.8, 0.72, -2.1), cls: 'good' },
        ];
      }
      if (ruth.atomModel === 'thomson') {
        return [
          { id: 'ruth-thomson', text: 'Nguyên tử Thomson (Điện tích + phân bố đều → Hạt α đi thẳng)', pos: new THREE.Vector3(0, 2.35, 0), cls: 'warn' },
        ];
      }
      return [
        { id: 'ruth-nuc', text: `Hạt nhân +${ruth.targetZ}e (Tập trung khối lượng)`, pos: new THREE.Vector3(0, 0.42, 0), cls: 'warn' },
        { id: 'ruth-cloud', text: 'Vỏ đám mây electron', pos: new THREE.Vector3(1.5, 1.9, 0), cls: 'accent' },
      ];
    }

    return { group, update, getLabels, resetStats };
  }

  NuclearLab.createRutherfordSim = createRutherfordSim;
})();
