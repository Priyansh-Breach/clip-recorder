# Clip

A Chrome extension that records your screen with a floating round camera and control bar. The camera can be your phone.

## Install

1. Open `chrome://extensions`, turn on Developer mode.
2. Click **Load unpacked** and choose this folder.
3. Click the extension icon to open the recorder.

## Phone as camera

Choose **My phone** as the camera and scan the QR code. The phone opens `phone.html` (served from this repo's GitHub Pages) and streams its camera to the recorder over WebRTC, using the public PeerJS broker for pairing. Phone and computer should be on the same network. If you fork this, change `PHONE_URL` in `recorder.js`.

## Test

Serve this folder on port 4318, then:

    npm i playwright-core
    node test.mjs <empty-profile-dir>
