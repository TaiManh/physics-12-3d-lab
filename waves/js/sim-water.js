(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  const WATER_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uFreq;
    uniform float uSpeed;
    uniform float uDist;
    uniform float uPhaseRad;
    uniform float uAmp1;
    uniform float uAmp2;
    uniform float uDamping;

    varying vec3 vWorldPos;
    varying vec3 vNormalCalc;
    varying float vWaveHeight;
    varying float vMaxAmpRef;

    void main() {
      vec3 pos = position;

      float lambda = uSpeed / max(0.001, uFreq);
      float k = 6.28318530718 / lambda;
      float omega = 6.28318530718 * uFreq;

      vec2 s1 = vec2(-0.5 * uDist, 0.0);
      vec2 s2 = vec2( 0.5 * uDist, 0.0);

      vec2 p = pos.xz;
      vec2 rVec1 = p - s1;
      vec2 rVec2 = p - s2;

      float r1 = length(rVec1);
      float r2 = length(rVec2);

      float att1 = mix(1.0, 1.0 / sqrt(max(0.6, r1 * 0.6)), uDamping);
      float att2 = mix(1.0, 1.0 / sqrt(max(0.6, r2 * 0.6)), uDamping);

      // Convert mm amplitude to 3D visual cm displacement (0.085 cm per mm for vivid 3D crests)
      float hScale = 0.085;
      float a1 = uAmp1 * hScale * att1;
      float a2 = uAmp2 * hScale * att2;

      float th1 = omega * uTime - k * r1;
      float th2 = omega * uTime - k * r2 + uPhaseRad;

      float u1 = a1 * sin(th1);
      float u2 = a2 * sin(th2);
      float u = u1 + u2;

      // Analytical gradient du/dx and du/dz for accurate specular & Fresnel shading
      vec2 dir1 = rVec1 / max(0.18, r1);
      vec2 dir2 = rVec2 / max(0.18, r2);
      vec2 grad = -a1 * k * cos(th1) * dir1 - a2 * k * cos(th2) * dir2;

      pos.y += u;

      vWaveHeight = u;
      vMaxAmpRef = max(0.15, (uAmp1 + uAmp2) * hScale);
      vNormalCalc = normalize(vec3(-grad.x, 1.0, -grad.y));
      vWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const WATER_FRAGMENT_SHADER = `
    uniform float uFreq;
    uniform float uSpeed;
    uniform float uDist;
    uniform float uPhaseRad;
    uniform float uAmp1;
    uniform float uAmp2;
    uniform float uShowHyperbola;
    uniform int uPalette;

    varying vec3 vWorldPos;
    varying vec3 vNormalCalc;
    varying float vWaveHeight;
    varying float vMaxAmpRef;

    void main() {
      vec3 N = normalize(vNormalCalc);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L1 = normalize(vec3(0.45, 0.85, 0.35));
      vec3 L2 = normalize(vec3(-0.5, 0.6, -0.4));

      float normH = clamp(vWaveHeight / vMaxAmpRef, -1.0, 1.0);
      vec3 baseColor;

      if (uPalette == 0) {
        // 3D Reflective Ocean Water
        vec3 deepCol = vec3(0.018, 0.14, 0.32);
        vec3 midCol  = vec3(0.04, 0.36, 0.62);
        vec3 crestCol = vec3(0.32, 0.78, 0.96);

        float tCol = normH * 0.5 + 0.5;
        baseColor = mix(deepCol, midCol, smoothstep(0.0, 0.55, tCol));
        baseColor = mix(baseColor, crestCol, smoothstep(0.52, 1.0, tCol));

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 skyCol = vec3(0.42, 0.72, 0.98);
        baseColor = mix(baseColor, skyCol, fresnel * 0.45);

        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 72.0);
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0), 28.0);

        baseColor += vec3(0.95, 0.98, 1.0) * spec1 * 0.65 + vec3(0.25, 0.65, 0.95) * spec2 * 0.22;
      } else if (uPalette == 1) {
        // Optical Shadowgraph Ripple Tank (classic classroom projection)
        float caustic = clamp(0.52 + normH * 0.48 + (1.0 - N.y) * 0.35, 0.04, 1.0);
        baseColor = mix(vec3(0.03, 0.06, 0.10), vec3(0.86, 0.94, 0.98), caustic);
      } else {
        // Scientific +/- Displacement Heatmap
        vec3 negCol = vec3(0.08, 0.52, 0.95);
        vec3 zeroCol = vec3(0.07, 0.10, 0.17);
        vec3 posCol = vec3(0.98, 0.62, 0.14);
        baseColor = normH >= 0.0
          ? mix(zeroCol, posCol, normH)
          : mix(zeroCol, negCol, -normH);
        vec3 H1 = normalize(L1 + V);
        baseColor += vec3(0.35) * pow(max(dot(N, H1), 0.0), 45.0);
      }

      // Subtle coordinate grid every 2 cm on the water surface
      vec2 grid = abs(fract(vWorldPos.xz / 2.0 - 0.5) - 0.5) / fwidth(vWorldPos.xz / 2.0);
      float gridLine = 1.0 - min(min(grid.x, grid.y), 1.0);
      baseColor = mix(baseColor, vec3(0.75, 0.88, 1.0), gridLine * 0.06);

      // Hyperbola Constructive (Maxima) & Destructive (Minima) overlay
      if (uShowHyperbola > 0.5 && uAmp1 > 0.01 && uAmp2 > 0.01) {
        float lambda = uSpeed / max(0.001, uFreq);
        float r1 = length(vWorldPos.xz - vec2(-0.5 * uDist, 0.0));
        float r2 = length(vWorldPos.xz - vec2( 0.5 * uDist, 0.0));

        // Only draw outside immediate source singularities and inside valid |r2 - r1| < d - 0.06
        if (r1 > 0.45 && r2 > 0.45 && abs(r2 - r1) < uDist - 0.08) {
          float order = (r2 - r1) / lambda - uPhaseRad / 6.28318530718;
          float fw = max(fwidth(order), 0.002);

          // Maxima: order == integer (solid bright emerald-white curve)
          float distMax = abs(fract(order + 0.5) - 0.5);
          float maxMask = 1.0 - smoothstep(fw * 0.85, fw * 2.1, distMax);

          // Minima: order == half-integer (dashed rose-amber curve)
          float distMin = abs(fract(order) - 0.5);
          float dash = step(0.42, fract((r1 + r2) * 0.55));
          float minMask = (1.0 - smoothstep(fw * 0.8, fw * 2.0, distMin)) * dash;

          baseColor = mix(baseColor, vec3(0.45, 1.0, 0.78), maxMask * 0.82);
          baseColor = mix(baseColor, vec3(1.0, 0.42, 0.58), minMask * 0.82);
        }
      }

      gl_FragColor = vec4(baseColor, 0.95);
    }
  `;

  function createWaterSim(sceneManager) {
    const group = new THREE.Group();
    const TANK_SIZE = 28.0; // 28 cm x 28 cm

    // 1. Water Surface Mesh (Adaptive LOD: 132x132 on mobile phones for cool 60 FPS, 220x220 on desktop)
    const waterSegs = window.innerWidth <= 860 ? 132 : 220;
    const waterGeo = new THREE.PlaneGeometry(TANK_SIZE, TANK_SIZE, waterSegs, waterSegs);
    waterGeo.rotateX(-Math.PI / 2);

    const uniforms = {
      uTime: { value: 0 },
      uFreq: { value: 4.0 },
      uSpeed: { value: 12.0 },
      uDist: { value: 10.0 },
      uPhaseRad: { value: 0 },
      uAmp1: { value: 5.0 },
      uAmp2: { value: 5.0 },
      uDamping: { value: 0 },
      uShowHyperbola: { value: 1 },
      uPalette: { value: 0 },
    };

    const waterMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      transparent: true,
      extensions: { derivatives: true },
    });

    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    group.add(waterMesh);

    // 2. Ripple Tank Basin & Glass Rim
    const floorGeo = new THREE.PlaneGeometry(TANK_SIZE + 0.6, TANK_SIZE + 0.6);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x060d1a,
      roughness: 0.9,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -2.2;
    group.add(floorMesh);

    const gridHelper = new THREE.GridHelper(TANK_SIZE, 14, 0x1e3a5f, 0x11223b);
    gridHelper.position.y = -2.18;
    group.add(gridHelper);

    // Tank walls frame
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.5,
      roughness: 0.35,
    });
    const wallThickness = 0.55;
    const wallHeight = 2.9;
    const half = TANK_SIZE / 2 + wallThickness / 2;

    const wallNS = new THREE.BoxGeometry(TANK_SIZE + wallThickness * 2, wallHeight, wallThickness);
    const wallEW = new THREE.BoxGeometry(wallThickness, wallHeight, TANK_SIZE);

    const wNorth = new THREE.Mesh(wallNS, frameMat);
    wNorth.position.set(0, -0.95, -half);
    const wSouth = new THREE.Mesh(wallNS, frameMat);
    wSouth.position.set(0, -0.95, half);
    const wWest = new THREE.Mesh(wallEW, frameMat);
    wWest.position.set(-half, -0.95, 0);
    const wEast = new THREE.Mesh(wallEW, frameMat);
    wEast.position.set(half, -0.95, 0);
    group.add(wNorth, wSouth, wWest, wEast);

    // 3. Two Mechanical Dipper Actuators S1 and S2
    const actuatorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.3,
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.25 });

    function buildDipper() {
      const g = new THREE.Group();
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 20), actuatorMat);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 12), stemMat);
      stem.position.y = 1.35;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 16), frameMat);
      head.position.y = 2.65;
      g.add(tip, stem, head);
      return g;
    }

    const dipper1 = buildDipper();
    const dipper2 = buildDipper();
    group.add(dipper1, dipper2);

    // Overhead support bar
    const bridgeBar = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.22, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 })
    );
    bridgeBar.position.set(0, 2.95, 0);
    group.add(bridgeBar);

    // 4. Interactive 3D Wave Probe M + Path Lines S1-M and S2-M
    const probeGroup = new THREE.Group();
    const buoyMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    });
    const probeBuoy = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 24), buoyMat);
    const probeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.78, 32),
      new THREE.MeshBasicMaterial({ color: 0x6ee7b7, side: THREE.DoubleSide })
    );
    probeRing.rotation.x = -Math.PI / 2;
    probeRing.position.y = 0.05;

    // Invisible slightly larger hit sphere for effortless mouse dragging
    const probeHit = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    probeGroup.userData.dragType = 'probe';
    probeBuoy.userData.dragType = 'probe';
    probeHit.userData.dragType = 'probe';
    probeGroup.add(probeBuoy, probeRing, probeHit);
    group.add(probeGroup);
    sceneManager.registerHandle(probeHit);

    // Path lines S1 -> M and S2 -> M
    const pathGeo1 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const pathGeo2 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const pathMat1 = new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 0.45, gapSize: 0.28 });
    const pathMat2 = new THREE.LineDashedMaterial({ color: 0xfbbf24, dashSize: 0.45, gapSize: 0.28 });
    const pathLine1 = new THREE.Line(pathGeo1, pathMat1);
    const pathLine2 = new THREE.Line(pathGeo2, pathMat2);
    group.add(pathLine1, pathLine2);

    // 5. 3D Cross-Section Plane & Live Wave Profile Curve
    const crossGroup = new THREE.Group();
    const crossGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(TANK_SIZE, 3.6),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    crossGlass.position.y = 0.2;
    crossGlass.userData.dragType = 'waterSlice';
    sceneManager.registerHandle(crossGlass);

    const SLICE_SAMPLES = 220;
    const curvePoints = [];
    for (let i = 0; i <= SLICE_SAMPLES; i++) {
      curvePoints.push(new THREE.Vector3(0, 0, 0));
    }
    const curveGeo = new THREE.BufferGeometry().setFromPoints(curvePoints);
    const curveMat = new THREE.LineBasicMaterial({ color: 0xfef08a, linewidth: 2 });
    const curveLine = new THREE.Line(curveGeo, curveMat);

    // Zero equilibrium reference line on cross section
    const eqGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-TANK_SIZE / 2, 0, 0),
      new THREE.Vector3(TANK_SIZE / 2, 0, 0),
    ]);
    const eqLine = new THREE.Line(
      eqGeo,
      new THREE.LineDashedMaterial({ color: 0x94a3b8, dashSize: 0.4, gapSize: 0.3 })
    );
    eqLine.computeLineDistances();

    crossGroup.add(crossGlass, curveLine, eqLine);
    group.add(crossGroup);

    sceneManager.scene.add(group);

    function update(state) {
      const w = state.water;
      const t = state.simTime;
      const phaseRad = (w.phaseDeg * Math.PI) / 180;

      uniforms.uTime.value = t;
      uniforms.uFreq.value = w.freq;
      uniforms.uSpeed.value = w.speed;
      uniforms.uDist.value = w.dist;
      uniforms.uPhaseRad.value = phaseRad;
      uniforms.uAmp1.value = w.amp1;
      uniforms.uAmp2.value = w.amp2;
      uniforms.uDamping.value = w.damping ? 1.0 : 0.0;
      uniforms.uShowHyperbola.value = w.showHyperbola ? 1.0 : 0.0;
      uniforms.uPalette.value = w.palette === 'ocean' ? 0 : w.palette === 'shadowgraph' ? 1 : 2;

      // Animate dippers S1 & S2
      const omega = 2 * Math.PI * w.freq;
      const hScale = 0.085;
      dipper1.position.set(-w.dist * 0.5, Math.sin(omega * t) * w.amp1 * hScale, 0);
      dipper2.position.set(w.dist * 0.5, Math.sin(omega * t + phaseRad) * w.amp2 * hScale, 0);
      dipper1.visible = w.amp1 > 0.01;
      dipper2.visible = w.amp2 > 0.01;

      // Update Probe M
      probeGroup.visible = state.showProbe;
      pathLine1.visible = state.showProbe && w.amp1 > 0.01;
      pathLine2.visible = state.showProbe && w.amp2 > 0.01;

      if (state.showProbe) {
        const field = WaveLab.computeTwoSourceField(w, w.probeX, w.probeZ, t);
        const yProbe = field.uTotal * hScale;
        probeGroup.position.set(w.probeX, yProbe, w.probeZ);

        const p1 = pathLine1.geometry.attributes.position;
        p1.setXYZ(0, -w.dist * 0.5, 0.15, 0);
        p1.setXYZ(1, w.probeX, yProbe + 0.15, w.probeZ);
        p1.needsUpdate = true;
        pathLine1.computeLineDistances();

        const p2 = pathLine2.geometry.attributes.position;
        p2.setXYZ(0, w.dist * 0.5, 0.15, 0);
        p2.setXYZ(1, w.probeX, yProbe + 0.15, w.probeZ);
        p2.needsUpdate = true;
        pathLine2.computeLineDistances();
      }

      // Update 3D Cross-section curve
      crossGroup.visible = w.showCrossSection;
      if (w.showCrossSection) {
        crossGroup.position.z = w.sliceZ;
        const posAttr = curveLine.geometry.attributes.position;
        for (let i = 0; i <= SLICE_SAMPLES; i++) {
          const x = -TANK_SIZE / 2 + (TANK_SIZE * i) / SLICE_SAMPLES;
          const f = WaveLab.computeTwoSourceField(w, x, w.sliceZ, t);
          posAttr.setXYZ(i, x, f.uTotal * hScale + 0.03, 0);
        }
        posAttr.needsUpdate = true;
      }
    }

    function getLabels(state) {
      const w = state.water;
      const labels = [];
      if (w.amp1 > 0.01) {
        labels.push({
          id: 'water-s1',
          text: 'S₁',
          pos: new THREE.Vector3(-w.dist * 0.5, 3.3, 0),
          cls: 'source',
        });
      }
      if (w.amp2 > 0.01) {
        labels.push({
          id: 'water-s2',
          text: 'S₂',
          pos: new THREE.Vector3(w.dist * 0.5, 3.3, 0),
          cls: 'source',
        });
      }
      if (state.showProbe) {
        labels.push({
          id: 'water-probe',
          text: `M (${w.probeX.toFixed(1)}, ${w.probeZ.toFixed(1)} cm)`,
          pos: probeGroup.position.clone().add(new THREE.Vector3(0, 1.05, 0)),
          cls: 'probe',
        });
      }
      return labels;
    }

    return { group, update, getLabels };
  }

  WaveLab.createWaterSim = createWaterSim;
})();
