(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  const CAMERA_CONFIGS = {
    rutherford: {
      perspective: { pos: [-2.1, 3.8, 8.4], target: [0.7, -0.45, 0] },
      top:         { pos: [0.5, 10.8, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.6, -0.3, 9.2],  target: [0.6, -0.3, 0] },
    },
    structure: {
      perspective: { pos: [-0.3, 2.3, 8.2], target: [0.55, -0.25, 0] },
      top:         { pos: [0.5, 8.6, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.55, 0.15, 8.4], target: [0.55, -0.15, 0] },
    },
    radioactivity: {
      perspective: { pos: [-1.2, 3.2, 9.4], target: [0.75, -0.55, 0] },
      top:         { pos: [0.5, 10.6, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.7, -0.35, 9.8], target: [0.7, -0.35, 0] },
    },
    fission: {
      perspective: { pos: [-1.3, 3.4, 9.2], target: [0.65, -0.15, 0] },
      top:         { pos: [0.5, 10.6, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.65, 0.1, 9.4],  target: [0.65, -0.1, 0] },
    },
    fusion: {
      perspective: { pos: [-1.3, 3.0, 8.2], target: [0.6, -0.35, 0] },
      top:         { pos: [0.5, 9.8, 0.01], target: [0.5, 0, 0] },
      front:       { pos: [0.6, -0.2, 8.6], target: [0.6, -0.2, 0] },
    },
  };

  class SceneManager {
    constructor(canvas, labelsContainer) {
      this.canvas = canvas;
      this.labelsContainer = labelsContainer;
      this.labelPool = new Map();
      this.camAnim = null;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x060913);
      this.scene.fog = new THREE.FogExp2(0x060913, 0.022);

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

      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });
    }

    _setupLights() {
      const hemi = new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 0.9);
      this.scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
      keyLight.position.set(10, 18, 14);
      this.scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
      rimLight.position.set(-12, 8, -10);
      this.scene.add(rimLight);
    }

    _setupBackdrop() {
      const grid = new THREE.GridHelper(16, 24, 0x1e293b, 0x0d1526);
      grid.position.y = -2.1;
      this.scene.add(grid);
    }

    setCameraPreset(mode, presetName, immediate = false) {
      const modeCfg = CAMERA_CONFIGS[mode] || CAMERA_CONFIGS.rutherford;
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

  NuclearLab.SceneManager = SceneManager;
})();
