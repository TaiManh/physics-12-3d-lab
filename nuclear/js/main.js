(function () {
  'use strict';

  const NuclearLab = (window.NuclearLab = window.NuclearLab || {});

  function bootstrap() {
    const canvas = document.getElementById('webgl-canvas');
    const labelsLayer = document.getElementById('labels-layer');

    const sceneManager = new NuclearLab.SceneManager(canvas, labelsLayer);
    const rutherfordSim = NuclearLab.createRutherfordSim(sceneManager);
    const structureSim = NuclearLab.createStructureSim(sceneManager);
    const radioactivitySim = NuclearLab.createRadioactivitySim(sceneManager);
    const fissionSim = NuclearLab.createFissionSim(sceneManager);
    const fusionSim = NuclearLab.createFusionSim(sceneManager);

    const sims = {
      rutherford: rutherfordSim,
      structure: structureSim,
      radioactivity: radioactivitySim,
      fission: fissionSim,
      fusion: fusionSim,
    };

    const hud = new NuclearLab.HudTools();
    NuclearLab.hud = hud;

    function applyModeVisibility(activeMode, immediateCam = false) {
      Object.keys(sims).forEach((k) => {
        sims[k].group.visible = k === activeMode;
      });
      sceneManager.setCameraPreset(activeMode, NuclearLab.state.cameraPreset, immediateCam);
    }

    const ui = new NuclearLab.UIController(sceneManager, sims, (newMode) => {
      applyModeVisibility(newMode, false);
    });
    NuclearLab.ui = ui;

    applyModeVisibility(NuclearLab.state.mode, true);

    let lastMs = performance.now();

    function animate(nowMs) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const state = NuclearLab.state;
      if (state.playing) {
        state.simTime += dt * state.timeScale;
      }

      const activeSim = sims[state.mode];
      activeSim.update(state, dt);

      const labels = activeSim.getLabels(state);
      sceneManager.render(dt, labels);

      ui.updateLiveBanners(state);
      hud.update(state);
    }

    requestAnimationFrame(animate);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
