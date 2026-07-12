# Bat Signal

I work with my phone in airplane mode. Great for focus, terrible for my girlfriend, who at some point couldn't reach me for six hours and had genuinely started wondering whether I was dead. I was fine. I was writing code. To her these are the same thing.

So: Bat Signal. A Chrome extension that gives trusted people an emergency-only way to reach you when your phone is off and every other channel is muted. When someone fires the signal, you get a persistent notification, an alarm sound, and a popup window telling you to call them. It cuts through the one thing I'm guaranteed to be staring at, the browser, and it's annoying enough that I can't miss it. She gets proof of life, I get my airplane mode back.

No accounts, no server of your own. Messages go through a random [ntfy.sh](https://ntfy.sh) topic and are verified with a 4-digit PIN.

| Sender page | The alert | Popup |
|---|---|---|
| ![Sender page](screenshots/sender.png) | ![Alert window](screenshots/alert.png) | ![Extension popup](screenshots/popup.png) |

The alert window flashes red at 2 Hz while the Nokia ringtone (synthesized with the Web Audio API, square waves, max volume) plays six times. It is not subtle. That's the point.

## How it works

- On install, the extension generates a random channel ID (`bat-` + 16 chars) and a 4-digit PIN, stored locally.
- A background service worker polls `https://ntfy.sh/<channel>/json` every 30 seconds (the `chrome.alarms` minimum).
- A sender posts `PIN:TheirName` to the channel. If the PIN matches, the extension fires a notification, plays an alarm via an offscreen document, and opens an alert popup.
- Wrong PIN or malformed messages are silently dropped.

## Install in Chrome

The extension isn't on the Web Store; you load it from source:

1. Clone or download this repo:

   ```
   git clone https://github.com/dimkirt/bat-signal.git
   ```

   (Or use Code → Download ZIP and unzip it somewhere permanent. Chrome loads the extension from this folder on every start, so don't delete it afterwards.)

2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the `bat-signal` folder.
5. Pin the extension: click the puzzle-piece icon in the toolbar, then the pin next to Bat Signal.

Works the same in any Chromium browser (Brave, Edge, Arc).

## Setup

1. Click the extension icon and use **Copy setup info** to get your channel ID and PIN.
2. Give `sender.html` to the people you trust, along with the channel and PIN. It's a standalone page; they can open it from disk or any static host. Query params `?channel=...&pin=...` pre-fill the form.
3. Have them send a signal (or click **Test Alarm** in the popup) to confirm the alert fires.

Senders can also skip the page entirely and POST directly, e.g. from the HTTP Shortcuts app:

```
POST https://ntfy.sh/<channel-id>
Body: <pin>:YourName
```

## Files

- `manifest.json` — MV3 manifest (storage, notifications, alarms, offscreen)
- `background.js` — service worker: polling, PIN check, notification/alarm/alert dispatch
- `popup.html` / `popup.js` — extension popup: connection status, channel + PIN, test button
- `alert.html` — the full-screen-ish alert window opened on signal
- `offscreen.html` / `offscreen.js` — offscreen document for audio playback (MV3 workers can't play sound)
- `sender.html` — standalone sender page for the people who can summon you

## Security model (informal)

The channel ID is the real secret (128 bits of randomness); the PIN mostly guards against typos and channel-ID leaks. Anyone with both can ring the alarm, and messages transit ntfy.sh unencrypted. Fine for "family can interrupt deep work", not for anything more serious.
