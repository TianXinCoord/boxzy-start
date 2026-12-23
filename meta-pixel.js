(() => {
  'use strict';
  const config = window.BOXZY_META_PIXEL || {};
  const pixelId = typeof config.pixelId === 'string' ? config.pixelId.trim() : '';
  const localHosts = ['localhost', '127.0.0.1', '[::1]', ''];
  const isLocalhost = localHosts.includes(location.hostname);
  const validPixelId = /^\d{5,32}$/.test(pixelId);
  const enabled = validPixelId && (!isLocalhost || config.enableOnLocalhost === true);

  let initialized = false;

  function loadAndInit() {
    if (!enabled || initialized) return;
    initialized = true;

    /* eslint-disable */
    !function(f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function() {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = !0;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = !0;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */

    try {
      window.fbq('init', pixelId);
      window.fbq('track', 'PageView');
    } catch {
      /* Analytics failure must never affect the page. */
    }
  }

  function cleanParams(params) {
    if (!params || typeof params !== 'object') return undefined;
    const out = {};
    let hasKey = false;
    Object.keys(params).forEach(key => {
      const value = params[key];
      if (value !== undefined && value !== null && value !== '') {
        out[key] = value;
        hasKey = true;
      }
    });
    return hasKey ? out : undefined;
  }

  function send(method, eventName, params, eventId) {
    if (!enabled || typeof window.fbq !== 'function') return false;
    try {
      const payload = cleanParams(params);
      if (eventId) {
        window.fbq(method, eventName, payload || {}, { eventID: eventId });
      } else if (payload) {
        window.fbq(method, eventName, payload);
      } else {
        window.fbq(method, eventName);
      }
      return true;
    } catch {
      return false;
    }
  }

  loadAndInit();

  window.BOXZY_META = {
    isEnabled: () => enabled,
    pixelId: enabled ? pixelId : '',
    track: (eventName, params, eventId) => send('track', eventName, params, eventId),
    trackCustom: (eventName, params, eventId) => send('trackCustom', eventName, params, eventId)
  };
})();
