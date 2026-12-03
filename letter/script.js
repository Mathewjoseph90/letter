(function () {
  "use strict";

  // Keep this fallback in sync with config/music-config.json; it is used if fetch is unavailable.
  const DEFAULT_CONFIG = {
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

  // CHANGE PASSWORD HERE — replace this SHA-256 hash with the lowercase password's hash.
  // Generate with: crypto.subtle.digest("SHA-256", new TextEncoder().encode("your-lowercase-password"))
  // then convert the returned bytes to lowercase hexadecimal.
  const LETTER_PASSWORD_SHA256 = "cd269b146cabdda915cf25b3041ea899defcc53c2307366cd0f3d854b5ac2639";

  // Edit these descriptions and media paths to swap the memory files.
  const slides = [
    { id: "slide1", type: "video", src: "assets/video/video1.mp4", description: "Happy birthday, Asiya 🎂" },
    { id: "slide2", type: "video", src: "assets/video/video2.mp4", description: "Every hairstyle fits you, I know." },
    { id: "slide3", type: "video", src: "assets/video/video3.mp4", description: "You look so cute." },
    { id: "slide4", type: "photo", src: "assets/photos/photo1.jpg", description: "This cutu is 21 now 🎂" }
  ];

  const letterParagraphs = [
    "Dear kunji, Ik it's been sometime since we have talked and I hope your reading this on your birthday or after your birthday. Congratulations on 21 . You might be thinking why am I writing this letter to you why am I still stuck here honestly it's been sometime since I have been asking this question to me everyday but I am still not able to find that answer. How is everyone ala,vappa,ummah,everyone doing good?. School okke enganne Indu how's the kids doing and most importantly how are you doing,I hope you're doing great.",
    "4th of December is the day I messaged you first that was my the first time talking to you. We had our first conversation at a Christmas Eve that day my father who had few drinks was late to come home so we couldn't go to church Amma was tensed and I was dealing with amma and Appa simultaneously I got my friend and cerebrated Christmas for James and I was almost dead and in a bad mood at night then I see your message marry Christmas and that popped off and again a merry Christmas, that's where it all started cause your were like a gift for me on a Christmas Eve cause that was one of the worst Christmas I had until that moment I had never talked to someone so randomly past 12th grade I really felt connected talking to you then it lead to knowing you more how fun but a women of her opinion you are.",
    "we did have our ups and downs from the very start but you stood with me even when you knew it would go against your parents I respect you for that.I used to get annoyed at first when you would would not talk to me after a fight but eventually ninne samadanna peduthunathu enikku istam ayi like how I would sweet talk you I loved sweet talking to you that even it effected me in real life I would just randomly used koche ponna edaa Njan Nalla soft ayi when talking to others.i still remember taking my phone under the table during class to see your good morning text when you wake up and take your phone around 11:00 am ist ethra pravishem miss phone eduthondu poyitindu but I never stoped there.ala ni pullikaride aduthu kidanittu enna okke ppd kanichitindu ennu arijal ninne kollum avel 😂.pullikari Endu parayunnu kalyanem okke eth ayi you promised you will call oke.also remember we agreed to have three kids i will keep my end of promise i will god willing try for 3 kids(photo ayachekam pillar idaya😂)nium try chaiyu but ik you will raise good obedient kids good in faith.",
    "the movies we watched together how we would fight mid movie and how I would give you kisses at the end when we solve the issue,how we would fight all day but ending the day with our \"\"love yous \"\" and all of kisses. I miss dosing off while reading your text. I cherish all those memories of you that are deeply engraved in my heart.I don't know if you remember this but one day when you were not feeling well I remember singing you to sleep I do miss those days I wish if I could just live in that moment forever how I wanted to hug you to sleep when you were feeling ill.",
    "all of our incomplete series remain incomplete cause let's be honest here that vibe is not there, I still remember how you would blush when I would look at you for a bit instead of the movie .i was never perfect i had all the bad habits, ik i had hid them from you and yes it was my mistake and i am suffering because of it cause i was scared what will you say, cause we had lot of issues with alcohol though when i first called i was really drunk and the funny part is alcohol is something i just can't drink now physically and mentally i am not able to drink well that is gone for good 😄.your the one other who constantly asked me how my exams were so till this day I remember you during exam even writing exams 😅though i failed 5 exams of that sem after the break up 🥲.",
    "While writing this I did a lot of hobbies/activities that I had reserved for my future wife 🥲 (if there is one she's gona be really disappointed).it's always when you throw away the things you have is when you find it's true value but by then it would have been long gone.I though hate valorant the same game I wanted to grind for years after I have a new pc is now it's sitting there without even being updated Ik I called you that night a lot but I was in a breakdown but it is not a excuse to do . ",
    "You're the only person that I have loved this intensely and there is not a single day without your thoughts coming to my mind .I will never remember you with sadness in my heart but losing you was what saddened me the most,I wish we meet one day and I would look into your beautiful eyes and would live all the moments I had with you again. I have a lot more to say to you but I take my leave. I hope you read this and just remember,you made me felt loved like never before and I won't believe it is love unless I feel like this (hard to find 😋).thanks for being in my life even though it was for a short time, thanks for making me understand what being loved feels like.I will just keep loving you in my mind.also I don't know how I will get this letter to you but please don't fight with that person(vazhakalli🤪)."
  ];

  const screenNodes = Array.from(document.querySelectorAll(".screen"));
  const video = document.querySelector(".memory-video");
  const photo = document.querySelector(".memory-photo");
  const placeholder = document.querySelector(".media-placeholder");
  const playOverlay = document.querySelector(".video-play");
  const nextButton = document.querySelector(".next-button");
  const engine = new window.LetterAudioEngine();
  let config = DEFAULT_CONFIG;
  let activeScreen = "welcome";
  let slideIndex = 0;
  let videoPlaybackToken = 0;
  let nowPlayingTimer = 0;
  let configReady = Promise.resolve();

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  }

  function validConfig(data) {
    return data && Array.isArray(data.tracks) && Array.isArray(data.queueOrder) && data.scenes && Number.isFinite(Number(data.masterVolume));
  }

  async function loadConfig() {
    try {
      const response = await fetch("config/music-config.json?ts=" + Date.now(), { cache: "no-store" });
      if (!response.ok) throw new Error("Config unavailable");
      const loaded = await response.json();
      if (validConfig(loaded)) config = loaded;
    } catch (error) {
      config = cloneDefaults();
    }
    engine.setConfig(config);
  }

  function showScreen(name) {
    const old = document.querySelector(".screen.is-active");
    const next = document.querySelector('[data-screen="' + name + '"]');
    if (!next || name === activeScreen) return;
    if (old) {
      if (activeScreen === "memory" && name !== "memory" && !video.paused) video.pause();
      old.classList.remove("is-active");
      old.hidden = true;
    }
    next.hidden = false;
    next.classList.add("is-active");
    activeScreen = name;
    if (name === "password" || name === "letter") engine.applyScene(name);
    if (name === "memory") renderSlide();
    if (name === "letter") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      revealLetter();
    }
  }

  function renderSlide() {
    const slide = slides[slideIndex];
    if (!slide) return;
    videoPlaybackToken += 1;
    const playbackToken = videoPlaybackToken;
    if (!video.paused) video.pause();
    video.hidden = true;
    photo.hidden = true;
    placeholder.hidden = true;
    playOverlay.hidden = true;
    video.removeAttribute("src");
    photo.removeAttribute("src");
    document.querySelector(".slide-description").textContent = slide.description;
    document.querySelector(".note-index").textContent = String(slideIndex + 1).padStart(2, "0") + " / " + String(slides.length).padStart(2, "0");
    nextButton.innerHTML = slideIndex === slides.length - 1
      ? 'Continue to the letter <span aria-hidden="true">→</span>'
      : 'Next <span aria-hidden="true">→</span>';
    document.querySelector(".back-button").hidden = slideIndex === 0;
    document.querySelector(".progress-dots").innerHTML = slides.map((item, index) =>
      '<span class="progress-dot' + (index === slideIndex ? ' is-current' : '') + '" aria-label="Memory ' + (index + 1) + (index === slideIndex ? ', current' : '') + '"></span>'
    ).join("");
    engine.applyScene(slide.id);

    if (slide.type === "video") {
      video.hidden = false;
      video.muted = true;
      video.src = slide.src;
      video.load();
      playOverlay.hidden = false;
      placeholder.hidden = true;
      video.play().catch(() => {
        if (playbackToken === videoPlaybackToken) playOverlay.hidden = false;
      });
    } else {
      photo.hidden = false;
      photo.src = slide.src;
      photo.onerror = () => {
        photo.hidden = true;
        placeholder.hidden = false;
      };
      photo.onload = () => { placeholder.hidden = true; };
      placeholder.hidden = false;
    }
  }

  function addParagraphReveals() {
    const paragraphs = Array.from(document.querySelectorAll(".letter-copy p"));
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paragraphs.forEach((paragraph) => paragraph.classList.add("is-revealed"));
      return;
    }
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    paragraphs.forEach((paragraph) => observer.observe(paragraph));
  }

  function revealLetter() {
    const copy = document.querySelector(".letter-copy");
    document.querySelector("#letter-title").textContent = "Letter to Kunji";
    document.querySelector(".letter-closing").textContent = "— Thank you for everything.";
    if (!copy.childElementCount) {
      copy.innerHTML = letterParagraphs.map((text) => "<p class=\"reveal\"></p>").join("");
      Array.from(copy.children).forEach((paragraph, index) => {
        paragraph.textContent = letterParagraphs[index];
      });
    }
    addParagraphReveals();
    if (!document.querySelector(".petal")) {
      ["✧", "·", "♡", "✦", "·"].forEach((symbol, index) => {
        const petal = document.createElement("span");
        petal.className = "petal";
        petal.setAttribute("aria-hidden", "true");
        petal.textContent = symbol;
        petal.style.setProperty("--left", (12 + index * 19) + "%");
        petal.style.setProperty("--size", (index % 2 ? ".72rem" : "1rem"));
        petal.style.setProperty("--duration", (16 + index * 2) + "s");
        petal.style.setProperty("--delay", (-index * 3) + "s");
        document.body.appendChild(petal);
      });
    }
  }

  async function hashText(text) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  document.querySelector(".begin-button").addEventListener("click", async () => {
    document.querySelector(".mute-button").hidden = false;
    await configReady;
    engine.start();
    slideIndex = 0;
    showScreen("memory");
  });

  nextButton.addEventListener("click", () => {
    if (slideIndex < slides.length - 1) {
      slideIndex += 1;
      renderSlide();
    } else {
      showScreen("password");
      document.querySelector("#letter-password").focus();
    }
  });
  document.querySelector(".back-button").addEventListener("click", () => {
    if (slideIndex > 0) {
      slideIndex -= 1;
      renderSlide();
    }
  });
  document.querySelector(".password-back").addEventListener("click", () => {
    showScreen("memory");
  });

  video.addEventListener("error", () => {
    const slide = slides[slideIndex];
    if (!slide || slide.type !== "video" || activeScreen !== "memory") return;
    video.hidden = true;
    playOverlay.hidden = true;
    placeholder.hidden = false;
  });
  video.addEventListener("play", () => {
    const slide = slides[slideIndex];
    if (!slide || slide.type !== "video" || activeScreen !== "memory") {
      video.pause();
      return;
    }
    playOverlay.hidden = true;
    engine.setSceneVideoPlaying(true);
  });
  video.addEventListener("pause", () => {
    const slide = slides[slideIndex];
    if (video.paused) {
      if (slide && slide.type === "video" && activeScreen === "memory") playOverlay.hidden = false;
      engine.setSceneVideoPlaying(false);
    }
  });
  video.addEventListener("ended", () => {
    playOverlay.hidden = true;
    nextButton.classList.remove("is-hint");
    void nextButton.offsetWidth;
    nextButton.classList.add("is-hint");
    engine.setSceneVideoPlaying(false);
  });
  playOverlay.addEventListener("click", () => {
    video.play().catch(() => { playOverlay.hidden = false; });
  });

  document.querySelector(".password-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = document.querySelector("#letter-password");
    const panel = document.querySelector(".password-screen");
    const message = document.querySelector(".password-message");
    message.textContent = "";
    try {
      const submitted = input.value.trim().toLowerCase();
      if (await hashText(submitted) === LETTER_PASSWORD_SHA256) {
        input.value = "";
        showScreen("letter");
        return;
      }
    } catch (error) {
      message.textContent = "This browser can't open the letter securely. Please try a current browser.";
      return;
    }
    message.textContent = "That's not it, try again 💛";
    panel.classList.remove("is-shaking");
    void panel.offsetWidth;
    panel.classList.add("is-shaking");
    input.select();
  });

  document.querySelector(".replay-button").addEventListener("click", () => {
    video.pause();
    slideIndex = 0;
    engine.reset();
    document.querySelector(".letter-copy").replaceChildren();
    document.querySelector("#letter-title").textContent = "";
    document.querySelector(".letter-closing").textContent = "";
    document.querySelectorAll(".petal").forEach((petal) => petal.remove());
    document.querySelector(".mute-button").hidden = true;
    document.querySelector("#letter-password").value = "";
    document.querySelector(".password-message").textContent = "";
    showScreen("welcome");
  });

  const muteButton = document.querySelector(".mute-button");
  muteButton.addEventListener("click", () => engine.toggleMute());
  engine.onChange((event) => {
    if (event.type === "track") {
      const status = document.querySelector(".now-playing");
      status.textContent = "♫  " + event.title;
      status.classList.add("is-visible");
      window.clearTimeout(nowPlayingTimer);
      nowPlayingTimer = window.setTimeout(() => status.classList.remove("is-visible"), 4200);
    } else if (event.type === "mute") {
      muteButton.setAttribute("aria-pressed", String(event.muted));
      muteButton.setAttribute("aria-label", event.muted ? "Unmute music" : "Mute music");
      muteButton.querySelector(".mute-label").textContent = event.muted ? "Muted" : "Sound on";
    }
  });

  configReady = loadConfig();
})();
