#!/bin/bash
# Opens a random Doctor's Gambit screensaver full screen.
# Keep this file in the same folder as doctors-gambit-screensavers.html.
cd "$(dirname "$0")" || exit 1
URL="file://$PWD/doctors-gambit-screensavers.html#random"
if [ -d "/Applications/Google Chrome.app" ]; then open -na "Google Chrome" --args --kiosk "$URL"
elif [ -d "/Applications/Microsoft Edge.app" ]; then open -na "Microsoft Edge" --args --kiosk "$URL"
else open "$URL"; fi
