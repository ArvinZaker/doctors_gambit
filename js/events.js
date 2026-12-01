'use strict';

const scrollMore = document.getElementById('scroll-more');
const extraParchment = document.getElementById('extra-parchment');
const scrollSheet = extraParchment.closest('.scroll-sheet');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const scrollMessages = [
  'Really interested, huh?',
  'Oh, it’s definitely down there. Wink wink.',
  'The knight took a shortcut. You chose the scroll.',
  'A rook would’ve reached the bottom in one move.',
  'The pawn promoted three pulls ago.',
  'The bishop tried scrolling diagonally.',
  'The king insists on going one line at a time.',
  'The knight jumped over the last three dots.',
  'You’re in scroll zugzwang. Every move makes it longer.',
  'This opening is called the Endless Gambit.'
];

function nextMessageInterval() {
  return 2 + Math.floor(Math.random() * 4);
}

let pullsUntilMessage = nextMessageInterval();
let lastMessage;

function fillStrip(strip) {
  pullsUntilMessage--;
  if (pullsUntilMessage > 0) {
    strip.textContent = '⋯';
    strip.setAttribute('aria-hidden', 'true');
    return;
  }

  const choices = scrollMessages.filter(message => message !== lastMessage);
  lastMessage = choices[Math.floor(Math.random() * choices.length)];
  strip.classList.add('scroll-extra-message');
  strip.textContent = lastMessage;
  pullsUntilMessage = nextMessageInterval();
}


scrollMore.addEventListener('click', () => {
  if (!extraParchment.firstElementChild) {
    const height = scrollSheet.getBoundingClientRect().height;
    scrollSheet.style.setProperty('--parchment-tile-height', `${height}px`);
  }

  const strip = document.createElement('div');
  strip.className = 'scroll-extra';
  fillStrip(strip);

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
