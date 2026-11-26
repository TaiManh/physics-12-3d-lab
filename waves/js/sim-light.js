(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  const GLSL_WAVELENGTH_TO_RGB = `
    vec3 wavelengthToRGB(float w) {
      float r = 0.0, g = 0.0, b = 0.0;
      if (w >= 380.0 && w < 440.0) {
        r = -(w - 440.0) / 60.0; g = 0.0; b = 1.0;
      } else if (w >= 440.0 && w < 490.0) {
        r = 0.0; g = (w - 440.0) / 50.0; b = 1.0;
      } else if (w >= 490.0 && w < 510.0) {
        r = 0.0; g = 1.0; b = -(w - 510.0) / 20.0;
      } else if (w >= 510.0 && w < 580.0) {
        r = (w - 510.0) / 70.0; g = 1.0; b = 0.0;
      } else if (w >= 580.0 && w < 645.0) {
        r = 1.0; g = -(w - 645.0) / 65.0; b = 0.0;
      } else if (w >= 645.0 && w <= 750.0) {
        r = 1.0; g = 0.0; b = 0.0;
      }

      float factor = 1.0;
      if (w >= 380.0 && w < 420.0) {
        factor = 0.3 + 0.7 * (w - 380.0) / 40.0;
      } else if (w > 700.0 && w <= 750.0) {
        factor = 0.3 + 0.7 * (750.0 - w) / 50.0;
      }

      return pow(max(vec3(0.0), vec3(r, g, b) * factor), vec3(0.82));
    }

    float calcIntensity(float xMm, float lambdaNm, float slitAMm, float screenDM, float mediumN, float useDiff, float slitBUm) {
      float lambdaEffMm = (lambdaNm * 1.0e-6) / max(1.0, mediumN);
      float Dmm = screenDM * 1000.0;
      float fringeI = (lambdaEffMm * Dmm) / max(0.01, slitAMm);

      float c = cos(3.14159265359 * xMm / fringeI);
      float inten = c * c;

      if (useDiff > 0.5) {
        float bMm = slitBUm * 1.0e-3;
        float beta = 3.14159265359 * bMm * xMm / (lambdaEffMm * Dmm);
        if (abs(beta) > 1.0e-4) {
          float s = sin(beta) / beta;
          inten *= s * s;
        }
      }
      return inten;
    }
  `;

  const SCREEN_VERTEX_SHADER = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const SCREEN_FRAGMENT_SHADER = `
    uniform int uSourceType; // 0 = mono, 1 = dual, 2 = white
    uniform float uLambda1;
    uniform float uLambda2;
    uniform float uSlitA;
    uniform float uScreenD;
    uniform float uMediumN;
    uniform float uDiffraction;
    uniform float uSlitB;

    varying vec2 vUv;
    ${GLSL_WAVELENGTH_TO_RGB}

    void main() {
      // Screen physical coordinate x_mm in [-12.0, +12.0] mm
      float xMm = (vUv.x - 0.5) * 24.0;

      // Vertical laser beam Gaussian profile so screen looks like an authentic optical experiment
      float yProfile = exp(-pow((vUv.y - 0.5) * 2.15, 4.0));

      vec3 accum = vec3(0.0);

      if (uSourceType == 0) {
        float i1 = calcIntensity(xMm, uLambda1, uSlitA, uScreenD, uMediumN, uDiffraction, uSlitB);
        accum = wavelengthToRGB(uLambda1) * i1 * 1.25;
      } else if (uSourceType == 1) {
        float i1 = calcIntensity(xMm, uLambda1, uSlitA, uScreenD, uMediumN, uDiffraction, uSlitB);
        float i2 = calcIntensity(xMm, uLambda2, uSlitA, uScreenD, uMediumN, uDiffraction, uSlitB);
        accum = (wavelengthToRGB(uLambda1) * i1 + wavelengthToRGB(uLambda2) * i2) * 0.95;
      } else {
        // Integrate 28 wavelengths across visible spectrum [385..736 nm]
        vec3 sumCol = vec3(0.0);
        vec3 normRef = vec3(0.0);
        for (int idx = 0; idx < 28; idx++) {
          float wl = 385.0 + float(idx) * 13.0;
          vec3 wRgb = wavelengthToRGB(wl);
          float inten = calcIntensity(xMm, wl, uSlitA, uScreenD, uMediumN, uDiffraction, uSlitB);
          sumCol += wRgb * inten;
          normRef += wRgb;
        }
        accum = (sumCol / max(vec3(0.001), normRef)) * 1.18;
      }

      vec3 col = accum * yProfile;

      // Subtle screen background & millimeter ruler ticks along bottom edge
      vec3 bg = vec3(0.025, 0.035, 0.055);
      if (vUv.y < 0.08) {
        float mmTick = abs(fract(xMm + 0.5) - 0.5);
        float majorTick = abs(fract(xMm / 5.0 + 0.5) - 0.5) * 5.0;
        float isMajor = step(vUv.y, 0.065) * (1.0 - smoothstep(0.03, 0.07, majorTick));
        float isMinor = step(vUv.y, 0.04) * (1.0 - smoothstep(0.03, 0.07, mmTick));
        bg += vec3(0.32, 0.45, 0.62) * max(isMajor, isMinor * 0.65);
      }

      // Soft bloom boost on bright maxima
      vec3 finalCol = bg + col + pow(max(vec3(0.0), col - 0.55), vec3(2.0)) * 0.45;
      gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
    }
  `;

  // Volumetric 3D Light Fan Shader between Slits (z=0) and Screen (z=D)
  const FAN_VERTEX_SHADER = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const FAN_FRAGMENT_SHADER = `
    uniform float uTime;
    uniform int uSourceType;
    uniform float uLambda1;
    uniform float uLambda2;
    uniform float uSlitA;
    uniform float uScreenD;
    uniform float uMediumN;
    uniform float uDiffraction;
    uniform float uSlitB;

    varying vec2 vUv;
    ${GLSL_WAVELENGTH_TO_RGB}

    void main() {
      // vUv.y = 0 at Slits (z=0), vUv.y = 1 at Screen (z=D)
      float zFrac = max(0.04, vUv.y);
      // Angular projection: near slits the two beams emerge from +/- slitVisual, fanning out to screen [-12, +12] mm
      float xScreenEqMm = ((vUv.x - 0.5) * 24.0) / zFrac;
      float edgeFade = 1.0 - smoothstep(10.5, 12.2, abs(xScreenEqMm));
      if (edgeFade <= 0.001) discard;

      vec3 beamCol;
      if (uSourceType == 0) {
        float inten = calcIntensity(xScreenEqMm, uLambda1, uSlitA, uScreenD, uMediumN, uDiffraction, uSlitB);
        beamCol = wavelengthToRGB(uLambda1) * (0.12 + 0.88 * inten);
      } else if (uSourceType == 1) {
        float i1 = calcIntensity(xScreenEqMm, uLambda1, uSlitA, uScreenD, uMediumN, uDiffraction, uSlitB);
        float i2 = calcIntensity(xScreenEqMm, uLambda2, uSlitA, uScreenD, uMediumN, uDiffraction, uSlitB);
        beamCol = (wavelengthToRGB(uLambda1) * i1 + wavelengthToRGB(uLambda2) * i2) * 0.72;
      } else {
        vec3 sumC = vec3(0.0);
        vec3 normC = vec3(0.0);
        for (int idx = 0; idx < 16; idx++) {
          float wl = 390.0 + float(idx) * 22.5;
          vec3 wRgb = wavelengthToRGB(wl);
          sumC += wRgb * calcIntensity(xScreenEqMm, wl, uSlitA, uScreenD, uMediumN, uDiffraction, uSlitB);
          normC += wRgb;
        }
        beamCol = (sumC / max(vec3(0.001), normC));
      }

      // Subtle traveling phase wavefronts along z
      float ripple = 0.84 + 0.16 * sin(vUv.y * 48.0 * uMediumN - uTime * 9.0);
      float zAtten = mix(0.55, 0.24, vUv.y);

      gl_FragColor = vec4(beamCol * ripple, edgeFade * zAtten);
    }
  `;

  function createLightSim(sceneManager) {
    const group = new THREE.Group();
    group.visible = false;

    const BEAM_Y = 0.14;
    const SCREEN_W = 1.50; // Maps [-0.75, +0.75] world units <-> [-12.0, +12.0] mm
    const SCREEN_H = 0.44;

    const lightUniforms = {
      uTime: { value: 0 },
      uSourceType: { value: 0 },
      uLambda1: { value: 633 },
      uLambda2: { value: 480 },
      uSlitA: { value: 0.5 },
      uScreenD: { value: 1.5 },
      uMediumN: { value: 1.0 },
      uDiffraction: { value: 1.0 },
      uSlitB: { value: 80 },
    };

    // 1. 3D Optical Bench Rail & Distance Scale
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.65,
      roughness: 0.3,
    });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 3.85), railMat);
    rail.position.set(0, -0.18, 1.25);
    group.add(rail);

    const railGroove = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.015, 3.82),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.2 })
    );
    railGroove.position.set(0, -0.142, 1.25);
    group.add(railGroove);

    // Distance tick marks every 0.5m from z=0 to z=3.0m
    const tickMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    for (let z = 0; z <= 3.001; z += 0.25) {
      const isMajor = Math.abs(z % 0.5) < 0.01;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(isMajor ? 0.23 : 0.14, 0.006, 0.008),
        tickMat
      );
      tick.position.set(0, -0.142, z);
      group.add(tick);
    }

    // Lab floor subtle grid
    const benchGrid = new THREE.GridHelper(4.8, 16, 0x1e293b, 0x0f172a);
    benchGrid.position.set(0, -0.22, 1.2);
    group.add(benchGrid);

    // 2. 3D Laser / Multi-spectral Light Source Emitter (at z = -0.52)
    const laserGroup = new THREE.Group();
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 })
    );
    housing.position.set(0, BEAM_Y, -0.52);

    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.042, 0.07, 20),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.2 })
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, BEAM_Y, -0.32);

    const laserApertureMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    const laserAperture = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), laserApertureMat);
    laserAperture.position.set(0, BEAM_Y, -0.284);

    const laserPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.24, 14), railMat);
    laserPost.position.set(0, -0.04, -0.52);

    // Incident collimated beam from laser nozzle (z=-0.28) to Double-Slit barrier (z=0)
    const incidentBeamMat = new THREE.MeshBasicMaterial({
      color: 0xff3333,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const incidentBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.055, 0.28, 20, 1, true),
      incidentBeamMat
    );
    incidentBeam.rotation.x = Math.PI / 2;
    incidentBeam.position.set(0, BEAM_Y, -0.14);

    laserGroup.add(housing, nozzle, laserAperture, laserPost, incidentBeam);
    group.add(laserGroup);

    // 3. 3D Double-Slit Barrier Plate (S1, S2 at z = 0)
    const slitPlateGroup = new THREE.Group();
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.55,
      roughness: 0.38,
    });
    const slitGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff4444,
      side: THREE.DoubleSide,
    });

    // Outer frame + 2 glowing vertical slit apertures that visually respond to slitA and slitB
    const barrierLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.016), plateMat);
    const barrierCenter = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.016), plateMat);
    const barrierRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.016), plateMat);
    const barrierTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.018), plateMat);
    barrierTop.position.set(0, BEAM_Y + 0.14, 0);
    const barrierBottom = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.018), plateMat);
    barrierBottom.position.set(0, BEAM_Y - 0.14, 0);

    const slitGlow1 = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.18), slitGlowMat);
    const slitGlow2 = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.18), slitGlowMat);
    slitGlow1.position.set(-0.03, BEAM_Y, 0.009);
    slitGlow2.position.set(0.03, BEAM_Y, 0.009);

    const slitPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 14), railMat);
    slitPost.position.set(0, -0.07, 0);

    slitPlateGroup.add(
      barrierLeft,
      barrierCenter,
      barrierRight,
      barrierTop,
      barrierBottom,
      slitGlow1,
      slitGlow2,
      slitPost
    );
    group.add(slitPlateGroup);

    // 4. Translucent Dielectric Medium Tank (visible when refractive index n > 1.00)
    const mediumMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      roughness: 0.1,
      metalness: 0.0,
      depthWrite: false,
    });
    const mediumBox = new THREE.Mesh(new THREE.BoxGeometry(SCREEN_W + 0.08, SCREEN_H + 0.06, 1.0), mediumMat);
    const mediumEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(SCREEN_W + 0.08, SCREEN_H + 0.06, 1.0)),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
    );
    const mediumGroup = new THREE.Group();
    mediumGroup.add(mediumBox, mediumEdges);
    group.add(mediumGroup);

    // 5. Volumetric 3D Interference Light Fan (connecting z=0 to z=D)
    const fanGeo = new THREE.PlaneGeometry(SCREEN_W, 1.0, 1, 1);
    fanGeo.rotateX(-Math.PI / 2);
    // Flip X so [-12mm .. +12mm] runs left-to-right (+X to -X) when looking from slits toward Screen E
    fanGeo.scale(-1, 1, 1);
    // Shift origin so local z runs from 0 to +1.0
    fanGeo.translate(0, 0, 0.5);

    const fanMat = new THREE.ShaderMaterial({
      uniforms: lightUniforms,
      vertexShader: FAN_VERTEX_SHADER,
      fragmentShader: FAN_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const fanHorizontal = new THREE.Mesh(fanGeo, fanMat);
    fanHorizontal.position.set(0, BEAM_Y, 0);
    group.add(fanHorizontal);

    // 6. Sliding 3D Observation Screen E (at z = screenD)
    const screenGroup = new THREE.Group();
    const screenMat = new THREE.ShaderMaterial({
      uniforms: lightUniforms,
      vertexShader: SCREEN_VERTEX_SHADER,
      fragmentShader: SCREEN_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });

    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), screenMat);
    // Rotate Y by PI so front face faces -Z (toward the slits) and uv.x [0..1] (-12..+12mm) runs left-to-right!
    screenMesh.rotation.y = Math.PI;
    screenMesh.position.set(0, BEAM_Y, 0);

    const screenBacking = new THREE.Mesh(
      new THREE.BoxGeometry(SCREEN_W + 0.06, SCREEN_H + 0.06, 0.025),
      railMat
    );
    screenBacking.position.set(0, BEAM_Y, 0.016);

    const screenCarriage = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.22, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
    );
    screenCarriage.position.set(0, -0.06, 0.015);

    // Interactive Screen Cursor / Fringe Probe M on the 3D Screen (knob at bottom edge to avoid top label collision)
    const cursorGroup = new THREE.Group();
    const cursorLineMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const cursorNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.005, SCREEN_H + 0.02, 0.008), cursorLineMat);
    const cursorKnob = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x059669,
        emissiveIntensity: 0.6,
      })
    );
    cursorKnob.position.y = -SCREEN_H * 0.5 - 0.028;

    // Wide invisible drag strip across the screen for effortless dragging
    const screenHit = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN_W, SCREEN_H + 0.1),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    screenHit.position.set(0, BEAM_Y, -0.012);
    screenHit.userData.dragType = 'screenCursor';
    cursorKnob.userData.dragType = 'screenCursor';
    cursorNeedle.userData.dragType = 'screenCursor';
    sceneManager.registerHandle(screenHit);
    sceneManager.registerHandle(cursorKnob);

    cursorGroup.position.set(0, BEAM_Y, -0.008);
    cursorGroup.add(cursorNeedle, cursorKnob);

    screenGroup.add(screenMesh, screenBacking, screenCarriage, cursorGroup, screenHit);
    group.add(screenGroup);

    sceneManager.scene.add(group);

    function getSourceDisplayColor(l) {
      if (l.sourceType === 'white') return new THREE.Color(0xf8fafc);
      const c1 = WaveLab.wavelengthToRGB(l.lambda1);
      if (l.sourceType === 'mono') {
        return new THREE.Color(c1.r, c1.g, c1.b);
      }
      const c2 = WaveLab.wavelengthToRGB(l.lambda2);
      return new THREE.Color(
        Math.min(1, (c1.r + c2.r) * 0.75),
        Math.min(1, (c1.g + c2.g) * 0.75),
        Math.min(1, (c1.b + c2.b) * 0.75)
      );
    }

    function update(state) {
      const l = state.light;
      lightUniforms.uTime.value = state.simTime;
      lightUniforms.uSourceType.value = l.sourceType === 'mono' ? 0 : l.sourceType === 'dual' ? 1 : 2;
      lightUniforms.uLambda1.value = l.lambda1;
      lightUniforms.uLambda2.value = l.lambda2;
      lightUniforms.uSlitA.value = l.slitA;
      lightUniforms.uScreenD.value = l.screenD;
      lightUniforms.uMediumN.value = l.mediumN;
      lightUniforms.uDiffraction.value = l.diffraction ? 1.0 : 0.0;
      lightUniforms.uSlitB.value = l.slitB;

      // Update laser & slit glow colors
      const beamColor = getSourceDisplayColor(l);
      laserApertureMat.color.copy(beamColor);
      incidentBeamMat.color.copy(beamColor);
      slitGlowMat.color.copy(beamColor);

      // Exaggerate visual slit spacing slightly on the 3D barrier so user sees S1 & S2 move clearly
      const visualHalfA = 0.018 + l.slitA * 0.032; // world units
      const visualSlitW = 0.004 + (l.slitB / 250) * 0.012;

      barrierCenter.scale.x = Math.max(0.1, (visualHalfA * 2 - visualSlitW) / 0.04);
      barrierCenter.position.set(0, BEAM_Y, 0);

      barrierLeft.position.set(-(visualHalfA + visualSlitW * 0.5 + 0.11), BEAM_Y, 0);
      barrierRight.position.set(visualHalfA + visualSlitW * 0.5 + 0.11, BEAM_Y, 0);

      slitGlow1.scale.x = visualSlitW / 0.008;
      slitGlow2.scale.x = visualSlitW / 0.008;
      slitGlow1.position.x = -visualHalfA;
      slitGlow2.position.x = visualHalfA;

      // Slide 3D Observation Screen along optical bench Z = screenD
      screenGroup.position.z = l.screenD;

      // Scale volumetric light fan to span [0, screenD]
      fanHorizontal.visible = l.showRays;
      fanHorizontal.scale.z = l.screenD;

      // Dielectric medium tank (n > 1.00)
      mediumGroup.visible = l.mediumN > 1.005;
      if (mediumGroup.visible) {
        const tankLen = Math.max(0.1, l.screenD - 0.03);
        mediumGroup.scale.z = tankLen;
        mediumGroup.position.set(0, BEAM_Y, tankLen * 0.5 + 0.015);
        // Tint shifts from aqua (water 1.33) to violet-blue glass (1.5+)
        if (l.mediumN < 1.42) {
          mediumMat.color.setHex(0x38bdf8);
          mediumMat.opacity = 0.14;
        } else {
          mediumMat.color.setHex(0x818cf8);
          mediumMat.opacity = 0.20;
        }
      }

      // Position Screen Probe Cursor M (-worldX corresponds to +xMm left-to-right!)
      cursorGroup.visible = state.showProbe;
      screenHit.visible = state.showProbe;
      cursorGroup.position.x = -l.cursorXmm / 16.0;
    }

    function getLabels(state) {
      const l = state.light;
      const labels = [
        {
          id: 'light-laser',
          text: l.sourceType === 'white' ? 'Nguồn sáng trắng' : l.sourceType === 'dual' ? 'Nguồn λ₁ + λ₂' : `Laser (${l.lambda1} nm)`,
          pos: new THREE.Vector3(0, BEAM_Y + 0.11, -0.58),
          cls: 'source',
        },
        {
          id: 'light-slits',
          text: `Hai khe S₁, S₂ (a = ${l.slitA.toFixed(2)} mm)`,
          pos: new THREE.Vector3(0, BEAM_Y + 0.25, 0),
          cls: 'source',
        },
        {
          id: 'light-screen',
          text: `Màn hứng E (D = ${l.screenD.toFixed(2)} m)`,
          pos: new THREE.Vector3(0, BEAM_Y + SCREEN_H * 0.5 + 0.07, l.screenD),
          cls: '',
        },
      ];

      if (l.mediumN > 1.005) {
        labels.push({
          id: 'light-medium',
          text: `Môi trường n = ${l.mediumN.toFixed(2)}`,
          pos: new THREE.Vector3(0.55, BEAM_Y + SCREEN_H * 0.5 + 0.04, l.screenD * 0.5),
          cls: 'source',
        });
      }

      if (state.showProbe) {
        labels.push({
          id: 'light-cursor',
          text: `M (x = ${l.cursorXmm >= 0 ? '+' : ''}${l.cursorXmm.toFixed(2)} mm)`,
          pos: new THREE.Vector3(-l.cursorXmm / 16.0, BEAM_Y - SCREEN_H * 0.5 - 0.055, l.screenD - 0.02),
          cls: 'probe below',
        });
      }

      return labels;
    }

    return { group, update, getLabels };
  }

  WaveLab.createLightSim = createLightSim;
})();
