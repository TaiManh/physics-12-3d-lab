(function () {
  'use strict';

  const MagnetLab = (window.MagnetLab = window.MagnetLab || {});

  function bootstrap() {
    const canvas = document.getElementById('webgl-canvas');
    const labelsLayer = document.getElementById('labels-layer');

    const sceneManager = new MagnetLab.SceneManager(canvas, labelsLayer);
    const spectraSim = MagnetLab.createSpectraSim(sceneManager);
    const forceSim = MagnetLab.createForceSim(sceneManager);
    const inductionSim = MagnetLab.createInductionSim(sceneManager);
    const generatorSim = MagnetLab.createGeneratorSim(sceneManager);
    const transformerSim = MagnetLab.createTransformerSim(sceneManager);

    const sims = {
      spectra: spectraSim,
      force: forceSim,
      induction: inductionSim,
      generator: generatorSim,
      transformer: transformerSim,
    };

    const hud = new MagnetLab.HudTools();
    MagnetLab.hud = hud;

    function applyModeVisibility(activeMode, immediateCam = false) {
      Object.keys(sims).forEach((k) => {
        sims[k].group.visible = k === activeMode;
      });
      sceneManager.setCameraPreset(activeMode, MagnetLab.state.cameraPreset, immediateCam);
    }

    const ui = new MagnetLab.UIController(sceneManager, (newMode) => {
      applyModeVisibility(newMode, false);
    });
    MagnetLab.ui = ui;

    applyModeVisibility(MagnetLab.state.mode, true);

    let lastMs = performance.now();

    function animate(nowMs) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const state = MagnetLab.state;
      if (state.playing) {
        state.simTime += dt * state.timeScale;
      }

      const activeSim = sims[state.mode];
      activeSim.update(state, dt);

      const labels = activeSim.getLabels(state);
      sceneManager.render(dt, labels);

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
