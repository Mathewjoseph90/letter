(function () {
  "use strict";

  class LetterAudioEngine {
    constructor() {
      this.config = null;
      this.queueSignature = "";
      this.decks = [new Audio(), new Audio()];
      this.decks.forEach((audio) => {
        audio.preload = "auto";
        audio.volume = 0;
        audio.addEventListener("timeupdate", () => this._checkClipBoundary(audio));
        audio.addEventListener("ended", () => this._ended(audio));
        audio.addEventListener("error", () => this._failed(audio));
      });
      this.front = 0;
      this.queuePosition = -1;
      this.playOrder = [];
      this.playedTrackIds = new Set();
      this.activeTrack = null;
      this.activeClip = null;
      this.currentScene = "slide1";
      this.started = false;
      this.isMuted = false;
      this.pausedForVisibility = false;
      this.isPaused = false;
      this.transitioning = false;
      this.sceneVideoPlaying = false;
      this.duckLevel = 1;
      this.listeners = new Set();
      this.fadeTimers = new Set();
      this.fadeByAudio = new Map();
      this.transitionTimer = 0;
      this.skipCount = 0;
      this.queueUnavailable = false;
      this.onVisibility = this._onVisibility.bind(this);
      document.addEventListener("visibilitychange", this.onVisibility);
    }

    setConfig(config) {
      this.config = config;
      const signature = JSON.stringify([
        config.queueOrder,
        config.tracks.map((track) => [track.id, track.enabled, track.src, track.start, track.end, track.volume])
      ]);
      if (signature !== this.queueSignature) {
        this.queueSignature = signature;
        this.playOrder = (config.queueOrder || []).slice();
        this.playedTrackIds.clear();
        this.queuePosition = -1;
        this.queueUnavailable = false;
      }
      this._applyVolume();
      this._emit("config");
    }

    onChange(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }

    _emit(type, details) {
      this.listeners.forEach((listener) => listener({
        type,
        title: this.activeTrack ? this.activeTrack.title : "",
        track: this.activeTrack,
        time: this.currentTime(),
        duration: this.duration(),
        muted: this.isMuted,
        details: details || null
      }));
    }

    _track(id) {
      return this.config && this.config.tracks.find((track) => track.id === id);
    }

    _queueIds() {
      if (!this.config) return [];
      return this.playOrder
        .filter((id) => {
          const track = this._track(id);
          return track && track.enabled;
        });
    }

    _shuffleQueue(avoidFirstTrackId) {
      const ids = (this.config.queueOrder || []).filter((id) => {
        const track = this._track(id);
        return track && track.enabled;
      });
      for (let index = ids.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [ids[index], ids[randomIndex]] = [ids[randomIndex], ids[index]];
      }
      if (ids.length > 1 && ids[0] === avoidFirstTrackId) {
        const swapIndex = 1 + Math.floor(Math.random() * (ids.length - 1));
        [ids[0], ids[swapIndex]] = [ids[swapIndex], ids[0]];
      }
      this.playOrder = ids;
      this.playedTrackIds.clear();
      this.queuePosition = -1;
      this.queueUnavailable = false;
    }

    start() {
      if (!this.config) return Promise.resolve(false);
      if (this.queueUnavailable) return Promise.resolve(false);
      if (!this.activeTrack && this.queuePosition < 0) this._shuffleQueue();
      this.started = true;
      this.isPaused = false;
      const current = this.decks[this.front];
      if (current.src && current.paused) {
        this._applyVolume();
        return current.play().then(() => true).catch(() => this._playQueueAt(this.queuePosition < 0 ? 0 : this.queuePosition, 0));
      }
      if (this.activeTrack) return Promise.resolve(true);
      return this._playQueueAt(0, 0);
    }

    pause() {
      this.isPaused = true;
      this.decks.forEach((audio) => audio.pause());
      this._emit("pause");
    }

    resume() {
      if (!this.started) return Promise.resolve(false);
      this.isPaused = false;
      this._applyVolume();
      const current = this.decks[this.front];
      return current.play().then(() => true).catch(() => false);
    }

    stop() {
      this._clearFades();
      this.decks.forEach((audio) => {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      });
      this.activeTrack = null;
      this.activeClip = null;
      this.queuePosition = -1;
      this.started = false;
      this.transitioning = false;
      this.queueUnavailable = false;
      this._emit("stop");
    }

    reset() {
      this.stop();
      this.currentScene = "slide1";
      this.isMuted = false;
      this._emit("mute");
    }

    toggleMute() {
      this.isMuted = !this.isMuted;
      this._applyVolume();
      this._emit("mute");
      return this.isMuted;
    }

    setMasterVolume(value) {
      if (!this.config) return;
      this.config.masterVolume = Math.max(0, Math.min(1, Number(value)));
      this._applyVolume();
      this._emit("volume");
    }

    setSceneVideoPlaying(isPlaying) {
      this.sceneVideoPlaying = Boolean(isPlaying);
      const rule = this.config && this.config.scenes && this.config.scenes[this.currentScene];
      this.duckLevel = rule && rule.duckDuringVideo && this.sceneVideoPlaying ? 0.2 : 1;
      this._ramp(this.decks[this.front], this._effectiveVolume(), 0.45);
    }

    applyScene(sceneId, options) {
      if (!this.config) return;
      const previousScene = this.currentScene;
      this.currentScene = sceneId;
      this.sceneVideoPlaying = Boolean(options && options.videoPlaying);
      const rule = (this.config.scenes && this.config.scenes[sceneId]) || { mode: "auto" };
      this.duckLevel = rule.duckDuringVideo && this.sceneVideoPlaying ? 0.2 : 1;
      if (rule.mode === "silence") {
        this._fadeTo(0, Math.min(1.2, Number(this.config.crossfadeSeconds) || 1));
        this._emit("scene", { sceneId, previousScene });
        return;
      }
      if (rule.mode === "song") {
        const track = this._track(rule.songId);
        if (track && track.enabled) {
          const start = rule.start == null ? track.start : rule.start;
          const end = rule.end == null ? track.end : rule.end;
          this._playTrack(track, start, end, {
            kind: "scene",
            afterClip: rule.afterClip || "resumeQueue",
            sceneId
          }, Number(this.config.crossfadeSeconds) || 0);
          this._emit("scene", { sceneId, previousScene });
          return;
        }
      }
      const previousRule = this.config.scenes && this.config.scenes[previousScene];
      const current = this.decks[this.front];
      if (previousRule && previousRule.mode === "song" && current.dataset.kind === "scene") {
        this._playQueueAt(this.queuePosition < 0 ? 0 : this.queuePosition + 1, Number(this.config.crossfadeSeconds) || 0);
        this._emit("scene", { sceneId, previousScene });
        return;
      }
      if (previousRule && previousRule.mode === "silence" && this.started && current.src && current.paused && !document.hidden) {
        current.volume = 0;
        current.play().then(() => this._ramp(
          current,
          this._effectiveVolume(),
          Math.min(1.2, Number(this.config.crossfadeSeconds) || 1)
        )).catch(() => {});
      } else {
        this._applyVolume();
        if (this.started && current.src && current.paused && !document.hidden) {
          current.play().then(() => this._applyVolume()).catch(() => {});
        }
      }
      if (this.started && !this.queueUnavailable && !this.activeTrack && sceneId !== previousScene) this._playQueueAt(this.queuePosition < 0 ? 0 : this.queuePosition, 0);
      this._emit("scene", { sceneId, previousScene });
    }

    playQueueFromTop() {
      this._shuffleQueue();
      this.started = true;
      this.isPaused = false;
      return this._playQueueAt(0, 0);
    }

    skipToNext() {
      return this._playQueueAt(this.queuePosition + 1, Number(this.config.crossfadeSeconds) || 0);
    }

    playTrack(id, options) {
      const track = this._track(id);
      if (!track) return Promise.resolve(false);
      const opts = options || {};
      this.started = true;
      this.isPaused = false;
      const start = opts.start == null ? (track.start || 0) : Number(opts.start);
      const end = opts.end == null ? (track.end || 60) : Number(opts.end);
      return this._playTrack(track, start, end, {
        kind: opts.kind || "preview",
        afterClip: opts.afterClip || "stop",
        sceneId: opts.sceneId || this.currentScene
      }, Number(this.config.crossfadeSeconds) || 0);
    }

    seek(seconds) {
      const audio = this.decks[this.front];
      if (Number.isFinite(audio.duration)) audio.currentTime = Math.max(0, Math.min(Number(seconds), audio.duration));
      this._emit("time");
    }

    currentTime() {
      return this.decks[this.front] ? this.decks[this.front].currentTime || 0 : 0;
    }

    duration() {
      const audio = this.decks[this.front];
      return audio && Number.isFinite(audio.duration) ? audio.duration : 0;
    }

    isPlaying() {
      return this.started && !this.decks[this.front].paused;
    }

    _playQueueAt(position, fadeSeconds, attempted) {
      const ids = this._queueIds();
      if (!ids.length) {
        this.activeTrack = null;
        this.queueUnavailable = true;
        this._emit("empty");
        return Promise.resolve(false);
      }
      const attempts = attempted || 0;
      const index = Math.floor(Number(position));
      if (attempts >= ids.length) {
        this.activeTrack = null;
        this.activeClip = null;
        this.queueUnavailable = true;
        this.transitioning = false;
        this.decks[this.front].pause();
        this._emit("unavailable");
        return Promise.resolve(false);
      }
      if (index >= ids.length) {
        this._shuffleQueue(ids[ids.length - 1]);
        return this._playQueueAt(0, fadeSeconds, 0);
      }
      if (index < 0) return this._playQueueAt(0, fadeSeconds, attempts);
      const track = this._track(ids[index]);
      if (!track || this.playedTrackIds.has(track.id)) {
        return this._playQueueAt(index + 1, fadeSeconds, attempts + 1);
      }
      this.queuePosition = index;
      this.skipCount = 0;
      this.playedTrackIds.add(track.id);
      return this._playTrack(track, track.start || 0, track.end || 60, {
        kind: "queue",
        afterClip: "queue",
        queuePosition: index
      }, fadeSeconds).then((success) => {
        if (!success) return this._playQueueAt(index + 1, 0, attempts + 1);
        return true;
      });
    }

    _playTrack(track, start, end, metadata, fadeSeconds) {
      if (!track || !track.src) return Promise.resolve(false);
      const oldIndex = this.front;
      const nextIndex = 1 - oldIndex;
      const previous = this.decks[oldIndex];
      const next = this.decks[nextIndex];
      let readyCalled = false;
      this._cancelTransition();
      next.pause();
      next.removeAttribute("src");
      next.load();
      next.src = track.src;
      next.dataset.trackId = track.id;
      next.dataset.kind = metadata.kind;
      next.dataset.clipEnd = String(Number(end));
      next.dataset.clipStart = String(Number(start));
      next.dataset.afterClip = metadata.afterClip;
      next.dataset.sceneId = metadata.sceneId || "";
      next.dataset.queuePosition = String(metadata.queuePosition == null ? -1 : metadata.queuePosition);
      this.activeTrack = track;
      this.activeClip = { start: Number(start), end: Number(end), metadata };
      this.front = nextIndex;
      this.transitioning = Boolean(previous.src);
      const fade = Math.max(0, Number(fadeSeconds) || 0);
      const fadeDuration = Math.min(fade, Math.max(0.35, (Number(end) - Number(start)) / 2));
      const ready = () => {
        if (readyCalled) return;
        readyCalled = true;
        next.removeEventListener("loadedmetadata", onReady);
        next.removeEventListener("error", onError);
        const clipStart = Math.max(0, Number(start) || 0);
        next.currentTime = Number.isFinite(next.duration) && next.duration > clipStart ? clipStart : 0;
        next.volume = 0;
        next.play().then(() => {
          this.isPaused = false;
          this._emit("track");
          this._ramp(next, this._effectiveVolume(), fadeDuration);
          if (previous.src && !previous.paused) {
            this._ramp(previous, 0, fadeDuration, () => {
              previous.pause();
              this.transitioning = false;
            });
          } else {
            previous.pause();
            this.transitioning = false;
          }
          this._preloadNext();
        }).catch(() => this._failed(next));
      };
      const onReady = () => ready();
      const onError = () => {
        next.removeEventListener("loadedmetadata", onReady);
        next.removeEventListener("error", onError);
        this._failed(next);
      };
      next.addEventListener("loadedmetadata", onReady, { once: true });
      next.addEventListener("error", onError, { once: true });
      next.load();
      if (next.readyState >= 1) ready();
      return new Promise((resolve) => {
        const onFirstPlay = (event) => {
          if (event.type === "playing" || event.type === "error") {
            next.removeEventListener("playing", onFirstPlay);
            next.removeEventListener("error", onFirstPlay);
            resolve(event.type === "playing");
          }
        };
        next.addEventListener("playing", onFirstPlay);
        next.addEventListener("error", onFirstPlay);
        window.setTimeout(() => {
          next.removeEventListener("playing", onFirstPlay);
          next.removeEventListener("error", onFirstPlay);
          resolve(!next.paused && Boolean(next.src));
        }, 5000);
      });
    }

    _checkClipBoundary(audio) {
      if (audio !== this.decks[this.front] || audio.paused || !audio.dataset.clipEnd) return;
      const end = Number(audio.dataset.clipEnd);
      const start = Number(audio.dataset.clipStart) || 0;
      const remaining = end - audio.currentTime;
      const queue = audio.dataset.kind === "queue";
      const fade = Math.max(0.25, Number(this.config.crossfadeSeconds) || 0);
      if (remaining <= 0.08) {
        audio.pause();
        this._finishClip(audio);
        return;
      }
      if (queue && remaining <= fade && !this.transitioning) {
        this.transitioning = true;
        this._playQueueAt(this.queuePosition + 1, remaining);
      } else if (remaining <= 0.08 && audio.currentTime < start) {
        audio.currentTime = start;
      }
      this._emit("time");
    }

    _finishClip(audio) {
      const kind = audio.dataset.kind;
      if (kind === "queue") {
        if (!this.transitioning) this._playQueueAt(this.queuePosition + 1, Number(this.config.crossfadeSeconds) || 0);
        return;
      }
      const afterClip = audio.dataset.afterClip;
      if (kind === "scene" && afterClip === "loopClip" && this.currentScene === audio.dataset.sceneId) {
        const track = this._track(audio.dataset.trackId);
        if (track) this._playTrack(track, Number(audio.dataset.clipStart), Number(audio.dataset.clipEnd), {
          kind: "scene", afterClip: "loopClip", sceneId: audio.dataset.sceneId
        }, Number(this.config.crossfadeSeconds) || 0);
      } else if ((kind === "scene" && afterClip === "resumeQueue") || (kind === "preview" && afterClip === "resumeQueue")) {
        this._playQueueAt(this.queuePosition < 0 ? 0 : this.queuePosition + 1, Number(this.config.crossfadeSeconds) || 0);
      } else if (kind === "scene") {
        audio.pause();
        this._emit("scene-clip-ended");
      } else if (kind === "preview") {
        audio.pause();
        this._emit("preview-ended");
      }
    }

    _ended(audio) {
      if (audio !== this.decks[this.front]) return;
      this._finishClip(audio);
    }

    _failed(audio) {
      if (audio !== this.decks[this.front]) return;
      const kind = audio.dataset.kind;
      if (kind === "queue") return;
      else if (kind === "scene") this._playQueueAt(this.queuePosition < 0 ? 0 : this.queuePosition + 1, 0);
      else this._emit("unavailable", { trackId: audio.dataset.trackId });
    }

    _preloadNext() {
      const ids = this._queueIds();
      if (!ids.length || this.queuePosition < 0) return;
      const nextTrack = this._track(ids[this.queuePosition + 1]);
      const spare = this.decks[1 - this.front];
      if (!nextTrack || spare.src === new URL(nextTrack.src, document.baseURI).href) return;
      spare.preload = "auto";
      spare.src = nextTrack.src;
      spare.load();
    }

    _effectiveVolume() {
      if (!this.config || this.isMuted || document.hidden) return 0;
      const volume = this.activeTrack && this.activeTrack.volume != null
        ? Number(this.activeTrack.volume)
        : 1;
      const trackVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
      return Math.max(0, Math.min(1, Number(this.config.masterVolume))) * this.duckLevel * trackVolume;
    }

    _applyVolume() {
      const active = this.decks[this.front];
      if (!active) return;
      const target = this._effectiveVolume();
      if (!active.paused && active.volume !== target && !this.transitioning) active.volume = target;
      this.decks.forEach((audio, index) => {
        if (audio !== active && audio.paused) audio.volume = 0;
        if (audio === active && audio.paused) audio.volume = target;
      });
      this._emit("volume");
    }

    _fadeTo(target, duration) {
      const audio = this.decks[this.front];
      if (!audio || !audio.src) return;
      const actual = Math.max(0, target) * (target ? this._effectiveVolume() : 1);
      this._ramp(audio, actual, duration, () => {
        if (!target && audio !== this.decks[1 - this.front]) audio.pause();
      });
    }

    _ramp(audio, target, duration, done) {
      const existing = this.fadeByAudio.get(audio);
      if (existing) {
        window.clearInterval(existing);
        this.fadeTimers.delete(existing);
      }
      if (duration <= 0.03) {
        audio.volume = Math.max(0, Math.min(1, target));
        this.fadeByAudio.delete(audio);
        if (done) done();
        return;
      }
      const from = audio.volume;
      const began = performance.now();
      const timer = window.setInterval(() => {
        const progress = Math.min(1, (performance.now() - began) / (duration * 1000));
        audio.volume = Math.max(0, Math.min(1, from + (target - from) * progress));
        if (progress >= 1) {
          window.clearInterval(timer);
          this.fadeTimers.delete(timer);
          this.fadeByAudio.delete(audio);
          if (done) done();
        }
      }, 40);
      this.fadeTimers.add(timer);
      this.fadeByAudio.set(audio, timer);
    }

    _clearFades() {
      this.fadeTimers.forEach((timer) => window.clearInterval(timer));
      this.fadeTimers.clear();
      this.fadeByAudio.clear();
      this._cancelTransition();
    }

    _cancelTransition() {
      if (this.transitionTimer) window.clearTimeout(this.transitionTimer);
      this.transitionTimer = 0;
      this.transitioning = false;
    }

    _onVisibility() {
      if (document.hidden && this.started) {
        this.pausedForVisibility = !this.decks[this.front].paused;
        this.decks.forEach((audio) => audio.pause());
        this.decks.forEach((audio) => { audio.volume = 0; });
      } else if (this.pausedForVisibility && this.started) {
        this.pausedForVisibility = false;
        this.decks[this.front].play().then(() => this._applyVolume()).catch(() => {});
      }
    }
  }

  window.LetterAudioEngine = LetterAudioEngine;
})();
