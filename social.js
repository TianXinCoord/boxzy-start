(() => {
  'use strict';
  const profiles = window.BOXZY_SOCIAL || {};
  const whatnotConfig = window.BOXZY_WHATNOT || {};
  const track = (eventName, properties) => {
    if (window.BOXZY_TRACE?.track) {
      window.BOXZY_TRACE.track(eventName, properties);
      return;
    }
    try { window.posthog?.capture(eventName, properties); } catch {}
  };

  document.querySelectorAll('[data-social]').forEach(link => {
    const value = profiles[link.dataset.social];
    if (!value) return;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:') return;
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.removeAttribute('aria-disabled');
      link.addEventListener('click', () => {
        if (link.classList.contains('whatnot-profile')) {
          track('whatnot_link_clicked');
        } else {
          track('social_link_clicked', { platform: link.dataset.social });
        }
      });
      link.setAttribute('aria-label', link.getAttribute('aria-label').replace(/ \(opens in a new tab\)$/, '') + ' (opens in a new tab)');
    } catch (_) { /* Leave unconfigured accounts non-interactive. */ }
  });

  const COMPACT_UNITS = [
    { threshold: 1_000_000_000, divisor: 1_000_000_000, suffix: 'B' },
    { threshold: 1_000_000, divisor: 1_000_000, suffix: 'M' },
    { threshold: 1_000, divisor: 1_000, suffix: 'K' }
  ];
  const reviewFormatter = new Intl.NumberFormat('en-US');

  function formatCompactCount(value) {
    for (const unit of COMPACT_UNITS) {
      if (value >= unit.threshold) {
        const text = (value / unit.divisor).toFixed(1);
        return `${text.endsWith('.0') ? text.slice(0, -2) : text}${unit.suffix}`;
      }
    }
    return String(value);
  }

  function resolveWhatnotProfileUrl(value) {
    if (typeof value !== 'string') return null;
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:') return null;
      if (parsed.hostname !== 'whatnot.com' && parsed.hostname !== 'www.whatnot.com') return null;
      if (!/^\/(user|s)\/[^/]+\/?$/.test(parsed.pathname)) return null;
      return parsed.href;
    } catch {
      return null;
    }
  }

  function applyWhatnotMetrics(profile, data) {
    if (!data || typeof data !== 'object') return;
    const username = typeof data.username === 'string' ? data.username.trim().replace(/^@+/, '') : '';
    if (username) {
      const handle = `@${username}`;
      const nameEl = profile.querySelector('[data-whatnot-username]');
      if (nameEl) nameEl.textContent = handle;
      profile.setAttribute('aria-label', `Follow BOXZY on Whatnot: visit ${handle} (opens in a new tab)`);
    }

    const safeProfileUrl = resolveWhatnotProfileUrl(data.profileUrl);
    if (safeProfileUrl) profile.href = safeProfileUrl;

    const reputation = profile.querySelector('#whatnot-reputation');
    if (!reputation) return;

    const ratingEl = reputation.querySelector('[data-whatnot-rating]');
    const ratingValueEl = reputation.querySelector('[data-whatnot-rating-value]');
    const reviewCountEl = reputation.querySelector('[data-whatnot-review-count]');
    const soldEl = reputation.querySelector('[data-whatnot-sold]');
    const soldCountEl = reputation.querySelector('[data-whatnot-sold-count]');

    const ratingValue = data.ratingValue == null ? NaN : Number(data.ratingValue);
    const ratingCount = data.ratingCount == null ? NaN : Number(data.ratingCount);
    const hasRating = Number.isFinite(ratingValue) && ratingValue >= 0 && ratingValue <= 5 &&
      Number.isInteger(ratingCount) && ratingCount >= 0;
    if (hasRating && ratingEl && ratingValueEl && reviewCountEl) {
      ratingValueEl.textContent = String(ratingValue);
      reviewCountEl.textContent = `(${reviewFormatter.format(ratingCount)} ${ratingCount === 1 ? 'review' : 'reviews'})`;
      ratingEl.hidden = false;
    } else if (ratingEl) {
      ratingEl.hidden = true;
    }

    const soldCount = data.soldCount == null ? NaN : Number(data.soldCount);
    const hasSold = Number.isInteger(soldCount) && soldCount >= 0;
    if (hasSold && soldEl && soldCountEl) {
      soldCountEl.textContent = formatCompactCount(soldCount);
      soldEl.hidden = false;
    } else if (soldEl) {
      soldEl.hidden = true;
    }

    const hasStats = hasRating || hasSold;
    reputation.hidden = !hasStats;
    if (hasStats) profile.setAttribute('aria-describedby', 'whatnot-reputation');
    else profile.removeAttribute('aria-describedby');
  }

  async function loadWhatnotMetrics() {
    const profile = document.querySelector('.whatnot-profile');
    const endpoint = typeof whatnotConfig.endpoint === 'string' ? whatnotConfig.endpoint.trim() : '';
    if (!profile || !endpoint) return;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), whatnotConfig.timeoutMs || 10000) : null;
    try {
      const response = await fetch(endpoint, { method: 'GET', signal: controller?.signal });
      if (!response.ok) return;
      const body = await response.json();
      if (body?.success !== true || !body.data || typeof body.data !== 'object') return;
      applyWhatnotMetrics(profile, body.data);
    } catch { /* Keep Whatnot stats hidden when API is unavailable. */ }
    finally { if (timeout) clearTimeout(timeout); }
  }

  void loadWhatnotMetrics();
})();
