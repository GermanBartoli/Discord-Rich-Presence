import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const sent = [];
const settings = {
  privacyMode: false,
  showCover: true,
  showTimestamps: true,
  hidePaused: false,
  showBrowsing: true,
  showButtons: true,
  links: true,
};
const removidos = [];
const video = {
  paused: false,
  duration: 180,
  currentTime: 30,
  addEventListener() {},
  removeEventListener(nombre) {
    removidos.push(nombre);
  },
};
const elements = {
  ".video-stream": video,
  ".title.ytmusic-player-bar": { textContent: "Canción nueva", parentElement: {} },
  ".byline.ytmusic-player-bar a": {
    textContent: "Artista",
    href: "https://music.youtube.com/channel/artist",
  },
  "#song-image img": { src: "https://yt3.googleusercontent.com/example=w120-h120" },
  "#left-controls > span": { textContent: "0:30 / 3:00" },
};
let cambiarAjustes, refrescar, actualizar;
const onChanged = (cambios) => cambiarAjustes(cambios, "local");
const context = {
  document: {
    querySelector: (selector) =>
      selector
        .split(", ")
        .map((part) => elements[part])
        .find(Boolean) || null,
    querySelectorAll: () => [],
  },
  location: { href: "https://music.youtube.com/watch?v=abc12345", pathname: "/watch" },
  navigator: { mediaSession: undefined },
  chrome: {
    runtime: {
      sendMessage: (message) => {
        sent.push(message);
        return Promise.resolve();
      },
      onMessage: {
        addListener(fn) {
          refrescar = fn;
        },
      },
    },
    storage: {
      local: { get: async (defaults) => ({ ...defaults, ...settings }) },
      onChanged: {
        addListener: (listener) => {
          cambiarAjustes = listener;
        },
      },
    },
  },
  MutationObserver: class {
    observe() {}
    disconnect() {}
  },
  setInterval: (fn) => {
    actualizar = fn;
    return 1;
  },
  setTimeout,
  clearTimeout,
  URL,
  Date,
};

settings.privacyMode = true;
vm.runInNewContext(readFileSync("extension/youtube-music.js", "utf8"), context);
refrescar({ kind: "refresh" });
actualizar();
assert.equal(sent.length, 0);
await new Promise((resolve) => setImmediate(resolve));
assert.equal(sent.length, 1);
assert.equal(sent[0].activity.details, "Escuchando una canción");
sent.length = 0;
settings.privacyMode = false;
onChanged({ privacyMode: {} });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(sent[0].activity.details, "Canción nueva");
assert.equal(sent[0].activity.state, "Artista");
assert.equal(sent[0].activity.status_display_type, 0);
assert.equal(sent[0].activity.timestamps.end - sent[0].activity.timestamps.start, 180);
assert.equal(sent[0].activity.buttons[0].url, "https://music.youtube.com/watch?v=abc12345");
context.location.href = "https://music.youtube.com/";
elements["a.ytp-title-link.yt-uix-sessionlink"] = {
  href: "https://music.youtube.com/watch?list=RDAMVM&v=QgRc7SeEkqY",
};
elements[".ytmusicTrackInfoThumbnail"] = {
  src: "https://i.ytimg.com/vi/QgRc7SeEkqY/hqdefault.jpg",
};
onChanged({ links: {} });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(sent.at(-1).activity.details_url, "https://music.youtube.com/watch?v=QgRc7SeEkqY");
assert.equal(sent.at(-1).activity.buttons[0].url, "https://music.youtube.com/watch?v=QgRc7SeEkqY");
delete elements["a.ytp-title-link.yt-uix-sessionlink"];
onChanged({ links: {} });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(sent.at(-1).activity.details_url, "https://music.youtube.com/watch?v=QgRc7SeEkqY");
settings.links = false;
onChanged({ links: {} });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(sent.at(-1).activity.details_url, undefined);
settings.links = true;
video.paused = true;
onChanged({ showCover: {} });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(
  sent.at(-1).activity.assets.small_image,
  "https://raw.githubusercontent.com/GermanBartoli/Discord-Rich-Presence/main/docs/icono-pausa.png",
);
assert.equal(sent.at(-1).activity.assets.small_text, "En pausa");
for (const [mode, expected] of [
  ["artist", 1],
  ["song", 2],
  ["name", 0],
]) {
  settings.statusDisplay = mode;
  onChanged({ statusDisplay: {} });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sent.at(-1).activity.status_display_type, expected);
  assert.equal(sent.at(-1).activity.details, "Canción nueva");
  assert.equal(sent.at(-1).activity.state, "Artista");
}
settings.statusDisplay = "artist";
delete elements[".byline.ytmusic-player-bar a"];
onChanged({ statusDisplay: {} });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(sent.at(-1).activity.status_display_type, 0);
settings.statusDisplay = "song";
settings.privacyMode = true;
onChanged({ privacyMode: {} });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(sent.at(-1).activity.details, "Escuchando una canción");
assert.equal(sent.at(-1).activity.buttons, undefined);
assert.equal(sent.at(-1).activity.status_display_type, undefined);
console.log("Lectura de canción, selector de actividad, pausa y modo privacidad correctos");

elements[".video-stream"] = { ...video, paused: false };
elements[".title.ytmusic-player-bar"].textContent = "Tema siguiente";
settings.privacyMode = false;
onChanged({ privacyMode: {} });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(sent.at(-1).activity.details, "Tema siguiente");
assert.deepEqual(removidos, ["loadedmetadata", "playing", "pause", "seeked"]);
