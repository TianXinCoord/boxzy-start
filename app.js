(() => {
 'use strict';
 const config = window.BOXZY_PRIZES_CONFIG || {};
 const section = document.getElementById('prizes');
 const viewport = document.getElementById('prize-viewport');
 const track = document.getElementById('prize-track');
 const announcement = document.getElementById('prize-announcement');
 const controls = document.querySelector('.gallery-controls');
 const header = document.querySelector('.prizes .section-header');
 const mobileNav = document.querySelector('.mobile-gallery-nav');
 const previous = document.querySelector('.previous');
 const next = document.querySelector('.next');
 const pageLabel = document.querySelector('.gallery-page');
 if (!section || !viewport || !track) return;

 const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
 const mobile = matchMedia('(max-width:834px)');

 function hideSection() {
  section.hidden = true;
  document.querySelectorAll('a[href="#prizes"]').forEach(link => { link.hidden = true; });
 }

 function resolveResourceUrl(path, base) {
  if (typeof path !== 'string' || !path.trim() || typeof base !== 'string' || !base.trim()) return null;
  const trimmed = path.trim();
  const root = `${base.trim().replace(/\/$/, '')}/`;
  let relative = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
   try {
    const incoming = new URL(trimmed);
    const configured = new URL(root);
    if (incoming.origin === configured.origin) return incoming.href;
    relative = incoming.pathname.replace(/^\/+/, '');
   } catch {
    return null;
   }
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
   return null;
  }
  try {
   const resolved = new URL(relative.replace(/^\/+/, ''), root);
   if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return null;
   return resolved.href;
  } catch {
   return null;
  }
 }

 function normalizePrizes(records) {
  if (!Array.isArray(records)) return [];
  const limit = Number.isInteger(config.size) && config.size > 0 ? config.size : 12;
  return records
   .map((record, index) => {
    if (!record || typeof record !== 'object') return null;
    const name = typeof record.name === 'string' ? record.name.trim() : '';
    const value = record.fairMarketCost == null ? NaN : Number(record.fairMarketCost);
    const image = resolveResourceUrl(record.imageUrl, config.resourceBaseUrl);
    if (!name || !image || !Number.isFinite(value) || value < 0) return null;
    return { id: record.id ?? index + 1, name, value, image, _index: index };
   })
   .filter(Boolean)
   .sort((a, b) => (b.value - a.value) || (a._index - b._index))
   .slice(0, limit);
 }

 function mountCarousel(items) {
  const pageCount = Math.max(1, Math.ceil(items.length / 4));
  let page = 0;
  let active = 0, pointer = null, dragged = false, frame = 0;
  const wrap = n => (n % items.length + items.length) % items.length;
  const eagerIndices = new Set([0, 1, 2, 3, items.length - 1, items.length - 2].filter(i => i >= 0 && i < items.length));

  track.replaceChildren();
  const cards = items.map((item, index) => {
   const card = document.createElement('article');
   card.className = 'prize-card';
   card.dataset.index = String(index);
   card.setAttribute('aria-label', `${item.name}. Approximate reference value ${money.format(item.value)} US dollars.`);
   const art = document.createElement('div');
   art.className = 'prize-image-area';
   const img = document.createElement('img');
   img.className = 'prize-art';
   img.src = item.image;
   img.alt = '';
   img.draggable = false;
   img.decoding = 'async';
   if (!eagerIndices.has(index)) img.loading = 'lazy';
   img.addEventListener('error', () => { img.hidden = true; });
   art.append(img);
   const label = document.createElement('div');
   label.className = 'prize-label';
   const name = document.createElement('h3');
   name.textContent = item.name;
   name.title = item.name;
   const value = document.createElement('p');
   value.className = 'prize-value';
   value.textContent = money.format(item.value);
   label.append(name, value);
   card.append(art, label);
   track.append(card);
   return card;
  });

  const spacing = () => viewport.clientWidth * 0.166;

  function paint(distance = 0) {
   const singleItem = items.length <= 1;
   previous.disabled = mobile.matches ? page === 0 : singleItem;
   next.disabled = mobile.matches ? page >= pageCount - 1 : singleItem;
   pageLabel.textContent = `${page + 1} / ${pageCount}`;
   viewport.dataset.page = String(page + 1);
   if (mobile.matches) {
    cards.forEach((card, index) => {
     const visible = Math.floor(index / 4) === page;
     card.hidden = !visible;
     card.style.order = String(index);
     card.setAttribute('aria-hidden', String(!visible));
     card.classList.remove('is-edge');
    });
    return;
   }
   cards.forEach(card => { card.hidden = false; card.style.removeProperty('order'); });
   const step = spacing();
   cards.forEach((card, index) => {
    let offset = index - active;
    if (offset > items.length / 2) offset -= items.length;
    if (offset < -items.length / 2) offset += items.length;
    const position = offset + (step > 0 ? distance / step : 0);
    const visible = Math.abs(position) < (viewport.clientWidth <= 834 ? 2.1 : 3.8);
    card.classList.toggle('is-edge', Math.abs(position) > (viewport.clientWidth <= 834 ? 1 : 2));
    card.style.setProperty('--shift', `${position * 100}%`);
    card.style.setProperty('--opacity', visible ? 1 : 0);
    card.setAttribute('aria-hidden', String(!visible));
   });
  }

  function layout() {
   (mobile.matches ? mobileNav : header).append(controls);
   previous.setAttribute('aria-label', mobile.matches ? 'Previous prize page' : 'Previous prize');
   next.setAttribute('aria-label', mobile.matches ? 'Next prize page' : 'Next prize');
   paint();
  }

  function selectPage(n, announce = true) {
   page = Math.max(0, Math.min(pageCount - 1, n));
   paint();
   if (announce && announcement) {
    announcement.textContent = `Prize page ${page + 1} of ${pageCount}. ${items.slice(page * 4, page * 4 + 4).map(i => i.name).join(', ')}.`;
   }
  }

  function select(index, announce = true) {
   active = wrap(index);
   viewport.dataset.active = String(items[active].id);
   paint();
   if (announce && announcement) {
    announcement.textContent = `${items[active].name}, approximately ${money.format(items[active].value)} US dollars. ${active + 1} of ${items.length}.`;
   }
  }

  viewport.addEventListener('pointerdown', e => {
   if (e.button !== 0) return;
   pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0 };
   dragged = false;
  });
  viewport.addEventListener('pointermove', e => {
   if (!pointer || pointer.id !== e.pointerId) return;
   const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
   if (!dragged && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { pointer = null; return; }
   if (Math.abs(dx) > 6) {
    dragged = true;
    pointer.dx = dx;
    if (!viewport.hasPointerCapture(e.pointerId)) viewport.setPointerCapture(e.pointerId);
    viewport.classList.add('is-dragging');
    cards.forEach(card => { card.style.transition = 'none'; });
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => paint(pointer ? pointer.dx : 0));
   }
  });
  function finishDrag(e) {
   if (!pointer || pointer.id !== e.pointerId) return;
   cancelAnimationFrame(frame);
   const dx = e.type === 'pointercancel' ? 0 : pointer.dx;
   pointer = null;
   viewport.classList.remove('is-dragging');
   cards.forEach(card => card.style.removeProperty('transition'));
   const step = spacing();
   const steps = Math.abs(dx) > 30 && step > 0 ? Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx) / step)) : 0;
   if (mobile.matches) selectPage(page + (Math.abs(dx) > 30 ? (dx < 0 ? 1 : -1) : 0), Math.abs(dx) > 30);
   else select(active - steps, !!steps);
   dragged = false;
  }
  viewport.addEventListener('pointerup', finishDrag);
  viewport.addEventListener('pointercancel', finishDrag);
  viewport.addEventListener('lostpointercapture', finishDrag);
  window.addEventListener('pointerup', finishDrag);
  viewport.addEventListener('dragstart', e => e.preventDefault());
  viewport.addEventListener('keydown', e => {
   if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
   e.preventDefault();
   if (mobile.matches) {
    selectPage(e.key === 'Home' ? 0 : e.key === 'End' ? pageCount - 1 : page + (e.key === 'ArrowRight' ? 1 : -1));
    return;
   }
   select(e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : active + (e.key === 'ArrowRight' ? 1 : -1));
  });
  previous.addEventListener('click', () => (mobile.matches ? selectPage(page - 1) : select(active - 1)));
  next.addEventListener('click', () => (mobile.matches ? selectPage(page + 1) : select(active + 1)));

  section.hidden = false;
  document.querySelectorAll('a[href="#prizes"]').forEach(link => { link.hidden = false; });
  select(0, false);
  mobile.addEventListener('change', layout);
  layout();
  if ('ResizeObserver' in window) {
   new ResizeObserver(() => {
    track.classList.remove('is-ready');
    paint();
    requestAnimationFrame(() => requestAnimationFrame(() => track.classList.add('is-ready')));
   }).observe(viewport);
  } else {
   requestAnimationFrame(() => track.classList.add('is-ready'));
  }
 }

 async function loadPrizes() {
  const endpoint = typeof config.endpoint === 'string' ? config.endpoint.trim() : '';
  const boxId = Number(config.boxId);
  const size = Number.isInteger(config.size) && config.size > 0 ? config.size : 12;
  if (!endpoint || !Number.isInteger(boxId) || boxId <= 0) {
   hideSection();
   return;
  }
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), config.timeoutMs || 10000) : null;
  try {
   const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ boxId, current: 1, size }),
    signal: controller?.signal
   });
   if (!response.ok) { hideSection(); return; }
   const body = await response.json();
   if (body?.success !== true) { hideSection(); return; }
   const items = normalizePrizes(body.data?.records);
   if (!items.length) { hideSection(); return; }
   mountCarousel(items);
  } catch {
   hideSection();
  } finally {
   if (timeout) clearTimeout(timeout);
  }
 }

 void loadPrizes();
})();
