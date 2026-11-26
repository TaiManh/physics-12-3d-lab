(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  // Longitudinal 3D Air Particle Cloud Vertex Shader
  const PARTICLE_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uFreq;
    uniform float uSpeed;
    uniform float uDist;
    uniform float uPhaseRad;
    uniform float uAmp1;
    uniform float uAmp2;
    uniform float uPixelRatio;

    varying float vPressure;

    void main() {
      vec3 eqPos = position;

      float lambda = uSpeed / max(1.0, uFreq);
      // Visual time scaling: actual 343 Hz would blur at 60Hz refresh, so we scale visual wave cycles
      // while preserving the EXACT spatial wavelength lambda = v / f and phase difference!
      float visualOmega = 6.28318530718 * (1.8 + uFreq * 0.0035);
      float k = 6.28318530718 / lambda;

      vec3 s1 = vec3(-0.5 * uDist, 0.0, 0.0);
      vec3 s2 = vec3( 0.5 * uDist, 0.0, 0.0);

      vec3 v1 = eqPos - s1;
      vec3 v2 = eqPos - s2;
      float r1 = max(0.22, length(v1));
      float r2 = max(0.22, length(v2));

      vec3 dir1 = v1 / r1;
      vec3 dir2 = v2 / r2;

      float th1 = visualOmega * uTime - k * r1;
      float th2 = visualOmega * uTime - k * r2 + uPhaseRad;

      // Longitudinal displacement u(r,t) along wave propagation vector!
      float dispScale = 0.095;
      vec3 disp = dir1 * (uAmp1 * dispScale * sin(th1))
                + dir2 * (uAmp2 * dispScale * sin(th2));

      // Acoustic pressure p is 90 deg out of phase with displacement (compression = -div u ~ cos)
      float p1 = uAmp1 * cos(th1);
      float p2 = uAmp2 * cos(th2);
      vPressure = clamp((p1 + p2) / max(0.35, uAmp1 + uAmp2), -1.0, 1.0);

      vec3 finalPos = eqPos + disp;
      vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);

      // Compressed regions appear slightly denser/brighter
      float baseSize = 4.6 + 1.8 * max(0.0, vPressure);
      gl_PointSize = baseSize * uPixelRatio * (4.5 / max(1.2, -mvPosition.z));
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const PARTICLE_FRAGMENT_SHADER = `
    varying float vPressure;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float d = length(uv);
      if (d > 0.5) discard;

      float soft = smoothstep(0.5, 0.12, d);

      // Compression (+p): warm cyan-amber; Equilibrium (0): slate blue; Rarefaction (-p): deep indigo
      vec3 rareCol = vec3(0.14, 0.32, 0.78);
      vec3 eqCol   = vec3(0.38, 0.52, 0.68);
      vec3 compCol = vec3(0.98, 0.68, 0.22);

      vec3 col = vPressure >= 0.0
        ? mix(eqCol, compCol, vPressure)
        : mix(eqCol, rareCol, -vPressure);

      float alpha = soft * (0.28 + 0.52 * abs(vPressure));
      gl_FragColor = vec4(col, alpha);
    }
  `;

  // Horizontal Acoustic Pressure Slice Plane Shader
  const SLICE_VERTEX_SHADER = `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const SLICE_FRAGMENT_SHADER = `
    uniform float uTime;
    uniform float uFreq;
    uniform float uSpeed;
    uniform float uDist;
    uniform float uPhaseRad;
    uniform float uAmp1;
    uniform float uAmp2;
    uniform float uShowHyperbola;

    varying vec3 vWorldPos;

    void main() {
      float lambda = uSpeed / max(1.0, uFreq);
      float visualOmega = 6.28318530718 * (1.8 + uFreq * 0.0035);
      float k = 6.28318530718 / lambda;

      vec3 s1 = vec3(-0.5 * uDist, 0.0, 0.0);
      vec3 s2 = vec3( 0.5 * uDist, 0.0, 0.0);

      float r1 = length(vWorldPos - s1);
      float r2 = length(vWorldPos - s2);

      float p1 = uAmp1 * cos(visualOmega * uTime - k * r1);
      float p2 = uAmp2 * cos(visualOmega * uTime - k * r2 + uPhaseRad);
      float pNorm = clamp((p1 + p2) / max(0.35, uAmp1 + uAmp2), -1.0, 1.0);

      // Acoustic pressure map: Compression (Amber/Coral), Node (Dark Slate), Rarefaction (Cyan/Blue)
      vec3 negCol = vec3(0.05, 0.52, 0.88);
      vec3 zeroCol = vec3(0.06, 0.09, 0.16);
      vec3 posCol = vec3(0.96, 0.45, 0.20);

      vec3 col = pNorm >= 0.0
        ? mix(zeroCol, posCol, pNorm)
        : mix(zeroCol, negCol, -pNorm);

      // Subtle 0.5m acoustic chamber grid
      vec2 grid = abs(fract(vWorldPos.xz * 2.0 - 0.5) - 0.5) / fwidth(vWorldPos.xz * 2.0);
      float gLine = 1.0 - min(min(grid.x, grid.y), 1.0);
      col = mix(col, vec3(0.65, 0.78, 0.95), gLine * 0.08);

      // Hyperbola nodal/antinodal lines on the slice plane
      if (uShowHyperbola > 0.5 && uAmp1 > 0.01 && uAmp2 > 0.01) {
        // Project onto plane passing through speakers for clean hyperbolas
        float d1Planar = length(vWorldPos.xz - vec2(-0.5 * uDist, 0.0));
        float d2Planar = length(vWorldPos.xz - vec2( 0.5 * uDist, 0.0));
        if (d1Planar > 0.18 && d2Planar > 0.18 && abs(d2Planar - d1Planar) < uDist - 0.03) {
          float order = (d2Planar - d1Planar) / lambda - uPhaseRad / 6.28318530718;
          float fw = max(fwidth(order), 0.0025);

          float distMax = abs(fract(order + 0.5) - 0.5);
          float maxMask = 1.0 - smoothstep(fw * 0.9, fw * 2.2, distMax);

          float distMin = abs(fract(order) - 0.5);
          float dash = step(0.45, fract((d1Planar + d2Planar) * 2.2));
          float minMask = (1.0 - smoothstep(fw * 0.85, fw * 2.1, distMin)) * dash;

          col = mix(col, vec3(0.35, 0.98, 0.72), maxMask * 0.82);
          col = mix(col, vec3(1.0, 0.38, 0.55), minMask * 0.85);
        }
      }

      gl_FragColor = vec4(col, 0.84);
    }
  `;

  function createSoundSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    const sharedUniforms = {
      uTime: { value: 0 },
      uFreq: { value: 343 },
      uSpeed: { value: 343 },
      uDist: { value: 2.5 },
      uPhaseRad: { value: 0 },
      uAmp1: { value: 1.0 },
      uAmp2: { value: 1.0 },
      uShowHyperbola: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    };

    // 1. Acoustic Chamber Wireframe Box & Floor Reference
    const chamberW = 6.8;
    const chamberH = 2.6;
    const chamberD = 5.2;
    const chamberGeo = new THREE.BoxGeometry(chamberW, chamberH, chamberD);
    const chamberEdges = new THREE.EdgesGeometry(chamberGeo);
    const chamberFrame = new THREE.LineSegments(
      chamberEdges,
      new THREE.LineBasicMaterial({ color: 0x1e3a5f, transparent: true, opacity: 0.55 })
    );
    chamberFrame.position.set(0, 0, 1.5);
    group.add(chamberFrame);

    // 2. 3D Studio Monitor Speakers (S1 & S2)
    function buildSpeaker() {
      const spk = new THREE.Group();

      const cabinetMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.4,
        metalness: 0.35,
      });
      const baffleMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.6,
      });
      const coneMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        side: THREE.DoubleSide,
      });

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.64, 0.38), cabinetMat);
      cabinet.position.z = -0.19;

      const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.60, 0.03), baffleMat);
      baffle.position.z = 0.0;

      const wooferRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.018, 14, 32),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.25 })
      );
      wooferRim.position.set(0, -0.06, 0.02);

      // Vibrating woofer cone
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.07, 28, 1, true), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(0, -0.06, 0.0);

      const dustCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.2 })
      );
      dustCap.position.set(0, -0.06, 0.02);

      const tweeter = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.15 })
      );
      tweeter.position.set(0, 0.16, 0.015);

      // Floor stand
      const standPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.035, 0.98, 14),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
      );
      standPole.position.set(0, -0.81, -0.19);

      const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 20), cabinetMat);
      standBase.position.set(0, -1.28, -0.19);

      spk.add(cabinet, baffle, wooferRim, cone, dustCap, tweeter, standPole, standBase);
      spk.userData.cone = cone;
      spk.userData.dustCap = dustCap;
      return spk;
    }

    const speaker1 = buildSpeaker();
    const speaker2 = buildSpeaker();
    group.add(speaker1, speaker2);

    // 3. 3D Longitudinal Air Particle Cloud (Adaptive LOD for mobile vs desktop)
    const isMob = window.innerWidth <= 860;
    const nx = isMob ? 24 : 34, ny = isMob ? 8 : 11, nz = isMob ? 28 : 40;
    const totalParticles = nx * ny * nz;
    const positions = new Float32Array(totalParticles * 3);
    let idx = 0;

    // Deterministic pseudo-random jitter so particles look organic like air molecules
    let seed = 1337;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646 - 0.5;
    }

    for (let ix = 0; ix < nx; ix++) {
      for (let iy = 0; iy < ny; iy++) {
        for (let iz = 0; iz < nz; iz++) {
          const x = -3.2 + (6.4 * ix) / (nx - 1) + rand() * 0.12;
          const y = -1.1 + (2.2 * iy) / (ny - 1) + rand() * 0.12;
          const z = -0.8 + (4.8 * iz) / (nz - 1) + rand() * 0.10;
          positions[idx++] = x;
          positions[idx++] = y;
          positions[idx++] = z;
        }
      }
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const particleMat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const particleCloud = new THREE.Points(particleGeo, particleMat);
    group.add(particleCloud);

    // 4. Movable 3D Horizontal Pressure Slice Plane
    const sliceGeo = new THREE.PlaneGeometry(chamberW - 0.1, chamberD - 0.1);
    sliceGeo.rotateX(-Math.PI / 2);
    const sliceMat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      vertexShader: SLICE_VERTEX_SHADER,
      fragmentShader: SLICE_FRAGMENT_SHADER,
      transparent: true,
      side: THREE.DoubleSide,
      extensions: { derivatives: true },
    });
    const sliceMesh = new THREE.Mesh(sliceGeo, sliceMat);
    sliceMesh.position.set(0, -0.35, 1.5);
    group.add(sliceMesh);

    // 5. Interactive 3D Condenser Microphone M
    const micGroup = new THREE.Group();
    const micCapsuleMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      metalness: 0.4,
      roughness: 0.25,
    });
    const micBodyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.75,
      roughness: 0.2,
    });

    const micCapsule = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 20), micCapsuleMat);
    const micBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.34, 16), micBodyMat);
    micBody.position.y = -0.20;
    const micStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.025, 0.95, 12),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 })
    );
    micStand.position.y = -0.82;
    const micBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.04, 20),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    micBase.position.y = -1.28;

    // Pulsing acoustic pickup halo around capsule
    const micHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 0.22, 32),
      new THREE.MeshBasicMaterial({ color: 0x6ee7b7, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    micHalo.rotation.x = -Math.PI / 2;

    // Invisible hit target for easy dragging on horizontal plane
    const micHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    micHit.userData.dragType = 'mic';
    micCapsule.userData.dragType = 'mic';
    micBody.userData.dragType = 'mic';

    micGroup.add(micCapsule, micBody, micStand, micBase, micHalo, micHit);
    group.add(micGroup);
    sceneManager.registerHandle(micHit);

    // Distance lines from S1 and S2 to Microphone M
    const pathGeo1 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const pathGeo2 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const pathLine1 = new THREE.Line(
      pathGeo1,
      new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 0.14, gapSize: 0.09 })
    );
    const pathLine2 = new THREE.Line(
      pathGeo2,
      new THREE.LineDashedMaterial({ color: 0xfbbf24, dashSize: 0.14, gapSize: 0.09 })
    );
    group.add(pathLine1, pathLine2);

    sceneManager.scene.add(group);

    function update(state) {
      const s = state.sound;
      const t = state.simTime;
      const phaseRad = (s.phaseDeg * Math.PI) / 180;
      const a1 = s.amp1 / 100;
      const a2 = s.amp2 / 100;

      sharedUniforms.uTime.value = t;
      sharedUniforms.uFreq.value = s.freq;
      sharedUniforms.uSpeed.value = s.speed;
      sharedUniforms.uDist.value = s.dist;
      sharedUniforms.uPhaseRad.value = phaseRad;
      sharedUniforms.uAmp1.value = a1;
      sharedUniforms.uAmp2.value = a2;
      sharedUniforms.uShowHyperbola.value = s.showHyperbola ? 1.0 : 0.0;

      // Position & animate speakers S1 & S2
      speaker1.position.set(-s.dist * 0.5, 0, 0);
      speaker2.position.set(s.dist * 0.5, 0, 0);

      const visualOmega = 2 * Math.PI * (1.8 + s.freq * 0.0035);
      const excursion1 = Math.sin(visualOmega * t) * 0.028 * a1;
      const excursion2 = Math.sin(visualOmega * t + phaseRad) * 0.028 * a2;
      speaker1.userData.cone.position.z = excursion1;
      speaker1.userData.dustCap.position.z = 0.02 + excursion1;
      speaker2.userData.cone.position.z = excursion2;
      speaker2.userData.dustCap.position.z = 0.02 + excursion2;

      // View mode visibility
      particleCloud.visible = s.viewMode === 'both' || s.viewMode === 'particles';
      sliceMesh.visible = s.viewMode === 'both' || s.viewMode === 'slice';
      sliceMesh.position.y = s.sliceY;

      // Microphone M position & live loudness halo pulse
      micGroup.visible = state.showProbe;
      pathLine1.visible = state.showProbe && a1 > 0.01;
      pathLine2.visible = state.showProbe && a2 > 0.01;

      if (state.showProbe) {
        micGroup.position.set(s.micX, 0, s.micZ);
        const relAmp = WaveLab.audioEngine.lastRelativeAmp || 0;
        const haloScale = 0.8 + relAmp * 0.95;
        micHalo.scale.setScalar(haloScale);
        micCapsuleMat.emissiveIntensity = 0.25 + relAmp * 0.95;

        const p1 = pathLine1.geometry.attributes.position;
        p1.setXYZ(0, -s.dist * 0.5, 0, 0.04);
        p1.setXYZ(1, s.micX, 0, s.micZ);
        p1.needsUpdate = true;
        pathLine1.computeLineDistances();

        const p2 = pathLine2.geometry.attributes.position;
        p2.setXYZ(0, s.dist * 0.5, 0, 0.04);
        p2.setXYZ(1, s.micX, 0, s.micZ);
        p2.needsUpdate = true;
        pathLine2.computeLineDistances();
      }
    }

    function getLabels(state) {
      const s = state.sound;
      const labels = [
        {
          id: 'sound-s1',
          text: 'Loa S₁',
          pos: new THREE.Vector3(-s.dist * 0.5, 0.42, 0),
          cls: 'source',
        },
        {
          id: 'sound-s2',
          text: 'Loa S₂',
          pos: new THREE.Vector3(s.dist * 0.5, 0.42, 0),
          cls: 'source',
        },
      ];

      if (state.showProbe) {
        labels.push({
          id: 'sound-mic',
          text: `🎤 Micro M (${s.micX.toFixed(2)}, ${s.micZ.toFixed(2)} m)`,
          pos: new THREE.Vector3(s.micX, 0.26, s.micZ),
          cls: 'probe',
        });
      }
      return labels;
    }

    return { group, update, getLabels };
  }

  WaveLab.createSoundSim = createSoundSim;
})();
