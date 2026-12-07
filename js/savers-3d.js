(function () {
  'use strict';
  var names = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
  var ivory = [1, 0.86, 0.66], dark = [0.22, 0.19, 0.25], white = [1, 1, 1];
  var black = [0, 0, 0], stone = [0.09, 0.065, 0.08], tau = 2 * Math.PI;
  var vertex = [
    'attribute vec3 point, normal, color;',
    'uniform mat4 model, view;',
    'uniform vec4 lens;',
    'varying mediump vec3 pos, norm, pigment;',
    'void main() {',
    '  vec4 p = model * vec4(point, 1.0);',
    '  pos = p.xyz;',
    '  norm = (model * vec4(normal, 0.0)).xyz;',
    '  pigment = color;',
    '  vec4 v = view * p;',
    '  gl_Position = vec4(v.xy * lens.xy, v.z * lens.z + lens.w, -v.z);',
    '}'
  ].join('\n');
  var fragment = [
    'precision mediump float;',
    'uniform vec3 eye, tint, sky;',
    'uniform float masonry, fog;',
    'varying mediump vec3 pos, norm, pigment;',
    'void main() {',
    '  vec3 n = normalize(norm);',
    '  vec3 toEye = eye - pos;',
    '  vec3 v = normalize(toEye);',
    '  n *= dot(n, v) < 0.0 ? -1.0 : 1.0;',
    '  vec3 base = pigment * tint;',
    '  float gloss = 0.72;',
    '  if (masonry > 0.5) {',
    '    gloss = 0.09;',
    '    if (abs(n.y) > 0.5) {',
    '      float check = mod(floor(pos.x * 2.0) + floor(pos.z * 2.0), 2.0);',
    '      base = mix(vec3(0.15, 0.12, 0.17), vec3(0.72, 0.63, 0.51), check);',
    '      if (pos.y > 1.0) base = vec3(0.14, 0.10, 0.13);',
    '    } else {',
    '      float row = pos.y * 5.0;',
    '      float along = abs(n.x) > 0.5 ? pos.z : pos.x;',
    '      vec2 brick = vec2(along * 2.3 + 0.5 * mod(floor(row), 2.0), row);',
    '      vec2 edge = min(fract(brick), 1.0 - fract(brick));',
    '      float mortar = smoothstep(0.018, 0.05, min(edge.x, edge.y));',
    '      float shade = fract(dot(floor(brick), vec2(0.317, 0.731)));',
    '      base = mix(vec3(0.18, 0.13, 0.16), vec3(0.58, 0.27, 0.19) * (0.8 + 0.3 * shade), mortar);',
    '    }',
    '  }',
    '  vec3 light = vec3(-0.43, 0.81, 0.40);',
    '  float diffuse = max(0.0, dot(n, light));',
    '  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);',
    '  float shine = pow(max(0.0, dot(reflect(-light, n), v)), 24.0);',
    '  vec3 lit = base * (0.29 + 0.65 * diffuse) + gloss * (0.18 * rim * vec3(0.62, 0.76, 1.0) + 0.68 * shine);',
    '  gl_FragColor = vec4(mix(lit, sky, smoothstep(0.0, 1.0, length(toEye) * fog)), 1.0);',
    '}'
  ].join('\n');

  function unit(x, y, z) {
    var length = Math.sqrt(x * x + y * y + z * z) || 1;
    return [x / length, y / length, z / length];
  }

  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  // Each vertex carries world or model coordinates, a normal and a material color.
  function put(out, x, y, z, nx, ny, nz, color) {
    out.push(x, y, z, nx, ny, nz, color[0], color[1], color[2]);
  }

  function pieceData(points) {
    var out = [], i, ax, ay, az, bx, by, bz, n, j;
    for (i = 0; i < points.length; i += 9) {
      ax = points[i + 3] - points[i]; ay = points[i + 4] - points[i + 1]; az = points[i + 5] - points[i + 2];
      bx = points[i + 6] - points[i]; by = points[i + 7] - points[i + 1]; bz = points[i + 8] - points[i + 2];
      n = unit(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
      if (!dot(n, n)) continue;
      for (j = i; j < i + 9; j += 3) put(out, points[j], points[j + 1], points[j + 2], n[0], n[1], n[2], white);
    }
    return new Float32Array(out);
  }

  function renderer(canvas, gl, sky, haze) {
    var model = new Float32Array(16), view = new Float32Array(16), lens = new Float32Array(4);
    var program = gl.createProgram(), uniforms = {}, attrs, bound, aspect, stopped = false;
    function shader(type, source) {
      var object = gl.createShader(type);
      gl.shaderSource(object, source);
      gl.compileShader(object);
      if (!gl.getShaderParameter(object, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(object));
      gl.attachShader(program, object);
    }
    shader(gl.VERTEX_SHADER, vertex);
    shader(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    ['model', 'view', 'lens', 'eye', 'tint', 'sky', 'masonry', 'fog'].forEach(function (name) {
      uniforms[name] = gl.getUniformLocation(program, name);
    });
    attrs = ['point', 'normal', 'color'].map(function (name) {
      var location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      return location;
    });
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(sky[0], sky[1], sky[2], 1);
    gl.uniform3fv(uniforms.sky, sky);
    gl.uniform1f(uniforms.fog, haze);
    model[15] = view[15] = 1;

    function resize() {
      aspect = Math.max(1, canvas.width) / Math.max(1, canvas.height);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function bind(mesh) {
      if (mesh === bound) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      for (var i = 0; i < attrs.length; i++) gl.vertexAttribPointer(attrs[i], 3, gl.FLOAT, false, 36, i * 12);
      bound = mesh;
    }

    function mesh(data) {
      var result = { buffer: gl.createBuffer(), count: typeof data === 'number' ? 0 : data.length / 9 };
      bind(result);
      gl.bufferData(gl.ARRAY_BUFFER, data, typeof data === 'number' ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      return result;
    }

    function append(target, data) {
      bind(target);
      gl.bufferSubData(gl.ARRAY_BUFFER, target.count * 36, data);
      target.count += data.length / 9;
    }

    // Camera basis and perspective, with a fixed field of view along the shorter axis.
    function begin(x, y, z, dx, dy, dz, focal) {
      var back = unit(-dx, -dy, -dz), right = unit(back[2], 0, -back[0]);
      var up = [back[1] * right[2], back[2] * right[0] - back[0] * right[2], -back[1] * right[0]];
      var eye = [x, y, z];
      view[0] = right[0]; view[4] = right[1]; view[8] = right[2]; view[12] = -dot(right, eye);
      view[1] = up[0]; view[5] = up[1]; view[9] = up[2]; view[13] = -dot(up, eye);
      view[2] = back[0]; view[6] = back[1]; view[10] = back[2]; view[14] = -dot(back, eye);
      lens[0] = focal / Math.max(1, aspect); lens[1] = focal * Math.min(1, aspect);
      lens[2] = -60.05 / 59.95; lens[3] = -6 / 59.95;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(uniforms.view, false, view);
      gl.uniform4fv(uniforms.lens, lens);
      gl.uniform3fv(uniforms.eye, eye);
    }

    function draw(shape, x, y, z, size, yaw, pitch, center, color, patterned) {
      if (!shape.count) return;
      var c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch);
      model[0] = size * c; model[1] = 0; model[2] = -size * s;
      model[4] = size * s * b; model[5] = size * a; model[6] = size * c * b;
      model[8] = size * s * a; model[9] = -size * b; model[10] = size * c * a;
      model[12] = x - center * model[4]; model[13] = y - center * model[5]; model[14] = z - center * model[6];
      bind(shape);
      gl.uniformMatrix4fv(uniforms.model, false, model);
      gl.uniform3fv(uniforms.tint, color);
      gl.uniform1f(uniforms.masonry, patterned || 0);
      gl.drawArrays(gl.TRIANGLES, 0, shape.count);
    }

    resize();
    return {
      mesh: mesh, append: append, begin: begin, draw: draw,
      pieces: function (data) { return data.map(mesh); },
      scene: function (shape, patterned) { draw(shape, 0, 0, 0, 1, 0, 0, 0, white, patterned); },
      player: function (frame) {
        return {
          frame: function (dt, time) { if (!stopped && !gl.isContextLost()) frame(dt, time); },
          resize: function () { if (!stopped) resize(); },
          stop: function () { stopped = true; }
        };
      }
    };
  }

  function pieces() {
    return names.map(function (name) { return pieceData(window.DGMesh[name]); });
  }

  // Each flying piece is a capsule along its own axis, so heads, bases and sides are what touch.
  function capsule(data) {
    var height = 0, radius = 0;
    for (var i = 0; i < data.length; i += 9) {
      height = Math.max(height, data[i + 1]);
      radius = Math.max(radius, Math.hypot(data[i], data[i + 2]));
    }
    radius = Math.min(radius * 0.8, height / 2);
    return { middle: height / 2, radius: radius, half: height / 2 - radius };
  }

  // Closest points of two segments, each given as centre, unit direction and half length.
  function closest(p, u, a, q, v, b) {
    var w = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    var uv = dot(u, v), uw = dot(u, w), vw = dot(v, w), free = 1 - uv * uv;
    var s = free > 1e-6 ? Math.max(-a, Math.min(a, (uv * vw - uw) / free)) : 0;
    var t = Math.max(-b, Math.min(b, vw + uv * s));
    s = Math.max(-a, Math.min(a, uv * t - uw));
    return [[p[0] + u[0] * s, p[1] + u[1] * s, p[2] + u[2] * s], [q[0] + v[0] * t, q[1] + v[1] * t, q[2] + v[2] * t]];
  }

  var deep = 2.1, cruise = 1.5;

  function flying(canvas, env) {
    var art = renderer(canvas, env.gl, black, 0), data = pieces(), models = art.pieces(data);
    var shapes = data.map(capsule), fleet = [];

    // Half width and half height of the view at depth z, matching the camera below.
    function view(z) {
      var aspect = Math.max(1, canvas.width) / Math.max(1, canvas.height);
      return [(11 - z) / 1.9 * Math.max(1, aspect), (11 - z) / 1.9 / Math.min(1, aspect)];
    }
    function between(limit) { return (Math.random() * 2 - 1) * limit; }
    function spinRate() { return (0.5 + Math.random() * 0.8) * (Math.random() < 0.5 ? -1 : 1); }

    for (var i = 0; i < 12; i++) {
      var size = 1.55 + Math.random() * 0.40, shape = shapes[i % 6], z = between(deep), room = view(z);
      var p = {
        type: i % 6, color: i < 6 ? ivory : dark, size: size, middle: shape.middle,
        radius: shape.radius * size, half: shape.half * size,
        yaw: Math.random() * tau, pitch: Math.random() * tau, turn: spinRate(), roll: spinRate()
      };
      // Start in the free spot farthest from the others.
      for (var attempt = 0, best = -1; attempt < 30; attempt++) {
        var at = [between(room[0] * 0.8), between(room[1] * 0.8), z], nearest = 1e9;
        fleet.forEach(function (o) { nearest = Math.min(nearest, Math.hypot(at[0] - o.pos[0], at[1] - o.pos[1], at[2] - o.pos[2])); });
        if (nearest > best) { best = nearest; p.pos = at; }
      }
      var way = unit(between(1), between(1), between(0.5));
      p.vel = [way[0] * cruise, way[1] * cruise, way[2] * cruise];
      fleet.push(p);
    }

    function axis(p) {
      var b = Math.sin(p.pitch);
      return [Math.sin(p.yaw) * b, Math.cos(p.pitch), Math.cos(p.yaw) * b];
    }

    function meet(p, q) {
      var points = closest(p.pos, axis(p), p.half, q.pos, axis(q), q.half), a = points[0], b = points[1];
      var gap = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), overlap = p.radius + q.radius - gap;
      if (overlap <= 0) return;
      var n = gap > 1e-6 ? [(b[0] - a[0]) / gap, (b[1] - a[1]) / gap, (b[2] - a[2]) / gap] : [1, 0, 0];
      var closing = 0, k;
      for (k = 0; k < 3; k++) closing += (p.vel[k] - q.vel[k]) * n[k];
      for (k = 0; k < 3; k++) {
        p.pos[k] -= n[k] * overlap / 2;
        q.pos[k] += n[k] * overlap / 2;
        if (closing > 0) { p.vel[k] -= n[k] * closing; q.vel[k] += n[k] * closing; }
      }
      if (closing > 0.2) {
        // A knock changes how both pieces tumble.
        p.turn = spinRate(); p.roll = spinRate();
        q.turn = spinRate(); q.roll = spinRate();
      }
    }

    function wall(p, k, limit) {
      var reach = Math.abs(axis(p)[k]) * p.half + p.radius, room = Math.max(0, limit - reach);
      if (p.pos[k] > room) { p.pos[k] = room; p.vel[k] = -Math.abs(p.vel[k]); }
      else if (p.pos[k] < -room) { p.pos[k] = -room; p.vel[k] = Math.abs(p.vel[k]); }
    }

    return art.player(function (dt) {
      var i, j, k, p;
      for (i = 0; i < fleet.length; i++) {
        p = fleet[i];
        for (k = 0; k < 3; k++) p.pos[k] += p.vel[k] * dt;
        p.yaw += p.turn * dt;
        p.pitch += p.roll * dt;
      }
      for (i = 0; i < fleet.length; i++) {
        for (j = i + 1; j < fleet.length; j++) meet(fleet[i], fleet[j]);
      }
      art.begin(0, 0, 11, 0, 0, -1, 1.9);
      for (i = 0; i < fleet.length; i++) {
        p = fleet[i];
        wall(p, 2, deep + p.half + p.radius);
        var room = view(p.pos[2]);
        wall(p, 0, room[0]);
        wall(p, 1, room[1]);
        // Drift back to the cruising speed after hard or soft knocks.
        var speed = Math.hypot(p.vel[0], p.vel[1], p.vel[2]) || 1;
        var ease = 1 + (cruise / speed - 1) * Math.min(1, dt);
        for (k = 0; k < 3; k++) p.vel[k] *= ease;
        art.draw(models[p.type], p.pos[0], p.pos[1], p.pos[2], p.size, p.yaw, p.pitch, p.middle, p.color);
      }
    });
  }

  var pipeColors = [[0.13, 0.76, 0.58], [0.96, 0.31, 0.21], [0.34, 0.49, 0.99], [0.98, 0.73, 0.17]];
  var sides = 10, bands = 6, radius = 0.115;
  var ring = [], ball = [];
  for (var side = 0; side <= sides; side++) ring.push([Math.cos(side * tau / sides), Math.sin(side * tau / sides)]);
  for (var band = 0; band <= bands; band++) ball.push([Math.sin(band * Math.PI / bands), Math.cos(band * Math.PI / bands)]);

  function tube(out, a, b, color) {
    var axis = a[0] !== b[0] ? 0 : a[1] !== b[1] ? 1 : 2;
    function edge(p, i) {
      var u = ring[i][0], v = ring[i][1];
      var nx = axis === 0 ? 0 : u, ny = axis === 0 ? u : axis === 1 ? 0 : v, nz = axis === 2 ? 0 : v;
      put(out, p[0] + radius * nx, p[1] + radius * ny, p[2] + radius * nz, nx, ny, nz, color);
    }
    for (var i = 0; i < sides; i++) {
      edge(a, i); edge(b, i); edge(b, i + 1);
      edge(a, i); edge(b, i + 1); edge(a, i + 1);
    }
  }

  function joint(out, p, color) {
    function corner(row, col) {
      var x = ball[row][0] * ring[col][0], y = ball[row][1], z = ball[row][0] * ring[col][1];
      put(out, p[0] + 0.165 * x, p[1] + 0.165 * y, p[2] + 0.165 * z, x, y, z, color);
    }
    for (var row = 0; row < bands; row++) {
      for (var col = 0; col < sides; col++) {
        if (row > 0) { corner(row, col); corner(row, col + 1); corner(row + 1, col); }
        if (row < bands - 1) { corner(row, col + 1); corner(row + 1, col + 1); corner(row + 1, col); }
      }
    }
  }

  var across = 5, high = 4, depth = 4, volume = across * high * depth;
  function pipePoint(id) {
    return [id % across - 2, Math.floor(id / across) % high - 1.5, Math.floor(id / (across * high)) - 1.5];
  }

  function pipes(canvas, env) {
    var art = renderer(canvas, env.gl, black, 0), data = pieces(), models = art.pieces(data);
    var largest = Math.max.apply(null, data.map(function (p) { return p.length / 9; }));
    var hardware = sides * (6 + 6 * (bands - 1));
    var trail = art.mesh(volume * (largest + hardware) * 36), growing = art.mesh(hardware * 36);
    var used = new Uint8Array(volume), scratch = [], upload = new Float32Array((largest + hardware) * 9);
    var neighbors = [], choices = [], color, count, pipe, length, limit, a, b, next, tip, progress, pause;
    for (var i = 0; i < volume; i++) {
      var p = pipePoint(i);
      neighbors.push([
        p[0] > -2 ? i - 1 : -1, p[0] < 2 ? i + 1 : -1,
        p[1] > -1.5 ? i - across : -1, p[1] < 1.5 ? i + across : -1,
        p[2] > -1.5 ? i - across * high : -1, p[2] < 1.5 ? i + across * high : -1
      ]);
    }

    function flush(mesh) {
      if (!scratch.length) return;
      upload.set(scratch);
      art.append(mesh, upload.subarray(0, scratch.length));
      scratch.length = 0;
    }

    function ornament(p, type) {
      var source = data[type];
      for (var j = 0; j < source.length; j += 9) {
        put(scratch, p[0] + source[j] * 0.7, p[1] + 0.12 + source[j + 1] * 0.7, p[2] + source[j + 2] * 0.7,
          source[j + 3], source[j + 4], source[j + 5], color);
      }
    }

    function choose() {
      choices.length = 0;
      for (var j = 0; j < 6; j++) {
        var id = neighbors[tip][j];
        if (id >= 0 && !used[id]) choices.push(id);
      }
      next = choices.length ? choices[Math.floor(Math.random() * choices.length)] : -1;
      if (next >= 0) b = pipePoint(next);
    }

    function startPipe() {
      growing.count = 0;
      if (count === volume) { pause = 2.4; return; }
      var start = Math.floor(Math.random() * volume);
      while (used[start]) start = (start + 1) % volume;
      tip = start; used[tip] = 1; count++;
      color = pipeColors[pipe % pipeColors.length];
      a = pipePoint(tip); progress = 0; length = 0;
      limit = 7 + Math.floor(Math.random() * 7);
      joint(scratch, a, color);
      ornament(a, pipe % names.length);
      flush(trail);
      choose();
      pipe++;
    }

    function reset() {
      used.fill(0); trail.count = 0; count = pipe = pause = 0;
      startPipe();
    }

    reset();
    return art.player(function (dt, time) {
      if (count === volume && pause > 0) {
        pause -= dt;
        if (pause <= 0) reset();
      } else if (next < 0) {
        startPipe();
      } else {
        progress += dt * 3.6;
        if (progress >= 1) {
          var type = (pipe + length) % names.length;
          tube(scratch, a, b, color);
          joint(scratch, b, color);
          used[next] = 1; count++; length++; tip = next; a = b;
          choose();
          if (length >= limit) next = -1;
          if (next < 0 || length % 5 === 0) ornament(a, type);
          flush(trail);
          progress -= 1;
        }
      }

      var angle = time * 0.14 + 0.55, x = 9.3 * Math.sin(angle), y = 3 + 0.65 * Math.sin(time * 0.21);
      var z = 9.3 * Math.cos(angle);
      art.begin(x, y, z, -x, 0.22 - y, -z, 1.72);
      art.scene(trail);
      if (next >= 0 && !pause) {
        var head = [
          a[0] + (b[0] - a[0]) * progress,
          a[1] + (b[1] - a[1]) * progress,
          a[2] + (b[2] - a[2]) * progress
        ];
        growing.count = 0;
        if (progress > 0) tube(scratch, a, head, color);
        joint(scratch, head, color);
        flush(growing);
        art.scene(growing);
        art.draw(models[(pipe + length) % names.length], head[0], head[1] + 0.12, head[2], 0.7, 0, 0, 0, color);
      }
    });
  }

  var grid = 7, cells = grid * grid, step = 2.5, ceiling = 2.55;
  // Floor squares are 0.5 wide and a cell centre is a square centre, so pieces stand 1.0 from it, in the middle of a square.
  var ahead = 1.0;
  var mx = [1, 0, -1, 0], mz = [0, 1, 0, -1];
  function quad(out, a, b, c, d, nx, ny, nz) {
    function corner(p) { put(out, p[0], p[1], p[2], nx, ny, nz, white); }
    corner(a); corner(b); corner(c); corner(a); corner(c); corner(d);
  }

  function maze(canvas, env) {
    var art = renderer(canvas, env.gl, stone, 0.114), models = art.pieces(pieces());
    var walls = art.mesh((2 * grid * (grid + 1) + 2) * 6 * 36);
    var doors = new Uint8Array(cells), parent = new Int16Array(cells), distance = new Uint8Array(cells);
    var stack = [], choices = [], path = [], statues = [], edges = [], geometry = [];
    var segment, phase, yaw, turn, x, z, wait, waypoint, settle = 0;

    for (var i = 0; i < cells; i++) {
      var col = i % grid, row = Math.floor(i / grid);
      edges.push([col + 1 < grid ? i + 1 : -1, row + 1 < grid ? i + grid : -1,
        col > 0 ? i - 1 : -1, row > 0 ? i - grid : -1]);
    }

    // Keep two corner cells as dead ends so every maze has room for both pieces.
    edges[grid - 1][1] = edges[2 * grid - 1][3] = -1;
    edges[cells - grid][0] = edges[cells - grid + 1][2] = -1;

    function carve() {
      doors.fill(0); parent.fill(-1);
      stack.push(0);
      var exit = 0;
      while (stack.length) {
        var at = stack[stack.length - 1];
        choices.length = 0;
        for (var d = 0; d < 4; d++) {
          var n = edges[at][d];
          if (n > 0 && parent[n] < 0) choices.push(d);
        }
        if (!choices.length) { stack.pop(); continue; }
        d = choices[Math.floor(Math.random() * choices.length)];
        n = edges[at][d];
        parent[n] = at;
        doors[at] |= 1 << d;
        doors[n] |= 1 << ((d + 2) % 4);
        distance[n] = distance[at] + 1;
        if (distance[n] > distance[exit]) exit = n;
        stack.push(n);
      }
      return exit;
    }

    function build() {
      function wall(x1, z1, x2, z2) {
        quad(geometry, [x1, 0, z1], [x2, 0, z2], [x2, ceiling, z2], [x1, ceiling, z1],
          x1 === x2 ? 1 : 0, 0, z1 === z2 ? 1 : 0);
      }
      var length = grid * step;
      quad(geometry, [0, 0, 0], [length, 0, 0], [length, 0, length], [0, 0, length], 0, 1, 0);
      quad(geometry, [0, ceiling, 0], [length, ceiling, 0], [length, ceiling, length], [0, ceiling, length], 0, -1, 0);
      wall(0, 0, 0, length);
      wall(0, 0, length, 0);
      for (var i = 0; i < cells; i++) {
        var x = (i % grid) * step, z = Math.floor(i / grid) * step;
        if (!(doors[i] & 1)) wall(x + step, z, x + step, z + step);
        if (!(doors[i] & 2)) wall(x, z + step, x + step, z + step);
      }
      walls.count = 0;
      art.append(walls, new Float32Array(geometry));
      geometry.length = 0;
    }

    function centerX(cell) { return (cell % grid + 0.5) * step; }
    function centerZ(cell) { return (Math.floor(cell / grid) + 0.5) * step; }

    function face() {
      var d = edges[path[segment]].indexOf(path[segment + 1]);
      var heading = Math.atan2(mz[d], mx[d]);
      turn = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw));
    }

    function reset() {
      var exit = carve(), knight = -1, at, d;
      statues.length = path.length = 0;
      for (at = 1; at < cells; at++) {
        if (at === exit || (doors[at] & (doors[at] - 1))) continue;
        if (knight < 0 || distance[at] < distance[knight]) knight = at;
      }
      for (at = 1; at < cells; at++) {
        if (at !== exit && at !== knight && ((doors[at] & (doors[at] - 1)) || Math.random() > 0.7)) continue;
        d = edges[at].indexOf(parent[at]);
        statues.push({
          x: centerX(at) - mx[d] * ahead, z: centerZ(at) - mz[d] * ahead,
          type: at === exit ? 0 : at === knight ? 4 : 1 + at % 5
        });
      }
      for (at = exit; at >= 0; at = parent[at]) path.push(at);
      path.reverse();

      // Detour to the knight and return to the junction before walking to the king.
      waypoint = -1;
      if (knight >= 0) {
        for (at = knight; path.indexOf(at) < 0; at = parent[at]) stack.push(at);
        var junction = path.indexOf(at);
        waypoint = junction + stack.length;
        path = path.slice(0, junction + 1).concat(stack.slice().reverse(), stack, path.slice(junction));
        path.splice(waypoint + 1, 1); // The knight's cell appears once, at the turn.
        stack.length = 0;
      }

      build();
      // Small pieces in the corners of most cells, clear of the walking line.
      for (at = 0; at < cells; at++) {
        var first = Math.floor(Math.random() * 4);
        var many = Math.random() < 0.15 ? 0 : Math.random() < 0.65 ? 1 : 2;
        for (var k = 0; k < many; k++) {
          var corner = (first + k) % 4;
          statues.push({
            x: centerX(at) + (corner & 1 ? ahead : -ahead), z: centerZ(at) + (corner & 2 ? ahead : -ahead),
            type: Math.floor(Math.random() * 6), small: 0.42 + Math.random() * 0.2
          });
        }
      }

      segment = phase = yaw = wait = settle = 0;
      x = centerX(0); z = centerZ(0);
      face();
      yaw = turn; turn = 0;
    }

    reset();
    return art.player(function (dt, time) {
      var heading = yaw, bob = 0;
      if (wait > 0) {
        wait -= dt;
        settle = Math.min(1, settle + dt / 0.4);
        if (wait <= 0 && segment === path.length - 1) { reset(); heading = yaw; }
      } else {
        settle = Math.max(0, settle - dt / 0.4);
        phase += dt;
        var turning = Math.abs(turn) * 0.25;
        if (phase < turning) {
          var blend = phase / turning;
          heading += turn * blend * blend * (3 - 2 * blend);
        } else {
          heading += turn;
          var walk = Math.min(1, (phase - turning) / 0.98);
          var from = path[segment], to = path[segment + 1];
          x = centerX(from) + (centerX(to) - centerX(from)) * walk;
          z = centerZ(from) + (centerZ(to) - centerZ(from)) * walk;
          bob = 0.028 * Math.sin(walk * tau * 2);
          if (walk === 1) {
            yaw = heading; phase = 0; segment++;
            if (segment === path.length - 1) wait = 1.9;
            else {
              if (segment === waypoint) wait = 0.85;
              face();
            }
          }
        }
      }
      // At a pause, step back and lower the eye so the piece ahead sits in the middle of the view.
      var ease = settle * settle * (3 - 2 * settle), back = 0.75 * ease, eye = 1.04 + bob - 0.24 * ease;
      var aim = segment === path.length - 1 ? 0.58 : 0.28;
      var tilt = -0.085 * (1 - ease) + ease * (aim - eye) / (ahead + back);
      art.begin(x - Math.cos(heading) * back, eye, z - Math.sin(heading) * back,
        Math.cos(heading), tilt, Math.sin(heading), 1.38);
      art.scene(walls, 1);
      for (var i = 0; i < statues.length; i++) {
        var p = statues[i];
        var goal = p.type === 0 && !p.small;
        art.draw(models[p.type], p.x, 0, p.z, p.small || (goal ? 1.15 : 0.9),
          time * 0.78 + i, 0, 0, goal ? pipeColors[3] : i % 3 ? ivory : p.small ? pipeColors[i % 4] : dark);
      }
    });
  }

  window.DGSaver.add({ id: 'flying', name: 'Flying pieces', kind: 'webgl', icon: 'queen-white', start: flying });
  window.DGSaver.add({ id: 'pipes', name: 'Chess pipes', kind: 'webgl', icon: 'rook-black', start: pipes });
  window.DGSaver.add({ id: 'maze', name: 'Knight maze', kind: 'webgl', icon: 'knight-white', start: maze });
})();
