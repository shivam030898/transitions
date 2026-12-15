(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const stage = $('#stage'), canvas = $('#cracks'), ctx = canvas.getContext('2d'), ring = $('#ring');
  const slides = [...stage.querySelectorAll('.slide')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const pad = n => String(n + 1).padStart(2, '0');

  let cur = 0, busy = false, onShow = () => {};
  $('#total').textContent = pad(slides.length - 1);
  $('#dots').innerHTML = slides.map(() => '<i></i>').join('');
  const dots = [...document.querySelectorAll('#dots i')];

  function show(i, animateText) {
    cur = i;
    const nxt = (i + 1) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('current', k === i); s.classList.toggle('next', k === nxt); s.classList.toggle('enter', k === i && animateText); });
    $('#num').textContent = pad(i);
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    onShow();
  }
  show(0, true);

  stage.addEventListener('pointermove', e => { ring.classList.add('on'); ring.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`; });
  stage.addEventListener('pointerleave', () => ring.classList.remove('on'));

  /* =====================================================================
     SPIDERWEB FRACTURE — spokes + tightening rings, every cell → shard(s)
     ===================================================================== */
  function clipHalf(poly, nx, ny, c) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) out.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  }
  function centroid(p) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < p.length; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length], f = x0 * y1 - x1 * y0; a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f; }
    if (Math.abs(a) < 1e-6) return { cx: p[0][0], cy: p[0][1], area: 0 };
    return { cx: cx / (3 * a), cy: cy / (3 * a), area: Math.abs(a / 2) };
  }

  function buildWeb(ix, iy, W, H) {
    const maxD = Math.max(Math.hypot(ix, iy), Math.hypot(W - ix, iy), Math.hypot(ix, H - iy), Math.hypot(W - ix, H - iy));
    const small = Math.min(W, H) < 600;
    const K = small ? 11 : 15, g = small ? 1.62 : 1.52;
    const radii = [0];
    for (let r = small ? 20 : 24; r < maxD * 1.3; r *= g) radii.push(r);
    const J = radii.length, base = rand(0, TAU), sj = Array.from({ length: K }, () => rand(-.28, .28));

    const V = [];
    for (let j = 0; j < J; j++) {
      const row = [];
      for (let k = 0; k < K; k++) {
        if (!j) { row.push([ix, iy]); continue; }
        const a = base + (k + sj[k] + rand(-.12, .12)) / K * TAU, r = radii[j] * rand(.92, 1.08);
        row.push([ix + Math.cos(a) * r, iy + Math.sin(a) * r]);
      }
      V.push(row);
    }

    const polys = [];
    const push = p => {
      let q = clipHalf(p, -1, 0, 0); q = clipHalf(q, 1, 0, W); q = clipHalf(q, 0, -1, 0); q = clipHalf(q, 0, 1, H);
      if (q.length >= 3) polys.push(q);
    };
    for (let j = 0; j < J - 1; j++) for (let k = 0; k < K; k++) {
      const k2 = (k + 1) % K, a = V[j][k], b = V[j][k2], c = V[j + 1][k2], d = V[j + 1][k];
      if (j === 0) { push([a, c, d]); continue; }
      if (Math.random() < .62) {
        if (Math.random() < .5) { push([a, b, c]); push([a, c, d]); } else { push([a, b, d]); push([b, c, d]); }
      } else push([a, b, c, d]);
    }

    // crack lines → four pre-built Path2D batches (one glow + three widths) so drawing a frame is 4 strokes, not hundreds
    const buckets = [new Path2D(), new Path2D(), new Path2D()], glow = new Path2D();
    const add = (a, b, w) => {
      const p = buckets[w > 1.9 ? 0 : w > 1.2 ? 1 : 2];
      p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); glow.moveTo(a[0], a[1]); glow.lineTo(b[0], b[1]);
    };
    for (let k = 0; k < K; k++) {
      let prev = [ix, iy];
      for (let j = 1; j < J; j++) {
        const w = .7 + 1.7 * (1 - j / J);
        add(prev, V[j][k], w); prev = V[j][k];
        if (Math.random() < .22) { const ang = rand(0, TAU), len = rand(10, 46); add(prev, [prev[0] + Math.cos(ang) * len, prev[1] + Math.sin(ang) * len], w * .6); }
      }
    }
    for (let j = 1; j < J; j++) for (let k = 0; k < K; k++) { if (Math.random() < .3) continue; add(V[j][k], V[j][(k + 1) % K], .6 + 1.1 * (1 - j / J)); }

    // far-from-impact shards first → near ones end up on top without needing expensive 3D depth sorting
    const tagged = polys.map(p => { const c = centroid(p); return { p, c, d: Math.hypot(c.cx - ix, c.cy - iy) }; })
      .filter(o => o.c.area >= 2).sort((a, b) => b.d - a.d);
    return { tagged, buckets, glow, maxD };
  }

  // Incremental: each frame only paints the thin ring the crack front has just swept through (no full-canvas clear/redraw).
  function drawWeb(web, ix, iy, p, prevR) {
    const r = (1 - Math.pow(1 - p, 3)) * (web.maxD + 60);
    if (r - prevR < .5) return prevR;
    ctx.save(); ctx.beginPath(); ctx.arc(ix, iy, r, 0, TAU); ctx.arc(ix, iy, Math.max(0, prevR - 1.5), 0, TAU, true); ctx.clip('evenodd'); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 5; ctx.stroke(web.glow);
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    [2.2, 1.4, .9].forEach((lw, i) => { ctx.lineWidth = lw; ctx.stroke(web.buckets[i]); });
    ctx.restore();
    if (prevR === 0) {                                          // bright core at the impact, drawn once
      const g = ctx.createRadialGradient(ix, iy, 0, ix, iy, 30);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ix, iy, 30, 0, TAU); ctx.fill();
    }
    return r;
  }

  /* ---------- snapshot of the current slide (picture + shading + text at its exact DOM positions) ---------- */
  const imgs = new Map();
  slides.forEach(sl => { const m = /url\(["']?(.+?)["']?\)/.exec(sl.style.backgroundImage); if (m) { const im = new Image(); im.src = m[1]; imgs.set(sl, im); im.decode && im.decode().catch(() => {}); } });

  function snapshot(slide, W, H, dpr, noText) {
    const c = document.createElement('canvas'); c.width = Math.ceil(W * dpr); c.height = Math.ceil(H * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.imageSmoothingQuality = 'high';
    const im = imgs.get(slide);
    if (im && im.naturalWidth) {                                         // background-size: cover; position: center
      const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s;
      g.drawImage(im, (W - iw) / 2, (H - ih) / 2, iw, ih);
    } else { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
    const shade = (x0, y0, x1, y1, a, stop) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(stop, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
    const dm = 'dim' in slide.dataset; shade(0, H, 0, 0, dm ? .9 : .74, dm ? .62 : .58); shade(0, 0, 0, H, dm ? .5 : .42, .24); shade(0, 0, W, 0, dm ? .62 : .4, dm ? .6 : .55);   // same three gradients as .slide::before

    const copy = slide.querySelector('.copy');
    if (copy && !noText) {
      const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT), rg = document.createRange(), btnDone = new Set();
      for (let tn; (tn = walker.nextNode());) {
        if (!tn.data.trim()) continue;
        const el = tn.parentElement, cs = getComputedStyle(el);
        if (el.classList.contains('go') && !btnDone.has(el)) {           // pill button background
          btnDone.add(el); const r = el.getBoundingClientRect(), rad = r.height / 2;
          g.save(); g.shadowColor = 'transparent'; g.fillStyle = cs.backgroundColor; g.beginPath();
          g.moveTo(r.left + rad, r.top); g.arcTo(r.right, r.top, r.right, r.bottom, rad); g.arcTo(r.right, r.bottom, r.left, r.bottom, rad);
          g.arcTo(r.left, r.bottom, r.left, r.top, rad); g.arcTo(r.left, r.top, r.right, r.top, rad); g.fill(); g.restore();
        }
        g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.textBaseline = 'alphabetic';
        g.fillStyle = cs.color; g.globalAlpha = parseFloat(cs.opacity) || 1;
        if (cs.textShadow !== 'none') { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30; g.shadowOffsetY = 2; } else { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; }
        const m = g.measureText('Hg'), asc = m.fontBoundingBoxAscent || m.actualBoundingBoxAscent, up = cs.textTransform === 'uppercase';
        for (let i = 0; i < tn.data.length; i++) {                       // place every glyph exactly where the browser did (kerning + letter-spacing included)
          const ch = tn.data[i]; if (/\s/.test(ch)) continue;
          rg.setStart(tn, i); rg.setEnd(tn, i + 1);
          const r = rg.getClientRects()[0]; if (!r) continue;
          g.fillText(up ? ch.toUpperCase() : ch, r.left, r.top + asc);
        }
        g.globalAlpha = 1; g.shadowColor = 'transparent';
      }
    }
    return c;
  }

  // The snapshot only depends on the slide + viewport, not on where you click, so build it in idle time once a slide has settled.
  let snapCache = null, warmT = 0;
  function getSnap(slide, W, H, dpr) {
    const c = snapCache;
    if (c && c.slide === slide && c.W === W && c.H === H && c.dpr === dpr) return c.canvas;
    slide.getAnimations({ subtree: true }).forEach(a => a.finish());
    const canvas = snapshot(slide, W, H, dpr); snapCache = { slide, W, H, dpr, canvas }; return canvas;
  }
  function warm() {
    clearTimeout(warmT);
    warmT = setTimeout(() => { const go = () => { if (!busy) getSnap(slides[cur], innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); }; (window.requestIdleCallback || (f => f()))(go); }, 1500);
  }

  /* ---------- one shard: a small pre-clipped canvas + its whole flight pre-computed as compositor keyframes ---------- */
  const SAMPLES = 26, G = 1700, DRAG = 2.4;

  function makeShard(o, snap, dpr, ix, iy, maxD) {
    const { p: poly, c: { cx, cy } } = o;
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (const [x, y] of poly) { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); }
    const w = Math.ceil(maxx - minx) + 1, h = Math.ceil(maxy - miny) + 1, rel = poly.map(([x, y]) => [x - minx, y - miny]);
    let li = 0, ll = 0;
    for (let i = 0; i < rel.length; i++) { const a = rel[i], b = rel[(i + 1) % rel.length], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (l > ll) { ll = l; li = i; } }
    const A = rel[li], B = rel[(li + 1) % rel.length];

    const el = document.createElement('canvas'); el.className = 'shard';
    el.width = Math.ceil(w * dpr); el.height = Math.ceil(h * dpr);
    el.style.cssText = `left:${minx}px;top:${miny}px;width:${w}px;height:${h}px;transform-origin:${(cx - minx).toFixed(1)}px ${(cy - miny).toFixed(1)}px`;
    const c = el.getContext('2d'); c.scale(dpr, dpr);
    c.beginPath(); rel.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
    c.save(); c.clip();
    c.drawImage(snap, minx * dpr, miny * dpr, w * dpr, h * dpr, 0, 0, w, h);            // this shard's piece of the page
    const ang = rand(0, TAU), r = Math.max(w, h) / 2, gx = Math.cos(ang) * r, gy = Math.sin(ang) * r;
    const gr = c.createLinearGradient(w / 2 - gx, h / 2 - gy, w / 2 + gx, h / 2 + gy), a = Math.random() < .16 ? rand(.5, .8) : rand(.04, .32);
    gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(.55, 'rgba(205,225,255,0)'); gr.addColorStop(1, `rgba(235,244,255,${(a * .55).toFixed(2)})`);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);                                           // baked glass sheen (mirror-bright on some)
    c.restore();
    c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 1.5; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();

    const dn = clamp(o.d / maxD), near = 1 - dn, dx = cx - ix, dy = cy - iy, d = o.d || 1;
    const v = 1150 * Math.pow(near, 1.3) + rand(120, 340);
    const vx = dx / d * v + rand(-70, 70), vy = dy / d * v + rand(-70, 70) - 80 * near;
    const zmax = 620 * Math.pow(near, 1.1) * rand(.35, 1) - 120;
    const wx = rand(-6, 6), wy = rand(-6, 6), wz = rand(-3.5, 3.5);
    const life = rand(1.5, 2.1) + dn * .3, delay = dn * 320 + rand(0, 90);

    const kf = [];                                                                      // flight sampled into keyframes the compositor plays on its own
    for (let i = 0; i < SAMPLES; i++) {
      const off = i / (SAMPLES - 1), lt = off * life, k = (1 - Math.exp(-lt * DRAG)) / DRAG, fs = life * .6;
      kf.push({ offset: off, opacity: lt < fs ? 1 : +(1 - clamp((lt - fs) / (life - fs))).toFixed(3),
        transform: `translate3d(${(vx * k).toFixed(1)}px,${(vy * k + .5 * G * lt * lt).toFixed(1)}px,${(zmax * (1 - Math.exp(-lt * 2.4))).toFixed(1)}px) rotateX(${(wx * lt).toFixed(3)}rad) rotateY(${(wy * lt).toFixed(3)}rad) rotateZ(${(wz * lt).toFixed(3)}rad)` });
    }
    return { el, kf, life, delay };
  }

  /* ---------- the sequence: crack (shards build in the background) → hold → burst ---------- */
  function shatter(ix, iy) {
    if (busy) return;
    busy = true; document.body.classList.add('busy'); ring.classList.remove('on');
    if (reduce) {
      const s = slides[cur]; s.style.transition = 'opacity .5s'; s.style.opacity = 0;
      setTimeout(() => { s.style.opacity = ''; s.style.transition = ''; show((cur + 1) % slides.length, true); busy = false; document.body.classList.remove('busy'); }, 520);
      return;
    }
    const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvas.style.transition = 'none'; canvas.style.opacity = 1;
    const snap = getSnap(slides[cur], W, H, dpr);
    const web = buildWeb(ix, iy, W, H);
    const live = document.createElement('div'); live.className = 'shards-live'; live.style.perspectiveOrigin = `${ix}px ${iy}px`;
    document.body.appendChild(live);
    const shards = []; let built = 0, remaining = 0;
    const buildSome = n => {
      const frag = document.createDocumentFragment(), fresh = [];
      for (let i = 0; i < n && built < web.tagged.length; i++, built++) { const s = makeShard(web.tagged[built], snap, dpr, ix, iy, web.maxD); shards.push(s); fresh.push(s); frag.appendChild(s.el); }
      live.appendChild(frag);
      for (const s of fresh) {                                    // flight animations are created now, paused, so the burst frame only has to press play
        s.anim = s.el.animate(s.kf, { duration: s.life * 1000, delay: s.delay, fill: 'both', easing: 'linear' });
        s.anim.pause(); remaining++;
        s.anim.onfinish = () => { s.el.remove(); if (--remaining === 0) live.remove(); };
      }
    };

    impactFx(ix, iy);
    const CRACK_MS = 440, HOLD_MS = 120, t0 = performance.now();
    let prevR = 0;
    (function step(now) {
      const t = now - t0;
      prevR = drawWeb(web, ix, iy, clamp(t / CRACK_MS), prevR);
      if (built < web.tagged.length) buildSome(28);              // spread DOM creation over the crack frames
      if (t < CRACK_MS + HOLD_MS) requestAnimationFrame(step);
      else { buildSome(1e9); burst(shards, live, W, H); }
    })(t0);
  }

  function impactFx(ix, iy) {
    const f = document.createElement('div');
    f.style.cssText = `position:fixed;z-index:12;left:${ix - 340}px;top:${iy - 340}px;width:680px;height:680px;border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.85),rgba(255,255,255,.2) 28%,transparent 62%)`;
    document.body.appendChild(f);
    f.animate([{ opacity: 1, transform: 'scale(.15)' }, { opacity: 0, transform: 'scale(1)' }], { duration: 460, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => f.remove();
    stage.animate([
      { transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-5px)' },
      { transform: 'translate(-3px,-2px)' }, { transform: 'translate(2px,2px)' }, { transform: 'translate(0,0)' }
    ], { duration: 360, easing: 'ease-out' });
  }

  function burst(shards, live, W, H) {
    // web dissolves, shards (already rasterised under the stage) are raised on top and launched, next page goes live
    canvas.style.transition = 'opacity .45s ease-out'; canvas.style.opacity = 0;
    setTimeout(() => { ctx.clearRect(0, 0, W, H); canvas.style.transition = 'none'; canvas.style.opacity = 1; }, 500);
    live.style.zIndex = 5;

    for (const s of shards) s.anim.play();
    show((cur + 1) % slides.length, true);
    warm();
    setTimeout(() => { busy = false; document.body.classList.remove('busy'); }, 900);
  }

  /* =====================================================================
     PRELOADER TRANSITIONS — each one covers the page, swaps the slide underneath, then reveals it
     ===================================================================== */
  const nextIdx = () => (cur + 1) % slides.length;
  let speed = 1;                                                 // picker multiplier: 0.75× slower · 1× cinematic (default) · 1.5× snappy
  const BASE = .7, pace = () => speed * BASE;                    // BASE stretches every authored timing into the cinematic range
  const sleep = ms => new Promise(r => setTimeout(r, ms / pace()));
  const anim = (el, kf, o) => el.animate(kf, { fill: 'both', ...o, duration: o.duration / pace(), delay: (o.delay || 0) / pace() }).finished;
  const EASE = 'cubic-bezier(.76,0,.18,1)', OUT = 'cubic-bezier(.2,.8,.2,1)';
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const div = cls => { const d = document.createElement('div'); d.className = cls; return d; };
  const heroPanel = i => { const d = div('hero-panel'); d.style.backgroundImage = slides[i].style.backgroundImage; if ('dim' in slides[i].dataset) d.dataset.dim = ''; return d; };
  const meta = i => {                                            // "02 — Makima · Chainsaw Man" → { num, name, work }
    const [num = '', rest = ''] = slides[i].querySelector('.kicker').textContent.split('—').map(s => s.trim());
    const [name = '', work = ''] = rest.split('·').map(s => s.trim());
    return { num, name, work };
  };
  const lock = () => { busy = true; document.body.classList.add('busy'); ring.classList.remove('on'); };
  const layer = () => { const d = div('fx'); document.body.appendChild(d); return d; };
  function finish(fx) {                                          // tear down the overlay and any leftover animations on the slides
    fx.remove(); document.body.classList.remove('hide-logo');
    slides.forEach(s => s.getAnimations().forEach(a => a.cancel()));
    busy = false; document.body.classList.remove('busy'); warm();
  }

  /* 1 · PORTFOLIO ZOOM — current slide pulls back into a wall of work, the camera glides over and dives into the next one */
  function zoom() {
    lock();
    const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), nxt = nextIdx();
    const fx = layer(), cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = H * dpr; fx.appendChild(cv);
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    const A = getSnap(slides[cur], W, H, dpr), B = snapshot(slides[nxt], W, H, dpr, true);
    const small = slides.map(s => snapshot(s, W * .5, H * .5, Math.min(dpr, 1.5), true));
    const X = W * 1.2, Y = H * 1.2, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]], d = dirs[Math.floor(rand(0, dirs.length))];
    const tiles = [{ x: 0, y: 0, w: W, h: H, c: A }, { x: d[0] * X, y: d[1] * Y, w: W, h: H, c: B }];
    for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) {
      if ((!i && !j) || (i === d[0] && j === d[1])) continue;
      const sc = rand(.42, .82);
      tiles.push({ x: i * X + rand(-.18, .18) * W, y: j * Y + rand(-.18, .18) * H, w: W * sc, h: H * sc, c: small[Math.floor(rand(0, small.length))] });
    }
    const draw = (cx, cy, s) => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0d0d0f'; g.fillRect(0, 0, W, H);
      const r = 18 * clamp((1 - s) / .4);
      for (const t of tiles) {
        const w = t.w * s, h = t.h * s, x = (t.x - cx) * s + W / 2 - w / 2, y = (t.y - cy) * s + H / 2 - h / 2;
        if (x > W || y > H || x + w < 0 || y + h < 0) continue;
        if (r > .5 && g.roundRect) { g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.drawImage(t.c, x, y, w, h); g.restore(); }
        else g.drawImage(t.c, x, y, w, h);
      }
    };
    const DUR = 1800 / pace(), lnOv = Math.log(rand(.3, .36)), tx = d[0] * X, ty = d[1] * Y, t0 = performance.now();
    (function step(now) {
      const t = clamp((now - t0) / DUR), e = easeIO(t), p = easeIO(clamp((t - .12) / .76));
      draw(tx * p, ty * p, Math.exp(lnOv * Math.pow(Math.sin(Math.PI * e), .75)));
      if (t < 1) requestAnimationFrame(step); else { show(nxt, true); finish(fx); }
    })(t0);
  }

  /* 2 · SLICED LETTERS — black bands slam in, the next name is cut into strips that glitch, then the bands peel away */
  async function sliced() {
    lock();
    const W = innerWidth, H = innerHeight, N = H < 620 ? 7 : 9, nxt = nextIdx(), word = meta(nxt).name.toUpperCase();
    const fs = Math.min(W * .92 / (word.length * .62), H * .4), bh = H / N, fx = layer(), bands = [];
    for (let i = 0; i < N; i++) {
      const b = div('sl-band'), t = document.createElement('span');
      b.style.cssText = `top:${i * bh}px;height:${bh + 1}px`;
      t.className = 'sl-txt'; t.textContent = word; t.style.cssText = `top:${-i * bh}px;height:${H}px;font-size:${fs}px`;
      b.appendChild(t); fx.appendChild(b); bands.push(b);
    }
    await Promise.all(bands.flatMap((b, i) => {
      const dir = i % 2 ? 1 : -1;
      return [
        anim(b, [{ clipPath: i % 2 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 480, delay: i * 35, easing: EASE }),
        anim(b.firstChild, [{ transform: `translateX(${-dir * 30}vw)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, delay: i * 35 + 100, easing: EASE })
      ];
    }));
    await Promise.all(bands.map(b => anim(b.firstChild, [                           // the glitch: strips jump sideways in four hard steps
      { transform: 'none' }, { transform: `translateX(${rand(-6, 6)}vw)` }, { transform: `translateX(${rand(-3, 3)}vw)` }, { transform: `translateX(${rand(-8, 8)}vw)` }, { transform: 'none' }
    ], { duration: 260, easing: 'steps(4, end)' })));
    await sleep(80);
    show(nxt, true);
    await Promise.all(bands.flatMap((b, i) => {
      const d = Math.abs(i - (N - 1) / 2) * 45, up = i % 2 === 0;
      return [
        anim(b.firstChild, [{ transform: 'none' }, { transform: `translateX(${up ? 18 : -18}vw)` }], { duration: 460, delay: d, easing: EASE }),
        anim(b, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: up ? 'inset(0 0 100% 0)' : 'inset(100% 0 0 0)' }], { duration: 540, delay: d + 70, easing: EASE })
      ];
    }));
    finish(fx);
  }

  /* 3 · CURTAIN LIFT — a curved curtain drops over the page, the mark appears, then the curtain lifts and carries it away */
  async function curtain() {
    lock();
    const nxt = nextIdx(), m = meta(nxt), c0 = slides[cur], fx = layer(), cu = div('cu');
    cu.innerHTML = `<div class="cu-mark"><span>${m.num}</span><span class="cu-mid"><i></i>${m.name}<i></i></span><small>${m.work}</small></div>`;
    fx.appendChild(cu);
    const mark = cu.firstChild;
    anim(c0, [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.94)', filter: 'brightness(.55)' }], { duration: 750, easing: EASE });
    [...mark.children].forEach((l, k) => anim(l, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 350 + k * 100, easing: OUT }));
    await anim(cu, [{ transform: 'translateY(-101%)' }, { transform: 'translateY(0)' }], { duration: 750, easing: EASE });
    await sleep(700);
    show(nxt, true);
    anim(slides[nxt], [{ transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 1000, easing: 'cubic-bezier(.2,.7,.2,1)' });
    anim(mark, [{ transform: 'translateY(0)' }, { transform: 'translateY(-14vh)' }], { duration: 1000, easing: EASE });
    await anim(cu, [{ transform: 'translateY(0)' }, { transform: 'translateY(-101%)' }], { duration: 1000, easing: 'cubic-bezier(.75,0,.15,1)' });
    finish(fx);
  }

  /* 4 · GRADIENT SWEEP — white flash with a lone dot, a dark radial gradient sweeps outward, the next page fades up out of it */
  async function sweep() {
    lock();
    const nxt = nextIdx(), m = meta(nxt), fx = layer();
    fx.innerHTML = `<div class="sw-white"><div class="sw-dot"></div><div class="sw-lbl">${m.num} / ${pad(slides.length - 1)}</div></div><div class="sw-blob"></div>`;
    const white = fx.firstChild, dot = white.firstChild, lbl = dot.nextSibling, blob = white.nextSibling;
    anim(white, [{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
    anim(dot, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 600, delay: 250, easing: 'cubic-bezier(.2,.9,.2,1.4)' });
    anim(dot, [{ boxShadow: '0 0 0 0 rgba(10,10,15,.35)' }, { boxShadow: '0 0 0 26px rgba(10,10,15,0)' }], { duration: 900, delay: 700, easing: 'ease-out' });
    anim(lbl, [{ opacity: 0, letterSpacing: '.7em' }, { opacity: .7, letterSpacing: '.35em' }], { duration: 800, delay: 450, easing: OUT });
    await sleep(1200);
    await anim(blob, [{ transform: 'scale(.004)' }, { transform: 'scale(.024)' }], { duration: 800, easing: 'cubic-bezier(.5,0,.8,.45)' });
    show(nxt, true);
    anim(slides[nxt], [{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 1200, easing: 'cubic-bezier(.2,.7,.2,1)' });
    await anim(fx, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
    finish(fx);
  }

  /* 5 · SPINNING CUBE — a 3D cube tumbles in, settles into a dot and makes room for the name, then the hero tips up from below */
  async function cube() {
    lock();
    const nxt = nextIdx(), m = meta(nxt), fx = layer(), bg = div('cb-bg'), logo = div('cb-logo'), hero = heroPanel(nxt);
    fx.style.perspective = '1400px';
    logo.innerHTML = `<div class="cb-cube"><i></i><i></i><i></i><i></i><i></i><i></i></div><span class="cb-word"><em>SHARD · ${m.num}</em></span>`;
    fx.append(bg, logo, hero);
    const cb = logo.firstChild, word = logo.lastChild, w = word.firstChild.offsetWidth;
    hero.style.cssText += ';transform-origin:50% 0;transform:translateY(100%)';
    anim(bg, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 560, easing: EASE });
    anim(cb, [
      { transform: 'scale(0) rotateX(0deg) rotateY(0deg)' },
      { transform: 'scale(1) rotateX(360deg) rotateY(540deg)', offset: .6 },
      { transform: 'scale(.6) rotateX(540deg) rotateY(720deg)' }
    ], { duration: 1400, delay: 250, easing: 'cubic-bezier(.45,0,.2,1)' });
    anim(word, [{ width: '0px' }, { width: w + 'px' }], { duration: 650, delay: 1100, easing: EASE });
    await sleep(2100);
    anim(logo, [{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,calc(-50% - 14vh))' }], { duration: 950, easing: EASE });
    await anim(hero, [{ transform: 'translateY(100%) rotateX(-14deg)', borderRadius: '38px 38px 0 0' }, { transform: 'translateY(0) rotateX(0deg)', borderRadius: '0px' }], { duration: 950, easing: EASE });
    show(nxt, true); finish(fx);
  }

  /* 6 · BLURRED CLIP — page blurs out to white, a tilted blurred card floats up, then straightens, sharpens and fills the screen */
  async function blur() {
    lock();
    const nxt = nextIdx(), c0 = slides[cur], fx = layer(), bg = div('bl-bg'), card = heroPanel(nxt);
    fx.style.perspective = '1200px';
    card.style.opacity = '0'; fx.append(bg, card);
    anim(c0, [{ filter: 'blur(0px)', transform: 'scale(1)' }, { filter: 'blur(18px)', transform: 'scale(1.06)' }], { duration: 500, easing: 'ease-out' });
    await anim(bg, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' });
    const T = (x, y, rx, rz, s) => `translate3d(${x}vw,${y}vh,0) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${s})`;
    await anim(card, [
      { transform: T(10, 70, 35, -10, .4), filter: 'blur(18px)', borderRadius: '28px', opacity: 0, boxShadow: '0 40px 80px rgba(0,0,0,.25)' },
      { transform: T(6, 10, 24, -8, .42), filter: 'blur(14px)', borderRadius: '28px', opacity: 1, boxShadow: '0 40px 80px rgba(0,0,0,.25)', offset: .32 },
      { transform: T(0, 0, 0, 0, 1), filter: 'blur(0px)', borderRadius: '0px', opacity: 1, boxShadow: '0 0 0 rgba(0,0,0,0)' }
    ], { duration: 1300, delay: 100, easing: 'cubic-bezier(.76,0,.18,1)' });
    show(nxt, true); finish(fx);
  }

  /* 7 · HERO DROP — blue screen, a logo draws itself, then the hero drops from the top as the logo flies up to the header */
  async function drop() {
    lock();
    const W = innerWidth, H = innerHeight, nxt = nextIdx(), fx = layer(), bg = div('dr-bg'), hero = heroPanel(nxt);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('class', 'dr-logo');
    svg.innerHTML = '<path pathLength="1" d="M32 4 56 22 46 58 14 52 8 22z"/>';
    fx.append(bg, hero, svg);
    document.body.classList.add('hide-logo');
    const path = svg.firstChild, r = document.querySelector('.logo svg').getBoundingClientRect();
    anim(bg, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 450, easing: EASE });
    hero.style.transform = 'translateY(-100%)';
    anim(path, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 800, delay: 300, easing: 'cubic-bezier(.5,0,.2,1)' });
    anim(path, [{ fillOpacity: 0 }, { fillOpacity: 1 }], { duration: 400, delay: 1000, easing: 'ease-out' });
    await sleep(1600);
    anim(svg, [{ transform: 'none' }, { transform: `translate(${r.left + r.width / 2 - W / 2}px,${r.top + r.height / 2 - H / 2}px) scale(${r.width / 72})` }], { duration: 950, easing: EASE });
    await anim(hero, [{ transform: 'translateY(-100%)', borderRadius: '0 0 48px 48px' }, { transform: 'translateY(0)', borderRadius: '0px' }], { duration: 950, easing: EASE });
    show(nxt, true); finish(fx);
  }

  /* ---------- picker + dispatcher ---------- */
  const FX = [
    { name: 'Per block', verb: '', ring: 'NEXT', perBlock: true },
    { id: 'shatter', name: 'Shatter', verb: 'shatter', ring: 'BREAK', run: shatter },
    { id: 'zoom', name: 'Portfolio zoom', verb: 'zoom through the work', ring: 'ZOOM', run: zoom },
    { id: 'sliced', name: 'Sliced letters', verb: 'slice the name', ring: 'SLICE', run: sliced },
    { id: 'curtain', name: 'Curtain lift', verb: 'drop the curtain', ring: 'LIFT', run: curtain },
    { id: 'sweep', name: 'Gradient sweep', verb: 'sweep to the next', ring: 'SWEEP', run: sweep },
    { id: 'cube', name: 'Spinning cube', verb: 'spin the cube', ring: 'SPIN', run: cube },
    { id: 'blur', name: 'Blurred clip', verb: 'blur into the next', ring: 'BLUR', run: blur },
    { id: 'drop', name: 'Hero drop', verb: 'drop the hero', ring: 'DROP', run: drop },
    { name: 'Shuffle', verb: 'play a surprise', ring: 'GO', shuffle: true }
  ];
  const only = window.TX && window.TX.only;                      // set by a single-effect page; absent on the all-in-one lab
  const pickEl = $('#fxpick'), verbEl = $('#verb');
  pickEl.innerHTML = FX.map((f, i) => `<button type="button" title="${f.name} (${(i + 1) % 10})"><b>${String(i + 1).padStart(2, '0')}</b><span>${f.name}</span></button>`).join('');
  const btns = [...pickEl.children];
  const spd = div('spd'); spd.innerHTML = '<span>Speed</span>' + [.75, 1, 1.5].map(v => `<button type="button" data-v="${v}">${v}×</button>`).join('');
  pickEl.appendChild(spd);
  spd.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; speed = +b.dataset.v; [...spd.querySelectorAll('button')].forEach(x => x.classList.toggle('on', x === b)); stage.focus({ preventScroll: true }); });
  spd.querySelector('[data-v="1"]').classList.add('on');
  let mode = 0, last = null;
  function pick(i) {
    mode = i; btns.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
    labels();
  }
  function labels() {                                           // cursor ring + hint follow the mode (and, in Per block, the current block)
    const f = FX[mode].perBlock ? FX[1 + +slides[cur].dataset.fx] : FX[mode];
    ring.textContent = f.ring; verbEl.textContent = FX[mode].perBlock ? 'play ' + f.name.toLowerCase() : f.verb;
  }
  onShow = () => labels();
  btns.forEach((b, i) => b.addEventListener('click', () => { pick(i); stage.focus({ preventScroll: true }); }));
  if (only) { mode = FX.findIndex(f => f.id === only); pickEl.hidden = true; }
  pick(only ? mode : 0);

  function trigger(x, y) {
    if (busy) return;
    if (reduce) return shatter(x, y);                              // reduced motion: plain cross-fade
    let f = FX[mode];
    if (f.perBlock) f = FX[1 + +slides[cur].dataset.fx];
    else if (f.shuffle) { const pool = FX.filter(o => !o.shuffle && !o.perBlock && o !== last); f = pool[Math.floor(rand(0, pool.length))]; }
    last = f; f.run(x, y);
  }

  stage.addEventListener('pointerdown', e => trigger(e.clientX, e.clientY));
  stage.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); trigger(innerWidth / 2 + rand(-80, 80), innerHeight * .45 + rand(-60, 60)); }
    else if (!only && /^[0-9]$/.test(e.key) && FX[(+e.key + 9) % 10]) pick((+e.key + 9) % 10);
  });
  warm();
  stage.focus({ preventScroll: true });
})();
