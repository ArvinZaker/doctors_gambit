// On every page: the light or purple theme, the sounds, and their two switches in the top bar.
(function () {
  'use strict';
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function save(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private browsing */ } }

  var root = document.documentElement;
  var dark = read('dg-theme') === 'dark', muted = read('dg-sound') === 'off';
  root.setAttribute('data-theme', dark ? 'dark' : 'light');

  /* ---- Sounds, made in the browser so there are no audio files. ---- */
  var audio;
  // Browsers allow sound only after the visitor has touched the page.
  function wake() {
    var Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!audio) audio = new Context();
    if (audio.state === 'suspended') audio.resume();
  }
  document.addEventListener('pointerdown', wake, true);
  document.addEventListener('keydown', wake, true);

  function tone(at, frequency, length, volume, wave, slideTo) {
    var start = audio.currentTime + at, source = audio.createOscillator(), gain = audio.createGain();
    source.type = wave || 'sine';
    source.frequency.setValueAtTime(frequency, start);
    if (slideTo) source.frequency.exponentialRampToValueAtTime(slideTo, start + length);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    source.connect(gain);
    gain.connect(audio.destination);
    source.start(start);
    source.stop(start + length);
  }

  // A piece set down on wood.
  function knock(at, volume) {
    tone(at, 190, 0.09, volume, 'triangle', 90);
    tone(at, 900, 0.025, volume * 0.35, 'square', 300);
  }

  var SOUNDS = {
    move: function (t) { knock(t, 0.35); },
    capture: function (t) { knock(t, 0.45); knock(t + 0.07, 0.35); },
    check: function (t) { knock(t, 0.35); tone(t + 0.08, 660, 0.18, 0.18); tone(t + 0.2, 880, 0.3, 0.18); },
    mate: function (t) { knock(t, 0.5); [392, 523, 659, 784].forEach(function (f, i) { tone(t + 0.1 + i * 0.09, f, 0.9, 0.16, 'triangle'); }); },
    right: function (t) { tone(t, 660, 0.14, 0.18); tone(t + 0.09, 990, 0.25, 0.18); },
    done: function (t) { [523, 659, 784, 1047].forEach(function (f, i) { tone(t + i * 0.1, f, 0.35, 0.15); }); },
    wrong: function (t) { tone(t, 180, 0.28, 0.16, 'sawtooth', 110); }
  };

  // delay in seconds.
  window.DGSound = {
    play: function (name, delay) {
      if (!muted && audio && audio.state !== 'closed') SOUNDS[name](delay || 0);
    }
  };

  /* ---- Switches ---- */
  var ICONS = {
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M19.400 4.600l-2.100 2.100M6.700 17.300l-2.100 2.100"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M18.500 6a8.500 8.500 0 0 1 0 12"/>',
    silent: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 9l5 6M21.500 9l-5 6"/>'
  };

  function toggle(bar) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav-toggle';
    bar.appendChild(b);
    return b;
  }

  function paint(button, icon, label, pressed) {
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[icon] + '</svg>';
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-pressed', String(pressed));
  }

  function logos() {
    Array.from(document.querySelectorAll('img.logo, img.subpage-logo')).forEach(function (img) {
      if (!img.getAttribute('data-light')) img.setAttribute('data-light', img.getAttribute('src'));
      img.setAttribute('src', dark ? 'assets/dg-square-indigo.svg' : img.getAttribute('data-light'));
    });
  }

  // Every subheading is a link to its own section, so it can be copied and shared.
  function sectionLinks() {
    Array.from(document.querySelectorAll('main h2, main h3')).forEach(function (heading) {
      // An event's link is its whole entry; a name in the team list is not a section.
      var target = heading.closest('.event-entry') || heading;
      if (!target.id || heading.querySelector('a')) return;
      var link = document.createElement('a');
      link.className = 'section-link';
      link.href = '#' + target.id;
      while (heading.firstChild) link.appendChild(heading.firstChild);
      heading.appendChild(link);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    sectionLinks();
    var bar = document.querySelector('.site-nav');
    if (!bar) return;
    var sound = toggle(bar), theme = toggle(bar);
    function show() {
      paint(sound, muted ? 'silent' : 'sound', 'Sound', !muted);
      paint(theme, dark ? 'sun' : 'moon', 'Dark theme', dark);
      logos();
    }
    sound.addEventListener('click', function () {
      muted = !muted;
      save('dg-sound', muted ? 'off' : 'on');
      show();
      wake();
      window.DGSound.play('move');
    });
    theme.addEventListener('click', function () {
      dark = !dark;
      save('dg-theme', dark ? 'dark' : 'light');
      root.setAttribute('data-theme', dark ? 'dark' : 'light');
      show();
    });
    show();
  });
})();
