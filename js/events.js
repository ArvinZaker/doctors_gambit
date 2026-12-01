'use strict';

const scrollMore = document.getElementById('scroll-more');
const extraParchment = document.getElementById('extra-parchment');
const scrollSheet = extraParchment.closest('.scroll-sheet');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

scrollMore.addEventListener('click', () => {
  if (!extraParchment.firstElementChild) {
    const height = scrollSheet.getBoundingClientRect().height;
    scrollSheet.style.setProperty('--parchment-tile-height', `${height}px`);
  }

  const strip = document.createElement('div');
  strip.className = 'scroll-extra';
  strip.textContent = '⋯';

  if (reduceMotion.matches) {
    extraParchment.appendChild(strip);
    scrollMore.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    return;
  }

  strip.addEventListener('animationend', () => {
    if (strip === extraParchment.lastElementChild) {
      scrollMore.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, { once: true });
  extraParchment.appendChild(strip);
});
scrollMore.hidden = false;
