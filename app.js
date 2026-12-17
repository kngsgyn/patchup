/* PATCHUP — curtain patching simulation */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    middle: false,               // "패널 추가하기" inserts a MIDDLE panel between TOP and BOTTOM
    fabric: { top: null, middle: null, bottom: null },
    dims: { top: { w: 1300, h: 1300 }, middle: { w: 1300, h: 1300 }, bottom: { w: 1300, h: 1300 } },
    attach: 'velcro',
    connect: 'normal',
  });
  let state = DEFAULT();
  const cart = [];

  const BASE = 39000;
  const PANEL_H = 1150;  // height per panel included in the base price
  const MIDDLE_PRICE = 15000;
  const BASE_W = 1300;   // width included in the base price
  const STEP_MM = 300, STEP_WON = 2000;
  const SNAP = 3500;
  const LIM = { min: 300, max: 3000 };
  const ATTACH_LABEL = { velcro: '벨크로', rod: '봉집형', pin: '평핀' };
  const CONNECT_LABEL = { normal: '일반', snap: '스냅단추' };
  const NAME = { top: 'TOP', middle: 'MIDDLE', bottom: 'BOTTOM' };
  const panelsOf = (s = state) => (s.middle ? ['top', 'middle', 'bottom'] : ['top', 'bottom']);

  function priceLines(s = state) {
    const lines = [];
    const ps = panelsOf(s);
    if (s.middle) lines.push({ key: 'mid', label: 'MIDDLE 패널', amt: MIDDLE_PRICE });
    const totalH = ps.reduce((a, p) => a + s.dims[p].h, 0);
    const extraH = Math.max(0, totalH - PANEL_H * ps.length);
    if (extraH) lines.push({ key: 'h', label: '길이', mm: extraH, amt: Math.ceil(extraH / STEP_MM) * STEP_WON });
    const extraW = Math.max(0, Math.max(...ps.map((p) => s.dims[p].w)) - BASE_W);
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
    p.box = box;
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

  /* ---- jelly hover: every piece is a damped spring (rotate / skew / squash),
         under-damped so it overshoots and wobbles like soft fabric, plus a
         gentle SVG ripple while it is touched ---- */
  const JNS = 'http://www.w3.org/2000/svg';
  const fxSvg = document.createElementNS(JNS, 'svg');
  fxSvg.setAttribute('width', '0'); fxSvg.setAttribute('height', '0');
  fxSvg.setAttribute('aria-hidden', 'true');
  fxSvg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  document.body.appendChild(fxSvg);
  const DOF = ['tx', 'ty', 'rot', 'skx', 'sky', 'sx', 'sy', 'lift'];
  const REST = { sx: 1, sy: 1 };
  pieces.forEach((p, i) => {
    p.j = {};
    DOF.forEach((k) => (p.j[k] = { x: REST[k] ?? 0, v: 0 }));
    p.ph = i * 1.37;
    p.lean = [0, 0];
    p.on = 0;
    const f = document.createElementNS(JNS, 'filter');
    f.id = 'jelly' + i;
    ['x', 'y'].forEach((a) => f.setAttribute(a, '-12%'));
    ['width', 'height'].forEach((a) => f.setAttribute(a, '124%'));
    f.innerHTML = `<feTurbulence type="fractalNoise" baseFrequency="0.012 0.017" numOctaves="1" seed="${i * 7 + 3}" result="n"/>` +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G"/>';
    fxSvg.appendChild(f);
    p.turb = f.firstChild;
    p.disp = f.lastChild;
  });

  // stiffness / damping (ζ ≈ .35 → floppy overshoot); the lift itself is smoother
  const SPRING = { piece: [72, 6], btn: [120, 7.5], lift: [60, 13] };
  let hovered = null, jRaf = 0, jLast = 0, ptr = null;

  function setHover(p) {
    if (p === hovered) return;
    if (hovered) {
      hovered.el.classList.remove('is-hover');
      hovered.on = 0;
      hovered.j.sy.v += 0.5; hovered.j.sx.v -= 0.35;          // let go: a soft rebound
    }
    hovered = p;
    if (p) {
      p.el.classList.add('is-hover');
      p.on = 1;
      const side = ptr && p.box ? Math.sign(ptr[0] - (p.box.x + p.box.w / 2)) || 1 : 1;
      const big = p.kind === 'btn' ? 2 : 1;
      p.j.sy.v -= 1.1 * big; p.j.sx.v += 0.8 * big;           // touch: squash…
      p.j.rot.v += side * 22 * big;                             // …and a nudge away
      p.j.skx.v -= side * 30;
    }
    landing.classList.toggle('hovering', !!p);
    kick();
  }
  function kick() { if (!jRaf && !reduceMotion) { jLast = performance.now(); jRaf = requestAnimationFrame(jStep); } }

  function jTargets(p, t) {
    const h = p.on, [lx, ly] = p.lean, w = p.ph;
    if (p.kind === 'btn') {
      return { tx: lx * 3 * h, ty: -5 * h, rot: (lx * 12 + Math.sin(t * 2.3 + w) * 9) * h,
        skx: Math.sin(t * 2.9 + w) * 3 * h, sky: 0,
        sx: 1 + (0.08 + Math.sin(t * 3.1 + w) * 0.03) * h, sy: 1 + (0.08 - Math.sin(t * 3.1 + w) * 0.03) * h, lift: h };
    }
    return {
      tx: lx * 5 * h, ty: (-7 + ly * 3) * h,
      rot: (lx * 2.4 + Math.sin(t * 1.5 + w) * 1.6) * h,
      skx: (-lx * 3.5 + Math.sin(t * 2.1 + w) * 2.6) * h,
      sky: (ly * 1.2 + Math.sin(t * 1.7 + w * 1.3) * 1.4) * h,
      sx: 1 + (0.035 + Math.sin(t * 2.6 + w) * 0.022) * h,
      sy: 1 + (0.035 - Math.sin(t * 2.6 + w) * 0.022) * h,
      lift: h,
    };
  }

  function jStep(now) {
    jRaf = 0;
    const dt = Math.min(0.034, (now - jLast) / 1000);
    jLast = now;
    const t = now / 1000;
    let busy = false;
    pieces.forEach((p) => {
      const tg = jTargets(p, t);
      const [k, c] = p.kind === 'btn' ? SPRING.btn : SPRING.piece;
      let energy = 0;
      for (let n = 0; n < 2; n++) {                               // two half-steps for stability
        const h = dt / 2;
        DOF.forEach((d) => {
          const s = p.j[d], [kk, cc] = d === 'lift' ? SPRING.lift : [k, c];
          s.v += (kk * (tg[d] - s.x) - cc * s.v) * h;
          s.x += s.v * h;
        });
      }
      DOF.forEach((d) => { const s = p.j[d]; energy += Math.abs(s.x - (REST[d] ?? 0)) + Math.abs(s.v) * 0.05; });
      const J = p.j, el = p.el;
      if (!p.on && energy < 0.004) {
        DOF.forEach((d) => { J[d].x = REST[d] ?? 0; J[d].v = 0; });
        if (el.style.transform) { el.style.transform = ''; el.style.filter = ''; }
        return;
      }
      busy = true;
      el.style.transform = `translate(${J.tx.x.toFixed(2)}px,${J.ty.x.toFixed(2)}px) rotate(${J.rot.x.toFixed(3)}deg) ` +
        `skew(${J.skx.x.toFixed(3)}deg,${J.sky.x.toFixed(3)}deg) scale(${J.sx.x.toFixed(4)},${J.sy.x.toFixed(4)})`;
      const L = Math.max(0, Math.min(1, J.lift.x));
      // ripple strength follows how much the piece is moving
      const wob = Math.min(9, L * 4 + (Math.abs(J.skx.v) + Math.abs(J.rot.v)) * 0.04 + Math.abs(J.sy.v) * 3);
      let fl = '';
      if (p.kind !== 'btn' && wob > 0.35) {
        p.disp.setAttribute('scale', wob.toFixed(2));
        p.turb.setAttribute('baseFrequency', `${(0.012 + Math.sin(t * 1.3 + p.ph) * 0.0022).toFixed(5)} ${(0.017 + Math.cos(t * 1.1 + p.ph) * 0.0028).toFixed(5)}`);
        fl = `url(#jelly${pieces.indexOf(p)}) `;
      }
      if (L > 0.01) fl += `drop-shadow(0 ${(10 * L).toFixed(1)}px ${(14 * L).toFixed(1)}px rgba(33,30,29,${(0.18 * L).toFixed(3)}))`;
      el.style.filter = fl;
    });
    if (busy || hovered) jRaf = requestAnimationFrame(jStep);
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
      const r = stageEl.getBoundingClientRect(), sc = r.width / 1440;
      const np = [(e.clientX - r.left) / sc, (e.clientY - r.top) / sc];
      const prev = ptr;
      ptr = np;
      if (e.target.closest('button')) return setHover(null);
      setHover(pieceAt(e.clientX, e.clientY));
      const p = hovered;
      if (!p || !p.box || reduceMotion) return;
      const b = p.box;
      p.lean = [Math.max(-1, Math.min(1, (np[0] - b.x - b.w / 2) / (b.w / 2))),
        Math.max(-1, Math.min(1, (np[1] - b.y - b.h / 2) / (b.h / 2)))];
      if (prev) {                                     // dragging across it makes it jiggle
        const dx = Math.max(-40, Math.min(40, np[0] - prev[0]));
        const dy = Math.max(-40, Math.min(40, np[1] - prev[1]));
        const g = p.kind === 'btn' ? 1.6 : 1;
        p.j.skx.v -= dx * 1.1 * g;
        p.j.rot.v += dx * 0.35 * g;
        p.j.sy.v += dy * 0.006 * g;
        p.j.sx.v -= dy * 0.004 * g;
      }
      kick();
    });
    landing.addEventListener('mouseleave', () => { setHover(null); ptr = null; });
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

  /* ---------------- curtain rendering ----------------
     The curtain photo is cut into horizontal slices — rod, TOP body, BOTTOM ruffle —
     and each slice is stretched to the width/height typed for its panel. A MIDDLE
     panel re-uses the TOP body slice (plain fabric ending in a button band). */
  const IMG_W = 1024;
  const K = 535 / IMG_W;                    // image px → preview px at 1300mm
  const SEG = { rod: [40, 110], body: [110, 342], band: [342, 380], bottom: [380, 650] };
  const MASK = { rod: 'top', body: 'top', band: 'top', bottom: 'bottom' };
  const FAB_W = 963 - 57;                   // drawn fabric width in image px
  const OUTLINE = {                         // panel outlines in image px (from the Figma outlines)
    top: [[99.5, 67], [99.5, 104.7], [91.9, 375], [929.2, 375], [923.5, 109.1], [923.5, 67]],
    middle: [[99.2, 112], [91.9, 375], [929.2, 375], [923.5, 112]],
    bottom: [[91, 375], [929, 375], [963, 643], [58, 643]],
  };
  const DOT_Y = { top: 214, middle: 244, bottom: 507 };
  const BOX = { cx: 271, cy: 430, w: 522, h: 612, top: 24, bottom: 640, max: 1 };

  function paintLayer(layer, shade, id, ax = 1, ay = 1, scale = 1) {
    const f = id && FABRICS[id];
    if (!f) {
      layer.classList.remove('on'); shade.classList.remove('on');
      return;
    }
    if (layer.dataset.id !== id) {
      layer.dataset.id = id;
      layer.style.backgroundImage = f.color ? 'none' : `url(${f.tile})`;
      layer.style.backgroundColor = f.color || 'transparent';
    }
    // counter-scale so the print keeps its real size whatever the panel's proportions
    if (!f.color) layer.style.backgroundSize = `${(f.size * scale) / ax}px ${(f.size * scale) / ay}px`;
    layer.classList.add('on'); shade.classList.add('on');
  }

  // ratios: { top:{w,h}, middle:{w,h}, bottom:{w,h} } relative to 1300mm
  const ratiosOf = (s) => {
    const r = {};
    ['top', 'middle', 'bottom'].forEach((p) => {
      r[p] = { w: s.dims[p].w / 1300, h: p === 'middle' && !s.middle ? 0 : s.dims[p].h / 1300 };
    });
    return r;
  };

  function layout(r, box) {
    const segs = [];
    const add = (panel, part, wr, hr) => segs.push({ panel, part, y0: SEG[part][0], y1: SEG[part][1], wr, hr });
    // rod and button band keep their proportions (buttons stay round); only plain fabric stretches
    add('top', 'rod', r.top.w, r.top.w);
    add('top', 'body', r.top.w, r.top.h);
    add('top', 'band', r.top.w, r.top.w);
    if (r.middle.h > 0.004) {
      const m = Math.min(1, r.middle.h / 0.25);      // band grows in with the panel
      add('middle', 'body', r.middle.w, r.middle.h);
      add('middle', 'band', r.middle.w, r.middle.w * m);
    }
    add('bottom', 'bottom', r.bottom.w, r.bottom.h);
    const natH = segs.reduce((a, g) => a + (g.y1 - g.y0) * K * g.hr, 0);
    const natW = Math.max(...segs.map((g) => FAB_W * K * g.wr));
    const f = Math.min(box.max, box.w / natW, box.h / natH);
    const H = natH * f;
    let y = box.cy - H / 2;
    if (box.top != null) y = Math.max(box.top, Math.min(y, box.bottom - H));
    const top = y;
    segs.forEach((g) => {
      g.ax = K * f * g.wr;
      g.ay = K * f * g.hr;
      g.left = box.cx - (IMG_W / 2) * g.ax;
      g.top = y;
      g.h = (g.y1 - g.y0) * g.ay;
      y += g.h;
    });
    return { segs, f, top, H };
  }

  // image px of a panel → preview px
  function mapPt(L, panel, X, Y) {
    const segs = L.segs.filter((g) => g.panel === panel);
    if (!segs.length) return [0, 0];
    const g = segs.find((s) => Y < s.y1) || segs[segs.length - 1];
    return [g.left + X * g.ax, g.top + (Y - g.y0) * g.ay];
  }

  function sliceEl(part) {
    const el = document.createElement('div');
    el.className = 'slice';
    el.innerHTML = `<div class="slice-in"><img class="curtain-base" src="${P}curtain.png" alt="" draggable="false">` +
      `<div class="fabric mask-${MASK[part]}"></div><img class="shade" src="${P}shade-${MASK[part]}.png" alt=""></div>`;
    return el;
  }

  function drawSlices(root, L, fabrics, cache) {
    const keep = new Set();
    L.segs.forEach((g, i) => {
      const key = g.panel + ':' + g.part;
      keep.add(key);
      let el = cache.get(key);
      if (!el) { el = sliceEl(g.part); el.dataset.panel = g.panel; cache.set(key, el); }
      if (root.children[i] !== el) root.insertBefore(el, root.children[i] || null);
      const last = i === L.segs.length - 1;
      el.style.cssText = `left:${g.left}px;top:${g.top}px;width:${IMG_W * g.ax}px;height:${g.h + (last ? 0 : 0.75)}px`;
      const inn = el.firstElementChild;
      inn.style.transform = `scale(${g.ax},${g.ay}) translateY(${-g.y0}px)`;
      paintLayer(inn.children[1], inn.children[2], fabrics[g.panel], g.ax, g.ay, L.f);
    });
    for (const [key, el] of cache) if (!keep.has(key)) { el.remove(); cache.delete(key); }
  }

  /* main preview: eases toward the typed sizes every frame */
  const preview = $('#preview');
  const stack = $('#curtainStack');
  const ui = $('#curtainUI');
  const SVGNS = 'http://www.w3.org/2000/svg';
  const view = { r: null, tgt: null, raf: 0, cache: new Map(), swap: null };
  const zones = {}, dots = {};
  ['top', 'middle', 'bottom'].forEach((p) => {
    const z = document.createElementNS(SVGNS, 'polygon');
    z.setAttribute('class', 'zone');
    z.dataset.panel = p;
    z.setAttribute('aria-label', NAME[p] + ' 패널 선택');
    ui.appendChild(z);
    zones[p] = z;
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'panel-dot';
    d.dataset.panel = p;
    d.setAttribute('aria-label', NAME[p] + ' 패널 선택');
    $('#panelDots').appendChild(d);
    dots[p] = d;
  });
  ui.style.pointerEvents = 'none';
  [ui, $('#panelDots')].forEach((el) => el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-panel]');
    if (t) setPanel(t.dataset.panel);
  }));

  function renderCurtain(animatePanel, instant) {
    view.tgt = ratiosOf(state);
    if (!view.r || instant || reduceMotion) view.r = JSON.parse(JSON.stringify(view.tgt));
    if (animatePanel) view.swap = animatePanel;
    if (!view.raf) view.raf = requestAnimationFrame(tick);
    const ps = panelsOf();
    const lab = (p) => (state.fabric[p] ? `<b>${FABRICS[state.fabric[p]].name}</b>` : '—');
    $('#fabricLabel').innerHTML = ps.some((p) => state.fabric[p])
      ? ps.map((p) => `${NAME[p]}&nbsp; ${lab(p)}`).join(' &nbsp;&nbsp;/&nbsp;&nbsp; ') : '';
    renderPhoto();
  }

  function tick() {
    view.raf = 0;
    let moving = false;
    for (const p in view.tgt) for (const k of ['w', 'h']) {
      const c = view.r[p][k], t = view.tgt[p][k];
      const n = c + (t - c) * 0.24;
      view.r[p][k] = Math.abs(t - n) < 0.0008 ? t : n;
      if (view.r[p][k] !== t) moving = true;
    }
    drawMain();
    if (moving) view.raf = requestAnimationFrame(tick);
  }

  function drawMain() {
    const L = layout(view.r, BOX);
    drawSlices(stack, L, state.fabric, view.cache);
    if (view.swap) {
      $$(`.slice[data-panel="${view.swap}"] .fabric`, stack).forEach((el) => {
        el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
      });
      view.swap = null;
    }
    ['top', 'middle', 'bottom'].forEach((p) => {
      const shown = L.segs.some((g) => g.panel === p);
      zones[p].style.display = dots[p].style.display = shown ? '' : 'none';
      if (!shown) return;
      zones[p].setAttribute('points', OUTLINE[p].map(([x, y]) => mapPt(L, p, x, y).map((v) => v.toFixed(1)).join(',')).join(' '));
      const [dx, dy] = mapPt(L, p, 512, DOT_Y[p]);
      dots[p].style.left = dx + 'px';
      dots[p].style.top = dy + 'px';
    });
  }

  function miniCurtain(snapshot) {
    const root = document.createElement('div');
    root.className = 'curtain-stack';
    const L = layout(ratiosOf(snapshot), { cx: 68.5, cy: 45.5, w: 128, h: 84, max: Infinity });
    drawSlices(root, L, snapshot.fabric, new Map());
    return root;
  }

  /* detail photos: the chosen fabrics are laid on each photo through its own masks */
  const PHOTOS = {
    'assets/sim/thumb2.png': { zoom: 4, a: ['t2-top', 'top'] },
    'assets/sim/thumb3.png': { zoom: 3.6, a: ['t3-top', 'upper'], b: ['t3-bottom', 'bottom'] },
    'assets/sim/thumb4.png': { zoom: 2.1, a: ['t4-top', 'upper'], b: ['t4-bottom', 'bottom'] },
  };
  let photo = null;
  const photoPanels = () => {
    const c = PHOTOS[photo];
    if (!c) return [];
    return [c.a, c.b].filter(Boolean).map(([, p]) => (p === 'upper' ? (state.middle ? 'middle' : 'top') : p));
  };
  function renderPhoto() {
    if (!photo) return;
    const c = PHOTOS[photo];
    const ps = photoPanels();
    [[c.a, '#photoFabA', '#photoShadeA'], [c.b, '#photoFabB', '#photoShadeB']].forEach(([part, fs, ss], i) => {
      const fab = $(fs), sh = $(ss);
      if (!part) return paintLayer(fab, sh, null);
      const m = `url(${P}mask-${part[0]}.png)`;
      if (fab.style.maskImage !== m) {
        fab.style.maskImage = fab.style.webkitMaskImage = m;
        sh.src = `${P}shade-${part[0]}.png`;
      }
      paintLayer(fab, sh, state.fabric[ps[i]], 1, 1, c.zoom);
    });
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
    ['w', 'h'].forEach((k) => {
      const inp = dimInput[k];
      if (document.activeElement !== inp) { inp.value = state.dims[p][k]; inp.parentElement.classList.remove('bad'); }
    });
    const mt = $('.tab-middle');
    if (mt.hidden === state.middle) {
      mt.hidden = !state.middle;
      if (state.middle) { mt.classList.remove('enter'); void mt.offsetWidth; mt.classList.add('enter'); }
    }
    const ap = $('#addPanel');
    ap.classList.toggle('is-remove', state.middle);
    $('span', ap).textContent = state.middle ? 'MIDDLE 패널 삭제하기' : '패널 추가하기';
    ['top', 'middle', 'bottom'].forEach((q) => {
      zones[q].classList.toggle('is-active', q === p);
      dots[q].classList.toggle('is-active', q === p);
    });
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
    if (p === 'middle' && !state.middle) return;
    state.panel = p;
    if (state.fabric[p]) state.kind = kindOf(state.fabric[p]);
    if (!photoPanels().includes(p)) showSim();
    syncUI();
  }

  function applyFabric(id) {
    state.fabric[state.panel] = id;
    state.kind = kindOf(id);
    // stay on a detail photo when it shows this panel, otherwise go back to the full curtain
    if (!photoPanels().includes(state.panel)) showSim();
    renderCurtain(state.panel);
    syncUI();
  }

  function setDim(k, v) {
    state.dims[state.panel][k] = v;
    showSim();
    renderCurtain();
    syncUI();
  }

  /* ---------------- events: simulation ---------------- */
  $$('[data-tabs="panel"] .tab').forEach((el) => el.addEventListener('click', () => setPanel(el.dataset.panel)));
  $$('[data-tabs="kind"] .tab').forEach((t) => t.addEventListener('click', () => { state.kind = t.dataset.kind; syncUI(); }));
  document.addEventListener('click', (e) => {
    const sw = e.target.closest('.swatch-grid .sw');
    if (sw) applyFabric(sw.dataset.id);
  });

  const clampMM = (v) => Math.min(LIM.max, Math.max(LIM.min, v));
  $$('.step').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.dim;
    setDim(k, clampMM(state.dims[state.panel][k] + Number(b.dataset.step)));
  }));

  // typed sizes: the curtain follows every keystroke once the number is in range
  const dimInput = { w: $('#valW'), h: $('#valH') };
  Object.entries(dimInput).forEach(([k, inp]) => {
    const box = inp.parentElement;
    const commit = () => {
      const v = Number(inp.value);
      const ok = inp.value !== '' && v >= LIM.min && v <= LIM.max;
      if (!ok) toast(`${LIM.min}~${LIM.max}mm 사이로 입력해 주세요`);
      setDim(k, inp.value === '' ? state.dims[state.panel][k] : clampMM(v));
      inp.value = state.dims[state.panel][k];
      box.classList.remove('bad');
    };
    let fresh = false;                               // select everything on first click so typing replaces it
    inp.addEventListener('focus', () => { fresh = true; inp.select(); });
    inp.addEventListener('mouseup', (e) => { if (fresh) { e.preventDefault(); inp.select(); } fresh = false; });
    inp.addEventListener('input', () => {
      const digits = inp.value.replace(/\D/g, '').slice(0, 5);
      if (digits !== inp.value) inp.value = digits;
      const v = Number(digits);
      box.classList.toggle('bad', digits !== '' && (v < LIM.min || v > LIM.max));
      if (digits !== '' && v >= LIM.min) setDim(k, Math.min(v, LIM.max));
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { inp.blur(); return; }
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const d = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 100 : 10);
      setDim(k, clampMM(state.dims[state.panel][k] + d));
      inp.value = state.dims[state.panel][k];
      box.classList.remove('bad');
    });
    inp.addEventListener('change', commit);
    inp.addEventListener('blur', () => { if (inp.value === '' || box.classList.contains('bad')) commit(); });
    box.addEventListener('mousedown', (e) => { if (e.target !== inp) { e.preventDefault(); inp.focus(); } });
  });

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
    if (!state.middle) {
      state.middle = true;
      state.dims.middle = { w: state.dims.top.w, h: 1300 };
      state.panel = 'middle';
      state.kind = state.fabric.middle ? kindOf(state.fabric.middle) : state.kind;
      toast('TOP과 BOTTOM 사이에 MIDDLE 패널이 추가되었습니다');
      requestAnimationFrame(() => { dots.middle.classList.remove('enter'); void dots.middle.offsetWidth; dots.middle.classList.add('enter'); });
    } else {
      state.middle = false;
      if (state.panel === 'middle') state.panel = 'top';
      toast('MIDDLE 패널을 삭제했습니다');
    }
    showSim();
    renderCurtain();
    syncUI();
  });

  // view thumbnails
  function showSim() {
    photo = null;
    preview.classList.remove('photo');
    $$('.thumb').forEach((t) => t.classList.toggle('is-active', t.dataset.view === 'sim'));
  }
  $$('.thumb').forEach((t) => t.addEventListener('click', () => {
    if (t.dataset.view === 'sim') return showSim();
    photo = t.dataset.view;
    $('#photoImg').src = photo;
    renderPhoto();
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
        const ps = panelsOf(item);
        const fab = ps.map((p) => item.fabric[p] ? FABRICS[item.fabric[p]].name : '화이트').join(' / ');
        el.innerHTML = `<div class="ci-left"><div class="ci-thumb"></div>
            <div class="ci-info"><div class="ci-main"><p class="ci-name">MODULAR FABRIC CURTAIN</p>
              <div class="ci-sub"><p class="ci-dim">W${Math.max(...ps.map((p) => item.dims[p].w))}mm X H${ps.reduce((a, p) => a + item.dims[p].h, 0)}mm${item.middle ? ' · 3단' : ''}</p>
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
  renderCurtain(null, true);
  syncUI();
  renderCart();

  // preload fabric tiles so swapping is instant
  Object.values(FABRICS).forEach((f) => { if (f.tile) { const i = new Image(); i.src = f.tile; } });

  // deep link: #sim opens the simulator directly
  if (location.hash === '#sim') go('sim'); else settle();
})();
