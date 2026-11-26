(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  /**
   * Mode 2: 3D Nuclear Structure, Mass Defect (Delta m) & Dual-Pan Mass Balance Scale
   * Visualizes up to 238 3D nucleons (Z red Protons + N blue Neutrons), nuclear radius shell R = 1.2 A^(1/3) fm,
   * and smoothly separates them onto a 3D Balance Scale showing (Z*m_p + N*m_n) > m_X!
   */
  function createStructureSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    const MAX_NUCLEONS = 240;

    // 1. Proton (+e) and Neutron (0) 3D Sphere Pools
    const nucleonGeo = new THREE.SphereGeometry(0.18, 20, 20);
    const protonMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xbe123c,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.15,
    });
    const neutronMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.32,
      roughness: 0.28,
      metalness: 0.15,
    });

    const nucleonMeshes = [];
    const boundCoords = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    // Precompute compact 3D liquid-drop sphere packing coordinates
    for (let i = 0; i < MAX_NUCLEONS; i++) {
      const m = new THREE.Mesh(nucleonGeo, protonMat);
      m.visible = false;
      group.add(m);
      nucleonMeshes.push(m);

      if (i === 0) {
        boundCoords.push(new THREE.Vector3(0, 0, 0));
      } else {
        // Concentric spherical shell packing
        const rShell = 0.27 * Math.cbrt(i + 0.5);
        const yNorm = 1 - (2 * ((i * 7) % (i + 1))) / (i + 1);
        const yFib = 1 - (2 * (i + 0.5)) / MAX_NUCLEONS;
        const radXZ = Math.sqrt(Math.max(0, 1 - yFib * yFib));
        const theta = goldenAngle * i * 3.7;
        boundCoords.push(
          new THREE.Vector3(
            rShell * radXZ * Math.cos(theta),
            rShell * yFib,
            rShell * radXZ * Math.sin(theta)
          )
        );
      }
      // Sort boundCoords after loop by distance from origin so small A (like He-4, C-12) forms a tight central cluster!
    }

    // Recompute clean tight concentric packing for indices 0..MAX_NUCLEONS-1
    boundCoords.length = 0;
    const candidates = [];
    for (let ix = -5; ix <= 5; ix++) {
      for (let iy = -5; iy <= 5; iy++) {
        for (let iz = -5; iz <= 5; iz++) {
          // FCC lattice points for realistic close-packed nucleons!
          if ((Math.abs(ix + iy + iz) % 2) === 0) {
            const v = new THREE.Vector3(ix * 0.22, iy * 0.22, iz * 0.22);
            candidates.push(v);
          }
        }
      }
    }
    candidates.sort((a, b) => a.lengthSq() - b.lengthSq());
    for (let i = 0; i < MAX_NUCLEONS; i++) {
      boundCoords.push(candidates[i] || new THREE.Vector3());
    }

    // 2. Translucent Nuclear Radius Shell R = 1.2 * A^(1/3) fm
    const shellMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 36, 36),
      new THREE.MeshPhysicalMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.12,
        roughness: 0.15,
        depthWrite: false,
      })
    );
    const shellWire = new THREE.Mesh(
      new THREE.SphereGeometry(1.005, 24, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        wireframe: true,
        transparent: true,
        opacity: 0.18,
      })
    );
    shellMesh.position.y = 0.55;
    shellWire.position.y = 0.55;
    group.add(shellMesh, shellWire);

    // 3. 3D Dual-Pan Mass Defect Balance Scale (Positioned cleanly above bottom HUD!)
    const scaleGroup = new THREE.Group();
    scaleGroup.position.set(0.25, -0.55, 0);

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.75, roughness: 0.25 });

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.35, 0.9, 20), metalMat);
    pedestal.position.y = 0.05;

    const beamPivot = new THREE.Group();
    beamPivot.position.y = 0.52;

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.07, 0.10), brassMat);
    beamPivot.add(crossBeam);

    // Left Pan: Free Nucleons (Z*m_p + N*m_n — HEAVIER!)
    const leftPan = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.84, 0.06, 28), metalMat);
    leftPan.position.set(-1.65, -0.35, 0);
    const leftStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 10), brassMat);
    leftStem.position.set(-1.65, -0.18, 0);

    // Right Pan: Ghost Reference Bound Nucleus m_X (LIGHTER by Delta m!)
    const rightPan = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.84, 0.06, 28), metalMat);
    rightPan.position.set(1.65, -0.35, 0);
    const rightStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 10), brassMat);
    rightStem.position.set(1.65, -0.18, 0);

    const refBoundGhost = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        emissive: 0x6d28d9,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.85,
      })
    );
    refBoundGhost.position.set(1.65, 0.12, 0);

    beamPivot.add(leftPan, leftStem, rightPan, rightStem, refBoundGhost);
    scaleGroup.add(pedestal, beamPivot);
    group.add(scaleGroup);

    sceneManager.scene.add(group);

    function update(state) {
      const st = state.structure;
      const Z = st.Z;
      const N = st.N;
      const A = Math.min(MAX_NUCLEONS, Z + N);
      const split = st.splitAmount / 100.0; // 0..1 when slider is 0..100, or if already 0..1 handle both!
      const sFactor = st.splitAmount > 1.01 ? st.splitAmount / 100.0 : st.splitAmount;

      const info = NuclearLab.getNuclideInfo(Z, N);
      const t = state.simTime;

      // Tilt balance beam when separated: Left side (free nucleons) is heavier by deltaMU!
      scaleGroup.visible = sFactor > 0.04;
      const tiltAngle = sFactor * Math.min(0.18, 0.05 + info.deltaMU * 0.45);
      beamPivot.rotation.z = tiltAngle;

      const leftPanWorldY = -0.55 + 0.52 - Math.sin(tiltAngle) * 1.65;

      // Arrange nucleons: alternate protons & neutrons evenly inside bound cluster
      let pPlaced = 0, nPlaced = 0;
      for (let i = 0; i < MAX_NUCLEONS; i++) {
        const mesh = nucleonMeshes[i];
        if (i >= A) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;

        // Assign proton vs neutron evenly so cluster looks realistically mixed
        let isProton = false;
        if (pPlaced < Z && (nPlaced >= N || (pPlaced / Math.max(1, Z)) <= (nPlaced / Math.max(1, N)))) {
          isProton = true;
          pPlaced++;
        } else {
          nPlaced++;
        }
        mesh.material = isProton ? protonMat : neutronMat;

        const baseBound = boundCoords[i];
        const jiggle = st.animateJiggle && state.playing ? 0.022 : 0;
        const jx = Math.sin(t * 7.5 + i * 1.7) * jiggle;
        const jy = Math.cos(t * 8.1 + i * 2.3) * jiggle;
        const jz = Math.sin(t * 6.8 + i * 3.1) * jiggle;

        const bx = baseBound.x + jx;
        const by = 0.55 + baseBound.y + jy;
        const bz = baseBound.z + jz;

        if (sFactor < 0.005) {
          mesh.position.set(bx, by, bz);
        } else {
          // Separated target on Left Scale Pan (-2.1, leftPanWorldY, 0): group Protons front-left, Neutrons back-left
          const idxGroup = isProton ? pPlaced - 1 : nPlaced - 1;
          const cols = Math.max(2, Math.ceil(Math.cbrt(Math.max(1, isProton ? Z : N))));
          const gx = (idxGroup % cols) - (cols - 1) * 0.5;
          const gz = (Math.floor(idxGroup / cols) % cols) - (cols - 1) * 0.5;
          const gy = Math.floor(idxGroup / (cols * cols));

          const sepX = -1.40 + (isProton ? -0.36 : 0.36) + gx * 0.19;
          const sepY = leftPanWorldY + 0.05 + gy * 0.21;
          const sepZ = gz * 0.19;

          mesh.position.set(
            bx + (sepX - bx) * sFactor,
            by + (sepY - by) * sFactor,
            bz + (sepZ - bz) * sFactor
          );
        }
      }

      // Update Nuclear Radius Shell
      const maxBoundDist = A <= 1 ? 0.24 : boundCoords[Math.min(A - 1, MAX_NUCLEONS - 1)].length() + 0.22;
      shellMesh.visible = st.showShell && sFactor < 0.25;
      shellWire.visible = st.showShell && sFactor < 0.25;
      shellMesh.scale.setScalar(maxBoundDist);
      shellWire.scale.setScalar(maxBoundDist);

      refBoundGhost.scale.setScalar(Math.min(1.4, 0.55 + Math.cbrt(A) * 0.14));
    }

    function getLabels(state) {
      const st = state.structure;
      const sFactor = st.splitAmount > 1.01 ? st.splitAmount / 100.0 : st.splitAmount;
      const info = NuclearLab.getNuclideInfo(st.Z, st.N);

      if (sFactor > 0.35) {
        return [
          {
            id: 'struct-left-pan',
            text: `${info.Z}p + ${info.N}n rời: ${info.rawNucleonMassU.toFixed(4)} u (Nặng hơn)`,
            pos: new THREE.Vector3(-1.40, 1.05, 0),
            cls: 'warn',
          },
          {
            id: 'struct-right-pan',
            text: `${info.sym}-${info.A}: ${info.massU.toFixed(4)} u (Δm = ${info.deltaMU.toFixed(4)} u)`,
            pos: new THREE.Vector3(1.85, 1.15, 0),
            cls: 'good',
          },
        ];
      }

      return [
        {
          id: 'struct-nucleus',
          text: `${info.name} (${info.Z} Proton đỏ • ${info.N} Neutron xanh)`,
          pos: new THREE.Vector3(0, 1.95, 0),
          cls: 'accent',
        },
        {
          id: 'struct-radius',
          text: `R = ${info.radiusFm.toFixed(2)} fm`,
          pos: new THREE.Vector3(1.35, 0.55, 0),
          cls: 'warn',
        },
      ];
    }

    return { group, update, getLabels };
  }

  NuclearLab.createStructureSim = createStructureSim;
})();
