# Letter for Asiya

A mobile-first, static birthday-letter site with a separate music editor. It uses plain HTML, CSS and browser JavaScript; there is no build step or backend.

## Add your own media

The supplied media is included at these paths:

- `assets/video/video1.mp4`, `video2.mp4`, `video3.mp4`
- `assets/photos/photo1.jpg`
- `assets/music/track1.mp3` through `track8.mp3`

In `script.js`, edit the `slides` array to change a slide's description or media path. Keep the scene IDs (`slide1`–`slide4`) in sync with the music configuration. Missing media shows a quiet placeholder; it does not prevent continuing through the story.

## Configure music

Serve this folder over localhost or HTTPS, then open `yoursite/admin.html`. The editor requires a local server because browsers don't allow `fetch()` to load the JSON configuration from a `file://` page. For example, with Python installed, run `py -m http.server 8000` in this folder and visit `http://localhost:8000/admin.html`; VS Code Live Server works too.

After unlocking the panel:

1. Select each song, play/seek, set its START and END (or type the seconds), then use **Preview clip** to check the excerpt and fades.
2. Turn songs on/off to include or exclude them. Visitor playback shuffles enabled songs and reshuffles after each song has had a turn.
3. Assign Auto, Song or Silence rules to each scene. Song scenes can override the clip range, loop the assigned clip or resume the queue, and video scenes can optionally duck music while their video plays.
4. Download `music-config.json`, replace `config/music-config.json` in your project, and redeploy. The browser saves a local draft as you edit; that draft does not publish by itself.

To add a song, use **Add song** with its title and a relative file path such as `assets/music/track10.mp3`, then add the audio file at that path. Set its clip and enabled status before downloading the configuration.

An optional per-track `volume` multiplier (0.0–1.0) balances songs; tracks without it use 1.0.

The visitor starts the queue after the first tap. Songs play once per shuffled round before the queue reshuffles, so a track is not repeated while other enabled songs are waiting. The default master level is 100%; the only site-side level changes are fades, mute, optional video ducking and the admin volume setting. Websites cannot read or change a phone's system volume, so the phone's own volume buttons control the final loudness.

## Password notes

The visitor password check is case-insensitive. To change it, edit the `LETTER_PASSWORD_SHA256` hash in `script.js` and keep the new password lowercase when hashing. For the separate case-sensitive admin password, change `ADMIN_HASH_SHA256` in `admin.js`.

In a secure browser context (HTTPS or localhost), generate a SHA-256 hex hash in the developer console with:

```js
const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("your-password"));
Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
```

For the visitor password, hash `"your-password".trim().toLowerCase()` instead. Replace only the matching hash constant; neither password is stored as plaintext in the code.

The admin page's browser-side password is only a **soft lock**, not real authorization: anyone who can inspect a deployed static site can bypass it. For safety, you can keep `admin.html` and `admin.js` out of the deployed folder and use them locally to prepare the JSON configuration.
