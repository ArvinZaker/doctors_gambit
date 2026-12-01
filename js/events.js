'use strict';

const scrollMore = document.getElementById('scroll-more');
const extraParchment = document.getElementById('extra-parchment');

scrollMore.addEventListener('click', () => {
  const strip = document.createElement('div');
  strip.className = 'scroll-extra';
  strip.textContent = '⋯';
  extraParchment.appendChild(strip);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollMore.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'instant' : 'smooth' });
});
scrollMore.hidden = false;
