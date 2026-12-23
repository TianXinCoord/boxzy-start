(() => {
  'use strict';
  const downloadConfig = window.BOXZY_DOWNLOAD || {};
  const INVITE_CLIPBOARD_PREFIX = 'BOXZY-INVITE-CODE:';
  const FBQ_FLUSH_DELAY_MS = 180;

  function parseAllowedUrl(value, allowedProtocols, allowedHosts) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const candidate = new URL(value.trim());
      if (allowedProtocols.includes(candidate.protocol) && allowedHosts.includes(candidate.hostname)) {
        return candidate;
      }
    } catch {}
    return null;
  }

  const appStoreUrl = parseAllowedUrl(
    downloadConfig.appStoreUrl,
    ['https:', 'itms-apps:'],
    ['apps.apple.com']
  );
  const playStoreUrl = parseAllowedUrl(
    downloadConfig.playStoreUrl,
    ['https:'],
    ['play.google.com']
  );
  const appleProviderToken =
    typeof downloadConfig.appleProviderToken === 'string'
      ? downloadConfig.appleProviderToken.trim()
      : '';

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

  function buildReferrerQuery(attribution) {
    const params = new URLSearchParams();
    if (attribution.invite_code) params.set('inviteCode', attribution.invite_code);
    if (attribution.fbclid) params.set('fbclid', attribution.fbclid);
    if (attribution.utm_source) params.set('utm_source', attribution.utm_source);
    if (attribution.utm_medium) params.set('utm_medium', attribution.utm_medium);
    if (attribution.utm_campaign) params.set('utm_campaign', attribution.utm_campaign);
    if (attribution.utm_content) params.set('utm_content', attribution.utm_content);
    if (attribution.utm_term) params.set('utm_term', attribution.utm_term);
    if (attribution.platform) params.set('platform', attribution.platform);
    return params.toString();
  }

  function buildTargetStore(attribution) {
    const isAndroid = /Android/i.test(navigator.userAgent);
    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    if (isAndroid && playStoreUrl) {
      const target = new URL(playStoreUrl.href);
      const referrer = buildReferrerQuery(attribution);
      if (referrer) target.searchParams.set('referrer', referrer);
      return { href: target.href, store: 'play_store', isIOS: false };
    }

    if (!appStoreUrl) return null;
    const baseHref = isIOS ? appStoreUrl.href : appStoreUrl.href.replace(/^itms-apps:/, 'https:');
    const target = new URL(baseHref);
    const campaignToken = attribution.utm_campaign || attribution.platform || attribution.utm_source || '';
    if (appleProviderToken && campaignToken) {
      target.searchParams.set('pt', appleProviderToken);
      target.searchParams.set('ct', campaignToken.slice(0, 40));
      target.searchParams.set('mt', '8');
    }
    return { href: target.href, store: 'app_store', isIOS };
  }

  function copyInviteCodeIfNeeded(attribution, isIOS) {
    if (!isIOS || !attribution.invite_code) return;
    const payload = `${INVITE_CLIPBOARD_PREFIX}${attribution.invite_code}`;
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(payload).catch(() => {});
      }
    } catch { /* Clipboard copy is best-effort only. */ }
  }

  let redirecting = false
  document.querySelectorAll('[data-app-store]').forEach(link => {
    link.removeAttribute('aria-disabled');
    const sectionId = link.closest('section[id]')?.id || null;
    const initialAttribution = window.BOXZY_TRACE?.getAttribution?.() || {};
    const initialTarget = buildTargetStore(initialAttribution);

    if (initialTarget) {
      link.href = initialTarget.href;
      link.addEventListener('click', event => {
        const opensNewTab = link.target === '_blank' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (!opensNewTab && redirecting) {
          event.preventDefault();
          return;
        }
        const attribution = window.BOXZY_TRACE?.getAttribution?.() || {};
        const target = buildTargetStore(attribution) || initialTarget;
        copyInviteCodeIfNeeded(attribution, target.isIOS);
        track('app_store_download_clicked', {
          section_id: sectionId,
          store: target.store
        });

        // Meta Pixel 启用时给当前页跳转留出极短窗口，确保 fbq 请求发出不被导航中断。
        if (!opensNewTab && window.BOXZY_META?.isEnabled?.()) {
          event.preventDefault();
          redirecting = true;
          setTimeout(() => {
            window.location.assign(target.href);
          }, FBQ_FLUSH_DELAY_MS);
          setTimeout(() => {
            redirecting = false;
          }, 1500);
        }
      });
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
