import test from "node:test";
test("La extensión reconoce la pista y respeta la pausa y la privacidad", async () => {
  await import("../tests/content-smoke.mjs");
});

import assert from "node:assert/strict";

test("Los cambios de pista, la desconexión y la recarga se procesan sin contactar con Discord", async (t) => {
  const mensajes = [],
    relojes = new Map();
  let cambiar,
    observar,
    refrescar,
    intervalo,
    privacidad = false,
    fallar = false;
  const video = {
    duration: 120,
    currentTime: 3,
    paused: false,
    addEventListener() {},
    removeEventListener() {},
  };
  const titulo = { textContent: "Primera", parentElement: {} };
  const elementos = {
    ".video-stream": video,
    ".title.ytmusic-player-bar": titulo,
    "#left-controls > span": { textContent: "0:03 / 2:00" },
    "#song-image img": { src: "https://ejemplo.invalid/foto" },
  };
  const contexto = {
    location: new URL("https://music.youtube.com/watch?v=abc12345678"),
    document: {
      querySelector: (s) =>
        s
          .split(", ")
          .map((x) => elementos[x])
          .find(Boolean) || null,
      querySelectorAll: () => [],
    },
    chrome: {
      runtime: {
        onMessage: { addListener: (f) => (refrescar = f) },
        sendMessage: async (m) => {
          mensajes.push(m.activity);
          throw Error("Conector de prueba desconectado");
        },
      },
      storage: {
        onChanged: { addListener: (f) => (cambiar = f) },
        local: {
          get: async (d) => {
            if (fallar) throw Error("No disponible");
            return { ...d, privacyMode: privacidad };
          },
        },
      },
    },
    MutationObserver: class {
      constructor(f) {
        observar = f;
      }
      observe() {}
      disconnect() {}
    },
    setInterval: (f) => {
      intervalo = f;
      return 0;
    },
    setTimeout: (f, ms) => {
      relojes.set(ms, f);
      return ms;
    },
    clearTimeout: (id) => relojes.delete(id),
  };
  for (const [k, value] of Object.entries(contexto)) {
    const previo = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
    t.after(() => {
      if (previo) Object.defineProperty(globalThis, k, previo);
      else delete globalThis[k];
    });
  }
  await import("../extension/youtube-music.js");
  await new Promise((r) => setImmediate(r));
  assert.equal(mensajes.at(-1).details, "Primera");
  titulo.textContent = "Segunda";
  observar();
  relojes.get(150)();
  relojes.get(1200)();
  assert.equal(mensajes.at(-1).details, "Segunda");
  refrescar({ kind: "refresh" });
  assert.equal(mensajes.at(-1).details, "Segunda");
  delete elementos["#song-image img"];
  video.currentTime = NaN;
  refrescar({ kind: "refresh" });
  assert.equal(mensajes.at(-1).timestamps.end - mensajes.at(-1).timestamps.start, 120);
  delete elementos["#left-controls > span"];
  refrescar({ kind: "refresh" });
  assert.equal(mensajes.at(-1).timestamps, undefined);
  privacidad = true;
  cambiar({ privacyMode: {} }, "local");
  await new Promise((r) => setImmediate(r));
  assert.equal(mensajes.at(-1).details, "Escuchando una canción");
  delete elementos[".video-stream"];
  for (const ruta of [
    "/",
    "/explore",
    "/library/a",
    "/playlist",
    "/search",
    "/channel",
    "/new_releases",
    "/charts",
    "/moods_and_genres",
  ]) {
    contexto.location.pathname = ruta;
    intervalo();
    assert.equal(mensajes.at(-1).type, 0);
  }
  fallar = true;
  cambiar({ links: {} }, "local");
  await new Promise((r) => setImmediate(r));
  assert.equal(mensajes.at(-1), null);
});
