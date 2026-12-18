// One processor per independent microphone. Four mono outputs feed the stereo mixer.
const major = [0, 2, 4, 5, 7, 9, 11],
  minor = [0, 2, 3, 5, 7, 8, 10];
function intervals(note, key, chord, smart) {
  const scale = key >= 12 ? minor : major,
    rel = (note + 120 - key) % 12;
  const allowed = (i) => scale.includes((rel + i) % 12);
  const hit = (i) => chord.includes((note + i) % 12);
  let t = allowed(3) && !allowed(4) ? 3 : 4;
  if (hit(3) !== hit(4)) t = hit(3) ? 3 : 4;
  const f = 7;
  // Prefer a chord tone in duet mode. Avoid fifths outside the scale.
  const fifthWins =
    (hit(f) && !hit(t)) || (!hit(t) && !allowed(t) && allowed(f));
  return [0, smart && fifthWins ? f : t, f, -12];
}
class Shifter {
  constructor(hop, delay, shift) {
    this.hop = hop;
    this.delay = delay;
    this.phase = 0;
    this.ratio = Math.pow(2, shift / 12);
    this.target = this.ratio;
    this.a = delay;
    this.b = delay;
  }
  match(ring, pos, start) {
    // Shared mic: match the entire overlapping waveform, including secondary voices.
    const stride = Math.max(2, Math.round(sampleRate / 8000)),
      radius = Math.floor(sampleRate * 0.0074);
    const from = pos - Math.round(this.a),
      delta = start - this.a,
      span = Math.floor(0.009 * sampleRate);
    let winner = Math.round(delta),
      score = -Infinity;
    for (let pass = 0; pass < 2; pass++) {
      const lo = pass === 0 ? Math.ceil(delta - radius) : winner - stride;
      const hi = pass === 0 ? Math.floor(delta + radius) : winner + stride;
      for (let d = lo; d <= hi; d += pass === 0 ? stride : 1) {
        let e = 1e-8,
          dot = 0;
        for (let i = 0; i < span; i += stride) {
          let x = ring[(from - i) & 16383],
            y = ring[(from - d - i) & 16383];
          e += x * x + y * y;
          dot += 2 * x * y;
        }
        let fit = dot / e - 0.1 * ((d - delta) / radius) ** 2;
        if (fit > score) {
          winner = d;
          score = fit;
        }
      }
    }
    return this.a + winner;
  }
  sample(ring, pos, period, window) {
    // Reset the quieter head to an equivalent waveform phase near the target delay.
    // Two overlapping Hann grains keep delay bounded while the read speed varies.
    if (this.phase === this.hop) {
      this.phase = 0;
      this.a = this.b;
      let start = this.delay + (this.ratio - 1) * this.hop;
      this.b = period
        ? this.a + Math.round((start - this.a) / period) * period
        : this.match(ring, pos, start);
    }
    const a = pos - this.a + 16384,
      b = pos - this.b + 16384;
    const ai = a | 0,
      bi = b | 0,
      w = window[this.phase++];
    const x =
      ring[ai & 16383] * (1 - a + ai) + ring[(ai + 1) & 16383] * (a - ai);
    const y =
      ring[bi & 16383] * (1 - b + bi) + ring[(bi + 1) & 16383] * (b - bi);
    this.ratio += 0.004 * (this.target - this.ratio);
    this.a += 1 - this.ratio;
    this.b += 1 - this.ratio;
    return x + (y - x) * w;
  }
}
class Choir extends AudioWorkletProcessor {
  constructor() {
    super();
    this.key = 0;
    this.chord = [];
    this.smart = false;
    this.group = false;
    this.ring = new Float32Array(16384);
    this.pos = 0;
    this.step = Math.max(1, Math.round(sampleRate / 8000));
    this.frame = new Float32Array(512);
    this.corr = new Float32Array(256);
    this.hop = Math.round(sampleRate * 0.011);
    this.delay = Math.round(sampleRate * 0.015);
    this.window = Float32Array.from(
      { length: this.hop },
      (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * i) / this.hop),
    );
    this.voices = [4, 7, -12].map((s) => new Shifter(this.hop, this.delay, s));
    this.period = sampleRate / 150;
    this.note = 60;
    this.prev = 0;
    this.count = 0;
    this.age = 0;
    this.level = 0;
    this.port.onmessage = (e) => {
      const d = e.data;
      if (d.stop) {
        this.done = true;
        return;
      }
      this.key = d.key;
      this.smart = d.smart;
      this.chord = d.chord;
      this.group = d.group;
    };
  }
  pitch() {
    let step = this.step,
      rate = sampleRate / step,
      n = Math.ceil(rate * 0.021),
      hi = Math.ceil(rate / 68),
      lo = Math.floor(rate / 1100);
    const a = this.frame,
      c = this.corr;
    let energy = 0;
    for (let i = 0; i < n + hi + 1; i++) {
      let total = 0;
      for (let j = 0; j < step; j++)
        total += this.ring[(this.pos - i * step - j - 1) & 16383];
      a[i] = total / step;
      if (i < n) energy += a[i] * a[i];
    }
    this.level = Math.sqrt(energy / n);
    if (this.level < 0.002) return 0;
    // Normalized difference, with parabolic interpolation around the earliest strong peak.
    let best = 0.61,
      idx = 0,
      b = energy;
    for (let k = 1; k <= hi; k++) {
      b += a[n + k - 1] ** 2 - a[k - 1] ** 2;
      let dot = 0;
      for (let i = 0; i < n; i++) dot += a[i] * a[i + k];
      c[k] = (2 * dot) / (energy + b + 1e-10);
      if (
        k > lo &&
        c[k - 1] > best &&
        c[k - 1] > c[k] &&
        c[k - 1] >= c[k - 2]
      ) {
        idx = k - 1;
        best = c[idx];
        if (best > 0.94) break;
      }
    }
    if (!idx) return 0;
    for (let k = lo; k < idx; k++)
      if (c[k] > best * 0.925 && c[k] > c[k - 1] && c[k] >= c[k + 1]) {
        idx = k;
        break;
      }
    return (
      rate /
      (idx +
        (0.5 * (c[idx - 1] - c[idx + 1])) /
          (c[idx - 1] - 2 * c[idx] + c[idx + 1] || 1))
    );
  }
  update() {
    let freq = this.pitch();
    if (freq) {
      let midi = 69 + 12 * Math.log2(freq / 440),
        round = Math.round(midi);
      if (
        this.age > 4 ||
        (Math.abs(this.note - midi) > 0.6 && round === this.prev)
      )
        this.note = round;
      this.prev = round;
      this.age = 0;
      this.period = sampleRate / freq;
    } else this.age++;
    const ints = intervals(this.note, this.key, this.chord, this.smart);
    for (let j = 0; j < 3; j++)
      this.voices[j].target = Math.pow(2, ints[j + 1] / 12);
    if (this.count++ % 4 === 0)
      this.port.postMessage({ freq, level: this.level, ints, note: this.note });
  }
  process(inputs, outputs) {
    if (this.done) return false;
    const src = inputs[0]?.[0];
    if (!src) return true;
    const ring = this.ring,
      v = this.voices;
    for (let i = 0; i < src.length; i++) {
      const p = this.pos;
      ring[p] = src[i];
      outputs[0][0][i] = src[i];
      const period = this.group ? 0 : this.period;
      for (let j = 0; j < 3; j++)
        outputs[j + 1][0][i] = v[j].sample(ring, p, period, this.window);
      this.pos = (p + 1) & 16383;
    }
    this.ticks = (this.ticks || 0) + src.length;
    if (this.ticks >= this.hop) {
      this.ticks -= this.hop;
      this.update();
    }
    return true;
  }
}
registerProcessor("choir", Choir);
