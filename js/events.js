'use strict';

const scrollMore = document.getElementById('scroll-more');
const extraParchment = document.getElementById('extra-parchment');
const scrollSheet = extraParchment.closest('.scroll-sheet');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const scrollMessages = [
  "The knight took a shortcut. You chose the scroll.",
  "A rook would’ve reached the bottom in one move.",
  "The pawn promoted three pulls ago.",
  "The bishop tried scrolling diagonally.",
  "The king insists on going one line at a time.",
  "The knight jumped over the last three cat videos.",
  "You’re in scroll zugzwang. Every move makes it longer.",
  "This opening is called the Endless Gambit.",
  "The queen could go anywhere. She picked this scroll.",
  "The rook asked for directions. We said straight down.",
  "The knight gets around the board by making an L of itself.",
  "The queen does the work. The king gets the title.",
  "The bishop never walks straight into trouble.",
  "The rook spent twenty moves in the corner. We call that working remotely.",
  "The king outsourced his cardio to the knight.",
  "The pawn asked for a raise and got promoted.",
  "The bishop’s calendar is full. Every appointment is on a diagonal.",
  "The rook wanted a promotion too. HR said he was already a castle.",
  "The knight passed the driving test. The examiner had questions about the turns.",
  "The queen took a personal day. The king immediately panicked.",
  "I opened with a gambit. My opponent accepted. That was the last thing we agreed on.",
  "The London System is a meal you can cook without opening the recipe.",
  "The Sicilian Defense is what happens when 1. e4 asks for a quiet evening.",
  "The French Defense starts with a small disagreement. Then everyone argues about d4.",
  "In the Italian Game, the bishop arrives before the espresso.",
  "The Spanish Opening is three moves in and already asking the knight to leave.",
  "The King’s Indian looks quiet until the kingside catches fire.",
  "The Scandinavian queen left home on move two. She spent the rest of the opening being chased.",
  "The Caro-Kann is for people who pack a raincoat when the forecast says sunny.",
  "The English Opening is what happens when 1. e4 wants a day off.",
  "I set a trap. My opponent set a better one and called it a game.",
  "A fork is how knights make you choose which piece you liked more.",
  "A pin is when your knight suddenly remembers its appointment with the king.",
  "A skewer is a pin with a priority seating policy.",
  "The discovered attack was a surprise to everyone except the bishop.",
  "My attack was double check. My confidence was a single-use item.",
  "I traded queens to simplify. Now I have fewer pieces and the same number of problems.",
  "I calculated five moves deep. My opponent played the other move.",
  "I found a brilliant move. So did the engine, in the previous position.",
  "I saw the fork right away, right after I played into it.",
  "The pawn wanted to quit. Then it saw the eighth rank.",
  "The two kings met in the middle and were told to leave one square between them.",
  "The rook endgame has started. Put the kettle on.",
  "I underpromoted to a knight. My pawn always wanted a horse.",
  "Stalemate is when your opponent gives you nowhere to go and you thank them.",
  "The passed pawn got its own lane. The rook still insisted on tailgating.",
  "I learned the opposition. My king now spends whole evenings standing in doorways.",
  "King and pawn endgames are where one square has a better résumé than I do.",
  "I practiced bishop and knight mate. My next opponent resigned before I could show them.",
  "The pawn reached the eighth rank and put “Queen” on LinkedIn.",
  "Scholar’s Mate works best on people who skipped the reading.",
  "Fool’s Mate takes two moves. The post-game analysis takes the rest of the evening.",
  "The back-rank mate came with a note from the pawns saying they’d blocked the exits.",
  "The ladder mate is easy. Getting both rooks to agree on who leads is harder.",
  "I went looking for mate in two and found a blunder in one.",
  "My best checkmate strategy is giving my opponent plenty of time to find it.",
  "The smothered king asked his own pieces for a little personal space.",
  "The king built a fortress. The rook found the front door.",
  "I said “check” with confidence. The board asked for a second opinion.",
  "My opponent announced mate. I finally understood their last six moves.",
  "I played blitz to save time. Then I replayed the blunder for an hour.",
  "The chess clock has two buttons and somehow knows which one I forgot.",
  "In bullet chess, my mouse has a higher rating than my opening.",
  "I spent five minutes finding the perfect move in a three-minute game.",
  "My opponent had one second left. It was the longest minute of my life.",
  "The increment is two seconds. That’s just enough time to regret the move.",
  "Classical chess gives me plenty of time to overthink the obvious.",
  "My time management plan was to win before I ran out. We’ve revised the plan.",
  "The position was equal. The clock had a different opinion.",
  "The flag fell before my knight finished the turn signal.",
  "I opened the analysis board to feel better. It didn’t take my side.",
  "The engine said 0.0. I said we were fighting for our lives.",
  "The database calls this a novelty. My coach calls it a typo.",
  "My puzzle rating is what happens when someone tells me there’s a good move.",
  "I studied twelve opening lines. My opponent knew a thirteenth.",
  "The engine recommended a quiet move. I recommended drama.",
  "I brought a notebook to chess night. It’s mostly lists of things I should’ve checked.",
  "The review said “missed win.” I prefer “kept the game interesting.”",
  "The analysis arrow pointed the other way. I was committed to the first arrow.",
  "The eval bar fell so fast I thought it had disconnected.",
  "The touch-move rule is why I keep both hands on my coffee.",
  "I said “adjust” to the knight. It took that as career advice.",
  "The board took longer to set up than my opening took to fall apart.",
  "I offered a draw. My opponent offered me a lesson.",
  "The tournament was friendly until someone put a pawn on d5.",
  "Chess night starts at seven. The first “What if you’d played…” starts at seven oh five.",
  "My opening repertoire has three chapters. Somehow I keep playing the footnotes.",
  "The diagonals were open. The bishop said it could finally see the neighborhood.",
  "I sacrificed the exchange because I was tired of counting to five.",
  "I shook hands before the game. My rook stayed in its corner the whole time.",
  "Castling is the king’s idea of moving house. He makes the rook carry everything.",
  "My king castled for safety. The attack remembered the new address.",
  "En passant is a rule you learn once and explain at every chess night.",
  "I captured en passant. My opponent checked the board, the app, and then my face.",
  "The pawns formed a chain. The one at the back asked why it was doing all the work.",
  "The bishop pair is great until both bishops want the same diagonal.",
  "I won a pawn. My opponent took the initiative and most of my evening.",
  "My rook finally reached the seventh. It sent a postcard to the other rook.",
  "The queen sacrifice was planned. I started planning right after it happened.",
  "The board has sixty-four squares. I still found a way to get lost."
];

const remainingMessages = [];
let previousMessage;

function nextScrollMessage() {
  if (remainingMessages.length === 0) {
    remainingMessages.push(...scrollMessages);
  }

  let index = Math.floor(Math.random() * remainingMessages.length);
  if (remainingMessages[index] === previousMessage) {
    index = (index + 1) % remainingMessages.length;
  }
  [previousMessage] = remainingMessages.splice(index, 1);
  return previousMessage;
}

scrollMore.addEventListener('click', () => {
  if (!extraParchment.firstElementChild) {
    const height = scrollSheet.getBoundingClientRect().height;
    scrollSheet.style.setProperty('--parchment-tile-height', `${height}px`);
  }

  const strip = document.createElement('div');
  strip.className = 'scroll-extra scroll-extra-message';
  strip.textContent = nextScrollMessage();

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
