import { processor } from "./inline";
import { chordAt, render, guessKey } from "./music";
export const modes = {
  Quartet: [1, 1, 1, 1],
  "Smart duet": [1, 1, 0, 0],
  "Third above": [1, 1, 0, 0],
  "Fifth above": [1, 0, 1, 0],
  Trio: [1, 1, 1, 0],
};
export class Engine {
  constructor() {
    this.inputs = [];
    this.startAt = 0;
    this.profile = Array(12).fill(0);
    this.learned = null;
    this.lastKeyTime = 0;
    this.cache = {};
    this.generation = 0;
  }
  async ready() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext({ latencyHint: "interactive" }));
      const url =
        "data:text/javascript;charset=utf-8," + encodeURIComponent(processor);
      this.loaded = ctx.audioWorklet.addModule(url);
      const mix = (this.mix = ctx.createGain()),
        limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -10;
      limit.ratio.value = 12;
      limit.attack.value = 0.002;
      limit.release.value = 0.15;
      limit.knee.value = 6;
      mix.connect(limit).connect(ctx.destination);
      this.music = ctx.createGain();
      this.music.connect(mix);
      this.parts = [0, -0.42, 0.42, 0].map((p, i) => {
        const bus = ctx.createGain(),
          pan = ctx.createStereoPanner();
        pan.pan.value = p;
        bus.connect(pan).connect(mix);
        if (i) {
          const filter = ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.value = i === 3 ? 2700 : 6800;
          filter.Q.value = 0.4;
          filter.connect(bus);
          bus.inputFilter = filter;
        }
        return bus;
      });
      this.apply();
    }
    await Promise.all([this.ctx.resume(), this.loaded]);
  }
  apply() {
    if (!this.parts || !this.config) return;
    const { mode, levels, muted, volume, master } = this.config;
    const set = (node, value) =>
      node.gain.setTargetAtTime(value, this.ctx.currentTime, 0.015);
    this.parts.forEach((g, i) =>
      set(
        g,
        muted[i]
          ? 0
          : (levels[i] * 0.008 * modes[mode][i]) /
              Math.sqrt(Math.max(1, this.inputs.length)),
      ),
    );
    set(this.music, volume * 0.007);
    set(this.mix, master * 0.01);
  }
  add(source, stream) {
    const ctx = this.ctx;
    const node = new AudioWorkletNode(ctx, "choir", {
      numberOfOutputs: 4,
      outputChannelCount: [1, 1, 1, 1],
      channelCount: 1,
      channelCountMode: "explicit",
    });
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 70;
    source.connect(hp).connect(node);
    this.parts.forEach((g, i) => node.connect(g.inputFilter || g, i));
    let obj = { source, stream, node, hp, level: 0, freq: 0 };
    node.port.onmessage = ({ data }) => {
      Object.assign(obj, data);
      if (!data.freq || this.config.song.key != null || this.config.key != null)
        return;
      const t = ctx.currentTime;
      this.profile[data.note % 12] += 0.045;
      if (this.learned == null) this.learned = data.note % 12;
      if (t - this.lastKeyTime > 2) {
        this.lastKeyTime = t;
        if (this.profile.filter((x) => x > 0.13).length >= 4)
          this.learned = guessKey(this.profile);
        this.profile = this.profile.map((x) => x * 0.87);
      }
    };
    this.inputs.push(obj);
    this.apply();
    this.update();
    return obj;
  }
  drop(obj) {
    if (!obj) return;
    obj.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    obj.source.disconnect();
    obj.hp.disconnect();
    obj.node.disconnect();
    obj.node.port.postMessage({ stop: true });
    obj.node.port.close();
    this.inputs = this.inputs.filter((x) => x !== obj);
    this.apply();
  }
  stopMics() {
    this.generation++;
    for (let o of this.inputs.slice()) if (o.stream) this.drop(o);
  }
  async openMics(ids, onEnd) {
    this.stopMics();
    const ticket = this.generation;
    await this.ready();
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error("Open Overtone in Chrome to enable microphone access.");
    try {
      for (let id of ids) {
        if (ticket !== this.generation) return false;
        let stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: id ? { exact: id } : undefined,
            channelCount: 1,
            echoCancellation: false,
            autoGainControl: false,
            noiseSuppression: false,
            latency: 0,
          },
        });
        if (ticket !== this.generation) {
          stream.getTracks().forEach((t) => t.stop());
          return false;
        }
        try {
          let track = stream.getAudioTracks()[0];
          this.add(this.ctx.createMediaStreamSource(stream), stream);
          track.onended = () => {
            this.stopMics();
            onEnd();
          };
        } catch (e) {
          stream.getTracks().forEach((t) => t.stop());
          throw e;
        }
      }
    } catch (e) {
      if (ticket !== this.generation) return false;
      this.stopMics();
      throw e;
    }
    return true;
  }
  get key() {
    return this.config.key ?? this.config.song.key ?? this.learned ?? 0;
  }
  update() {
    const { mode, song, group } = this.config,
      key = this.key;
    let chord = this.playing ? chordAt(song, this.time(), key) : [];
    let message = {
      key,
      smart: mode === "Smart duet",
      chord,
      group: group && !this.demo,
    };
    const tag = JSON.stringify(message);
    for (let o of this.inputs)
      if (o.tag !== tag) {
        o.node.port.postMessage(message);
        o.tag = tag;
      }
  }
  time() {
    return this.playing ? Math.max(0, this.ctx.currentTime - this.startAt) : 0;
  }
  stop() {
    this.playing = false;
    if (this.guide) {
      this.guide.stop();
      this.guide.disconnect();
      this.guide = null;
    }
    if (this.demo) {
      this.demo.source.stop();
      this.drop(this.demo);
      this.demo = null;
    }
    this.update();
  }
  play(offset, demo) {
    this.stop();
    const ctx = this.ctx,
      { song } = this.config;
    if (song.kind === "studio") {
      if (this.cache.song !== song || this.cache.key !== this.key)
        this.cache = {
          song,
          key: this.key,
          music: render(ctx, song, this.key),
        };
      if (demo && !this.cache.vox)
        this.cache.vox = render(ctx, song, this.key, true);
    }
    const make = (buffer) => {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      return s;
    };
    const music = song.kind === "studio" ? this.cache.music : song.buffer;
    if (music) {
      this.guide = make(music);
      this.guide.connect(this.music);
    }
    if (demo) this.demo = this.add(make(this.cache.vox));
    const start = ctx.currentTime + 0.025;
    this.startAt = start - offset;
    this.guide?.start(start, offset);
    this.demo?.source.start(start, offset);
    this.playing = true;
    this.update();
  }
}
