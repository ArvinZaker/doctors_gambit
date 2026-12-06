# Doctor's Gambit website

Six static pages for the Doctor's Gambit chess community. The site uses plain HTML, CSS and JavaScript with no build step.

## Files
- `index.html`: home page and chess practice board.
- `events.html`: scrollable list of gatherings.
- `feed.xml`: RSS feed of the events, written by hand. When you add an event to `events.html`, add an `<item>` at the top of the feed with the same `#id`.
- `about.html`: club team.
- `timer.html`: touch chess clock for over the board games, script in `js/clock.js`. Portrait puts one player at each end of the screen; landscape puts them left and right.
- `learn.html`: chess practice in five sections, in learning order: pieces (type into the plate boxes), good moves and castling, checkmates, forks and skewers, and openings (against the computer's book replies, each with a lesson video). The last three have Easy, Medium and Hard. `js/quiz.js` builds every section from one component. `js/quiz-data.js` and `assets/plate-*.svg` are written by `doctor-gambit/anki/export_quiz.py` in the marketing repo, so edit the data there.
- `fun.html`: the piece drop game (`js/drop.js`), Knight run (`js/run.js`), the chess screensavers with downloads, and dice chess (rules scroll and sample player, `js/dice.js`) at the bottom. `downloads/doctors-gambit-screensavers.html` is written by `python3 tools/build-offline.py`; run it again after changing a saver. The three `start-screensaver-*` files open it full screen. `js/saver.js` is the one screensaver player; `js/savers-2d.js` and `js/savers-3d.js` only draw.
- `js/pieces.js`: the piece outlines shared by the Learn and Fun boards.
- `js/mesh.js`: the 3D pieces for the screensavers (tunakron, CC0). `assets/pieces3d/`: renders of A Beautiful Game (CC BY 4.0). `assets/textures/`: starfield materials, 320 px copies of Poly Haven diffuse maps (CC0): marble_01, dark_wood, rosewood_veneer1, rusty_metal_02, mossy_rock, lichen_rock, denim_fabric, red_brick.
- `js/site.js`: on every page, the brown light theme and purple dark theme switch, the sounds with their mute switch, and the self-links on subheadings. A new `h2` or `h3` needs an `id` to get a link.
- `js/board.js`: the one board engine for the home page and the quiz (selecting, legal-move marks, piece slides, move arrows, captures, check and checkmate, keyboard). A page only passes it rules: `DGBoard.chess(...)` for real chess, or its own object as in `js/main.js`.
- `vendor/`: chess.js (rules), with its licence.
- `css/style.css`: the whole design. Colours, fonts and spacing are CSS variables at the top (`:root`).
- `js/main.js`: the practice board and shortest-route game. Without JavaScript the page shows a static board with a knight on e4 and the same caption.
- `assets/`: logo files, `checks.svg` (divider strip), `fonts/` (self-hosted, each with its OFL.txt).
- `robots.txt`, `sitemap.xml`.

## How to edit
- Text: edit the relevant HTML page. Keep one `h1` per page.
- Colours: change the variables in `css/style.css`. The site is dark mode only (`color-scheme: dark`, no toggle).
- Instagram link: appears in the home hero and in each page footer.

## Assumed address
The final domain is not known. `index.html` (og:url, og:image) and `sitemap.xml` and `robots.txt` use the assumed base `https://arvinzaker.github.io/doctors_gambit/`. Social cards need absolute URLs, so if the address changes, update those four places. All other links are relative so the site works under `/doctors_gambit/`.

## Publish with GitHub Pages
1. Push this repo to GitHub (branch `main`).
2. Repository Settings > Pages.
3. Source: Deploy from a branch. Branch: `main`, folder: `/ (root)`. Save.
4. The site appears at the address above after a minute or two.

## Contrast (WCAG 2.x, computed from the hex values)
| Use | Foreground | Background | Ratio | Needs |
|---|---|---|---|---|
| Body text | #F4E9D0 | #4A2A1B | 10.63 | 4.5 |
| Body text in cards and footer | #F4E9D0 | #3A2014 | 12.47 | 4.5 |
| Headings, labels, links | #E6C27A | #4A2A1B | 7.55 | 4.5 |
| Card headings, footer line | #E6C27A | #3A2014 | 8.85 | 4.5 |
| Button text | #2B1A12 | #E6C27A | 9.82 | 4.5 |
| Button hover | #2B1A12 | #F4E9D0 | 13.83 | 4.5 |
| Knight on light square | #5C1014 | #E8D3A8 | 9.30 | 3 |
| Knight and move dots on dark square | #E6C27A | #6B4429 | 4.98 | 3 |
| Focus outline | #E6C27A | #4A2A1B | 7.55 | 3 |

Copper (#9A4F17, 2.14:1 on leather) is used only for rules and borders, never for text or the only cue for meaning. Antique gold is not used. Reachable squares are marked with a dot shape, not by colour alone.

## Not checked visually
No screenshots or browser were used. Checked statically: HTML tags balance, one h1, all relative paths exist, JavaScript parses (`node --check`), contrast computed from hex values, no dashes or gradients in the code. Not verified: how it looks at any width, font rendering and fallback, the board at 360px, focus ring appearance, screen reader output, the Noto knight glyph rendering on devices.
