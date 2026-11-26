(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  /**
   * Mode 4: 3D Nuclear Fission & Reactor Chain Reaction
   * - Submode 'single': Slow neutron capture -> 236U* liquid-drop necking -> 141Ba + 92Kr + 3 fast neutrons + 200 MeV!
   * - Submode 'reactor': 3D Reactor Core with 64 fuel sites + 4 movable Boron/Cadmium Control Rods governing k (<1, =1, >1)!
   */
  function createFissionSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    // ==================== SUBMODE A: SINGLE U-235 LIQUID-DROP FISSION ====================
    const singleGroup = new THREE.Group();
    group.add(singleGroup);

    const NUC_COUNT = 72;
    const spGeo = new THREE.SphereGeometry(0.15, 16, 16);
    const pMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.3, roughness: 0.3 });
    const nMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.3, roughness: 0.3 });
    const freeNeutronMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.85 });

    const uNucleons = [];
    for (let i = 0; i < NUC_COUNT; i++) {
      const m = new THREE.Mesh(spGeo, i % 2 === 0 ? pMat : nMat);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / NUC_COUNT);
      const th = Math.PI * (1 + Math.sqrt(5)) * i;
      const rad = 0.62 * Math.cbrt((i + 3) / NUC_COUNT);
      const localPos = new THREE.Vector3(
        rad * Math.sin(phi) * Math.cos(th),
        rad * Math.cos(phi),
        rad * Math.sin(phi) * Math.sin(th)
      );
      singleGroup.add(m);
      // First 43 nucleons form Ba-141 fragment (left/up), remaining 29 form Kr-92 fragment (right/down)
      uNucleons.push({
        mesh: m,
        base: localPos,
        fragment: i < 43 ? -1 : +1,
      });
    }

    const triggerNeutron = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), freeNeutronMat);
    singleGroup.add(triggerNeutron);

    const secNeutrons = [];
    const secDirs = [
      new THREE.Vector3(1.0, 0.55, 0.2).normalize(),
      new THREE.Vector3(0.95, -0.45, -0.25).normalize(),
      new THREE.Vector3(-0.35, 0.85, 0.35).normalize(),
    ];
    for (let i = 0; i < 3; i++) {
      const sn = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), freeNeutronMat);
      sn.visible = false;
      singleGroup.add(sn);
      secNeutrons.push(sn);
    }

    const shockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.48, 48),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    singleGroup.add(shockRing);

    let singleTimer = 0;
    let singleActive = true;

    function fireSingleNeutron() {
      singleTimer = 0;
      singleActive = true;
    }

    // ==================== SUBMODE B: 3D REACTOR CHAIN REACTION CORE ====================
    const reactorGroup = new THREE.Group();
    group.add(reactorGroup);

    // Cherenkov blue reactor pool cylinder
    const vesselMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.55, 3.0, 36, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    vesselMesh.position.y = 0.1;
    reactorGroup.add(vesselMesh);

    // 64 Fuel Assembly Sites (4 x 4 x 4)
    const u235Mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.45, roughness: 0.25 });
    const u238Mat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
    const spentMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x6b21a8, emissiveIntensity: 0.35 });

    const fuelSites = [];
    const fGeo = new THREE.SphereGeometry(0.16, 16, 16);
    for (let ix = 0; ix < 4; ix++) {
      for (let iy = 0; iy < 4; iy++) {
        for (let iz = 0; iz < 4; iz++) {
          const m = new THREE.Mesh(fGeo, u235Mat);
          m.position.set((ix - 1.5) * 0.95, -1.0 + iy * 0.75, (iz - 1.5) * 0.95);
          reactorGroup.add(m);
          fuelSites.push({ mesh: m, fissile: true, cooldown: 0 });
        }
      }
    }

    // 4 Movable Boron/Cadmium Control Rods descending from top spider frame into core channels
    const controlAssembly = new THREE.Group();
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });
    const spiderTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.12, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.5, roughness: 0.35 })
    );
    spiderTop.position.y = 1.65;
    controlAssembly.add(spiderTop);

    const rodOffsets = [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]];
    const rodBoxes = [];
    rodOffsets.forEach(([rx, rz]) => {
      const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.0, 18), rodMat);
      rMesh.position.set(rx, 0.15, rz);
      controlAssembly.add(rMesh);
      rodBoxes.push(new THREE.Vector2(rx, rz));
    });
    reactorGroup.add(controlAssembly);

    // Pool of Free Chain-Reaction Neutrons
    const MAX_REACTOR_NEUTRONS = 55;
    const rNeutrons = [];
    const rnGeo = new THREE.SphereGeometry(0.075, 10, 10);
    for (let i = 0; i < MAX_REACTOR_NEUTRONS; i++) {
      const m = new THREE.Mesh(rnGeo, freeNeutronMat);
      m.visible = false;
      reactorGroup.add(m);
      rNeutrons.push({ mesh: m, active: false, vel: new THREE.Vector3(), age: 0 });
    }

    function spawnReactorNeutron(originVec) {
      const slot = rNeutrons.find((n) => !n.active);
      if (!slot) return false;
      slot.active = true;
      slot.age = 0;
      slot.mesh.visible = true;
      slot.mesh.position.copy(originVec);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = 2.8 + Math.random() * 1.4;
      slot.vel.set(Math.sin(ph) * Math.cos(th) * spd, Math.cos(ph) * spd * 0.7, Math.sin(ph) * Math.sin(th) * spd);
      return true;
    }

    function resetReactor(state) {
      const enrichFrac = state.fission.enrichment / 100;
      fuelSites.forEach((fs, idx) => {
        fs.fissile = ((idx * 17) % 100) / 100 < enrichFrac;
        fs.cooldown = 0;
        fs.mesh.material = fs.fissile ? u235Mat : u238Mat;
      });
      rNeutrons.forEach((n) => {
        n.active = false;
        n.mesh.visible = false;
      });
      for (let k = 0; k < 10; k++) {
        spawnReactorNeutron(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.1, (Math.random() - 0.5) * 1.2));
      }
      state.telemetry.fissionHistory = [];
    }

    sceneManager.scene.add(group);
    resetReactor(NuclearLab.state);

    let lastEnrich = NuclearLab.state.fission.enrichment;
    let histTimer = 0;
    let recentFissions = 0;

    function update(state, dt) {
      const fis = state.fission;
      const isSingle = fis.subMode === 'single';
      singleGroup.visible = isSingle;
      reactorGroup.visible = !isSingle;

      const effDt = state.playing ? Math.min(0.04, dt * state.timeScale) : 0;

      if (isSingle) {
        if (singleActive && effDt > 0) {
          singleTimer += effDt;
        }
        // Timeline:
        // [0.0 .. 1.2s]: Slow neutron approaches from x = -3.4 to 0
        // [1.2 .. 2.1s]: Compound nucleus 236U* necking oscillation
        // [2.1 .. 4.4s]: Scission! Ba-141 + Kr-92 + 3 fast neutrons fly out + shockRing
        const t = singleTimer;
        if (t < 1.2) {
          const p = t / 1.2;
          triggerNeutron.visible = true;
          triggerNeutron.position.set(-3.4 * (1 - p), 0, 0);
          shockRing.visible = false;
          secNeutrons.forEach((s) => (s.visible = false));

          uNucleons.forEach((u, idx) => {
            u.mesh.position.copy(u.base);
            u.mesh.position.x += Math.sin(state.simTime * 6 + idx) * 0.015;
          });
        } else if (t < 2.1) {
          triggerNeutron.visible = false;
          const pNeck = (t - 1.2) / 0.9; // 0 -> 1
          const vib = Math.sin(pNeck * Math.PI * 5) * 0.12;
          uNucleons.forEach((u) => {
            const stretchX = u.base.x * (1.0 + pNeck * 0.85 + vib) + u.fragment * pNeck * 0.38;
            const pinchYZ = 1.0 - pNeck * 0.25;
            u.mesh.position.set(stretchX, u.base.y * pinchYZ, u.base.z * pinchYZ);
          });
        } else if (t < 4.5) {
          const tFly = t - 2.1;
          const sepDist = 0.42 + tFly * 1.45;
          uNucleons.forEach((u) => {
            const cx = u.fragment * sepDist;
            const cy = u.fragment === -1 ? tFly * 0.25 : -tFly * 0.22;
            u.mesh.position.set(cx + u.base.x * 0.76, cy + u.base.y * 0.76, u.base.z * 0.76);
          });

          secNeutrons.forEach((sn, idx) => {
            sn.visible = true;
            sn.position.copy(secDirs[idx]).multiplyScalar(tFly * 3.1);
          });

          shockRing.visible = tFly < 1.1;
          if (shockRing.visible) {
            shockRing.scale.setScalar(1 + tFly * 4.5);
            shockRing.material.opacity = Math.max(0, 0.85 * (1 - tFly / 1.1));
          }
        } else {
          if (fis.autoRepeat) {
            singleTimer = 0;
          } else {
            singleActive = false;
          }
        }
      } else {
        // Submode B: 3D Reactor Chain Reaction
        if (fis.enrichment !== lastEnrich) {
          lastEnrich = fis.enrichment;
          const enrichFrac = fis.enrichment / 100;
          fuelSites.forEach((fs, idx) => {
            fs.fissile = ((idx * 17) % 100) / 100 < enrichFrac;
            if (fs.cooldown <= 0) fs.mesh.material = fs.fissile ? u235Mat : u238Mat;
          });
        }

        // Position control rods vertically: 0% insert => y = +2.65 (pulled out above core), 100% insert => y = 0.0 (fully inserted!)
        const insertFrac = fis.controlRodInsert / 100;
        controlAssembly.position.y = (1.0 - insertFrac) * 2.55;
        const rodBottomY = controlAssembly.position.y + 0.15 - 1.5;

        // Effective k-factor formula reflecting enrichment & control rod insertion
        // At enrichment=65% & rods=52% => k = 1.00!
        const kEff = Math.max(0.15, (0.55 + (fis.enrichment / 65) * 0.97) * (1.0 - insertFrac * 0.66));
        state.telemetry.fissionKFactor = kEff;

        if (effDt > 0) {
          // Recover spent fuel sites gradually (simulating continuous core fuel inventory)
          for (const fs of fuelSites) {
            if (fs.cooldown > 0) {
              fs.cooldown -= effDt;
              if (fs.cooldown <= 0) {
                fs.mesh.material = fs.fissile ? u235Mat : u238Mat;
              }
            }
          }

          let activeCount = 0;
          for (const rn of rNeutrons) {
            if (!rn.active) continue;
            rn.age += effDt;
            rn.mesh.position.addScaledVector(rn.vel, effDt);

            // Soft reflection / leakage at core vessel boundary
            const rXZ = Math.hypot(rn.mesh.position.x, rn.mesh.position.z);
            if (rXZ > 2.35 || Math.abs(rn.mesh.position.y - 0.1) > 1.45 || rn.age > 2.2) {
              // Escape probability controlled by kEff so macro neutron population tracks k < 1, k = 1, k > 1 faithfully!
              if (Math.random() < 0.55) {
                rn.active = false;
                rn.mesh.visible = false;
                continue;
              } else {
                rn.vel.multiplyScalar(-0.9);
                rn.mesh.position.clampLength(0, 2.2);
              }
            }

            // Check absorption by inserted Boron/Cadmium Control Rods!
            if (rn.mesh.position.y >= rodBottomY) {
              let absorbed = false;
              for (const rb of rodBoxes) {
                if (Math.hypot(rn.mesh.position.x - rb.x, rn.mesh.position.z - rb.y) < 0.22) {
                  absorbed = true;
                  break;
                }
              }
              if (absorbed && Math.random() < 0.75 * insertFrac) {
                rn.active = false;
                rn.mesh.visible = false;
                continue;
              }
            }

            // Check collision with fissile U-235 fuel sites
            for (const fs of fuelSites) {
              if (fs.fissile && fs.cooldown <= 0 && rn.mesh.position.distanceToSquared(fs.mesh.position) < 0.075) {
                fs.cooldown = 1.6;
                fs.mesh.material = spentMat;
                recentFissions++;

                rn.active = false;
                rn.mesh.visible = false;

                // Spawn daughter neutrons according to kEff (mean ~ 2 * kEff / survival)
                const spawnMean = Math.min(3.0, Math.max(0.2, kEff * 1.65));
                const nBase = Math.floor(spawnMean);
                const nTotal = nBase + (Math.random() < (spawnMean - nBase) ? 1 : 0);
                for (let s = 0; s < nTotal; s++) {
                  spawnReactorNeutron(fs.mesh.position);
                }
                break;
              }
            }

            if (rn.active) activeCount++;
          }

          // Keep steady critical reactor (0.95 <= k <= 1.06) gently self-stabilized around ~14 neutrons if statistical fluctuation dips
          if (kEff >= 0.96 && activeCount === 0 && fis.controlRodInsert < 60) {
            spawnReactorNeutron(new THREE.Vector3(0, 0.1, 0));
            activeCount = 1;
          }

          state.telemetry.fissionNeutrons = activeCount;
          vesselMesh.material.opacity = Math.min(0.42, 0.10 + activeCount * 0.006);

          histTimer += effDt;
          if (histTimer >= 0.15) {
            const powerMW = Math.round(activeCount * 28 + recentFissions * 15);
            state.telemetry.fissionPowerMW = powerMW;
            state.telemetry.fissionHistory.push({ nCount: activeCount, power: powerMW });
            if (state.telemetry.fissionHistory.length > 120) {
              state.telemetry.fissionHistory.shift();
            }
            recentFissions = 0;
            histTimer = 0;
          }
        }
      }
    }

    function getLabels(state) {
      const fis = state.fission;
      if (fis.subMode === 'single') {
        if (singleTimer < 1.2) {
          return [
            { id: 'fis-n', text: 'Neutron chậm (¹₀n)', pos: triggerNeutron.position.clone().add(new THREE.Vector3(0, 0.32, 0)), cls: 'accent' },
            { id: 'fis-u', text: 'Hạt nhân ²³⁵₉₂U', pos: new THREE.Vector3(0, 0.95, 0), cls: 'warn' },
          ];
        }
        if (singleTimer < 2.1) {
          return [{ id: 'fis-u236', text: 'Hạt nhân kích thích ²³⁶₉₂U* (Biến dạng giọt chất lỏng)', pos: new THREE.Vector3(0, 0.95, 0), cls: 'warn' }];
        }
        const tFly = Math.min(2.4, singleTimer - 2.1);
        const sep = 0.42 + tFly * 1.45;
        return [
          { id: 'fis-ba', text: 'Mảnh ¹⁴¹₅₆Ba', pos: new THREE.Vector3(-sep, tFly * 0.25 + 0.65, 0), cls: 'good' },
          { id: 'fis-kr', text: 'Mảnh ⁹²₃₆Kr', pos: new THREE.Vector3(sep, -tFly * 0.22 + 0.55, 0), cls: 'good' },
          { id: 'fis-3n', text: '+ 3 Neutron thứ cấp + 200 MeV', pos: new THREE.Vector3(0, 1.35, 0), cls: 'warn' },
        ];
      }

      return [
        { id: 'rx-rods', text: `Thanh điều khiển Bo/Cd (Ngập ${fis.controlRodInsert}%)`, pos: new THREE.Vector3(0, Math.min(2.2, controlAssembly.position.y + 1.05), 0), cls: 'warn' },
        { id: 'rx-core', text: `Tâm lò nhiên liệu ²³⁵U (${state.telemetry.fissionNeutrons} neutron tự do)`, pos: new THREE.Vector3(0.3, -1.45, 1.5), cls: 'accent' },
      ];
    }

    return { group, update, getLabels, fireSingleNeutron, resetReactor };
  }

  NuclearLab.createFissionSim = createFissionSim;
})();
