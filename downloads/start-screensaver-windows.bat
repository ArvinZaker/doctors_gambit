@echo off
rem Opens a random Doctor's Gambit screensaver full screen in Edge.
rem Keep this file in the same folder as doctors-gambit-screensavers.html.
set "PAGE=%~dp0doctors-gambit-screensavers.html"
start "" msedge --kiosk "file:///%PAGE:\=/%#random" --edge-kiosk-type=fullscreen
