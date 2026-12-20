(() => {
  'use strict';
  const appLayout = window.matchMedia('(max-width:834px)');
  const isMobileBrowser =
    navigator.userAgentData?.mobile === true ||
    /Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const clientPlatform = isMobileBrowser || appLayout.matches ? 'h5' : 'pc_web';
  const channel = new URL(location.href).searchParams.get('platform')?.trim().toLowerCase().slice(0, 64) || null;

  try {
    window.posthog?.register(channel ? { client_platform: clientPlatform, platform: channel } : { client_platform: clientPlatform });
  } catch { /* Analytics failure must never affect the page. */ }

  const track = (eventName, properties) => {
    if (!window.posthog?.capture) return;
    try {
      window.posthog.capture(eventName, properties);
    } catch { /* Analytics failure must never affect the page. */ }
  };

  window.BOXZY_TRACE = { track };

  const sectionIds = new Set();
  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => entries.forEach(entry => {
      const id = entry.target.id;
      if (entry.isIntersecting && id && !sectionIds.has(id)) {
        sectionIds.add(id);
        track('section_view', { section_id: id });
      }
    }), { threshold: 0.35 })
    : null;
  document.querySelectorAll('main section[id]').forEach(section => observer?.observe(section));
})();
