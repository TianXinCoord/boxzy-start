(() => {
  'use strict';
  const ATTRIBUTION_STORAGE_KEY = 'boxzy.start.attribution.v1';
  const INVITE_CODE_PATTERN = /^[A-Z0-9]{4,32}$/;

  const appLayout = window.matchMedia('(max-width:834px)');
  const isMobileBrowser =
    navigator.userAgentData?.mobile === true ||
    /Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const clientPlatform = isMobileBrowser || appLayout.matches ? 'h5' : 'pc_web';

  function readParam(params, key, maxLen = 128) {
    const raw = params.get(key);
    if (!raw) return null;
    const trimmed = raw.trim().slice(0, maxLen);
    return trimmed || null;
  }

  function normalizeInviteCode(raw) {
    if (!raw) return null;
    const code = raw.trim().toUpperCase();
    return INVITE_CODE_PATTERN.test(code) ? code : null;
  }

  function readCookie(name) {
    try {
      const prefix = `${name}=`;
      const parts = document.cookie ? document.cookie.split('; ') : [];
      for (const part of parts) {
        if (part.startsWith(prefix)) {
          return decodeURIComponent(part.slice(prefix.length)) || null;
        }
      }
    } catch { /* Cookie access failure must never affect the page. */ }
    return null;
  }

  function loadStoredAttribution() {
    try {
      const raw = sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function captureAttribution() {
    const stored = loadStoredAttribution();
    const params = new URL(location.href).searchParams;

    const fbclid = readParam(params, 'fbclid', 256) || stored.fbclid || null;
    const utmSource = readParam(params, 'utm_source', 64) || stored.utm_source || (fbclid ? 'facebook' : null);
    const utmMedium = readParam(params, 'utm_medium', 64) || stored.utm_medium || null;
    const utmCampaign = readParam(params, 'utm_campaign', 128) || stored.utm_campaign || null;
    const utmContent = readParam(params, 'utm_content', 128) || stored.utm_content || null;
    const utmTerm = readParam(params, 'utm_term', 128) || stored.utm_term || null;
    const channel = (readParam(params, 'platform', 64) || stored.platform || '')?.toLowerCase() || null;
    const inviteCode =
      normalizeInviteCode(params.get('inviteCode')) ||
      normalizeInviteCode(params.get('ref')) ||
      normalizeInviteCode(stored.invite_code) ||
      null;

    const fbc = readCookie('_fbc') || (fbclid ? `fb.1.${Date.now()}.${fbclid}` : stored.fbc || null);
    const fbp = readCookie('_fbp') || stored.fbp || null;

    const merged = {
      ...(fbclid ? { fbclid } : {}),
      ...(fbc ? { fbc } : {}),
      ...(fbp ? { fbp } : {}),
      ...(utmSource ? { utm_source: utmSource } : {}),
      ...(utmMedium ? { utm_medium: utmMedium } : {}),
      ...(utmCampaign ? { utm_campaign: utmCampaign } : {}),
      ...(utmContent ? { utm_content: utmContent } : {}),
      ...(utmTerm ? { utm_term: utmTerm } : {}),
      ...(channel ? { platform: channel } : {}),
      ...(inviteCode ? { invite_code: inviteCode } : {})
    };

    try {
      sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(merged));
    } catch { /* Session storage is optional. */ }

    return merged;
  }

  const attribution = captureAttribution();

  function metaAttributionContext() {
    return {
      client_platform: clientPlatform,
      ...(attribution.utm_source ? { utm_source: attribution.utm_source } : {}),
      ...(attribution.utm_medium ? { utm_medium: attribution.utm_medium } : {}),
      ...(attribution.utm_campaign ? { utm_campaign: attribution.utm_campaign } : {}),
      ...(attribution.utm_content ? { utm_content: attribution.utm_content } : {}),
      ...(attribution.platform ? { platform: attribution.platform } : {}),
      ...(attribution.fbclid ? { has_fbclid: true } : {})
    };
  }

  function createEventId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function forwardToMetaPixel(eventName, properties) {
    const meta = window.BOXZY_META;
    if (!meta?.isEnabled?.()) return false;
    const props = properties && typeof properties === 'object' ? properties : {};
    const ctx = metaAttributionContext();

    if (eventName === 'app_store_download_clicked') {
      const eventId = createEventId('lead_download');
      meta.track('Lead', {
        ...ctx,
        content_name: 'app_store_download',
        content_category: 'app_download',
        section_id: props.section_id || 'unknown',
        store: props.store || 'app_store'
      }, eventId);
      meta.trackCustom('AppStoreDownloadClick', {
        ...ctx,
        section_id: props.section_id || 'unknown',
        store: props.store || 'app_store'
      });
      return true;
    }

    if (eventName === 'app_store_coming_soon_clicked') {
      meta.trackCustom('AppStoreComingSoonClick', {
        ...ctx,
        section_id: props.section_id || 'unknown'
      });
      return true;
    }

    if (eventName === 'waitlist_signup_submitted' && props.result === 'success') {
      const eventId = createEventId('lead_waitlist');
      meta.track('Lead', {
        ...ctx,
        content_name: 'waitlist_signup',
        content_category: 'waitlist'
      }, eventId);
      meta.track('CompleteRegistration', {
        ...ctx,
        content_name: 'waitlist_signup',
        status: true
      }, createEventId('reg_waitlist'));
      return true;
    }

    if (eventName === 'section_view' && (props.section_id === 'prizes' || props.section_id === 'boxes')) {
      meta.track('ViewContent', {
        ...ctx,
        content_name: props.section_id,
        content_category: 'landing_section'
      });
      return true;
    }

    if (eventName === 'whatnot_link_clicked' || eventName === 'social_link_clicked') {
      meta.trackCustom('SocialLinkClick', {
        ...ctx,
        social_platform: eventName === 'whatnot_link_clicked' ? 'whatnot' : props.platform || 'unknown'
      });
      return true;
    }

    return false;
  }

  try {
    window.posthog?.register({
      client_platform: clientPlatform,
      ...attribution
    });
  } catch { /* Analytics failure must never affect the page. */ }

  const track = (eventName, properties) => {
    const mergedProps = properties && typeof properties === 'object'
      ? { ...properties, ...(attribution.utm_source ? { utm_source: attribution.utm_source } : {}), ...(attribution.utm_campaign ? { utm_campaign: attribution.utm_campaign } : {}) }
      : properties;
    if (window.posthog?.capture) {
      try {
        window.posthog.capture(eventName, mergedProps);
      } catch { /* Analytics failure must never affect the page. */ }
    }
    try {
      forwardToMetaPixel(eventName, mergedProps);
    } catch { /* Analytics failure must never affect the page. */ }
  };

  window.BOXZY_TRACE = {
    track,
    getAttribution: () => ({ ...attribution })
  };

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
