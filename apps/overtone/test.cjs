const vm = require("vm"),
  fs = require("fs"),
  assert = require("node:assert");
let Choir, info;
for (let sampleRate of [44100, 48000]) {
  let ctx = {
    sampleRate,
    AudioWorkletProcessor: class {
      port = { postMessage: (d) => (info = d) };
    },
    registerProcessor: (name, k) => (Choir = k),
  };
  vm.runInNewContext(fs.readFileSync("src/processor.js", "utf8"), ctx);
  assert.deepEqual([...ctx.intervals(60, 0, [0, 4, 7], false)], [0, 4, 7, -12]);
  assert.deepEqual([...ctx.intervals(62, 0, [2, 5, 9], false)], [0, 3, 7, -12]);
  assert.equal(ctx.intervals(60, 0, [7, 11, 2], true)[1], 7);
  for (let group of [false, true])
    for (let f of [
      82.407, 110, 146.83, 196, 261.63, 329.63, 440, 523.25, 783.99,
    ]) {
      let proc = new Choir(),
        out = Array.from({ length: 4 }, () => [new Float32Array(128)]);
      proc.group = group;
      let data = out.map(() => []),
        a = new Float32Array(128);
      for (let pos = 0; pos < sampleRate; pos += 128) {
        for (let i = 0; i < 128; i++)
          a[i] = 0.25 * Math.sin(((i + pos) * 2 * Math.PI * f) / sampleRate);
        proc.process([[a]], out);
        if (pos > sampleRate * 0.3) out.forEach(([o], k) => data[k].push(...o));
      }
      let observed = data.map((a, k) => {
        let points = [];
        for (let i = 1; i < a.length; i++)
          if (a[i] >= 0 && a[i - 1] < 0)
            points.push(i - a[i] / (a[i] - a[i - 1]));
        return (sampleRate * (points.length - 1)) / (points.at(-1) - points[0]);
      });
      let maxErr = Math.max(
        ...observed.map((v, k) =>
          Math.abs(1200 * Math.log2(v / f) - 100 * info.ints[k]),
        ),
      );
      console.log(
        sampleRate,
        f,
        info.freq.toFixed(2),
        observed.map((x) => +x.toFixed(2)),
        maxErr.toFixed(3),
        "cents",
      );
      assert(maxErr < 5 && Math.abs(info.freq - f) / f < 0.005);
    }
}
