(function () {
  'use strict';

  function initMobileAndHubIntegration() {
    // 1. Inject "🏠 Trang chủ" button into Top Bar across all 3 laboratories
    const brandBlock = document.querySelector('#top-bar .brand-block');
    if (brandBlock && !brandBlock.querySelector('.home-hub-btn')) {
      const homeLink = document.createElement('a');
      homeLink.className = 'home-hub-btn';
      homeLink.href = '../index.html';
      homeLink.title = 'Quay về Cổng chính 15 Thí nghiệm Vật lý 3D';
      homeLink.innerHTML = '<span>🏠</span><span class="hub-txt">Trang chủ</span>';
      brandBlock.insertBefore(homeLink, brandBlock.firstChild);
    }

    // 2. Inject Mobile Bottom Sheet Dock (Controls | HUD Chart/Formula | Full 3D)
    if (!document.getElementById('mobile-dock')) {
      const dock = document.createElement('nav');
      dock.id = 'mobile-dock';
      dock.setAttribute('aria-label', 'Điều hướng di động');
      dock.innerHTML = `
        <button type="button" class="mob-dock-btn active" data-sheet="controls">🎛️ Thông số</button>
        <button type="button" class="mob-dock-btn" data-sheet="hud">📊 Đồ thị &amp; CT</button>
        <button type="button" class="mob-dock-btn" data-sheet="none">👁️ Full 3D</button>
      `;
      document.body.appendChild(dock);

      const setSheet = (mode) => {
        document.body.classList.remove('mob-sheet-controls', 'mob-sheet-hud', 'mob-sheet-none');
        document.body.classList.add(`mob-sheet-${mode}`);
        dock.querySelectorAll('.mob-dock-btn').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.sheet === mode);
        });
        // Trigger canvas resize recalculation when opening HUD sheet on mobile!
        if (mode === 'hud') {
          requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
        }
      };

      // Default mobile view: Controls sheet open; tapping the same active tab toggles Full 3D!
      setSheet('controls');

      dock.querySelectorAll('.mob-dock-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.dataset.sheet;
          const alreadyActive = btn.classList.contains('active') && target !== 'none';
          setSheet(alreadyActive ? 'none' : target);
        });
      });

      // Keep active mode tab scrolled into view when tapped on mobile
      document.querySelectorAll('.mode-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          if (window.innerWidth <= 860 && tab.scrollIntoView) {
            tab.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          }
        });
      });
    }

    // 3. Register PWA Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('../sw.js').catch(() => {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileAndHubIntegration);
  } else {
    initMobileAndHubIntegration();
  }
})();
