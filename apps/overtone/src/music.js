export const keys = "C D♭ D E♭ E F F♯ G A♭ A B♭ B".split(" ");
export const keyName = (k) => keys[k % 12] + (k >= 12 ? " minor" : " major");
export const names = (n) => keys[(n + 120) % 12] + (Math.floor(n / 12) - 1);
export const freq = (n) => 440 * 2 ** ((n - 69) / 12);
export const chordNotes = (root, s) =>
  [0, s < 0 ? 3 : 4, 7].map((x) => (root + Math.abs(s) + x) % 12);
function tune(title, key, bpm, meter, lyrics, changes, melody) {
  const beat = 60 / bpm,
    bar = beat * meter,
    lines = lyrics.split("|").map((text, i) => ({ text, time: i * 4 * bar }));
  return {
    title,
    artist: "Traditional",
    key,
    bpm,
    bar,
    beat,
    lines,
    duration: lines.length * 4 * bar,
    changes,
    melody,
    kind: "studio",
    synced: true,
  };
}
export const songs = [
  tune(
    "Amazing Grace",
    7,
    84,
    3,
    "Amazing grace, how sweet the sound|That saved a wretch like me|I once was lost, but now am found|Was blind, but now I see|’Twas grace that taught my heart to fear|And grace my fears relieved|How precious did that grace appear|The hour I first believed|Through many dangers, toils and snares|I have already come|’Tis grace hath brought me safe thus far|And grace will lead me home",
    [0, 0, 5, 0, 0, 0, 7, 7, 0, 0, 5, 0, 0, 7, 0, 0],
    [
      "-5 0 . 4 0 . 4 2 . 0 -3 .",
      "-5 0 . 4 0 . 4 2 . . . .",
      "4 7 . 4 7 . 4 0 . -3 0 .",
      "-5 0 . 4 0 . 2 0 . . . .",
    ],
  ),
  tune(
    "Twinkle, Twinkle, Little Star",
    0,
    96,
    4,
    "Twinkle, twinkle, little star|How I wonder what you are|Up above the world so high|Like a diamond in the sky|Twinkle, twinkle, little star|How I wonder what you are",
    [0, 0, 5, 0, 5, 0, 7, 0, 0, 5, 0, 7, 0, 5, 0, 7, 0, 0, 5, 0, 5, 0, 7, 0],
    [
      "0 . 0 . 7 . 7 . 9 . 9 . 7 . . .",
      "5 . 5 . 4 . 4 . 2 . 2 . 0 . . .",
      "7 . 7 . 5 . 5 . 4 . 4 . 2 . . .",
      "7 . 7 . 5 . 5 . 4 . 4 . 2 . . .",
      "0 . 0 . 7 . 7 . 9 . 9 . 7 . . .",
      "5 . 5 . 4 . 4 . 2 . 2 . 0 . . .",
    ],
  ),
  tune(
    "Auld Lang Syne",
    2,
    96,
    4,
    "Should old acquaintance be forgot|And never brought to mind|Should old acquaintance be forgot|And days of auld lang syne|For auld lang syne, my dear|For auld lang syne|We’ll take a cup of kindness yet|For auld lang syne",
    [
      0, 0, 7, 7, 0, 0, 5, 5, 0, 0, 7, 7, 5, 7, 0, 0, 0, 0, 7, 7, 0, 0, 5, 5, 0,
      0, 7, 7, 5, 7, 0, 0,
    ],
    [
      "-5 0 . . 0 . 0 4 2 . . . 0 . 2 .",
      "4 0 . . 0 . 4 7 9 . . . . . . .",
      "9 7 . . 4 . 4 0 2 . . . 0 . 2 .",
      "4 0 . . -3 . -3 -5 0 . . . . . . .",
      "9 7 . . 4 . 4 . 2 . . . 0 . 2 .",
      "9 7 . . 4 . 4 . 9 . . . . . . .",
      "9 7 . . 4 . 4 0 2 . . . 0 . 2 .",
      "4 0 . . -3 . -3 -5 0 . . . . . . .",
    ],
  ),
];
export function parseLyrics(raw, duration) {
  const timed = [],
    plain = [];
  for (let line of raw.split(/\r?\n/)) {
    let text = line.replace(/\[\d+:\d+(?:[.:]\d+)?\]/g, "").trim();
    if (!text || /^\[(ar|ti|al|by|offset|length):/i.test(text)) continue;
    plain.push(text);
    for (let m of line.matchAll(/\[(\d+):(\d+)(?:[.:](\d+))?\]/g)) {
      timed.push({
        time: +m[1] * 60 + +m[2] + Number("0." + (m[3] || 0)),
        text,
      });
    }
  }
  timed.sort((a, b) => a.time - b.time);
  duration =
    +duration ||
    (timed.length ? timed.at(-1).time + 5 : Math.max(1, plain.length) * 5);
  return {
    lines: timed.length
      ? timed
      : plain.map((text, i) => ({ time: (i * duration) / plain.length, text })),
    duration,
    synced: !!timed.length,
  };
}
export function imported(title, artist, lyrics, duration) {
  return {
    title,
    artist,
    kind: "custom",
    key: null,
    ...parseLyrics(lyrics, duration),
  };
}
export function guessKey(profile) {
  const modes = [
    [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
  ];
  let best = -Infinity,
    winner = 0;
  for (let k = 0; k < 24; k++) {
    let m = modes[k < 12 ? 0 : 1],
      mean = m.reduce((a, b) => a + b) / 12;
    let score = 0,
      norm = 0;
    for (let i = 0; i < 12; i++) {
      let w = m[i] - mean;
      score += profile[(k + i) % 12] * w;
      norm += w * w;
    }
    score /= Math.sqrt(norm);
    if (score > best) {
      best = score;
      winner = k;
    }
  }
  return winner;
}
// Estimate pitch classes on a sparse grid, then select triads in the estimated key.
export async function analyze(buffer) {
  const input = buffer.getChannelData(0),
    sr = buffer.sampleRate,
    stride = Math.round(sr / 5000),
    n = 1152;
  const frames = [],
    totals = Array(12).fill(0),
    frame = new Float32Array(n);
  const step = Math.max(0.5, buffer.duration / 600);
  for (let t = 0; t < buffer.duration; t += step) {
    let chroma = Array(12).fill(0);
    for (let i = 0; i < n; i++)
      frame[i] =
        (input[Math.floor(t * sr) + i * stride] || 0) *
        (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    for (let m = 35; m < 84; m++) {
      let coeff = 2 * Math.cos((2 * Math.PI * freq(m) * stride) / sr),
        a = 0,
        b = 0;
      for (let i = 0; i < n; i++) {
        let p = frame[i] + coeff * a - b;
        b = a;
        a = p;
      }
      chroma[m % 12] += Math.sqrt(Math.max(0, a * a + b * b - coeff * a * b));
    }
    let sum = chroma.reduce((a, b) => a + b) || 1;
    chroma.forEach((v, i) => {
      totals[i] += v / sum;
    });
    frames.push(chroma);
    if (frames.length % 60 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  return { key: guessKey(totals), frames, step };
}
export function chordAt(song, t, key) {
  if (song.changes)
    return chordNotes(
      key % 12,
      song.changes[Math.floor(t / song.bar) % song.changes.length],
    );
  if (!song.frames) return [];
  let i = Math.floor(t / song.step),
    top = 0,
    choice = [];
  for (let d of [0, -2, -4, 5, 7, -9]) {
    let ch = chordNotes((key + (key >= 12 ? 3 : 0)) % 12, d);
    let score = ch.reduce(
      (v, n) =>
        v +
        (song.frames[i]?.[n] || 0) +
        0.55 *
          ((song.frames[i - 1]?.[n] || 0) + (song.frames[i + 1]?.[n] || 0)),
      0,
    );
    if (score > top) {
      top = score;
      choice = ch;
    }
  }
  return choice;
}
// Render original guide arrangements in memory for sample-accurate seeking.
export function render(ctx, song, key, vocal = false) {
  const sr = 24000,
    out = ctx.createBuffer(1, Math.ceil(song.duration * sr), sr),
    a = out.getChannelData(0);
  const base = 48 + (key % 12),
    beat = song.beat;
  const samples = new Map();
  function add(time, note, dur, amp, voice = false) {
    let start = Math.round(time * sr),
      len = Math.min(a.length - start, Math.floor(sr * dur)),
      f = freq(note),
      p = 0;
    const id = note + "/" + len;
    let sound = samples.get(id);
    if (!sound) {
      sound = new Float32Array(len);
      const weights = Array.from(
        { length: 12 },
        (_, i) =>
          (0.6 +
            1.9 * Math.exp(-1 * (((i + 1) * f - 680) / 175) ** 2) +
            1.2 * Math.exp(-1 * (((i + 1) * f - 1120) / 190) ** 2)) /
          (i + 1),
      );
      for (let i = 0; i < len; i++) {
        const t = i / sr,
          env = Math.min(
            1,
            (len - i) / (sr * (voice ? 0.055 : 0.19)),
            t / (voice ? 0.065 : 0.012),
          );
        if (voice) {
          p +=
            ((2 * Math.PI * f) / sr) *
            (1 + 0.004 * Math.sin(32 * t) - 0.018 * Math.exp(-30 * t));
          let x = 0;
          for (let j = 0; j < weights.length; j++)
            x += weights[j] * Math.sin((j + 1) * p);
          sound[i] = env * x * (0.94 + 0.06 * Math.sin(12 * t));
        } else {
          p = 2 * Math.PI * f * t;
          sound[i] =
            env *
            Math.exp(-1.7 * t) *
            (Math.sin(p) +
              0.42 * Math.sin(p * 2.001) +
              0.15 * Math.sin(p * 3.003) +
              0.075 * Math.sin(p * 4.01));
        }
      }
      samples.set(id, sound);
    }
    for (let i = 0; i < len; i++) a[start + i] += amp * sound[i];
  }
  for (let l = 0; l < song.lines.length; l++) {
    let offset = song.lines[l].time;
    if (vocal) {
      let ns = song.melody[l % song.melody.length].split(" ");
      ns.forEach((s, i) => {
        if (s !== ".") {
          let j = i + 1;
          while (ns[j] === ".") j++;
          add(offset + i * beat, base + Number(s), (j - i) * beat, 0.14, true);
        }
      });
    } else
      for (let j = 0; j < 4; j++) {
        let d = song.changes[(4 * l + j) % song.changes.length],
          root = base + Math.abs(d),
          time = offset + j * song.bar;
        add(time, root - 12, song.bar * 1.35, 0.17);
        const notes = [0, 7, d < 0 ? 3 : 4, 12, 7, d < 0 ? 3 : 4, 7, 12];
        for (let q = 0; q < Math.round(song.bar / beat) * 2; q++)
          add(
            time + (q * beat) / 2,
            root + notes[q],
            1.7,
            0.095 * (q % 2 ? 0.68 : 1),
          );
      }
  }
  return out;
}
