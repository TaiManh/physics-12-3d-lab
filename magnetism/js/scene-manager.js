(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  const CAMERA_CONFIGS = {
    spectra: {
      perspective: { pos: [-2.2, 4.2, 8.2], target: [0.65, -0.45, 0] },
      top:         { pos: [0.5, 10.8, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.55, -0.25, 8.8], target: [0.55, -0.25, 0] },
    },
    force: {
      perspective: { pos: [-2.1, 3.5, 8.4], target: [0.65, -0.35, 0] },
      top:         { pos: [0.5, 10.2, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.6, -0.2, 8.8],  target: [0.6, -0.2, 0] },
    },
    induction: {
      perspective: { pos: [-1.4, 3.3, 8.8], target: [0.65, -0.35, 0] },
      top:         { pos: [0.5, 10.5, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.6, -0.2, 9.0],  target: [0.6, -0.2, 0] },
    },
    generator: {
      perspective: { pos: [-1.6, 3.2, 8.6], target: [0.65, -0.35, 0] },
      top:         { pos: [0.5, 10.2, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.6, -0.2, 8.8],  target: [0.6, -0.2, 0] },
    },
    transformer: {
      perspective: { pos: [-1.4, 3.2, 8.6], target: [0.65, -0.35, 0] },
      top:         { pos: [0.5, 10.2, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.6, -0.2, 8.8],  target: [0.6, -0.2, 0] },
    },
  };

  class SceneManager {
    constructor(canvas, labelsContainer) {
      this.canvas = canvas;
      this.labelsContainer = labelsContainer;
      this.labelPool = new Map();
      this.camAnim = null;
      this.interactiveHandles = [];
      this.activeDrag = null;

      this.raycaster = new THREE.Raycaster();
      this.pointerNDC = new THREE.Vector2();
      this.dragPlaneHorizontal = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      this.dragPlaneVerticalZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x060a14);
      this.scene.fog = new THREE.FogExp2(0x060a14, 0.02);

      this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 180);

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

      this._setupLights();
      this._setupBackdrop();
      this._bindEvents();
    }

    _setupLights() {
      const hemi = new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 0.9);
      this.scene.add(hemi);

      const dir1 = new THREE.DirectionalLight(0xffffff, 1.05);
      dir1.position.set(10, 18, 14);
      this.scene.add(dir1);

      const dir2 = new THREE.DirectionalLight(0x38bdf8, 0.45);
      dir2.position.set(-12, 10, -10);
      this.scene.add(dir2);
    }

    _setupBackdrop() {
      const grid = new THREE.GridHelper(16, 24, 0x1e293b, 0x0d1526);
      grid.position.y = -1.85;
      this.scene.add(grid);
    }

    registerHandle(mesh) {
      if (!this.interactiveHandles.includes(mesh)) {
        if ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth <= 860) {
          if (mesh.material && mesh.material.visible === false) mesh.scale.multiplyScalar(1.65);
        }
        this.interactiveHandles.push(mesh);
      }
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

    _updateNDC(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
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
          while (obj && !obj.userData.dragType) obj = obj.parent;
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
          try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
        }
      };
      this.canvas.addEventListener('pointerup', endDrag);
      this.canvas.addEventListener('pointercancel', endDrag);
    }

    _applyDrag(clientX, clientY) {
      const st = MagnetLab.state;
      this._updateNDC(clientX, clientY);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hit = new THREE.Vector3();

      if (this.activeDrag === 'teslaProbe' && st.mode === 'spectra') {
        this.dragPlaneHorizontal.constant = 0;
        if (!this.raycaster.ray.intersectPlane(this.dragPlaneHorizontal, hit)) return;
        st.spectra.probeX = Math.max(-3.2, Math.min(3.2, hit.x));
        st.spectra.probeZ = Math.max(-2.6, Math.min(2.6, hit.z));
      } else if (this.activeDrag === 'barMagnet' && st.mode === 'induction') {
        // Auto-switch off autoMove when user manually grabs the 3D Bar Magnet!
        if (st.induction.autoMove) {
          st.induction.autoMove = false;
          if (MagnetLab.ui) MagnetLab.ui.syncFromState();
        }
        this.dragPlaneHorizontal.constant = -0.25;
        let ok = Math.abs(this.raycaster.ray.direction.y) > 0.12 &&
                 this.raycaster.ray.intersectPlane(this.dragPlaneHorizontal, hit);
        if (!ok) {
          this.dragPlaneVerticalZ.constant = 0;
          ok = this.raycaster.ray.intersectPlane(this.dragPlaneVerticalZ, hit);
        }
        if (ok) {
          st.induction.magnetX = Math.max(-3.1, Math.min(2.4, hit.x));
        }
      }
    }

    setCameraPreset(mode, presetName, immediate = false) {
      const modeCfg = CAMERA_CONFIGS[mode] || CAMERA_CONFIGS.spectra;
      const cfg = modeCfg[presetName] || modeCfg.perspective;
      const targetPos = new THREE.Vector3(...cfg.pos);
      const targetLook = new THREE.Vector3(...cfg.target);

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

        el.style.left = `${(projected.x * 0.5 + 0.5) * width}px`;
        el.style.top = `${(-projected.y * 0.5 + 0.5) * height}px`;
        el.style.opacity = '1';
      }

      for (const [id, el] of this.labelPool.entries()) {
        if (!activeIds.has(id)) el.style.opacity = '0';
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

  MagnetLab.SceneManager = SceneManager;
})();
