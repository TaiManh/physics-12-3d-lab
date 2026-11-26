(function () {
  'use strict';

  const WaveLab = (window.WaveLab = window.WaveLab || {});

  function bootstrap() {
    const canvas = document.getElementById('webgl-canvas');
    const labelsLayer = document.getElementById('labels-layer');

    const sceneManager = new WaveLab.SceneManager(canvas, labelsLayer);
    const waterSim = WaveLab.createWaterSim(sceneManager);
    const soundSim = WaveLab.createSoundSim(sceneManager);
    const lightSim = WaveLab.createLightSim(sceneManager);
    const standingSim = WaveLab.createStandingSim(sceneManager);
    const emwaveSim = WaveLab.createEMWaveSim(sceneManager);
    const hudTools = new WaveLab.HudTools();

    const sims = {
      water: waterSim,
      sound: soundSim,
      light: lightSim,
      standing: standingSim,
      emwave: emwaveSim,
    };

    function applyModeVisibility(activeMode, immediateCamera = false) {
      Object.keys(sims).forEach((key) => {
        sims[key].group.visible = key === activeMode;
      });
      sceneManager.setCameraPreset(activeMode, WaveLab.state.cameraPreset, immediateCamera);
    }

    const ui = new WaveLab.UIController(sceneManager, (newMode) => {
      applyModeVisibility(newMode, false);
    });
    WaveLab.ui = ui;

    applyModeVisibility(WaveLab.state.mode, true);

    let lastFrameMs = performance.now();

    function animate(nowMs) {
      requestAnimationFrame(animate);

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const state = WaveLab.state;
      if (state.playing) {
        state.simTime += dt * state.timeScale;
      }

      // Update Web Audio & live meters
      const relMicAmp = WaveLab.audioEngine.update(state);
      ui.updateLiveMeters(relMicAmp, WaveLab.audioEngine.lastStandingRes);

      // Update active 3D simulation
      const activeSim = sims[state.mode];
      activeSim.update(state, dt);

      // Update 3D Ruler & collect projected HTML labels
      const simLabels = activeSim.getLabels(state);
      const rulerLabels = sceneManager.updateRuler(state);

      // Render 3D Scene + Labels
      sceneManager.render(dt, simLabels.concat(rulerLabels));

      // Render 2D HUD
      hudTools.update(state);
    }

    requestAnimationFrame(animate);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
