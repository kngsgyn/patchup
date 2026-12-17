/* PATCHUP — curtain patching simulation */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const won = (n) => '₩ ' + n.toLocaleString('ko-KR');

  /* ---------------- fabric catalogue ---------------- */
  // tile: image repeated on the curtain, size: tile size (px) on the 535px-wide preview
  const P = 'assets/sim/';
  const FABRICS = {
    p01: { name: 'Brown Check',    code: '#01', tile: P + 'p-brown-check.png',   size: 86 },
    p02: { name: 'Red Check',      code: '#02', tile: P + 'p-red-check.png',     size: 86 },
    p03: { name: 'Plum Dot',       code: '#03', tile: P + 'p-plum-dot.png',      size: 74 },
    p04: { name: 'Ivory Dot',      code: '#04', tile: P + 'p-ivory-dot.png',     size: 74 },
    p05: { name: 'Brown Dot',      code: '#05', tile: P + 'p-brown-dot.png',     size: 74 },
    p06: { name: 'Plum Full Dot',  code: '#06', tile: P + 'p-plum-fulldot.png',  size: 92 },
    p07: { name: 'Brown Full Dot', code: '#07', tile: P + 'p-brown-fulldot.png', size: 92 },
    p08: { name: 'Olive Full Dot', code: '#08', tile: P + 'p-olive-fulldot.png', size: 92 },
    p09: { name: 'Blue Stripe',    code: '#09', tile: P + 'p-blue-stripe.png',   size: 104 },
    p10: { name: 'Olive Stripe',   code: '#10', tile: P + 'p-olive-stripe.png',  size: 104 },
    p11: { name: 'Red Stripe',     code: '#11', tile: P + 'p-red-stripe.png',    size: 104 },
    p12: { name: 'Ivory Floral',   code: '#12', tile: P + 'p-ivory-floral.png',  size: 64 },
    s20: { name: 'Powder blue',    code: '#20', color: '#92D3DD' },
    s21: { name: 'Cream Ivory',    code: '#21', color: '#F8E6D2' },
    s22: { name: 'Burgundy',       code: '#22', color: '#7A2029' },
    s23: { name: 'Deep Plum',      code: '#23', color: '#4E074A' },
    s24: { name: 'Dark Mocha',     code: '#24', color: '#442C1B' },
    s25: { name: 'Sage Olive',     code: '#25', color: '#A4A76E' },
  };
  const kindOf = (id) => (id && id[0] === 's' ? 'solid' : 'pattern');

  // order + thumbnail crops exactly as in the Figma option grid (Desktop 23 / 28)
  const SIM_PATTERN = [
    ['p01', 'cover'], ['p02', 'cover'],
    ['p06', 'left:-26.19%;top:-26.19%;width:126.19%;height:126.19%'],
    ['p07', 'left:0;top:-23.81%;width:123.81%;height:123.81%'],
    ['p08', 'left:-0.02%;top:-23.89%;width:123.83%;height:123.83%', '#d9d9d9'],
    ['p03', 'cover'], ['p05', 'cover'], ['p04', 'cover'],
    ['p11', 'cover'], ['p10', 'cover'], ['p09', 'cover'], ['p12', 'cover'],
  ];
  const SIM_SOLID = ['s21', 's20', 's23', 's25', 's22', 's24'];

  /* ---------------- state ---------------- */
  const DEFAULT = () => ({
    panel: 'top',
    kind: 'pattern',
    fabric: { top: null, bottom: null },
    dims: { top: { w: 1300, h: 1300 }, bottom: { w: 1300, h: 1300 } },
    attach: 'velcro',
    connect: 'normal',
  });
  let state = DEFAULT();
  const cart = [];

  const BASE = 39000;
  const BASE_H = 2300;   // total height included in the base price
  const BASE_W = 1300;   // width included in the base price
  const STEP_MM = 300, STEP_WON = 2000;
  const SNAP = 3500;
  const LIM = { min: 300, max: 3000 };
  const ATTACH_LABEL = { velcro: '벨크로', rod: '봉집형', pin: '평핀' };
  const CONNECT_LABEL = { normal: '일반', snap: '스냅단추' };

  function priceLines(s = state) {
    const lines = [];
    const totalH = s.dims.top.h + s.dims.bottom.h;
    const extraH = Math.max(0, totalH - BASE_H);
    if (extraH) lines.push({ key: 'h', label: '길이', mm: extraH, amt: Math.ceil(extraH / STEP_MM) * STEP_WON });
    const extraW = Math.max(0, Math.max(s.dims.top.w, s.dims.bottom.w) - BASE_W);
    if (extraW) lines.push({ key: 'w', label: '너비', mm: extraW, amt: Math.ceil(extraW / STEP_MM) * STEP_WON });
    if (s.connect === 'snap') lines.push({ key: 'snap', label: '스냅단추', amt: SNAP });
    return lines;
  }
  const totalOf = (s = state) => BASE + priceLines(s).reduce((a, l) => a + l.amt, 0);

  /* ---------------- stage scaling ---------------- */
  function fit() {
    const s = Math.min(innerWidth / 1440, innerHeight / 1024);
    $$('.stage').forEach((el) => el.style.setProperty('--s', s));
  }
  addEventListener('resize', fit);
  fit();

  /* ---------------- pages ---------------- */
  function go(page) {
    closeSheets();
    $$('.page').forEach((p) => p.classList.toggle('is-active', p.id === 'page-' + page));
    if (page === 'landing') settle();
  }

  /* ---------------- sheets (WORK / SWATCH / GUIDE / CART) ---------------- */
  const backdrop = $('#backdrop');
  function openSheet(name) {
    $$('.sheet, .cart').forEach((el) => el.classList.toggle('on', el.id === 'sheet-' + name));
    backdrop.classList.add('on');
  }
  function closeSheets() {
    $$('.sheet, .cart').forEach((el) => el.classList.remove('on'));
    backdrop.classList.remove('on');
  }
  backdrop.addEventListener('click', closeSheets);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheets(); });

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open],[data-goto],[data-close]');
    if (!t) return;
    if (t.dataset.open) openSheet(t.dataset.open);
    else if (t.dataset.goto) go(t.dataset.goto);
    else closeSheets();
  });

  /* ---------------- landing: hover sway + click to try a fabric ---------------- */
  const landing = $('#page-landing');
  const stageEl = $('#stage');

  function pickFabric(id) {
    state.panel = 'top';
    applyFabric(id);
    go('sim');
    toast(`TOP 패널에 ${FABRICS[id].name} 적용`);
  }

  // Pixel-accurate hit testing: the swatches overlap with large transparent
  // corners, so a plain :hover would often pick the wrong piece.
  const pieces = $$('.piece', landing).map((el) => {
    const kind = el.classList.contains('pimg') ? 'img' : el.classList.contains('piece-vec') ? 'vec' : 'btn';
    return { el, kind, img: $('img', el), fabric: el.dataset.fabric };
  });

  function alphaMap(img) {
    const W = 220, scale = W / img.naturalWidth, H = Math.max(1, Math.round(img.naturalHeight * scale));
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    const data = ctx.getImageData(0, 0, W, H).data; // throws on file:// (tainted canvas)
    return (u, v) => {
      if (u < 0 || v < 0 || u >= 1 || v >= 1) return 0;
      return data[(Math.floor(v * H) * W + Math.floor(u * W)) * 4 + 3];
    };
  }

  function measure(p) {
    const el = p.el;
    const box = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    if (p.kind === 'img') {
      p.local = (x, y) => [(x - box.x) / box.w, (y - box.y) / box.h];
    } else if (p.kind === 'vec') {
      const inner = el.firstElementChild, vimg = inner.firstElementChild;
      const tf = inner.style.transform;
      const a = (parseFloat((tf.match(/rotate\(([-\d.]+)deg\)/) || [])[1]) || 0) * Math.PI / 180;
      const flip = /scaleX\(-1\)/.test(tf) ? -1 : 1;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      const iw = inner.offsetWidth, ih = inner.offsetHeight;
      const r = { x: vimg.offsetLeft, y: vimg.offsetTop, w: vimg.offsetWidth, h: vimg.offsetHeight };
      p.local = (x, y) => {
        const dx = x - cx, dy = y - cy;
        let lx = dx * Math.cos(a) + dy * Math.sin(a);
        const ly = -dx * Math.sin(a) + dy * Math.cos(a);
        lx *= flip;
        return [(lx + iw / 2 - r.x) / r.w, (ly + ih / 2 - r.y) / r.h];
      };
    } else {
      const hit = $('.hit', el);
      const rad = Math.min(hit.offsetWidth, hit.offsetHeight) / 2;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      p.test = (x, y) => Math.hypot(x - cx, y - cy) <= rad;
    }
  }

  let hovered = null;
  function setHover(p) {
    if (p === hovered) return;
    if (hovered) hovered.el.classList.remove('is-hover');
    hovered = p;
    if (p) p.el.classList.add('is-hover');
    landing.classList.toggle('hovering', !!p);
  }
  function pieceAt(clientX, clientY) {
    const r = stageEl.getBoundingClientRect();
    const s = r.width / 1440;
    const x = (clientX - r.left) / s, y = (clientY - r.top) / s;
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      if (p.test ? p.test(x, y) : p.alpha(...p.local(x, y)) > 110) return p;
    }
    return null;
  }

  function enableAlphaHover() {
    try {
      pieces.forEach((p) => { measure(p); if (!p.test) p.alpha = alphaMap(p.img); });
    } catch (err) {
      return; // fall back to CSS :hover (e.g. when opened from file://)
    }
    landing.classList.add('alpha');
    landing.addEventListener('mousemove', (e) => {
      if (e.target.closest('button')) return setHover(null);
      setHover(pieceAt(e.clientX, e.clientY));
    });
    landing.addEventListener('mouseleave', () => setHover(null));
    landing.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const p = pieceAt(e.clientX, e.clientY);
      if (p && p.fabric) pickFabric(p.fabric);
    });
  }
  Promise.all(pieces.map((p) => (p.img.complete ? p.img.decode().catch(() => {}) : new Promise((res) => { p.img.onload = p.img.onerror = res; }))))
    .then(enableAlphaHover);

  // fallback click handling (non-alpha mode)
  $$('.piece[data-fabric] .hit', landing).forEach((hit) => hit.addEventListener('click', () => {
    if (!landing.classList.contains('alpha')) pickFabric(hit.closest('.piece').dataset.fabric);
  }));

  function settle() {
    landing.classList.remove('settling'); void landing.offsetWidth;
    landing.classList.add('settling');
    setTimeout(() => landing.classList.remove('settling'), 1150);
  }

  /* ---------------- curtain rendering ---------------- */
  function paintLayer(layer, shade, id, sx = 1, sy = 1) {
    const f = id && FABRICS[id];
    if (!f) {
      layer.classList.remove('on'); shade.classList.remove('on');
      return;
    }
    if (f.color) {
      layer.style.backgroundImage = 'none';
      layer.style.backgroundColor = f.color;
    } else {
      layer.style.backgroundColor = 'transparent';
      layer.style.backgroundImage = `url(${f.tile})`;
      // counter-scale so the print keeps its proportions when the panel is resized
      layer.style.backgroundSize = `${f.size / sx}px ${f.size / sy}px`;
    }
    layer.classList.add('on'); shade.classList.add('on');
  }

  function scaleOf(s = state) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const w = Math.max(s.dims.top.w, s.dims.bottom.w);
    const h = s.dims.top.h + s.dims.bottom.h;
    return { sx: clamp(0.78 + (w / 1300) * 0.22, 0.82, 1.06), sy: clamp(0.78 + (h / 2600) * 0.22, 0.82, 1.1) };
  }

  const preview = $('#preview');
  const wrap = $('#curtainWrap');
  function renderCurtain(animatePanel) {
    const { sx, sy } = scaleOf();
    wrap.style.setProperty('--sx', sx);
    wrap.style.setProperty('--sy', sy);
    paintLayer($('#fabricTop'), $('#shadeTop'), state.fabric.top, sx, sy);
    paintLayer($('#fabricBottom'), $('#shadeBottom'), state.fabric.bottom, sx, sy);
    if (animatePanel) {
      const el = animatePanel === 'top' ? $('#fabricTop') : $('#fabricBottom');
      el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
    }
    const lab = (p) => (state.fabric[p] ? `<b>${FABRICS[state.fabric[p]].name}</b>` : '—');
    $('#fabricLabel').innerHTML = state.fabric.top || state.fabric.bottom
      ? `TOP&nbsp; ${lab('top')} &nbsp;&nbsp;/&nbsp;&nbsp; BOTTOM&nbsp; ${lab('bottom')}` : '';
  }

  function miniCurtain(snapshot) {
    const c = document.createElement('div');
    c.className = 'curtain';
    c.innerHTML = `<img class="curtain-base" src="${P}curtain.png" alt="">
      <div class="fabric fabric-top"></div><img class="shade" src="${P}shade-top.png" alt="">
      <div class="fabric fabric-bottom"></div><img class="shade" src="${P}shade-bottom.png" alt="">`;
    const [ft, fb] = $$('.fabric', c), [st, sb] = $$('.shade', c);
    paintLayer(ft, st, snapshot.fabric.top);
    paintLayer(fb, sb, snapshot.fabric.bottom);
    $$('.fabric, .shade', c).forEach((el) => (el.style.transition = 'none'));
    return c;
  }

  /* ---------------- option grids ---------------- */
  function buildSimGrids() {
    const gp = $('#gridPattern'), gs = $('#gridSolid');
    gp.innerHTML = SIM_PATTERN.map(([id, crop, bg]) => {
      const f = FABRICS[id];
      const img = crop === 'cover'
        ? `<img src="${f.tile}" alt="" style="inset:0;width:100%;height:100%;object-fit:cover">`
        : `<img src="${f.tile}" alt="" style="${crop}">`;
      return `<button type="button" class="sw" data-id="${id}" title="${f.name} ${f.code}" aria-label="${f.name}"><span${bg ? ` style="background:${bg}"` : ''}>${img}</span></button>`;
    }).join('');
    gs.innerHTML = SIM_SOLID.map((id) => {
      const f = FABRICS[id];
      return `<button type="button" class="sw" data-id="${id}" title="${f.name} ${f.code}" aria-label="${f.name}"><span style="background:${f.color}"></span></button>`;
    }).join('');
  }

  function buildSwatchPage() {
    const card = (id, img, extra = '') => {
      const f = FABRICS[id];
      return `<button type="button" class="sw-card" data-id="${id}" aria-label="${f.name} 시뮬레이션에 적용">
        <span class="sw-shape"><img src="${img}" alt="">${extra}</span>
        <span class="nm">${f.name}</span><span class="cd">${f.code}</span><span class="go">APPLY ↗</span></button>`;
    };
    $('#swPattern').innerHTML = Array.from({ length: 12 }, (_, i) => {
      const id = 'p' + String(i + 1).padStart(2, '0');
      return card(id, `assets/swatch/${id}.png`, id === 'p12' ? '<img class="ov" src="assets/swatch/p12-overlay.svg" alt="">' : '');
    }).join('');
    $('#swSolid').innerHTML = ['s20', 's21', 's22', 's23', 's24', 's25']
      .map((id) => card(id, `assets/swatch/${id}.svg`)).join('');
    $$('#sheet-swatch .sw-card').forEach((b) => b.addEventListener('click', () => {
      applyFabric(b.dataset.id);
      go('sim');
      toast(`${state.panel.toUpperCase()} 패널에 ${FABRICS[b.dataset.id].name} 적용`);
    }));
  }

  /* ---------------- UI sync ---------------- */
  function syncUI() {
    const p = state.panel;
    preview.dataset.panel = p;
    $$('[data-tabs="panel"] .tab').forEach((t) => t.classList.toggle('is-active', t.dataset.panel === p));
    $$('[data-tabs="kind"] .tab').forEach((t) => t.classList.toggle('is-active', t.dataset.kind === state.kind));
    $('#gridPattern').hidden = state.kind !== 'pattern';
    $('#gridSolid').hidden = state.kind !== 'solid';
    $$('.swatch-grid .sw').forEach((b) => b.classList.toggle('is-active', b.dataset.id === state.fabric[p]));
    $('#valW').textContent = state.dims[p].w + 'mm';
    $('#valH').textContent = state.dims[p].h + 'mm';
    $$('[data-choice="attach"] .choice').forEach((c) => c.classList.toggle('is-active', c.dataset.value === state.attach));
    $$('[data-choice="connect"] .choice').forEach((c) => c.classList.toggle('is-active', c.dataset.value === state.connect));
    renderPrice();
  }

  let prevKeys = '';
  function renderPrice() {
    const lines = priceLines();
    const keys = lines.map((l) => l.key).join();
    const list = $('#priceList');
    list.innerHTML =
      `<div class="row-between"><p class="pl-name">MODULAR FABRIC CURTAIN</p><p class="pl-base">${won(BASE)}</p></div>` +
      lines.map((l) => `<div class="row-between${prevKeys.includes(l.key) ? '' : ' enter'}">
          <p class="pl-opt">${l.label}${l.mm ? ` <em>${l.mm}mm</em>` : ''}</p>
          <p class="pl-amt">+ ${l.amt.toLocaleString('ko-KR')}</p></div>`).join('');
    prevKeys = keys;
    $('#total').textContent = won(totalOf());
  }

  function setPanel(p) {
    state.panel = p;
    if (state.fabric[p]) state.kind = kindOf(state.fabric[p]);
    showSim();
    syncUI();
  }

  function applyFabric(id) {
    state.fabric[state.panel] = id;
    state.kind = kindOf(id);
    showSim();
    renderCurtain(state.panel);
    syncUI();
  }

  /* ---------------- events: simulation ---------------- */
  $$('[data-panel]').forEach((el) => el.addEventListener('click', () => setPanel(el.dataset.panel)));
  $$('[data-tabs="kind"] .tab').forEach((t) => t.addEventListener('click', () => { state.kind = t.dataset.kind; syncUI(); }));
  document.addEventListener('click', (e) => {
    const sw = e.target.closest('.swatch-grid .sw');
    if (sw) applyFabric(sw.dataset.id);
  });

  $$('.step').forEach((b) => b.addEventListener('click', () => {
    const d = state.dims[state.panel];
    const k = b.dataset.dim;
    d[k] = Math.min(LIM.max, Math.max(LIM.min, d[k] + Number(b.dataset.step)));
    showSim();
    renderCurtain();
    syncUI();
  }));

  $$('[data-choice]').forEach((g) => g.addEventListener('click', (e) => {
    const c = e.target.closest('.choice');
    if (!c) return;
    state[g.dataset.choice] = c.dataset.value;
    syncUI();
  }));

  $('#resetBtn').addEventListener('click', () => {
    state = DEFAULT();
    showSim();
    renderCurtain();
    syncUI();
    toast('설정이 초기화되었습니다');
  });

  $('#addPanel').addEventListener('click', () => {
    const next = state.panel === 'top' ? 'bottom' : 'top';
    setPanel(next);
    toast(`${next.toUpperCase()} 패널을 편집합니다`);
  });

  // view thumbnails
  function showSim() {
    preview.classList.remove('photo');
    $$('.thumb').forEach((t) => t.classList.toggle('is-active', t.dataset.view === 'sim'));
  }
  $$('.thumb').forEach((t) => t.addEventListener('click', () => {
    if (t.dataset.view === 'sim') return showSim();
    $('#photoImg').src = t.dataset.view;
    preview.classList.add('photo');
    $$('.thumb').forEach((x) => x.classList.toggle('is-active', x === t));
  }));

  /* ---------------- cart ---------------- */
  function renderCart() {
    const box = $('#cartItems');
    const badge = $('#cartBadge');
    badge.textContent = cart.length;
    if (!cart.length) {
      box.innerHTML = '<p class="cart-empty">장바구니가 비어 있습니다.</p>';
    } else {
      box.innerHTML = '';
      cart.forEach((item, i) => {
        const el = document.createElement('div');
        el.className = 'cart-item';
        const fab = ['top', 'bottom'].map((p) => item.fabric[p] ? FABRICS[item.fabric[p]].name : '화이트').join(' / ');
        el.innerHTML = `<div class="ci-left"><div class="ci-thumb"></div>
            <div class="ci-info"><div class="ci-main"><p class="ci-name">MODULAR FABRIC CURTAIN</p>
              <div class="ci-sub"><p class="ci-dim">W${Math.max(item.dims.top.w, item.dims.bottom.w)}mm X H${item.dims.top.h + item.dims.bottom.h}mm</p>
                <p class="ci-dim">${fab}</p>
                <div class="ci-opt"><span>${ATTACH_LABEL[item.attach]} 부착</span><i></i><span>${CONNECT_LABEL[item.connect]} 연결</span></div></div></div>
              <p class="ci-price">${won(item.total)}</p></div></div>
          <button type="button" class="ci-remove" aria-label="삭제"><img src="assets/cart/remove.svg" alt=""></button>`;
        $('.ci-thumb', el).appendChild(miniCurtain(item));
        $('.ci-remove', el).addEventListener('click', () => { cart.splice(i, 1); renderCart(); });
        box.appendChild(el);
      });
    }
    $('#cartSum').textContent = won(cart.reduce((a, c) => a + c.total, 0));
  }

  $('#addCart').addEventListener('click', () => {
    const snap = JSON.parse(JSON.stringify(state));
    snap.total = totalOf(state);
    cart.push(snap);
    renderCart();
    const badge = $('#cartBadge');
    badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump');
    openSheet('cart');
  });
  $('#cartOpen').addEventListener('click', () => openSheet('cart'));
  $('#orderBtn').addEventListener('click', () => {
    if (!cart.length) return toast('장바구니가 비어 있습니다');
    toast('주문이 접수되었습니다 (데모)');
  });

  /* ---------------- toast ---------------- */
  let tt;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => t.classList.remove('on'), 1800);
  }

  /* ---------------- init ---------------- */
  buildSimGrids();
  buildSwatchPage();
  renderCurtain();
  syncUI();
  renderCart();

  // preload fabric tiles so swapping is instant
  Object.values(FABRICS).forEach((f) => { if (f.tile) { const i = new Image(); i.src = f.tile; } });

  // deep link: #sim opens the simulator directly
  if (location.hash === '#sim') go('sim'); else settle();
})();
