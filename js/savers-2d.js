// 2D canvas screensavers using the 3D chess piece renders.
(function () {
  'use strict';

  var PIECES = ['king', 'queen', 'bishop', 'knight', 'rook', 'pawn'];
  var SIDES = ['white', 'black'];
  var PIECE_NAMES = {
    king: 'King',
    queen: 'Queen',
    bishop: 'Bishop',
    knight: 'Knight',
    rook: 'Rook',
    pawn: 'Pawn'
  };
  var GLOW_COLORS = [
    '#e6c27a',
    '#7ad7f0',
    '#f07aa8',
    '#8cf09a',
    '#c792ea',
    '#ff9f68'
  ];

  function spriteReady(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  function fitSprite(img, maxW, maxH) {
    var nw = img.naturalWidth || 1;
    var nh = img.naturalHeight || nw;
    var scale = Math.min(maxW / nw, maxH / nh);
    return { w: nw * scale, h: nh * scale };
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pickOther(list, current) {
    var idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && list[idx] === current) {
      idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    }
    return list[idx];
  }

  function clamp(val, min, max) {
    if (max < min) return min;
    return val < min ? min : (val > max ? max : val);
  }

  function playDone() {
    if (window.DGSound && typeof window.DGSound.play === 'function') {
      window.DGSound.play('done');
    }
  }

  function drawPieceSprite(ctx, img, x, y, w, h) {
    if (!spriteReady(img)) return;
    ctx.drawImage(img, x, y, w, h);
  }

  /* 1. DVD bounce */
  DGSaver.add({
    id: 'dvd',
    name: 'DVD bounce',
    kind: '2d',
    icon: 'knight-white',
    start: function (canvas, env) {
      var piece = 'knight';
      var side = 'white';
      var glow = GLOW_COLORS[0];
      var corners = 0;
      var bouncesSinceCorner = 0;
      var sparks = [];
      var flash = 0;
      var box = 120;
      var w = 90;
      var h = 120;
      var speed = 180;
      var x = 40;
      var y = 40;
      var vx = speed / Math.SQRT2;
      var vy = speed / Math.SQRT2;

      function measure() {
        var ew = Math.max(1, env.width);
        var eh = Math.max(1, env.height);
        var minDim = Math.min(ew, eh);
        box = Math.max(72, Math.min(minDim * 0.26, 200));
        speed = Math.max(130, minDim * 0.34);
        var img = env.sprite(piece, side);
        if (spriteReady(img)) {
          var s = fitSprite(img, box, box);
          w = s.w;
          h = s.h;
        } else {
          w = box * 0.72;
          h = box;
        }
        var mag = Math.hypot(vx, vy) || 1;
        vx = (vx / mag) * speed;
        vy = (vy / mag) * speed;
        x = clamp(x, 0, Math.max(0, ew - w));
        y = clamp(y, 0, Math.max(0, eh - h));
      }

      function changeLook() {
        var nextPiece = pickOther(PIECES, piece);
        piece = nextPiece;
        side = Math.random() < 0.5 ? 'white' : 'black';
        glow = pickOther(GLOW_COLORS, glow);
        measure();
      }

      function spawnBurst(cx, cy) {
        var i;
        flash = 0.35;
        for (i = 0; i < 28; i++) {
          var angle = (Math.PI * 2 * i) / 28 + rand(-0.08, 0.08);
          var sp = rand(90, 320);
          sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * sp,
            vy: Math.sin(angle) * sp,
            life: 1,
            size: rand(2.5, 5.5),
            color: i % 2 === 0 ? glow : '#f4e9d0'
          });
        }
      }

      function maybeSteerCorner(maxX, maxY) {
        if (bouncesSinceCorner < 3) return;
        var tx = vx > 0 ? maxX : 0;
        var ty = vy > 0 ? maxY : 0;
        var dx = tx - x;
        var dy = ty - y;
        if (Math.abs(dx) < 12 || Math.abs(dy) < 12) return;
        var ratio = Math.abs(dx / dy);
        if (ratio >= 0.35 && ratio <= 2.85) {
          var dist = Math.hypot(dx, dy);
          vx = (dx / dist) * speed;
          vy = (dy / dist) * speed;
        }
      }

      measure();
      x = rand(0, Math.max(0, env.width - w));
      y = rand(0, Math.max(0, env.height - h));

      return {
        resize: function () {
          measure();
        },
        frame: function (dt) {
          var ew = Math.max(1, env.width);
          var eh = Math.max(1, env.height);
          var ctx = env.ctx;
          var img = env.sprite(piece, side);
          if (spriteReady(img)) {
            var fitted = fitSprite(img, box, box);
            w = fitted.w;
            h = fitted.h;
          }

          var maxX = Math.max(0, ew - w);
          var maxY = Math.max(0, eh - h);
          var cornerTol = 6;

          x += vx * dt;
          y += vy * dt;

          var hitX = false;
          var hitY = false;
          if (x <= 0) { x = 0; vx = Math.abs(vx); hitX = true; }
          else if (x >= maxX) { x = maxX; vx = -Math.abs(vx); hitX = true; }

          if (y <= 0) { y = 0; vy = Math.abs(vy); hitY = true; }
          else if (y >= maxY) { y = maxY; vy = -Math.abs(vy); hitY = true; }

          var isCorner = false;
          if (hitX && (y <= cornerTol || y >= maxY - cornerTol)) {
            y = y <= cornerTol ? 0 : maxY;
            vy = y === 0 ? Math.abs(vy) : -Math.abs(vy);
            isCorner = true;
          } else if (hitY && (x <= cornerTol || x >= maxX - cornerTol)) {
            x = x <= cornerTol ? 0 : maxX;
            vx = x === 0 ? Math.abs(vx) : -Math.abs(vx);
            isCorner = true;
          }

          if (isCorner) {
            corners += 1;
            bouncesSinceCorner = 0;
            changeLook();
            spawnBurst(x + w * 0.5, y + h * 0.5);
            playDone();
          } else if (hitX || hitY) {
            bouncesSinceCorner += 1;
            changeLook();
            maybeSteerCorner(Math.max(0, ew - w), Math.max(0, eh - h));
          }

          if (flash > 0) flash = Math.max(0, flash - dt);
          for (var i = sparks.length - 1; i >= 0; i--) {
            var p = sparks[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= Math.pow(0.25, dt);
            p.vy *= Math.pow(0.25, dt);
            p.life -= dt * 1.1;
            if (p.life <= 0) sparks.splice(i, 1);
          }

          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, ew, eh);

          if (flash > 0) {
            ctx.save();
            ctx.globalAlpha = flash * 0.45;
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, ew, eh);
            ctx.restore();
          }

          var cx = x + w * 0.5;
          var cy = y + h * 0.5;
          var rad = Math.max(w, h) * 0.72;
          var grad = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
          grad.addColorStop(0, glow);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save();
          ctx.globalAlpha = 0.42;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (spriteReady(img)) {
            ctx.save();
            ctx.shadowColor = glow;
            ctx.shadowBlur = 22;
            drawPieceSprite(ctx, img, x, y, w, h);
            ctx.restore();
          }

          for (var j = 0; j < sparks.length; j++) {
            var spk = sparks[j];
            ctx.save();
            ctx.globalAlpha = clamp(spk.life, 0, 1);
            ctx.fillStyle = spk.color;
            ctx.beginPath();
            ctx.arc(spk.x, spk.y, spk.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          ctx.save();
          ctx.fillStyle = 'rgba(244, 233, 208, 0.45)';
          ctx.font = '13px "EB Garamond", Georgia, serif';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillText('Corner hits: ' + corners, ew - 14, eh - 10);
          ctx.restore();
        },
        stop: function () {}
      };
    }
  });

  /* 2. Starfield */
  DGSaver.add({
    id: 'starfield',
    name: 'Starfield',
    kind: '2d',
    icon: 'queen-white',
    start: function (canvas, env) {
      var STAR_COUNT = 160;
      var PIECE_COUNT = 12;
      var stars = [];
      var flyers = [];

      function resetStar(s, randomZ) {
        do {
          s.x = rand(-1, 1);
          s.y = rand(-1, 1);
        } while (Math.abs(s.x) < 0.04 && Math.abs(s.y) < 0.04);
        s.z = randomZ ? rand(0.08, 1) : 1;
        s.pz = s.z;
        s.speed = rand(0.28, 0.48);
      }

      function resetFlyer(f, randomZ) {
        do {
          f.x = rand(-0.85, 0.85);
          f.y = rand(-0.85, 0.85);
        } while (Math.abs(f.x) < 0.08 && Math.abs(f.y) < 0.08);
        f.z = randomZ ? rand(0.16, 1) : 1;
        f.speed = rand(0.18, 0.30);
        f.piece = PIECES[Math.floor(Math.random() * PIECES.length)];
        f.side = SIDES[Math.floor(Math.random() * SIDES.length)];
      }

      for (var i = 0; i < STAR_COUNT; i++) {
        var st = {};
        resetStar(st, true);
        stars.push(st);
      }
      for (var j = 0; j < PIECE_COUNT; j++) {
        var fl = {};
        resetFlyer(fl, true);
        flyers.push(fl);
      }

      return {
        resize: function () {},
        frame: function (dt) {
          var ew = Math.max(1, env.width);
          var eh = Math.max(1, env.height);
          var ctx = env.ctx;
          var cx = ew * 0.5;
          var cy = eh * 0.5;
          var focal = Math.max(ew, eh) * 0.55;
          var basePiece = Math.min(ew, eh) * 0.075;

          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, ew, eh);

          ctx.lineCap = 'round';
          for (var i = 0; i < stars.length; i++) {
            var s = stars[i];
            s.pz = s.z;
            s.z -= s.speed * dt;
            if (s.z <= 0.02) {
              resetStar(s, false);
              continue;
            }
            var sx = cx + (s.x / s.z) * focal;
            var sy = cy + (s.y / s.z) * focal;
            if (sx < -20 || sx > ew + 20 || sy < -20 || sy > eh + 20) {
              resetStar(s, false);
              continue;
            }
            var px = cx + (s.x / s.pz) * focal;
            var py = cy + (s.y / s.pz) * focal;
            var alpha = clamp((1 - s.z) * 1.15, 0.08, 1);
            ctx.strokeStyle = 'rgba(244, 233, 208, ' + alpha.toFixed(3) + ')';
            ctx.lineWidth = clamp((1 - s.z) * 2.4, 0.6, 2.6);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(sx, sy);
            ctx.stroke();
          }

          for (var j = 0; j < flyers.length; j++) {
            var f = flyers[j];
            f.z -= f.speed * dt;
            if (f.z <= 0.05) resetFlyer(f, false);
          }

          flyers.sort(function (a, b) { return b.z - a.z; });

          for (var k = 0; k < flyers.length; k++) {
            var fl = flyers[k];
            var fx = cx + (fl.x / fl.z) * focal;
            var fy = cy + (fl.y / fl.z) * focal;
            var size = Math.min(basePiece / fl.z, Math.min(ew, eh) * 0.42);
            if (fx < -size || fx > ew + size || fy < -size || fy > eh + size) {
              resetFlyer(fl, false);
              continue;
            }
            var img = env.sprite(fl.piece, fl.side);
            if (!spriteReady(img)) continue;
            var fitted = fitSprite(img, size, size);
            var fadeIn = clamp((1 - fl.z) / 0.25, 0, 1);
            var fadeOut = fl.z < 0.14 ? clamp((fl.z - 0.05) / 0.09, 0, 1) : 1;
            ctx.save();
            ctx.globalAlpha = fadeIn * fadeOut;
            drawPieceSprite(ctx, img, fx - fitted.w * 0.5, fy - fitted.h * 0.5, fitted.w, fitted.h);
            ctx.restore();
          }
        },
        stop: function () {}
      };
    }
  });

  /* 3. Mystify */
  DGSaver.add({
    id: 'mystify',
    name: 'Mystify',
    kind: '2d',
    icon: 'bishop-white',
    start: function (canvas, env) {
      var POLY_COUNT = 3;
      var VERT_COUNT = 4;
      var TRAIL_MAX = 12;
      var TRAIL_INTERVAL = 0.045;
      var polys = [];
      var pieceBox = 32;

      function updatePieceBox() {
        pieceBox = Math.max(22, Math.min(Math.min(env.width, env.height) * 0.06, 44));
      }

      function makePoly(index) {
        var ew = Math.max(100, env.width);
        var eh = Math.max(100, env.height);
        var pad = pieceBox * 0.6;
        var minDim = Math.min(ew, eh);
        var verts = [];
        for (var i = 0; i < VERT_COUNT; i++) {
          var angle = rand(0, Math.PI * 2);
          var sp = rand(minDim * 0.22, minDim * 0.42);
          verts.push({
            x: rand(pad, Math.max(pad + 1, ew - pad)),
            y: rand(pad, Math.max(pad + 1, eh - pad)),
            vx: Math.cos(angle) * sp,
            vy: Math.sin(angle) * sp,
            piece: PIECES[(index * VERT_COUNT + i) % PIECES.length],
            side: (index + i) % 2 === 0 ? 'white' : 'black'
          });
        }
        return {
          verts: verts,
          trail: [],
          hue: (index * 115) % 360,
          hueSpeed: rand(14, 24),
          timer: 0
        };
      }

      updatePieceBox();
      for (var p = 0; p < POLY_COUNT; p++) {
        polys.push(makePoly(p));
      }

      return {
        resize: function () {
          updatePieceBox();
          var ew = Math.max(1, env.width);
          var eh = Math.max(1, env.height);
          var pad = pieceBox * 0.6;
          for (var i = 0; i < polys.length; i++) {
            var verts = polys[i].verts;
            for (var j = 0; j < verts.length; j++) {
              verts[j].x = clamp(verts[j].x, pad, Math.max(pad, ew - pad));
              verts[j].y = clamp(verts[j].y, pad, Math.max(pad, eh - pad));
            }
          }
        },
        frame: function (dt) {
          var ew = Math.max(1, env.width);
          var eh = Math.max(1, env.height);
          var ctx = env.ctx;
          var pad = pieceBox * 0.6;
          var maxX = Math.max(pad, ew - pad);
          var maxY = Math.max(pad, eh - pad);

          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, ew, eh);

          for (var i = 0; i < polys.length; i++) {
            var poly = polys[i];
            poly.hue = (poly.hue + poly.hueSpeed * dt) % 360;
            poly.timer += dt;

            if (poly.timer >= TRAIL_INTERVAL) {
              poly.timer = 0;
              var snap = [];
              for (var s = 0; s < poly.verts.length; s++) {
                snap.push({ x: poly.verts[s].x, y: poly.verts[s].y });
              }
              poly.trail.push(snap);
              if (poly.trail.length > TRAIL_MAX) poly.trail.shift();
            }

            for (var v = 0; v < poly.verts.length; v++) {
              var pt = poly.verts[v];
              pt.x += pt.vx * dt;
              pt.y += pt.vy * dt;
              if (pt.x <= pad) { pt.x = pad; pt.vx = Math.abs(pt.vx); }
              else if (pt.x >= maxX) { pt.x = maxX; pt.vx = -Math.abs(pt.vx); }
              if (pt.y <= pad) { pt.y = pad; pt.vy = Math.abs(pt.vy); }
              else if (pt.y >= maxY) { pt.y = maxY; pt.vy = -Math.abs(pt.vy); }
            }

            ctx.lineWidth = 1.75;
            for (var t = 0; t < poly.trail.length; t++) {
              var tr = poly.trail[t];
              var alpha = ((t + 1) / (poly.trail.length + 1)) * 0.55;
              ctx.strokeStyle = 'hsla(' + Math.round(poly.hue) + ', 85%, 62%, ' + alpha.toFixed(3) + ')';
              ctx.beginPath();
              ctx.moveTo(tr[0].x, tr[0].y);
              for (var k = 1; k < tr.length; k++) ctx.lineTo(tr[k].x, tr[k].y);
              ctx.closePath();
              ctx.stroke();
            }

            ctx.strokeStyle = 'hsla(' + Math.round(poly.hue) + ', 90%, 68%, 0.95)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(poly.verts[0].x, poly.verts[0].y);
            for (var m = 1; m < poly.verts.length; m++) ctx.lineTo(poly.verts[m].x, poly.verts[m].y);
            ctx.closePath();
            ctx.stroke();
          }

          for (var a = 0; a < polys.length; a++) {
            var pv = polys[a].verts;
            for (var b = 0; b < pv.length; b++) {
              var vert = pv[b];
              var img = env.sprite(vert.piece, vert.side);
              if (!spriteReady(img)) continue;
              var fitted = fitSprite(img, pieceBox, pieceBox);
              drawPieceSprite(ctx, img, vert.x - fitted.w * 0.5, vert.y - fitted.h * 0.5, fitted.w, fitted.h);
            }
          }
        },
        stop: function () {}
      };
    }
  });

  /* 4. Marquee */
  DGSaver.add({
    id: 'marquee',
    name: 'Marquee',
    kind: '2d',
    icon: 'knight-black',
    start: function (canvas, env) {
      var LABEL = "Doctor's Gambit";
      var scrollX = env.width + 40;
      var hopPhase = 0;
      var hopProgress = 0;
      var hopDir = 1;

      return {
        resize: function () {
          scrollX = clamp(scrollX, -env.width * 2, env.width + 80);
        },
        frame: function (dt, time) {
          var ew = Math.max(1, env.width);
          var eh = Math.max(1, env.height);
          var ctx = env.ctx;
          var fontSize = Math.round(clamp(Math.min(ew * 0.13, eh * 0.22), 34, 124));
          var speed = Math.max(70, ew * 0.14);

          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, ew, eh);

          ctx.font = '700 ' + fontSize + 'px "UnifrakturCook", "IM FELL English", Georgia, serif';
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';

          var measured = ctx.measureText ? ctx.measureText(LABEL).width : 0;
          var textW = measured > 10 ? measured : LABEL.length * fontSize * 0.54;

          scrollX -= speed * dt;
          if (scrollX + textW < -60) {
            scrollX = ew + 60;
          }

          var baseY = eh * 0.56 + Math.sin(time * 1.4) * Math.min(24, eh * 0.05);
          var depth = Math.max(6, Math.round(fontSize * 0.12));

          for (var d = depth; d >= 1; d--) {
            var ratio = d / depth;
            var r = Math.round(184 - ratio * 130);
            var g = Math.round(115 - ratio * 85);
            var b = Math.round(35 - ratio * 22);
            ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
            ctx.fillText(LABEL, scrollX + d * 1.5, baseY + d * 1.5);
          }

          ctx.lineWidth = Math.max(2, fontSize * 0.04);
          ctx.strokeStyle = '#2b1a12';
          ctx.strokeText(LABEL, scrollX, baseY);
          ctx.fillStyle = '#e6c27a';
          ctx.fillText(LABEL, scrollX, baseY);

          hopPhase += dt * 1.9;
          hopProgress += hopDir * dt * 0.22;
          if (hopProgress >= 0.94) {
            hopProgress = 0.94;
            hopDir = -1;
          } else if (hopProgress <= 0.06) {
            hopProgress = 0.06;
            hopDir = 1;
          }

          var knightImg = env.sprite('knight', 'white');
          if (spriteReady(knightImg)) {
            var knightBox = Math.max(36, Math.min(fontSize * 0.95, eh * 0.24));
            var fitted = fitSprite(knightImg, knightBox, knightBox);
            var frac = hopPhase - Math.floor(hopPhase);
            var hopArc = 4 * frac * (1 - frac) * (fontSize * 0.58);
            var kx = scrollX + hopProgress * textW - fitted.w * 0.5;
            var textTop = baseY - fontSize * 0.44;
            var ky = Math.max(4, textTop - fitted.h - hopArc);

            ctx.save();
            ctx.translate(kx + fitted.w * 0.5, ky + fitted.h * 0.5);
            if (hopDir < 0) ctx.scale(-1, 1);
            drawPieceSprite(ctx, knightImg, -fitted.w * 0.5, -fitted.h * 0.5, fitted.w, fitted.h);
            ctx.restore();
          }
        },
        stop: function () {}
      };
    }
  });

  /* 5. Piece slideshow */
  DGSaver.add({
    id: 'slideshow',
    name: 'Piece slideshow',
    kind: '2d',
    icon: 'king-white',
    start: function (canvas, env) {
      var SLIDE_TIME = 5.5;
      var FADE_TIME = 1.2;
      var slides = [];
      for (var i = 0; i < PIECES.length; i++) {
        slides.push({ piece: PIECES[i], side: i % 2 === 0 ? 'white' : 'black' });
      }
      for (var j = 0; j < PIECES.length; j++) {
        slides.push({ piece: PIECES[j], side: j % 2 === 0 ? 'black' : 'white' });
      }

      var index = 0;
      var elapsed = 0;

      function drawSlide(ctx, slide, progress, alpha, ew, eh) {
        if (alpha <= 0.005) return;
        var img = env.sprite(slide.piece, slide.side);
        var maxH = Math.min(ew * 0.72, eh * 0.58);
        var maxW = Math.min(ew * 0.76, maxH);
        var zoom = 0.92 + progress * 0.16;
        var cx = ew * 0.5;
        var cy = eh * 0.46;

        ctx.save();
        ctx.globalAlpha = alpha;

        var glowRad = maxH * 0.65 * zoom;
        var grad = ctx.createRadialGradient(cx, cy, glowRad * 0.08, cx, cy, glowRad);
        grad.addColorStop(0, slide.side === 'white' ? 'rgba(230, 194, 122, 0.32)' : 'rgba(138, 107, 194, 0.35)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, glowRad, 0, Math.PI * 2);
        ctx.fill();

        if (spriteReady(img)) {
          var fitted = fitSprite(img, maxW * zoom, maxH * zoom);
          drawPieceSprite(ctx, img, cx - fitted.w * 0.5, cy - fitted.h * 0.5, fitted.w, fitted.h);
        }

        var label = (slide.side === 'white' ? 'White ' : 'Black ') + PIECE_NAMES[slide.piece];
        var fontSize = Math.round(clamp(Math.min(ew * 0.07, eh * 0.065), 20, 42));
        ctx.fillStyle = '#e6c27a';
        ctx.font = fontSize + 'px "IM FELL English", "EB Garamond", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(label, cx, Math.min(eh - fontSize - 16, cy + maxH * 0.56));
        ctx.restore();
      }

      return {
        resize: function () {},
        frame: function (dt) {
          var ew = Math.max(1, env.width);
          var eh = Math.max(1, env.height);
          var ctx = env.ctx;

          elapsed += dt;
          while (elapsed >= SLIDE_TIME) {
            elapsed -= SLIDE_TIME;
            index = (index + 1) % slides.length;
          }

          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, ew, eh);

          var prevIndex = (index - 1 + slides.length) % slides.length;
          if (elapsed < FADE_TIME) {
            var t = elapsed / FADE_TIME;
            drawSlide(ctx, slides[prevIndex], 1, 1 - t, ew, eh);
            drawSlide(ctx, slides[index], elapsed / SLIDE_TIME, t, ew, eh);
          } else {
            drawSlide(ctx, slides[index], elapsed / SLIDE_TIME, 1, ew, eh);
          }
        },
        stop: function () {}
      };
    }
  });
})();
