(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  /**
   * Mode 5: 3D Thermonuclear Fusion (Deuterium + Tritium -> Helium-4 + Neutron + 17.6 MeV)
   * Features a 3D Tokamak Magnetic Confinement Torus + Coulomb Barrier vs Short-Range Strong Force!
   */
  function createFusionSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    // 1. 3D Tokamak Toroidal Magnetic Confinement Cage
    const cageGroup = new THREE.Group();
    const plasmaTorus = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.92, 24, 64),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.07,
        wireframe: true,
      })
    );
    plasmaTorus.rotation.x = Math.PI / 2;
    cageGroup.add(plasmaTorus);

    const coilMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
      metalness: 0.7,
      roughness: 0.25,
      transparent: true,
      opacity: 0.65,
    });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const coil = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.045, 14, 32), coilMat);
      coil.position.set(Math.cos(ang) * 2.6, 0, Math.sin(ang) * 2.6);
      coil.rotation.y = -ang;
      cageGroup.add(coil);
    }
    group.add(cageGroup);

    // Ambient hot plasma background ions swirling gently
    const BG_IONS = 50;
    const bgGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0xfdba74, transparent: true, opacity: 0.45 });
    const bgIons = [];
    for (let i = 0; i < BG_IONS; i++) {
      const m = new THREE.Mesh(bgGeo, bgMat);
      cageGroup.add(m);
      bgIons.push({ mesh: m, ang: Math.random() * Math.PI * 2, rOff: (Math.random() - 0.5) * 0.9, yOff: (Math.random() - 0.5) * 0.8, spd: 0.7 + Math.random() * 0.9 });
    }

    // 2. Reactant & Product 3D Composite Nuclei
    const nucGeo = new THREE.SphereGeometry(0.17, 20, 20);
    const protonMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.4, roughness: 0.25 });
    const neutronMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4, roughness: 0.25 });

    // Deuterium (²₁H = 1p + 1n)
    const deuteron = new THREE.Group();
    const dp1 = new THREE.Mesh(nucGeo, protonMat); dp1.position.set(0, 0.13, 0);
    const dn1 = new THREE.Mesh(nucGeo, neutronMat); dn1.position.set(0, -0.13, 0);
    deuteron.add(dp1, dn1);

    // Tritium (³₁H = 1p + 2n)
    const triton = new THREE.Group();
    const tp1 = new THREE.Mesh(nucGeo, protonMat); tp1.position.set(0, 0.16, 0);
    const tn1 = new THREE.Mesh(nucGeo, neutronMat); tn1.position.set(-0.14, -0.11, 0.06);
    const tn2 = new THREE.Mesh(nucGeo, neutronMat); tn2.position.set(0.14, -0.11, -0.06);
    triton.add(tp1, tn1, tn2);

    // Product Helium-4 (⁴₂He = 2p + 2n tetrahedral!)
    const alphaProd = new THREE.Group();
    const ap1 = new THREE.Mesh(nucGeo, protonMat); ap1.position.set(0.12, 0.12, 0.12);
    const ap2 = new THREE.Mesh(nucGeo, protonMat); ap2.position.set(-0.12, -0.12, 0.12);
    const an1 = new THREE.Mesh(nucGeo, neutronMat); an1.position.set(-0.12, 0.12, -0.12);
    const an2 = new THREE.Mesh(nucGeo, neutronMat); an2.position.set(0.12, -0.12, -0.12);
    alphaProd.add(ap1, ap2, an1, an2);
    alphaProd.visible = false;

    // Product Fast Neutron (¹₀n, 14.1 MeV)
    const neutronProd = new THREE.Mesh(nucGeo, neutronMat);
    neutronProd.visible = false;

    // Electrostatic Repulsion Shield Arc / Fusion Starburst Sphere
    const coulombArc = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.38, 32),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    coulombArc.rotation.y = Math.PI / 2;

    const fusionBurst = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 28, 28),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 })
    );

    group.add(deuteron, triton, alphaProd, neutronProd, coulombArc, fusionBurst);
    sceneManager.scene.add(group);

    // Collision state machine
    let phase = 'approach'; // 'approach' | 'rebound' | 'fused'
    let sepWorld = 5.6;     // separation between D and T in world units (1 world unit ~ 3.5 fm)
    let relVel = 0;
    let willFuseThisRun = true;
    let postTimer = 0;

    function launchPair(state) {
      const fus = state.fusion;
      phase = 'approach';
      sepWorld = 5.6;
      postTimer = 0;

      // Classical Coulomb barrier peak set at ~85 MK; with quantum tunneling enabled, can tunnel from 40+ MK!
      if (fus.tempMK >= 85) {
        willFuseThisRun = true;
      } else if (fus.tunneling && fus.tempMK >= 35) {
        const tunnelProb = Math.min(0.92, (fus.tempMK - 25) / 65);
        willFuseThisRun = Math.random() < tunnelProb;
      } else {
        willFuseThisRun = false;
      }

      relVel = 2.6 + (fus.tempMK / 100) * 2.8;
      deuteron.visible = true;
      triton.visible = true;
      alphaProd.visible = false;
      neutronProd.visible = false;
      coulombArc.visible = false;
      fusionBurst.visible = false;
      state.telemetry.fusionLastOutcome = 'Đang lao vào nhau...';
    }

    launchPair(NuclearLab.state);

    function update(state, dt) {
      const fus = state.fusion;
      cageGroup.visible = fus.showMagneticCage;

      const effDt = state.playing ? Math.min(0.04, dt * state.timeScale) : 0;

      // Swirl background plasma ions faster at higher temperature!
      const swirlRate = 0.4 + (fus.tempMK / 120) * 1.4;
      for (const ion of bgIons) {
        ion.ang += effDt * ion.spd * swirlRate;
        const r = 2.6 + ion.rOff;
        ion.mesh.position.set(Math.cos(ion.ang) * r, ion.yOff, Math.sin(ion.ang) * r);
      }

      if (effDt <= 0) return;

      deuteron.rotation.z += effDt * 2.5;
      triton.rotation.x += effDt * 2.2;

      if (phase === 'approach') {
        if (willFuseThisRun) {
          // Decelerate slightly climbing Coulomb hill then snap together at r_0!
          const hillSlow = sepWorld < 2.2 ? 0.55 : 1.0;
          sepWorld -= relVel * hillSlow * effDt;
          if (sepWorld <= 0.65) {
            // FUSION IGNITION!
            phase = 'fused';
            postTimer = 0;
            sepWorld = 0.35;
            deuteron.visible = false;
            triton.visible = false;
            alphaProd.visible = true;
            neutronProd.visible = true;
            alphaProd.position.set(0, 0, 0);
            neutronProd.position.set(0, 0, 0);
            fusionBurst.visible = true;
            state.telemetry.fusionFusedCount++;
            state.telemetry.fusionLastOutcome = 'Tổng hợp hạt nhân! (+17.6 MeV)';
          }
        } else {
          // Insufficient temperature: stop smoothly at turning distance r_min (larger r_min for lower T)
          const minTurnWorld = 1.05 + ((85 - fus.tempMK) / 85) * 1.45;
          const distRem = sepWorld - minTurnWorld;
          const curSpd = Math.max(0.45, relVel * Math.sqrt(Math.max(0.02, distRem / 4.5)));
          sepWorld -= curSpd * effDt;
          if (sepWorld <= minTurnWorld + 0.04) {
            phase = 'rebound';
            postTimer = 0;
            coulombArc.visible = true;
            state.telemetry.fusionLastOutcome = 'Bị đẩy bật bởi rào thế Coulomb!';
          }
        }

        deuteron.position.set(-sepWorld * 0.5, 0, 0);
        triton.position.set(sepWorld * 0.5, 0, 0);
      } else if (phase === 'rebound') {
        postTimer += effDt;
        sepWorld += (1.5 + postTimer * 3.5) * effDt;
        deuteron.position.set(-sepWorld * 0.5, 0, 0);
        triton.position.set(sepWorld * 0.5, 0, 0);

        coulombArc.material.opacity = Math.max(0, 0.85 * (1 - postTimer * 1.8));
        coulombArc.scale.setScalar(1 + postTimer * 1.8);

        if (sepWorld > 5.8 && fus.autoLaunch) {
          launchPair(state);
        }
      } else if (phase === 'fused') {
        postTimer += effDt;
        // Momentum conservation: Neutron (m=1) flies ~4x faster than Alpha (m=4)!
        alphaProd.position.set(-postTimer * 1.35, postTimer * 0.45, 0);
        alphaProd.rotation.y += effDt * 4.0;
        neutronProd.position.set(postTimer * 4.2, -postTimer * 1.4, 0);

        fusionBurst.scale.setScalar(0.6 + postTimer * 4.2);
        fusionBurst.material.opacity = Math.max(0, 0.9 * (1 - postTimer * 1.3));
        if (fusionBurst.material.opacity <= 0.01) fusionBurst.visible = false;

        if (postTimer > 1.75 && fus.autoLaunch) {
          launchPair(state);
        }
      }

      // Map world separation to femtometers (fm) for the 2D Coulomb Barrier chart [1.5 .. 18 fm]
      state.telemetry.fusionDistFm = phase === 'fused' ? 1.8 : Math.max(2.6, sepWorld * 3.2);
    }

    function getLabels(state) {
      if (phase === 'fused') {
        return [
          { id: 'fus-he', text: '⁴₂He (3.5 MeV)', pos: alphaProd.position.clone().add(new THREE.Vector3(0, 0.48, 0)), cls: 'good' },
          { id: 'fus-n', text: '¹₀n nhanh (14.1 MeV)', pos: neutronProd.position.clone().add(new THREE.Vector3(0, 0.38, 0)), cls: 'accent' },
        ];
      }
      const labels = [
        { id: 'fus-d', text: 'Deuteri (²₁H)', pos: deuteron.position.clone().add(new THREE.Vector3(0, 0.48, 0)), cls: 'accent' },
        { id: 'fus-t', text: 'Triti (³₁H)', pos: triton.position.clone().add(new THREE.Vector3(0, 0.48, 0)), cls: 'warn' },
      ];
      if (phase === 'rebound') {
        labels.push({ id: 'fus-repel', text: '⚡ Lực đẩy tĩnh điện Coulomb!', pos: new THREE.Vector3(0, 0.85, 0), cls: 'warn' });
      }
      return labels;
    }

    return { group, update, getLabels, launchPair };
  }

  NuclearLab.createFusionSim = createFusionSim;
})();
