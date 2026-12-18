import { songs, render, analyze, keyName, parseLyrics } from "./src/music.js";
import assert from "node:assert";
const ctx = {
  createBuffer: (c, n, sr) => {
    let a = new Float32Array(n);
    return { duration: n / sr, sampleRate: sr, getChannelData: () => a };
  },
};
for (let s of songs) {
  console.time(s.title);
  const buf = render(ctx, s, s.key),
    demo = render(ctx, s, s.key, true);
  console.timeEnd(s.title);
  const est = await analyze(buf);
  console.log(s.title, "estimated", keyName(est.key), "actual", keyName(s.key));
  assert.equal(est.key, s.key);
  for (let b of [buf, demo])
    assert(b.getChannelData().every((v) => isFinite(v) && Math.abs(v) < 1));
}
assert.equal(parseLyrics("[00:01.55]hey\n[00:04.20]hi", 10).lines[1].time, 4.2);
