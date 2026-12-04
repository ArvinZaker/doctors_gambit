// The one screensaver player. Each screensaver registers itself with DGSaver.add and only draws.
//   DGSaver.add({ id, name, kind: '2d' or 'webgl', icon: 'knight-white', start: function (canvas, env) {
//     return { frame: function (dt, time) {}, resize: function () {}, stop: function () {} }; } });
// env.width and env.height are CSS pixels, env.ratio is the device pixel ratio. The canvas is already
// width * ratio by height * ratio. For '2d', env.ctx is scaled so that you draw in CSS pixels.
// For 'webgl', env.gl is the context; set the viewport from canvas.width and canvas.height.
// env.sprite('knight', 'white') is a loaded-or-loading Image of that 3D render (check .complete && .naturalWidth).
// dt and time are in seconds. resize() is called after env and the canvas have the new size.
(function () {
  'use strict';
  var sprites = {};

  function sprite(piece, side) {
    var key = piece + '-' + side;
    if (!sprites[key]) { sprites[key] = new Image(); sprites[key].src = 'assets/pieces3d/' + key + '.webp'; }
    return sprites[key];
  }

  function open(saver) {
    var back = document.activeElement;
    var box = document.createElement('div');
    box.className = 'saver-screen';
    box.tabIndex = -1;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', saver.name + ' screensaver. Tap or press a key to close.');
    var canvas = box.appendChild(document.createElement('canvas'));
    document.body.appendChild(box);
    document.documentElement.classList.add('has-saver');
    var env = { sprite: sprite }, running, request, before = null, time = 0, full = false;

    function size() {
      env.width = box.clientWidth;
      env.height = box.clientHeight;
      env.ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(env.width * env.ratio);
      canvas.height = Math.round(env.height * env.ratio);
      if (env.ctx) env.ctx.setTransform(env.ratio, 0, 0, env.ratio, 0, 0);
    }

    function resize() { size(); if (running && running.resize) running.resize(); }

    function tick(now) {
      var dt = before === null ? 0 : Math.min((now - before) / 1000, 0.05);
      before = now;
      time += dt;
      running.frame(dt, time);
      request = requestAnimationFrame(tick);
    }

    function close() {
      cancelAnimationFrame(request);
      if (running && running.stop) running.stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('fullscreenchange', change);
      if (document.fullscreenElement) document.exitFullscreen();
      if (env.gl) { var lose = env.gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
      box.remove();
      document.documentElement.classList.remove('has-saver');
      if (back) back.focus();
    }

    function key(event) { event.preventDefault(); close(); }
    function change() { if (document.fullscreenElement) full = true; else if (full) close(); }

    size();
    if (saver.kind === 'webgl') env.gl = canvas.getContext('webgl');
    else env.ctx = canvas.getContext('2d');
    if (!env.gl && !env.ctx) {
      var sorry = box.appendChild(document.createElement('p'));
      sorry.textContent = 'This device cannot draw 3D graphics.';
    } else {
      if (env.ctx) env.ctx.setTransform(env.ratio, 0, 0, env.ratio, 0, 0);
      running = saver.start(canvas, env);
      request = requestAnimationFrame(tick);
    }
    window.addEventListener('resize', resize);
    document.addEventListener('keydown', key, true);
    document.addEventListener('fullscreenchange', change);
    box.addEventListener('click', close);
    if (box.requestFullscreen) box.requestFullscreen().catch(function () { /* the page-sized view stays */ });
    box.focus();
  }

  window.DGSaver = {
    all: [],
    add: function (saver) {
      this.all.push(saver);
      var list = document.querySelector('.saver-list');
      if (!list) return;
      var b = list.appendChild(document.createElement('button'));
      b.type = 'button';
      b.className = 'saver-tile';
      b.setAttribute('data-saver', saver.id);
      var img = b.appendChild(document.createElement('img'));
      img.src = 'assets/pieces3d/' + saver.icon + '.webp';
      img.alt = '';
      b.appendChild(document.createElement('span')).textContent = saver.name;
      b.addEventListener('click', function (event) { event.stopPropagation(); open(saver); });
    }
  };
})();
