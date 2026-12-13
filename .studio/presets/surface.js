// Only local images and fixed drawing routines reach the canvas.
function createSurface(canvas, images, motif, accent) {
  const ctx = canvas.getContext('2d', { alpha:false });
  if (!ctx) return { show() {}, setPaused() {} };
  const { sin, cos, PI, max, min, random } = Math;
  const tau = PI * 2;
  const clamp = v => min(1, max(0, v));
  const main = getComputedStyle(canvas).getPropertyValue('--main').trim() || '#173847';
  const points = Array.from({ length:160 }, () => [random(), random(), random(), random()]);
  let w, h, size, x = 0, y = 0, mx = 0, my = 0;
  let index = 0, change, time = 0, last = 0, frame = 0, paused = false, visible = true;

  function circle(cx, cy, r) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, tau);
  }

  function photo(i, zoom = 1, cx = w / 2, cy = h / 2) {
    const img = images.length ? images[i % images.length] : null;
    ctx.save();
    ctx.translate(cx * (1 - zoom), cy * (1 - zoom));
    ctx.scale(zoom, zoom);
    const small = w < 850;
    const ax = w * (small ? .55 : .69) + x * 17;
    const ay = h * (small ? .63 : .54) + y * 14;
    if (img?.naturalWidth) {
      const [fx, fy] = (img.dataset.focus || '.5 .5').split(' ').map(Number);
      const k = max(w / img.naturalWidth, h / img.naturalHeight) * ((small ? 1.15 : 1.28) + .045 * sin(time * .7));
      const a = img.naturalWidth * k, b = img.naturalHeight * k;
      ctx.drawImage(img, min(0, max(w - a, ax - fx * a)), min(0, max(h - b, ay - fy * b)), a, b);
    } else {
      const r = size * (.3 + .035 * sin(time * .65 + i));
      const light = ctx.createRadialGradient(ax, ay, 0, ax, ay, r * 2.6);
      light.addColorStop(0, accent);
      light.addColorStop(.62, main);
      light.addColorStop(1, '#0e1b28');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
      ctx.translate(ax, ay);
      ctx.rotate(time * .06 + i * .37);
      ctx.fillStyle = '#08192895';
      ctx.strokeStyle = '#fff5';
      ctx.lineWidth = max(1, size / 670);
      for (let n = 0; n < 22; n++) {
        const k = n / 21;
        ctx.beginPath();
        if (motif === 'prism') {
          const a = r * (.5 + k);
          ctx.rect(-a, -a, 2 * a, 2 * a);
          ctx.rotate(.05);
        } else if (motif === 'bloom') {
          ctx.ellipse(r * .55, 0, r * (.63 + .22 * sin(n * 2)), r * .28, 0, 0, tau);
          ctx.rotate(tau / 22);
        } else if (motif === 'beat') {
          circle(0, 0, r * (.45 + .72 * k));
          if (n === 21) {
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, r * 1.17, .1, .57);
            ctx.closePath();
          }
        } else if (motif === 'stars') {
          if (!n) {
            circle(0, 0, .82 * r);
            ctx.fill();
          }
          if (n % 4) continue;
          const a = time * (.15 + .035 * n) + n;
          const b = r * (1.27 + .64 * k);
          ctx.beginPath();
          ctx.ellipse(0, 0, b, r * (.22 + k * .29), 0, 0, tau);
          ctx.stroke();
          circle(b * cos(a), r * (.22 + k * .29) * sin(a), r * (.028 + .06 * k));
          ctx.fillStyle = '#fff9';
          ctx.fill();
          ctx.rotate(.06);
        } else if (motif === 'rain') {
          const a = (k + time * .06) % 1;
          ctx.ellipse(0, 0, r * a * 1.7, r * a * .78, 0, 0, tau);
          ctx.globalAlpha = 1 - a;
        } else {
          circle(r * .6, 0, r * (.6 + n * .036));
          ctx.rotate(.18);
        }
        if (!n && motif !== 'rain') ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function reveal(p) {
    const { cx, cy } = change;
    const radius = Math.hypot(max(cx, w - cx), max(cy, h - cy));
    const f = 1 - (1 - p) ** 2, swell = sin(PI * p);
    ctx.save();
    ctx.beginPath();
    if (motif === 'beat') {
      const step = w / 24;
      for (let i = 0; i < 24; i++) {
        const a = clamp(2 * p - Math.abs(i / 24 - cx / w) * .55 - (i % 3) * .15);
        ctx.rect(step * i, cy * (1 - a), step + .5, h * a);
      }
    } else if (motif === 'prism') {
      const step = (w + h * .48) / 7;
      ctx.transform(1, 0, -.48, 1, 0, 0);
      for (let i = 0; i < 7; i++) {
        const b = step * clamp(1.8 * p - i * .12);
        ctx.rect(step * i, 0, b + .4, h);
      }
      ctx.transform(1, 0, .48, 1, 0, 0);
    } else if (motif === 'breeze') {
      ctx.moveTo(0, h);
      for (let i = 0; i <= w + 8; i += 8) {
        ctx.lineTo(i, h * (1 - p + .18 * swell * sin(6 * (i - cx) / w + p * 5)));
      }
      ctx.lineTo(w, h);
    } else if (motif === 'bloom') {
      for (let i = 0; i <= 240; i++) {
        const a = tau * i / 240;
        const r = radius * f * (1.02 + .25 * swell * cos(a * 8 + p * 7));
        ctx.lineTo(cx + r * cos(a), cy + r * sin(a));
      }
    } else if (motif === 'rain') {
      const r = (radius + 60) * f;
      for (const [offset, scale] of [[28,.04],[0,.13],[-14,.06]]) {
        if (r + offset <= 0) continue;
        ctx.save();
        circle(cx, cy, r + offset);
        ctx.clip();
        photo(offset > 0 ? change.from : index, 1 + scale * swell, cx, cy);
        ctx.restore();
      }
      circle(cx, cy, max(0, r - 46));
    } else {
      circle(cx, cy, radius * p ** 1.4);
    }
    ctx.globalAlpha = swell;
    ctx.strokeStyle = accent + 'ac';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.clip();
    photo(index, 1 + swell * (motif === 'stars' ? .92 : motif === 'rain' ? .012 : .17), cx, cy);
    ctx.restore();
  }

  function atmosphere(p) {
    ctx.save();
    const t = time, punch = sin(p * PI);
    ctx.fillStyle = ctx.strokeStyle = accent;
    if (motif === 'beat') {
      const step = w / 105, mid = h * .65;
      for (let i = 0; i < 105; i++) {
        const a = sin(i * .39 - t * 4), b = sin(i * .095 + t * 3);
        const length = 2 + size * (.09 + punch * .13) * (a * b) ** 2 * (1 + sin(i * .21 + t));
        ctx.globalAlpha = .18 + .6 * (i / 105);
        ctx.fillRect(step * i, mid - length, step * .42, length * 2);
      }
    } else if (motif === 'prism') {
      ctx.transform(1, 0, -.48, 1, 0, 0);
      const step = (w + .48 * h) / 5;
      for (let i = 0; i < 5; i++) {
        const left = step * (i + sin(.57 * t + i) * .45);
        const pane = ctx.createLinearGradient(left, 0, left + step, 0);
        pane.addColorStop(0, '#fff0');
        pane.addColorStop(.98, '#ffffed2b');
        pane.addColorStop(1, accent + '77');
        ctx.fillStyle = pane;
        ctx.fillRect(left, 0, step, h);
      }
    } else if (motif === 'breeze') {
      for (let j = 0; j < 13; j++) {
        ctx.beginPath();
        for (let i = 0; i <= w + 8; i += 8) {
          const u = 6 * i / w + j * .064;
          ctx.lineTo(i, .69 * h + size * (.09 * sin(u - t) + .053 * cos(u * 1.8 + t * .71) + .008 * j));
        }
        ctx.globalAlpha = .13 + .18 * cos(j * .4) ** 2;
        ctx.stroke();
      }
    }
    if (motif === 'stars') {
      ctx.save();
      ctx.translate(w * .66 + x * 18, h * .51 + y * 18);
      ctx.scale(size / 600, size / 600);
      ctx.rotate(.18 * sin(t * .4));
      const stars = [[-150,49], [-66,-47], [13,-11], [47,-77], [101,22], [27,83], [13,-11]];
      ctx.beginPath();
      for (const [a,b] of stars) ctx.lineTo(a,b);
      ctx.globalAlpha = .38 * (1 - punch);
      ctx.stroke();
      for (const [a,b] of stars) {
        ctx.globalAlpha = (1 - punch) * (.7 + .3 * sin(t * 2 + a));
        circle(a, b, 3.1);
        ctx.fill();
        const s = 11 * ctx.globalAlpha;
        ctx.fillRect(a - .6, b - s, 1.2, s * 2);
        ctx.fillRect(a - s, b - .6, s * 2, 1.2);
      }
      ctx.restore();
    }
    if (change && motif === 'rain') {
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = (1 - p) * .75;
        circle(change.cx, change.cy, max(0, p - .09 * i) * size * .68);
        ctx.stroke();
      }
    }
    for (let i = 0; i < points.length; i++) {
      const [a, b, c, s] = points[i];
      if (motif === 'rain') {
        const run = i < 13;
        const yy = run ? ((b + t * (.053 + .13 * c) + .009 * sin(t * 3 + i)) % 1) * h : b * h;
        const xx = a * w + (run ? sin(.042 * yy + i) * 1.6 : 0);
        const r = run ? 3.6 + 3 * s : .7 + 2.3 * s ** 3;
        if (run) {
          const trail = ctx.createLinearGradient(0, yy - 48 * c, 0, yy);
          trail.addColorStop(0, '#ecffff00');
          trail.addColorStop(1, '#ecffff50');
          ctx.fillStyle = trail;
          ctx.fillRect(xx - .8, yy - 48 * c, 1.6, 48 * c);
        }
        const g = ctx.createLinearGradient(0, yy - r, 0, yy + r);
        g.addColorStop(0, '#05151ba8');
        g.addColorStop(.55, '#061e231c');
        g.addColorStop(1, '#e3ffffb0');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(xx, yy, r, r * (run ? 1.4 : 1.12), 0, 0, tau);
        ctx.fill();
        ctx.fillStyle = '#fff9';
        circle(xx - r * .3, yy - r * .58, r * .23);
        ctx.fill();
      } else if (motif === 'bloom') {
        if (i >= 32) break;
        const r = (5 + s * 9) * (.83 + punch);
        ctx.save();
        ctx.translate((w + 80) * ((a + t * .032) % 1) - 40 + 23 * sin(t + i),
          (h + 48) * ((b + t * (.041 + c * .063)) % 1) - 24);
        ctx.rotate(t * c * 2 + i);
        ctx.scale(r, r * (.5 + .42 * sin(t * 1.8 + i)));
        ctx.fillStyle = i % 2 ? '#fff4e4' : accent;
        ctx.globalAlpha = .39 + s * .53;
        ctx.beginPath();
        ctx.moveTo(-1, 0);
        ctx.bezierCurveTo(-.3, -1, 1.6, -.86, .77, 0);
        ctx.bezierCurveTo(1.5, .82, -.32, .86, -1, 0);
        ctx.fill();
        ctx.restore();
      } else if (motif === 'stars') {
        const cx = change?.cx ?? w * .67, cy = change?.cy ?? h * .5;
        const u = (a + t * .036 + p) % 1, z = 1.33 * u * u;
        const dx = (b - .5) * w * 1.75, dy = (c - .5) * h * 1.75;
        ctx.strokeStyle = i % 3 ? '#fff' : accent;
        ctx.lineWidth = .7 + u * 1.6;
        ctx.globalAlpha = sin(u * PI) * (.5 + .5 * cos(t + i) ** 2);
        ctx.beginPath();
        ctx.moveTo(cx + z * dx, cy + z * dy);
        const tail = z * (.992 - .31 * punch);
        ctx.lineTo(cx + tail * dx, cy + tail * dy);
        ctx.stroke();
        if (s > .83 && !change) {
          ctx.fillStyle = ctx.strokeStyle;
          circle(cx + z * dx, cy + z * dy, 1.6 + .8 * sin(t + i));
          ctx.fill();
        }
      } else if (motif === 'breeze') {
        const xx = w * ((a + .048 * t * (1 + c)) % 1);
        ctx.globalAlpha = .22 + s * .61;
        circle(xx, h * b + size * .076 * sin(t + i), .64 + s * 1.9);
        ctx.fill();
      } else break;
    }
    ctx.restore();
  }

  function draw() {
    const p = change ? clamp((time - change.start) / 1.36) : 1;
    if (p >= 1) change = null;
    photo(change ? change.from : index);
    if (change) reveal(p);
    atmosphere(p);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < 23) return;
    time += min(.1, (now - last) / 1000);
    last = now;
    x += (mx - x) * .11;
    y += (my - y) * .11;
    draw();
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || !w || !h) return;
    draw();
    last = performance.now();
    if (!paused) frame = requestAnimationFrame(animate);
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    size = min(w, h);
    const d = min(devicePixelRatio, 1.75, 1760 / max(w, h));
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    sync();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  canvas.parentElement.addEventListener('pointermove', e => {
    const rect = canvas.getBoundingClientRect();
    mx = (e.clientX - rect.left) / rect.width - .5;
    my = (e.clientY - rect.top) / rect.height - .5;
  });
  for (const img of images) if (img && !img.complete) img.addEventListener('load', sync);
  resize();
  return {
    show(i, cx = w * .64, cy = h * .56) {
      change = paused || !visible ? null : { from:index, cx, cy, start:time };
      index = i;
      sync();
    },
    setPaused(value) {
      if (value === paused) return;
      paused = value;
      if (paused) change = null;
      sync();
    },
  };
}
