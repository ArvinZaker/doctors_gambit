#!/bin/sh
# Opens a random Doctor's Gambit screensaver full screen.
# Keep this file in the same folder as doctors-gambit-screensavers.html.
cd "$(dirname "$0")" || exit 1
URL="file://$PWD/doctors-gambit-screensavers.html#random"
for browser in chromium chromium-browser google-chrome google-chrome-stable microsoft-edge; do
  if command -v "$browser" >/dev/null 2>&1; then exec "$browser" --kiosk "$URL"; fi
done
if command -v firefox >/dev/null 2>&1; then exec firefox --kiosk "$URL"; fi
exec xdg-open "$URL"
