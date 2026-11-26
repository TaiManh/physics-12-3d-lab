(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  const CAMERA_CONFIGS = {
    water: {
      perspective: { pos: [0, 20.5, 23.5], target: [0, 0, 0] },
      top:         { pos: [0, 34.0, 0.01], target: [0, 0, 0] },
      front:       { pos: [0, 4.8, 27.5],  target: [0, 0, 0] },
      bounds: { minX: -13.5, maxX: 13.5, minZ: -13.5, maxZ: 13.5 },
    },
    sound: {
      perspective: { pos: [-2.6, 3.3, 5.4], target: [0, -0.1, 1.35] },
      top:         { pos: [0, 7.6, 1.35],   target: [0, 0, 1.351] },
      front:       { pos: [0, 0.35, 6.2],   target: [0, 0, 1.2] },
      bounds: { minX: -3.1, maxX: 3.1, minZ: -0.9, maxZ: 3.9 },
    },
    light: {
      perspective: { pos: [-1.85, 1.25, 2.35], target: [0, 0.08, 0.85] },
      top:         { pos: [0, 3.55, 0.95],     target: [0, 0, 0.951] },
      front:       { pos: [-0.18, 0.14, 0.25], target: [-0.18, 0.14, 1.8] },
      bounds: { minX: -0.8, maxX: 0.8, minZ: -0.6, maxZ: 3.1 },
    },
    standing: {
      perspective: { pos: [-0.10, 1.05, 2.90], target: [0.32, 0.08, 0] },
      top:         { pos: [0.25, 3.35, 0.01],  target: [0.25, 0.28, 0] },
      front:       { pos: [0.32, 0.16, 2.95],  target: [0.32, 0.16, 0] },
      bounds: { minX: -1.5, maxX: 1.5, minZ: -0.6, maxZ: 0.6 },
    },
    emwave: {
      perspective: { pos: [-1.55, 2.35, 5.45], target: [0.45, -0.32, 0] },
      top:         { pos: [0.35, 6.60, 0.01],  target: [0.35, 0, 0] },
      front:       { pos: [5.15, 0.12, 0.01],  target: [0, 0, 0] },
      bounds: { minX: -2.75, maxX: 2.85, minZ: -1.2, maxZ: 1.2 },
    },
  };

  class SceneManager {
    constructor(canvas, labelsContainer) {
      this.canvas = canvas;
      this.labelsContainer = labelsContainer;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x070b14);
      this.scene.fog = new THREE.FogExp2(0x070b14, 0.008);

      this.camera = new THREE.PerspectiveCamera(
        45,
        window.innerWidth / window.innerHeight,
        0.05,
        200
      );

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.outputEncoding = THREE.sRGBEncoding;

      this.controls = new THREE.OrbitControls(this.camera, this.canvas);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.07;
      this.controls.maxPolarAngle = Math.PI * 0.85;

      this.camAnim = null;
      this.raycaster = new THREE.Raycaster();
      this.pointerNDC = new THREE.Vector2();
      this.dragPlaneHorizontal = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      this.dragPlaneVerticalZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      this.activeDrag = null;
      this.interactiveHandles = [];
      this.labelPool = new Map();

      this._setupLights();
      this._setupRuler3D();
      this._bindEvents();
    }

    _setupLights() {
      const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
      this.scene.add(hemi);

      const dir1 = new THREE.DirectionalLight(0xffffff, 0.95);
      dir1.position.set(12, 24, 16);
      this.scene.add(dir1);

      const dir2 = new THREE.DirectionalLight(0x38bdf8, 0.4);
      dir2.position.set(-15, 12, -10);
      this.scene.add(dir2);
    }

    _setupRuler3D() {
      this.rulerGroup = new THREE.Group();
      this.rulerGroup.visible = false;

      const pinGeo = new THREE.SphereGeometry(1, 20, 20);
      const pinMatA = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        depthTest: false,
      });
      const pinMatB = pinMatA.clone();

      this.rulerPinA = new THREE.Mesh(pinGeo, pinMatA);
      this.rulerPinB = new THREE.Mesh(pinGeo, pinMatB);
      this.rulerPinA.userData.dragType = 'rulerA';
      this.rulerPinB.userData.dragType = 'rulerB';

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(1, 0, 0),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0xfde047,
        linewidth: 2,
        depthTest: false,
      });
      this.rulerLine = new THREE.Line(lineGeo, lineMat);
      this.rulerLine.renderOrder = 999;
      this.rulerPinA.renderOrder = 999;
      this.rulerPinB.renderOrder = 999;

      this.rulerGroup.add(this.rulerPinA, this.rulerPinB, this.rulerLine);
      this.scene.add(this.rulerGroup);

      this.registerHandle(this.rulerPinA);
      this.registerHandle(this.rulerPinB);
    }

    registerHandle(mesh) {
      if (!this.interactiveHandles.includes(mesh)) {
        if ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth <= 860) {
          if (mesh.material && mesh.material.visible === false) mesh.scale.multiplyScalar(1.65);
        }
        this.interactiveHandles.push(mesh);
      }
    }

    setCameraPreset(mode, presetName, immediate = false) {
      const modeCfg = CAMERA_CONFIGS[mode];
      if (!modeCfg) return;

      let targetPos, targetLook;
      if (mode === 'light' && presetName === 'front') {
        const D = WaveLab.state.light.screenD;
        const camZ = Math.max(0.14, D - 1.32);
        targetPos = new THREE.Vector3(-0.18, 0.14, camZ);
        targetLook = new THREE.Vector3(-0.18, 0.14, D);
      } else {
        const cfg = modeCfg[presetName] || modeCfg.perspective;
        targetPos = new THREE.Vector3(...cfg.pos);
        targetLook = new THREE.Vector3(...cfg.target);
      }

      if (immediate) {
        this.camera.position.copy(targetPos);
        this.controls.target.copy(targetLook);
        this.controls.update();
        this.camAnim = null;
      } else {
        this.camAnim = {
          startPos: this.camera.position.clone(),
          startTarget: this.controls.target.clone(),
          endPos: targetPos,
          endTarget: targetLook,
          t: 0,
        };
      }

      this.scene.fog.density = mode === 'water' ? 0.0085 : mode === 'sound' ? 0.032 : 0.035;
    }

    _updateNDC(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }

    _getActiveHandles() {
      return this.interactiveHandles.filter((h) => {
        let p = h;
        while (p) {
          if (!p.visible) return false;
          p = p.parent;
        }
        return true;
      });
    }

    _bindEvents() {
      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        this._updateNDC(e.clientX, e.clientY);
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);

        const hits = this.raycaster.intersectObjects(this._getActiveHandles(), true);
        if (hits.length > 0) {
          let obj = hits[0].object;
          while (obj && !obj.userData.dragType) {
            obj = obj.parent;
          }
          if (obj && obj.userData.dragType) {
            this.activeDrag = obj.userData.dragType;
            this.controls.enabled = false;
            this.canvas.style.cursor = 'grabbing';
            this.canvas.setPointerCapture(e.pointerId);
            this._applyDrag(e.clientX, e.clientY);
          }
        }
      });

      this.canvas.addEventListener('pointermove', (e) => {
        this._updateNDC(e.clientX, e.clientY);

        if (this.activeDrag) {
          this._applyDrag(e.clientX, e.clientY);
          return;
        }

        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const hits = this.raycaster.intersectObjects(this._getActiveHandles(), true);
        this.canvas.style.cursor = hits.length > 0 ? 'grab' : 'default';
      });

      const endDrag = (e) => {
        if (this.activeDrag) {
          this.activeDrag = null;
          this.controls.enabled = true;
          this.canvas.style.cursor = 'default';
          try {
            this.canvas.releasePointerCapture(e.pointerId);
          } catch (_) {}
        }
      };

      this.canvas.addEventListener('pointerup', endDrag);
      this.canvas.addEventListener('pointercancel', endDrag);
    }

    _applyDrag(clientX, clientY) {
      const state = WaveLab.state;
      const mode = state.mode;
      const cfg = CAMERA_CONFIGS[mode];
      this._updateNDC(clientX, clientY);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);

      const hitPoint = new THREE.Vector3();

      if (mode === 'light') {
        const D = state.light.screenD;
        this.dragPlaneVerticalZ.constant = -D;
        if (!this.raycaster.ray.intersectPlane(this.dragPlaneVerticalZ, hitPoint)) return;

        const mmPerWorld = 16.0;
        const clampedWorldX = Math.max(-0.75, Math.min(0.75, hitPoint.x));
        const clampedWorldY = Math.max(-0.08, Math.min(0.36, hitPoint.y));

        if (this.activeDrag === 'screenCursor') {
          state.light.cursorXmm = -clampedWorldX * mmPerWorld;
        } else if (this.activeDrag === 'rulerA') {
          state.light.rulerAx = -clampedWorldX * mmPerWorld;
          state.light.rulerAz = (clampedWorldY - 0.14) * mmPerWorld;
        } else if (this.activeDrag === 'rulerB') {
          state.light.rulerBx = -clampedWorldX * mmPerWorld;
          state.light.rulerBz = (clampedWorldY - 0.14) * mmPerWorld;
        }
      } else if (mode === 'standing') {
        // Intersect vertical plane z = 0 (or fallback horizontal plane y = -0.28 in top-down view)
        this.dragPlaneVerticalZ.constant = 0;
        let ok = Math.abs(this.raycaster.ray.direction.z) > 0.15 &&
                 this.raycaster.ray.intersectPlane(this.dragPlaneVerticalZ, hitPoint);
        if (!ok) {
          this.dragPlaneHorizontal.constant = -0.28;
          ok = this.raycaster.ray.intersectPlane(this.dragPlaneHorizontal, hitPoint);
        }
        if (!ok) return;

        const L = state.standing.length;
        const xFromA = Math.max(0, Math.min(L, hitPoint.x + L * 0.5));
        if (this.activeDrag === 'standingProbe') {
          state.standing.probeX = xFromA;
        } else if (this.activeDrag === 'rulerA') {
          state.standing.rulerAx = xFromA;
        } else if (this.activeDrag === 'rulerB') {
          state.standing.rulerBx = xFromA;
        }
      } else if (mode === 'emwave') {
        // Intersect plane z = 0 or y = 0 along propagation axis X
        this.dragPlaneHorizontal.constant = 0;
        let ok = Math.abs(this.raycaster.ray.direction.y) > 0.12 &&
                 this.raycaster.ray.intersectPlane(this.dragPlaneHorizontal, hitPoint);
        if (!ok) {
          this.dragPlaneVerticalZ.constant = 0;
          ok = this.raycaster.ray.intersectPlane(this.dragPlaneVerticalZ, hitPoint);
        }
        if (!ok) return;

        const clampedX = Math.max(-2.70, Math.min(2.85, hitPoint.x));
        if (this.activeDrag === 'emProbe') {
          state.emwave.probeX = clampedX;
        } else if (this.activeDrag === 'rulerA') {
          state.emwave.rulerAx = clampedX;
        } else if (this.activeDrag === 'rulerB') {
          state.emwave.rulerBx = clampedX;
        }
      } else {
        // Horizontal working plane y = 0 for Water & Sound
        this.dragPlaneHorizontal.constant = 0;
        if (!this.raycaster.ray.intersectPlane(this.dragPlaneHorizontal, hitPoint)) return;

        const x = Math.max(cfg.bounds.minX, Math.min(cfg.bounds.maxX, hitPoint.x));
        const z = Math.max(cfg.bounds.minZ, Math.min(cfg.bounds.maxZ, hitPoint.z));

        if (mode === 'water') {
          if (this.activeDrag === 'probe') {
            state.water.probeX = x;
            state.water.probeZ = z;
          } else if (this.activeDrag === 'rulerA') {
            state.water.rulerAx = x;
            state.water.rulerAz = z;
          } else if (this.activeDrag === 'rulerB') {
            state.water.rulerBx = x;
            state.water.rulerBz = z;
          } else if (this.activeDrag === 'waterSlice') {
            state.water.sliceZ = Math.max(-12, Math.min(12, z));
            if (WaveLab.ui) WaveLab.ui.syncFromState();
          }
        } else if (mode === 'sound') {
          if (this.activeDrag === 'mic') {
            state.sound.micX = x;
            state.sound.micZ = z;
          } else if (this.activeDrag === 'rulerA') {
            state.sound.rulerAx = x;
            state.sound.rulerAz = z;
          } else if (this.activeDrag === 'rulerB') {
            state.sound.rulerBx = x;
            state.sound.rulerBz = z;
          }
        }
      }
    }

    updateRuler(state) {
      this.rulerGroup.visible = state.showRuler;
      if (!state.showRuler) return [];

      const mode = state.mode;
      let posA, posB, distVal, unit;

      if (mode === 'water') {
        const w = state.water;
        posA = new THREE.Vector3(w.rulerAx, 0.92, w.rulerAz);
        posB = new THREE.Vector3(w.rulerBx, 0.92, w.rulerBz);
        distVal = Math.hypot(w.rulerBx - w.rulerAx, w.rulerBz - w.rulerAz);
        unit = 'cm';
        this.rulerPinA.scale.setScalar(0.34);
        this.rulerPinB.scale.setScalar(0.34);
      } else if (mode === 'sound') {
        const s = state.sound;
        posA = new THREE.Vector3(s.rulerAx, 0.05, s.rulerAz);
        posB = new THREE.Vector3(s.rulerBx, 0.05, s.rulerBz);
        distVal = Math.hypot(s.rulerBx - s.rulerAx, s.rulerBz - s.rulerAz);
        unit = 'm';
        this.rulerPinA.scale.setScalar(0.085);
        this.rulerPinB.scale.setScalar(0.085);
      } else if (mode === 'light') {
        const l = state.light;
        const mmPerWorld = 16.0;
        const D = l.screenD;
        posA = new THREE.Vector3(-l.rulerAx / mmPerWorld, 0.14 + l.rulerAz / mmPerWorld, D - 0.015);
        posB = new THREE.Vector3(-l.rulerBx / mmPerWorld, 0.14 + l.rulerBz / mmPerWorld, D - 0.015);
        distVal = Math.hypot(l.rulerBx - l.rulerAx, l.rulerBz - l.rulerAz);
        unit = 'mm';
        this.rulerPinA.scale.setScalar(0.022);
        this.rulerPinB.scale.setScalar(0.022);
      } else if (mode === 'standing') {
        const st = state.standing;
        const leftX = -st.length * 0.5;
        const ax = leftX + Math.min(st.length, Math.max(0, st.rulerAx));
        const bx = leftX + Math.min(st.length, Math.max(0, st.rulerBx));
        posA = new THREE.Vector3(ax, -0.14, 0.12);
        posB = new THREE.Vector3(bx, -0.14, 0.12);
        distVal = Math.abs(bx - ax);
        unit = 'm';
        this.rulerPinA.scale.setScalar(0.036);
        this.rulerPinB.scale.setScalar(0.036);
      } else {
        const em = state.emwave;
        posA = new THREE.Vector3(em.rulerAx, -0.82, 0.15);
        posB = new THREE.Vector3(em.rulerBx, -0.82, 0.15);
        distVal = Math.abs(em.rulerBx - em.rulerAx);
        unit = 'm';
        this.rulerPinA.scale.setScalar(0.065);
        this.rulerPinB.scale.setScalar(0.065);
      }

      this.rulerPinA.position.copy(posA);
      this.rulerPinB.position.copy(posB);

      const linePos = this.rulerLine.geometry.attributes.position;
      linePos.setXYZ(0, posA.x, posA.y, posA.z);
      linePos.setXYZ(1, posB.x, posB.y, posB.z);
      linePos.needsUpdate = true;

      const mid = posA.clone().add(posB).multiplyScalar(0.5);
      return [
        { id: 'ruler-a', text: 'A', pos: posA.clone().add(new THREE.Vector3(0, 0.06, 0)), cls: 'ruler' },
        { id: 'ruler-b', text: 'B', pos: posB.clone().add(new THREE.Vector3(0, 0.06, 0)), cls: 'ruler' },
        { id: 'ruler-mid', text: `📏 ${distVal.toFixed(2)} ${unit}`, pos: mid, cls: 'ruler' },
      ];
    }

    renderLabels(labelDefs) {
      const activeIds = new Set();
      const width = window.innerWidth;
      const height = window.innerHeight;

      for (const def of labelDefs) {
        activeIds.add(def.id);
        let el = this.labelPool.get(def.id);
        if (!el) {
          el = document.createElement('div');
          el.className = 'scene-label';
          this.labelsContainer.appendChild(el);
          this.labelPool.set(def.id, el);
        }

        el.className = `scene-label ${def.cls || ''}`;
        el.textContent = def.text;

        const projected = def.pos.clone().project(this.camera);
        if (projected.z > 1.0 || projected.z < -1.0) {
          el.style.opacity = '0';
          continue;
        }

        const x = (projected.x * 0.5 + 0.5) * width;
        const y = (-projected.y * 0.5 + 0.5) * height;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.opacity = '1';
      }

      for (const [id, el] of this.labelPool.entries()) {
        if (!activeIds.has(id)) {
          el.style.opacity = '0';
        }
      }
    }

    render(dt, labelDefs) {
      if (this.camAnim) {
        this.camAnim.t = Math.min(1, this.camAnim.t + dt * 3.2);
        const ease = 1 - Math.pow(1 - this.camAnim.t, 3);
        this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, ease);
        this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, ease);
        if (this.camAnim.t >= 1) this.camAnim = null;
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.renderLabels(labelDefs || []);
    }
  }

  WaveLab.SceneManager = SceneManager;
  WaveLab.CAMERA_CONFIGS = CAMERA_CONFIGS;
})();
