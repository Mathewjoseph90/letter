(function () {
  "use strict";

  const DRAFT_KEY = "letterForAsiyaMusicDraft";
  const ADMIN_HASH_SHA256 = "KUNJI";
  // CHANGE ADMIN PASSWORD HERE — replace the hash above with your new password's SHA-256 hash.
  // Generate with: crypto.subtle.digest("SHA-256", new TextEncoder().encode("your-password"))
  // then convert the returned bytes to lowercase hexadecimal.
  const DEFAULTS = {
    masterVolume: 1.0,
    crossfadeSeconds: 3,
    tracks: [
      { id: "t2", title: "# Punchiri", src: "assets/music/track2.mp3", start: 0, end: 60, enabled: true },
      { id: "t3", title: "Phir Bhi Tumko Chaahunga", src: "assets/music/track3.mp3", start: 0, end: 60, volume: 0.81, enabled: true },
      { id: "t4", title: "Snehidhane", src: "assets/music/track4.mp3", start: 0, end: 60, volume: 0.53, enabled: true },
      { id: "t5", title: "Vaseegara (Minnale)", src: "assets/music/track5.mp3", start: 0, end: 60, volume: 0.73, enabled: true },
      { id: "t7", title: "Pachai Nirame", src: "assets/music/track6.mp3", start: 0, end: 60, volume: 1.0, enabled: true },
      { id: "t8", title: "Kannukulla", src: "assets/music/track7.mp3", start: 0, end: 60, enabled: true },
      { id: "t9", title: "Final track", src: "assets/music/track8.mp3", start: 0, end: 60, enabled: true }
    ],
    queueOrder: ["t2", "t3", "t4", "t5", "t7", "t8", "t9"],
    scenes: {
      slide1: { mode: "auto", songId: null, start: null, end: null, afterClip: "resumeQueue", duckDuringVideo: false },
      slide2: { mode: "auto", songId: null, start: null, end: null, afterClip: "resumeQueue", duckDuringVideo: false },
      slide3: { mode: "auto", songId: null, start: null, end: null, afterClip: "resumeQueue", duckDuringVideo: false },
      slide4: { mode: "auto", songId: null, start: null, end: null, afterClip: "resumeQueue", duckDuringVideo: false },
      password: { mode: "auto", songId: null, start: null, end: null, afterClip: "resumeQueue", duckDuringVideo: false },
      letter: { mode: "auto", songId: null, start: null, end: null, afterClip: "resumeQueue", duckDuringVideo: false }
    }
  };
  const SCENES = [
    { id: "slide1", title: "Slide 1 · video", description: "Happy birthday, Asiya 🎂", video: true },
    { id: "slide2", title: "Slide 2 · video", description: "Every hairstyle fits you, I know.", video: true },
    { id: "slide3", title: "Slide 3 · video", description: "You look so cute.", video: true },
    { id: "slide4", title: "Slide 4 · photo", description: "This cutu is 21 now 🎂", video: false },
    { id: "password", title: "Password screen", description: "This letter is protected 🔒", video: false },
    { id: "letter", title: "Letter", description: "Letter to Kunji", video: false }
  ];
  const engine = new window.LetterAudioEngine();
  let config = structuredCloneSafe(DEFAULTS);
  let selectedTrackId = null;
  let dragTrackId = null;
  let flowIndex = -1;
  let toastTimer = 0;

  function structuredCloneSafe(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function cloneDefaults() {
    return structuredCloneSafe(DEFAULTS);
  }

  function normalizeConfig(data) {
    if (!data || !Array.isArray(data.tracks) || !data.scenes) throw new Error("The configuration file is incomplete.");
    const normalized = cloneDefaults();
    normalized.masterVolume = Math.max(0, Math.min(1, Number(data.masterVolume) || 0));
    normalized.crossfadeSeconds = Math.max(0, Number(data.crossfadeSeconds) || 0);
    normalized.tracks = data.tracks.filter((track) => String(track.id) !== "t1").map((track, index) => ({
      id: String(track.id || ("track-" + Date.now() + "-" + index)),
      title: String(track.title || "Untitled song"),
      src: String(track.src || ""),
      start: Math.max(0, Number(track.start) || 0),
      end: Math.max(0.1, Number(track.end) || 60),
      volume: track.volume == null || !Number.isFinite(Number(track.volume))
        ? defaultTrackVolume(String(track.id))
        : Math.max(0, Math.min(1, Number(track.volume))),
      enabled: track.enabled !== false
    }));
    const ids = new Set(normalized.tracks.map((track) => track.id));
    normalized.queueOrder = (Array.isArray(data.queueOrder) ? data.queueOrder : [])
      .filter((id, index, list) => ids.has(id) && list.indexOf(id) === index);
    normalized.tracks.forEach((track) => {
      if (!normalized.queueOrder.includes(track.id)) normalized.queueOrder.push(track.id);
    });
    Object.keys(normalized.scenes).forEach((sceneId) => {
      const saved = data.scenes[sceneId] || {};
      normalized.scenes[sceneId] = {
        mode: ["auto", "song", "silence"].includes(saved.mode) ? saved.mode : "auto",
        songId: ids.has(saved.songId) ? saved.songId : null,
        start: saved.start == null ? null : Math.max(0, Number(saved.start) || 0),
        end: saved.end == null ? null : Math.max(0.1, Number(saved.end) || 0.1),
        afterClip: saved.afterClip === "loopClip" ? "loopClip" : "resumeQueue",
        duckDuringVideo: Boolean(saved.duckDuringVideo)
      };
    });
    return normalized;
  }

  function defaultTrackVolume(id) {
    const track = DEFAULTS.tracks.find((item) => item.id === id);
    return track && Number.isFinite(Number(track.volume)) ? Number(track.volume) : 1;
  }

  async function loadConfig() {
    let loaded = null;
    try {
      const response = await fetch("config/music-config.json?ts=" + Date.now(), { cache: "no-store" });
      if (!response.ok) throw new Error("Config unavailable");
      loaded = normalizeConfig(await response.json());
    } catch (error) {
      loaded = cloneDefaults();
    }
    try {
      const draft = localStorage.getItem(DRAFT_KEY);
      if (draft) loaded = normalizeConfig(JSON.parse(draft));
    } catch (error) {
      // Storage can be disabled or full; edits still work for this page session.
    }
    config = loaded;
    engine.setConfig(config);
    renderAll();
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(config));
    } catch (error) {
      showToast("Couldn't save a local draft. Please download your configuration.");
    }
    updateConfigText();
    renderQueue();
  }

  function updateConfigText() {
    document.querySelector("#config-text").value = JSON.stringify(config, null, 2);
  }

  function showToast(message) {
    const toast = document.querySelector("#admin-toast");
    toast.textContent = message;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.textContent = ""; }, 4200);
  }

  function formatTime(seconds) {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const remainder = Math.floor(safeSeconds % 60);
    return String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0");
  }

  function findTrack(id) {
    return config.tracks.find((track) => track.id === id);
  }

  function renderAll() {
    renderSongs();
    renderQueue();
    renderScenes();
    document.querySelector("#master-volume").value = config.masterVolume;
    document.querySelector("#volume-label").textContent = Math.round(config.masterVolume * 100) + "%";
    document.querySelector("#crossfade-length").value = config.crossfadeSeconds;
    updateConfigText();
    engine.setConfig(config);
  }

  function renderSongs() {
    const list = document.querySelector("#song-list");
    list.innerHTML = "";
    if (!config.tracks.length) {
      list.innerHTML = '<p class="admin-helper">No songs yet. Add a song file path below to begin.</p>';
      selectedTrackId = null;
      updateEditor();
      return;
    }
    config.tracks.forEach((track) => {
      const row = document.createElement("div");
      row.className = "song-item" + (selectedTrackId === track.id ? " is-selected" : "");
      const choose = document.createElement("button");
      choose.className = "song-select";
      choose.type = "button";
      choose.innerHTML = "<strong></strong><small></small>";
      choose.querySelector("strong").textContent = track.title;
      choose.querySelector("small").textContent = fileName(track.src) + " · " + track.start.toFixed(1) + "–" + track.end.toFixed(1) + " sec";
      choose.addEventListener("click", () => {
        selectedTrackId = track.id;
        renderSongs();
        updateEditor();
      });
      const toggleLabel = document.createElement("label");
      toggleLabel.className = "song-toggle";
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = track.enabled;
      toggle.setAttribute("aria-label", "Enable " + track.title);
      toggle.addEventListener("change", () => {
        track.enabled = toggle.checked;
        saveDraft();
        renderSongs();
      });
      toggleLabel.append(toggle, document.createTextNode("On"));
      row.append(choose, toggleLabel);
      list.appendChild(row);
    });
    if (!selectedTrackId || !findTrack(selectedTrackId)) selectedTrackId = config.tracks[0].id;
    updateEditor();
  }

  function fileName(path) {
    return String(path || "").split(/[\\/]/).pop() || "No file path";
  }

  function updateEditor() {
    const track = findTrack(selectedTrackId);
    const controls = ["#seek-slider", "#play-song", "#pause-song", "#set-start", "#set-end", "#preview-clip", "#clip-start", "#clip-end", "#delete-song"];
    controls.forEach((selector) => { document.querySelector(selector).disabled = !track; });
    document.querySelector("#selected-title").textContent = track ? track.title : "Choose a song";
    document.querySelector("#selected-path").textContent = track ? track.src : "Select a track from the library to edit its clip.";
    document.querySelector("#clip-start").value = track ? track.start : "";
    document.querySelector("#clip-end").value = track ? track.end : "";
    if (!track) return;
    const duration = engine.duration();
    document.querySelector("#seek-slider").max = duration || Math.max(track.end, 60);
  }

  function renderQueue() {
    const list = document.querySelector("#queue-list");
    list.innerHTML = "";
    let total = 0;
    config.queueOrder.forEach((id, index) => {
      const track = findTrack(id);
      if (!track) return;
      if (track.enabled) total += Math.max(0, track.end - track.start);
      const row = document.createElement("li");
      row.className = "queue-row";
      row.draggable = true;
      row.dataset.trackId = id;
      const position = document.createElement("span");
      position.className = "queue-position";
      position.textContent = String(index + 1).padStart(2, "0");
      const title = document.createElement("span");
      title.className = "queue-title";
      title.textContent = track.title + (track.enabled ? "" : " · excluded");
      const toggleLabel = document.createElement("label");
      toggleLabel.className = "song-toggle";
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = track.enabled;
      toggle.setAttribute("aria-label", "Include " + track.title + " in queue");
      toggle.addEventListener("change", () => {
        track.enabled = toggle.checked;
        saveDraft();
        renderSongs();
      });
      toggleLabel.append(toggle, document.createTextNode("Play"));
      const actions = document.createElement("span");
      actions.className = "queue-buttons";
      ["↑", "↓"].forEach((symbol, offset) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-quiet small-button";
        button.textContent = symbol;
        button.setAttribute("aria-label", (offset === 0 ? "Move up " : "Move down ") + track.title);
        button.disabled = offset === 0 ? index === 0 : index === config.queueOrder.length - 1;
        button.addEventListener("click", () => moveQueue(index, index + (offset === 0 ? -1 : 1)));
        actions.appendChild(button);
      });
      row.append(position, title, toggleLabel, actions);
      row.addEventListener("dragstart", (event) => {
        dragTrackId = id;
        row.classList.add("is-dragging");
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", id);
      });
      row.addEventListener("dragend", () => row.classList.remove("is-dragging"));
      row.addEventListener("dragover", (event) => event.preventDefault());
      row.addEventListener("drop", (event) => {
        event.preventDefault();
        const dragged = dragTrackId || event.dataTransfer.getData("text/plain");
        moveQueue(config.queueOrder.indexOf(dragged), config.queueOrder.indexOf(id));
        dragTrackId = null;
      });
      list.appendChild(row);
    });
    document.querySelector("#loop-length").textContent = "Loop length: " + formatTime(total);
  }

  function moveQueue(from, to) {
    if (from < 0 || to < 0 || from >= config.queueOrder.length || to >= config.queueOrder.length) return;
    const [item] = config.queueOrder.splice(from, 1);
    config.queueOrder.splice(to, 0, item);
    saveDraft();
    renderQueue();
  }

  function renderScenes() {
    const container = document.querySelector("#scene-list");
    container.innerHTML = "";
    SCENES.forEach((scene) => {
      const rule = config.scenes[scene.id];
      const card = document.createElement("article");
      card.className = "scene-card";
      const title = document.createElement("h3");
      title.textContent = scene.title;
      const description = document.createElement("p");
      description.textContent = scene.description;
      const fields = document.createElement("div");
      fields.className = "scene-fields";
      const modeLabel = fieldLabel("Music mode", "mode");
      const mode = document.createElement("select");
      mode.innerHTML = '<option value="auto">Auto · keep queue</option><option value="song">Song · choose a clip</option><option value="silence">Silence</option>';
      mode.value = rule.mode;
      mode.addEventListener("change", () => {
        rule.mode = mode.value;
        renderScenes();
        saveDraft();
      });
      modeLabel.appendChild(mode);
      fields.appendChild(modeLabel);
      if (rule.mode === "song") {
        const songLabel = fieldLabel("Song", "song");
        const song = document.createElement("select");
        song.innerHTML = '<option value="">Choose a song</option>';
        config.tracks.forEach((track) => {
          const option = document.createElement("option");
          option.value = track.id;
          option.textContent = track.title;
          song.appendChild(option);
        });
        song.value = rule.songId || "";
        song.addEventListener("change", () => {
          rule.songId = song.value || null;
          saveDraft();
        });
        songLabel.appendChild(song);
        fields.appendChild(songLabel);
        const sceneStart = numberField("Start override (optional)", rule.start, (value) => { rule.start = value; }, true);
        const setSceneStart = document.createElement("button");
        setSceneStart.type = "button";
        setSceneStart.className = "button button-quiet";
        setSceneStart.textContent = "Set from current time";
        setSceneStart.addEventListener("click", () => {
          rule.start = Math.max(0, engine.currentTime());
          saveDraft();
          renderScenes();
        });
        sceneStart.appendChild(setSceneStart);
        fields.appendChild(sceneStart);
        const sceneEnd = numberField("End override (optional)", rule.end, (value) => { rule.end = value; }, true);
        const setSceneEnd = document.createElement("button");
        setSceneEnd.type = "button";
        setSceneEnd.className = "button button-quiet";
        setSceneEnd.textContent = "Set from current time";
        setSceneEnd.addEventListener("click", () => {
          rule.end = Math.max(0.1, engine.currentTime());
          saveDraft();
          renderScenes();
        });
        sceneEnd.appendChild(setSceneEnd);
        fields.appendChild(sceneEnd);
        const afterLabel = fieldLabel("After clip", "after");
        const after = document.createElement("select");
        after.innerHTML = '<option value="resumeQueue">Resume queue</option><option value="loopClip">Loop this clip</option>';
        after.value = rule.afterClip;
        after.addEventListener("change", () => { rule.afterClip = after.value; saveDraft(); });
        afterLabel.appendChild(after);
        fields.appendChild(afterLabel);
        if (scene.video) {
          const duckLabel = document.createElement("label");
          duckLabel.className = "scene-checkbox wide";
          const duck = document.createElement("input");
          duck.type = "checkbox";
          duck.checked = rule.duckDuringVideo;
          duck.addEventListener("change", () => { rule.duckDuringVideo = duck.checked; saveDraft(); });
          duckLabel.append(duck, document.createTextNode("Duck music during this video"));
          fields.appendChild(duckLabel);
        }
      }
      const preview = document.createElement("button");
      preview.type = "button";
      preview.className = "button button-quiet";
      preview.style.marginTop = ".8rem";
      preview.textContent = "Preview this slide";
      preview.addEventListener("click", () => {
        engine.applyScene(scene.id, { videoPlaying: false });
        if (rule.mode === "auto" && !engine.isPlaying()) engine.start();
      });
      card.append(title, description, fields, preview);
      container.appendChild(card);
    });
  }

  function fieldLabel(text, name) {
    const label = document.createElement("label");
    label.textContent = text;
    label.dataset.field = name;
    return label;
  }

  function numberField(text, value, onChange, nullable) {
    const label = fieldLabel(text, "number");
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.step = "0.1";
    input.placeholder = "Song default";
    input.value = value == null ? "" : value;
    input.addEventListener("change", () => {
      const parsed = input.value === "" && nullable ? null : Math.max(0, Number(input.value) || 0);
      onChange(parsed);
      saveDraft();
    });
    label.appendChild(input);
    return label;
  }

  async function hashText(text) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  document.querySelector("#admin-login").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = document.querySelector("#admin-password");
    const message = document.querySelector("#admin-error");
    try {
      if (await hashText(input.value) === ADMIN_HASH_SHA256) {
        input.value = "";
        document.querySelector("#admin-lock").hidden = true;
        document.querySelector("#admin-app").hidden = false;
        document.body.classList.remove("admin-locked-page");
        await loadConfig();
        return;
      }
      message.textContent = "That password doesn't match. Try again.";
      input.select();
    } catch (error) {
      message.textContent = "Secure password checks need a current browser on HTTPS or localhost.";
    }
  });

  document.querySelector("#lock-admin").addEventListener("click", () => {
    document.querySelector("#admin-app").hidden = true;
    document.querySelector("#admin-lock").hidden = false;
    document.body.classList.add("admin-locked-page");
  });

  document.querySelector("#add-song-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const id = "song-" + Date.now().toString(36);
    config.tracks.push({ id, title: String(data.get("title")).trim(), src: String(data.get("src")).trim(), start: 0, end: 60, enabled: true });
    config.queueOrder.push(id);
    selectedTrackId = id;
    event.currentTarget.reset();
    saveDraft();
    renderSongs();
    renderQueue();
    renderScenes();
  });

  document.querySelector("#clip-start").addEventListener("change", (event) => {
    const track = findTrack(selectedTrackId);
    if (!track) return;
    track.start = Math.max(0, Number(event.target.value) || 0);
    saveDraft();
    renderSongs();
  });
  document.querySelector("#clip-end").addEventListener("change", (event) => {
    const track = findTrack(selectedTrackId);
    if (!track) return;
    track.end = Math.max(track.start + 0.1, Number(event.target.value) || track.start + 0.1);
    event.target.value = track.end;
    saveDraft();
    renderSongs();
  });
  document.querySelector("#delete-song").addEventListener("click", () => {
    const track = findTrack(selectedTrackId);
    if (!track || !window.confirm("Delete “" + track.title + "” from this configuration?")) return;
    config.tracks = config.tracks.filter((item) => item.id !== track.id);
    config.queueOrder = config.queueOrder.filter((id) => id !== track.id);
    Object.values(config.scenes).forEach((rule) => {
      if (rule.songId === track.id) Object.assign(rule, { mode: "auto", songId: null, start: null, end: null });
    });
    selectedTrackId = config.tracks.length ? config.tracks[0].id : null;
    saveDraft();
    renderAll();
  });

  document.querySelector("#play-song").addEventListener("click", () => {
    const track = findTrack(selectedTrackId);
    if (track) engine.playTrack(track.id, { start: 0, end: Math.max(track.end, 60), kind: "preview", afterClip: "stop" });
  });
  document.querySelector("#pause-song").addEventListener("click", () => engine.pause());
  document.querySelector("#preview-clip").addEventListener("click", () => {
    const track = findTrack(selectedTrackId);
    if (track) engine.playTrack(track.id, { start: track.start, end: track.end, kind: "preview", afterClip: "stop" });
  });
  document.querySelector("#set-start").addEventListener("click", () => {
    const track = findTrack(selectedTrackId);
    if (!track) return;
    track.start = Math.max(0, engine.currentTime());
    if (track.end <= track.start) track.end = track.start + 1;
    saveDraft();
    renderSongs();
  });
  document.querySelector("#set-end").addEventListener("click", () => {
    const track = findTrack(selectedTrackId);
    if (!track) return;
    track.end = Math.max(track.start + 0.1, engine.currentTime());
    saveDraft();
    renderSongs();
  });
  document.querySelector("#seek-slider").addEventListener("input", (event) => engine.seek(Number(event.target.value)));

  document.querySelector("#play-queue").addEventListener("click", () => engine.playQueueFromTop());
  document.querySelector("#skip-queue").addEventListener("click", () => engine.skipToNext());
  document.querySelector("#master-volume").addEventListener("input", (event) => {
    config.masterVolume = Number(event.target.value);
    document.querySelector("#volume-label").textContent = Math.round(config.masterVolume * 100) + "%";
    engine.setConfig(config);
    saveDraft();
  });
  document.querySelector("#crossfade-length").addEventListener("change", (event) => {
    config.crossfadeSeconds = Math.max(0, Number(event.target.value) || 0);
    event.target.value = config.crossfadeSeconds;
    engine.setConfig(config);
    saveDraft();
  });

  document.querySelector("#flow-start").addEventListener("click", () => {
    flowIndex = 0;
    playFlowScene();
  });
  document.querySelector("#flow-next").addEventListener("click", () => {
    flowIndex = Math.min(SCENES.length - 1, flowIndex + 1);
    playFlowScene();
  });
  document.querySelector("#flow-back").addEventListener("click", () => {
    flowIndex = Math.max(0, flowIndex - 1);
    playFlowScene();
  });
  function playFlowScene() {
    if (flowIndex < 0) flowIndex = 0;
    const scene = SCENES[flowIndex];
    if (flowIndex === 0 && !engine.isPlaying()) engine.start();
    engine.applyScene(scene.id);
    document.querySelector("#flow-status").textContent = (flowIndex + 1) + " of " + SCENES.length + " · " + scene.title;
  }

  document.querySelector("#download-config").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(config, null, 2) + "\n"], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "music-config.json";
    link.click();
    const url = link.href;
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Downloaded music-config.json. Replace the config file in your project and redeploy.");
  });
  document.querySelector("#copy-config").addEventListener("click", async () => {
    const text = JSON.stringify(config, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast("Configuration copied.");
    } catch (error) {
      document.querySelector("#config-text").focus();
      document.querySelector("#config-text").select();
      showToast("Select and copy the configuration text above.");
    }
  });
  document.querySelector("#import-config").addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      config = normalizeConfig(JSON.parse(await file.text()));
      saveDraft();
      renderAll();
      showToast("Configuration imported and saved as a local draft.");
    } catch (error) {
      showToast("Couldn't import that file: " + error.message);
    } finally {
      event.target.value = "";
    }
  });
  document.querySelector("#reset-config").addEventListener("click", () => {
    if (!window.confirm("Reset settings to the original defaults and clear this device's draft?")) return;
    config = cloneDefaults();
    selectedTrackId = null;
    try { localStorage.removeItem(DRAFT_KEY); } catch (error) { /* Optional storage. */ }
    renderAll();
    showToast("Defaults restored. This device's draft was cleared.");
  });

  engine.onChange((event) => {
    const slider = document.querySelector("#seek-slider");
    const time = document.querySelector("#time-mmss");
    const seconds = document.querySelector("#time-seconds");
    if (event.type === "track") {
      slider.max = event.duration || 60;
      slider.value = event.time;
    }
    if (event.type === "time") slider.value = event.time;
    time.textContent = formatTime(event.time);
    seconds.textContent = event.time.toFixed(1) + " sec";
  });

  document.body.classList.add("admin-locked-page");
})();
