// Three more 2D screensavers in the style of old favourites: bubbles, falling code and fireworks.
(function () {
  'use strict';
  var PIECES = ['king', 'queen', 'bishop', 'knight', 'rook', 'pawn'];
  var GOLD = ['#e6c27a', '#7ad7f0', '#f07aa8', '#8cf09a', '#c792ea', '#ff9f68'];
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function ready(img) { return img && img.complete && img.naturalWidth > 0; }
  // The renders carry a long shadow on the right, so the piece itself sits left of the image middle.
  // Where the piece body is centred, as a share of the image width (measured from the images).
  var BODY = { 'pawn-white': 0.34, 'pawn-black': 0.34, 'knight-white': 0.284, 'knight-black': 0.31, 'bishop-white': 0.26, 'bishop-black': 0.26,
    'rook-white': 0.276, 'rook-black': 0.276, 'queen-white': 0.238, 'queen-black': 0.238, 'king-white': 0.246, 'king-black': 0.246 };
  function draw(ctx, img, cx, cy, size, alpha, body) {
    if (!ready(img)) return;
    var s = size / Math.max(img.naturalWidth, img.naturalHeight);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.drawImage(img, cx - img.naturalWidth * s * (body || 0.5), cy - img.naturalHeight * s / 2, img.naturalWidth * s, img.naturalHeight * s);
    ctx.globalAlpha = 1;
  }

  /* Bubbles: pieces float up inside soap bubbles. */
  DGSaver.add({
    id: 'bubbles', name: 'Bubbles', kind: '2d', icon: 'bishop-white',
    start: function (canvas, env) {
      var bubbles = [], scale = 1;
      function make(low) {
        var r = rand(32, 92) * scale;
        return { x: rand(r, env.width - r), y: low ? env.height + r + rand(0, 200) : rand(-r, env.height + r), r: r, vy: rand(24, 70) * scale,
          phase: rand(0, 6.28), piece: pick(PIECES), side: Math.random() < 0.5 ? 'white' : 'black' };
      }
      function setup() {
        scale = Math.max(0.5, Math.min(env.width, env.height) / 700);
        var n = Math.round(Math.max(10, Math.min(28, env.width * env.height / 55000)));
        bubbles = [];
        for (var i = 0; i < n; i++) bubbles.push(make(false));
      }
      setup();
      return {
        resize: setup,
        frame: function (dt, time) {
          var ctx = env.ctx, g = ctx.createLinearGradient(0, 0, 0, env.height);
          g.addColorStop(0, '#1d1240'); g.addColorStop(1, '#0b3a4a');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, env.width, env.height);
          bubbles.forEach(function (b, i) {
            b.y -= b.vy * dt;
            b.x += Math.sin(time * 0.8 + b.phase) * 18 * scale * dt;
            if (b.y < -b.r * 1.2) bubbles[i] = b = make(true);
            draw(ctx, env.sprite(b.piece, b.side), b.x, b.y, b.r * 1.15, 0.95, BODY[b.piece + '-' + b.side]);
            var shell = ctx.createRadialGradient(b.x, b.y, b.r * 0.6, b.x, b.y, b.r);
            shell.addColorStop(0, 'rgba(160,220,255,0.02)');
            shell.addColorStop(1, 'rgba(160,220,255,0.38)');
            ctx.fillStyle = shell;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.2832); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.78, 3.6, 4.4); ctx.stroke();
          });
        },
        stop: function () {}
      };
    }
  });

  /* Chess rain: columns of moves fall like the old falling-code screen. */
  DGSaver.add({
    id: 'rain', name: 'Chess rain', kind: '2d', icon: 'knight-black',
    start: function (canvas, env) {
      var CHARS = 'KQRBNabcdefgh12345678x+#=O-', size = 20, cols = [];
      function setup() {
        size = Math.max(14, Math.round(Math.min(env.width, env.height) / 38));
        cols = [];
        for (var i = 0; i < Math.floor(env.width / size); i++) cols.push({ row: Math.floor(rand(-30, 0)), rate: rand(8, 22), acc: 0 });
        env.ctx.fillStyle = '#0b0618';
        env.ctx.fillRect(0, 0, env.width, env.height);
      }
      setup();
      return {
        resize: setup,
        frame: function (dt) {
          var ctx = env.ctx;
          ctx.fillStyle = 'rgba(11,6,24,' + Math.min(0.5, dt * 2.2).toFixed(3) + ')';
          ctx.fillRect(0, 0, env.width, env.height);
          ctx.font = '700 ' + size + 'px "Courier New", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          cols.forEach(function (col, i) {
            col.acc += col.rate * dt;
            while (col.acc >= 1) {
              col.acc -= 1;
              col.row++;
              var x = i * size + size / 2, y = col.row * size, ch = CHARS.charAt(Math.floor(Math.random() * CHARS.length));
              if (y >= 0 && y < env.height) {
                ctx.fillStyle = '#e6c27a';
                ctx.fillText(ch, x, y - size);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(ch, x, y);
              }
              if (y > env.height && Math.random() < 0.06) { col.row = Math.floor(rand(-25, 0)); col.rate = rand(8, 22); }
            }
          });
        },
        stop: function () {}
      };
    }
  });

  /* Fireworks: a pawn rocket climbs, then bursts into sparks and a ghost of a piece. */
  DGSaver.add({
    id: 'fireworks', name: 'Fireworks', kind: '2d', icon: 'pawn-white',
    start: function (canvas, env) {
      var rockets = [], sparks = [], ghosts = [], wait = 0.3, scale = 1;
      function setup() {
        scale = Math.max(0.5, Math.min(env.width, env.height) / 700);
        env.ctx.fillStyle = '#05030d';
        env.ctx.fillRect(0, 0, env.width, env.height);
      }
      setup();
      function burst(x, y) {
        var colour = pick(GOLD), other = pick(GOLD), n = Math.round(70 * Math.max(0.8, scale));
        for (var i = 0; i < n; i++) {
          var a = Math.random() * 6.2832, sp = rand(60, 260) * scale;
          sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.9, 1.7), age: 0, colour: i % 3 ? colour : other });
        }
        ghosts.push({ x: x, y: y, piece: pick(PIECES), side: Math.random() < 0.5 ? 'white' : 'black', age: 0, size: 150 * scale });
      }
      return {
        resize: setup,
        frame: function (dt) {
          var ctx = env.ctx;
          ctx.fillStyle = 'rgba(5,3,13,' + Math.min(0.6, dt * 3).toFixed(3) + ')';
          ctx.fillRect(0, 0, env.width, env.height);
          wait -= dt;
          if (wait <= 0) {
            wait = rand(0.5, 1.4);
            rockets.push({ x: rand(env.width * 0.12, env.width * 0.88), y: env.height + 20, vy: -rand(380, 560) * scale,
              top: rand(env.height * 0.12, env.height * 0.45) });
          }
          rockets = rockets.filter(function (r) {
            r.y += r.vy * dt;
            if (r.y <= r.top) { burst(r.x, r.y); return false; }
            draw(ctx, env.sprite('pawn', 'white'), r.x, r.y, 30 * scale + 8, 1);
            ctx.fillStyle = 'rgba(255,200,120,0.8)';
            ctx.fillRect(r.x - 1.5, r.y + 14 * scale, 3, 26 * scale);
            return true;
          });
          ghosts = ghosts.filter(function (gh) {
            gh.age += dt;
            if (gh.age > 1.4) return false;
            draw(ctx, env.sprite(gh.piece, gh.side), gh.x, gh.y, gh.size, 0.4 * (1 - gh.age / 1.4));
            return true;
          });
          sparks = sparks.filter(function (s) {
            s.age += dt;
            if (s.age > s.life) return false;
            s.vy += 140 * scale * dt;
            s.x += s.vx * dt; s.y += s.vy * dt;
            ctx.globalAlpha = 1 - s.age / s.life;
            ctx.fillStyle = s.colour;
            ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
            ctx.globalAlpha = 1;
            return true;
          });
        },
        stop: function () {}
      };
    }
  });
})();
