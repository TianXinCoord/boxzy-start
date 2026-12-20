(() => {
  'use strict';
  const value = window.BOXZY_DOWNLOAD?.appStoreUrl;
  let url;
  try {
    const candidate = new URL(value);
    if (['https:', 'itms-apps:'].includes(candidate.protocol) && candidate.hostname === 'apps.apple.com') url = candidate;
  } catch {}

  const notice = document.createElement('div');
  notice.className = 'download-notice';
  notice.setAttribute('role', 'status');
  notice.setAttribute('aria-live', 'polite');
  notice.setAttribute('aria-atomic', 'true');
  document.body.append(notice);
  let timer;
  function showNotice() {
    clearTimeout(timer);
    notice.textContent = 'Coming soon';
    notice.classList.add('is-visible');
    timer = setTimeout(() => {
      notice.classList.remove('is-visible');
      notice.textContent = '';
    }, 3000);
  }
  const track = (eventName, properties) => {
    if (window.BOXZY_TRACE?.track) {
      window.BOXZY_TRACE.track(eventName, properties);
      return;
    }
    try { window.posthog?.capture(eventName, properties); } catch {}
  };
  document.querySelectorAll('[data-app-store]').forEach(link => {
    link.removeAttribute('aria-disabled');
    const sectionId = link.closest('section[id]')?.id || null;
    if (url) {
      const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      link.href = isIOS ? url.href : url.href.replace(/^itms-apps:/, 'https:');
      link.addEventListener('click', () => track('app_store_download_clicked', { section_id: sectionId }));
    } else {
      link.setAttribute('role', 'button');
      link.tabIndex = 0;
      link.addEventListener('click', showNotice);
      link.addEventListener('click', () => track('app_store_coming_soon_clicked', { section_id: sectionId }));
      link.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          link.click();
        }
      });
    }
  });
})();
