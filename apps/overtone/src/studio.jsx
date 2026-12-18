import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Mic,
  MicOff,
  Play,
  Square,
  SlidersHorizontal,
  Headphones,
  AudioLines,
  ChevronDown,
  Search,
  Repeat,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Pause,
  Music2,
  LoaderCircle,
  Layers,
  Upload,
  ChevronRight,
  Info,
  X,
  Disc3,
  BookOpen,
} from "lucide-react";
import { Engine, modes } from "./audio";
import { songs, keys, keyName, names, analyze } from "./music";
import { Landscape, Wave, Mark } from "./art";
import { Library, Settings, Modal } from "./dialogs";
import { font } from "./inline";
import "./studio.css";
const face = new FontFace("DM Sans", "url(" + font + ")", {
  weight: "100 900",
});
document.fonts.add(face);
face.load();
const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const engine = new Engine();
function Select({ label, value, options, change, children, cls = "" }) {
  return (
    <span className={"select " + cls}>
      {children}
      <ChevronDown size={15} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </span>
  );
}
function LyricView({ song, time, seek, playing }) {
  const ref = useRef(),
    lock = useRef(0);
  const index = song.lines.findLastIndex((l) => l.time <= time + 0.06);
  useEffect(() => {
    let el = ref.current;
    const follow = () => {
      if (Date.now() < lock.current && playing) return;
      let y = el.children[Math.max(0, index)]?.offsetTop || 0;
      el.scrollTo({
        top: Math.max(0, y - el.clientHeight * 0.31),
        behavior: playing ? "smooth" : "instant",
      });
    };
    follow();
    const timer = setTimeout(follow, 3300);
    return () => clearTimeout(timer);
  }, [index, song, playing]);
  return (
    <div
      className="lyrics"
      ref={ref}
      onWheel={() => (lock.current = Date.now() + 3200)}
      onTouchMove={() => (lock.current = Date.now() + 3200)}
    >
      {song.lines.map((l, i) => (
        <button
          onClick={() => {
            lock.current = 0;
            seek(l.time);
          }}
          className={index === i ? "current" : ""}
          aria-current={index === i}
          key={i}
        >
          {l.text}
        </button>
      ))}
    </div>
  );
}
function Studio() {
  const [song, setSong] = useState(songs[0]),
    [key, setKey] = useState(null),
    [mode, setMode] = useState("Quartet");
  const [levels, setLevels] = useState([85, 65, 55, 40]),
    [muted, setMuted] = useState([false, false, false, false]);
  const [mic, setMic] = useState("off"),
    [demo, setDemo] = useState(false),
    [playing, setPlaying] = useState(false),
    [time, setTime] = useState(0),
    [repeat, setRepeat] = useState(false);
  const [master, setMaster] = useState(65),
    [volume, setVolume] = useState(58),
    [modal, show] = useState(""),
    [group, setGroup] = useState(false);
  const [ids, setIds] = useState([""]),
    [devices, setDevices] = useState([]),
    [error, setError] = useState(""),
    [reading, setReading] = useState(false);
  const [meters, setMeters] = useState([]),
    file = useRef(),
    messageTimer = useRef(),
    loadToken = useRef(0),
    volumeMemory = useRef(volume);
  const live = mic === "on",
    busy = mic === "busy",
    active = live || demo,
    studio = song.kind === "studio";
  engine.config = { song, key, mode, levels, muted, volume, master, group };
  useEffect(() => {
    engine.apply();
    engine.update();
  }, [mode, key, levels, muted, volume, master, group, song]);
  const notify = (msg) => {
    setError(msg);
    clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => setError(""), 7900);
  };
  const refresh = async () => {
    try {
      setDevices(
        (await navigator.mediaDevices.enumerateDevices()).filter(
          (d) => d.kind === "audioinput",
        ),
      );
    } catch {}
  };
  useEffect(() => {
    let cleanup = () => {
      engine.stopMics();
      engine.stop();
      setPlaying(false);
      setDemo(false);
      setMic("off");
    };
    window.addEventListener("pagehide", cleanup);
    navigator.mediaDevices?.addEventListener("devicechange", refresh);
    return () => {
      window.removeEventListener("pagehide", cleanup);
      navigator.mediaDevices?.removeEventListener("devicechange", refresh);
    };
  }, []);
  useEffect(() => {
    const timer = setInterval(() => {
      if (engine.playing) {
        const t = engine.time();
        if (t >= song.duration) {
          if (repeat) {
            engine.play(0, !!engine.demo);
            setTime(0);
          } else {
            engine.stop();
            setPlaying(false);
            setDemo(false);
            setTime(0);
          }
        } else setTime(t);
      }
      engine.update();
      setMeters(
        engine.inputs.map(({ level, note, freq, ints }) => ({
          level,
          note,
          freq,
          ints,
        })),
      );
    }, 48);
    if (!playing && !active) {
      clearInterval(timer);
      setMeters([]);
    }
    return () => clearInterval(timer);
  }, [playing, active, song, repeat]);
  function pause() {
    engine.stop();
    setPlaying(false);
    setDemo(false);
  }
  function seek(t) {
    t = Math.max(0, Math.min(song.duration - 0.02, t));
    setTime(t);
    if (engine.playing) engine.play(t, !!engine.demo);
  }
  async function play(isDemo = false) {
    try {
      await engine.ready();
      engine.play(time >= song.duration - 0.1 ? 0 : time, isDemo);
      setPlaying(true);
      setDemo(isDemo);
    } catch (e) {
      notify("Audio could not start. Open this file in Chrome and try again.");
      console.error(e);
    }
  }
  async function start(list = ids) {
    if (engine.demo) {
      pause();
      setTime(0);
    }
    setMic("busy");
    setError("");
    try {
      if (
        await engine.openMics(list, () => {
          setMic("off");
          notify("A microphone disconnected. Check Audio settings.");
        })
      ) {
        setMic("on");
        refresh();
      }
    } catch (e) {
      setMic("off");
      notify(
        e.name === "NotAllowedError"
          ? "Mic access was denied. Allow microphone access in browser and system settings, then retry."
          : e.name === "NotFoundError"
            ? "No mic found. Connect a microphone and try again."
            : "Couldn’t open the selected microphone. Check Audio settings and try the system default.",
      );
    }
  }
  function choose(s) {
    pause();
    setTime(0);
    setKey(null);
    engine.learned = null;
    engine.profile.fill(0);
    engine.lastKeyTime = 0;
    engine.cache = {};
    setSong(s);
    show("");
    setError("");
    loadToken.current++;
    setReading(false);
  }
  async function load(e) {
    let f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    const ticket = ++loadToken.current;
    setReading(true);
    pause();
    try {
      await engine.ready();
      const buffer = await engine.ctx.decodeAudioData(await f.arrayBuffer()),
        info = await analyze(buffer);
      if (ticket !== loadToken.current) return;
      let lines = song.synced
        ? song.lines
        : song.lines.map((l, i) => ({
            ...l,
            time: (i * buffer.duration) / song.lines.length,
          }));
      choose({
        ...song,
        lines,
        duration: buffer.duration,
        buffer,
        file: f.name,
        ...info,
      });
      notify(
        "Estimated " +
          keyName(info.key) +
          ". You can change the harmony key above the lyrics.",
      );
    } catch {
      notify("Unable to decode that track. Try an MP3 or WAV file.");
    } finally {
      if (ticket === loadToken.current) setReading(false);
    }
  }
  const strongest = meters.reduce((m, v) => (v.level > m.level ? v : m), {
    level: 0,
  });
  const detected = strongest.freq && strongest.ints;
  const smart = mode === "Smart duet",
    index = song.lines.findLastIndex((l) => l.time <= time + 0.08);
  const changeKey = (v) => {
    setKey(v === "" ? null : +v);
    engine.config.key = v === "" ? null : +v;
    if (studio && playing) engine.play(time, demo);
    engine.update();
  };
  const parts = ["Lead", smart ? "Smart harmony" : "Third", "Fifth", "Bass"];
  const sub = [
    "Original voice",
    smart ? "Third or fifth" : "Third above",
    "Fifth above",
    "Octave below",
  ];
  const keyOptions = [
    ["", "Auto" + (song.key != null ? " · " + keyName(song.key) : "")],
    ...Array.from({ length: studio ? 12 : 24 }, (_, i) => [i, keyName(i)]),
  ];
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="wordmark">
            <Mark />
            Overtone
          </div>
          <div className="tools">
            <span>
              <Headphones />
              Headphones recommended
            </span>
            <button className="smallbtn" onClick={() => show("audio")}>
              <SlidersHorizontal />
              Audio settings
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <section className="left">
          <div className="monitor">
            <Wave engine={engine} />
            <div className="monitorhead">
              <span className={"statuspill " + (active ? "on" : "")}>
                <i />
                {demo
                  ? "Demo"
                  : busy
                    ? "Connecting"
                    : live
                      ? ids.length > 1
                        ? ids.length + " mics live"
                        : "Mic live"
                      : "Mic off"}
              </span>
              <div className="pitch">
                {active && detected ? (
                  <>
                    <b>{names(strongest.note)}</b>
                    {Math.round(strongest.freq)} Hz
                  </>
                ) : (
                  <>
                    <AudioLines />
                    {active ? "Listening…" : "Pitch monitor"}
                  </>
                )}
              </div>
            </div>
            <div className="monitorfoot">
              <button
                className="start"
                onClick={() => {
                  if (live || busy) {
                    engine.stopMics();
                    setMic("off");
                  } else start();
                }}
              >
                {busy ? (
                  <LoaderCircle className="spin" />
                ) : live ? (
                  <MicOff />
                ) : (
                  <Mic />
                )}
                {busy ? "Cancel" : live ? "Stop mic" : "Start mic"}
              </button>
              {!live && !busy && studio && (
                <button
                  className="demo"
                  onClick={() => {
                    if (demo) {
                      pause();
                      setTime(0);
                    } else play(true);
                  }}
                >
                  {demo ? (
                    <Square fill="currentColor" />
                  ) : (
                    <Play fill="currentColor" />
                  )}
                  {demo ? "Stop demo" : "Try demo"}
                </button>
              )}
              <div className="level" aria-label="Input level">
                {Array.from({ length: 22 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      opacity:
                        i < Math.min(22, strongest.level * 120) ? 1 : 0.28,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
          <section className="card mixer">
            <header>
              <h2>Voice mixer</h2>
              <Select
                cls="preset"
                label="Harmony mode"
                value={mode}
                change={(v) => {
                  setMode(v);
                  setMuted([false, false, false, false]);
                }}
                options={Object.keys(modes).map((m) => [m, m])}
              >
                <Layers />
                {mode}
              </Select>
            </header>
            <div className="channels">
              {parts.map((p, i) => {
                const enabled = modes[mode][i],
                  off = muted[i] || !enabled;
                return (
                  <div
                    key={i}
                    className={"channel ch" + i + (off ? " muted" : "")}
                  >
                    <div className="badge">
                      <Mark part={i} />
                    </div>
                    <div className="part">
                      <b>{p}</b>
                      <small>{sub[i]}</small>
                    </div>
                    <span className="readout">
                      {!off && detected
                        ? names(strongest.note + strongest.ints[i])
                        : ""}
                    </span>
                    <input
                      aria-label={p + " volume"}
                      type="range"
                      min="0"
                      max="100"
                      value={levels[i]}
                      style={{ "--value": levels[i] + "%" }}
                      onChange={(e) => {
                        setLevels(
                          levels.map((v, k) => (i === k ? +e.target.value : v)),
                        );
                        if (!enabled) setMode("Quartet");
                        setMuted(
                          muted.map((v, k) =>
                            i === k ? false : !modes[mode][k] || v,
                          ),
                        );
                      }}
                    />
                    <span className="percent">{levels[i]}%</span>
                    <button
                      className="icon"
                      aria-label={(off ? "Enable " : "Mute ") + p}
                      title={(off ? "Enable " : "Mute ") + p}
                      onClick={() => {
                        if (!enabled) {
                          setMuted(
                            muted.map((v, k) =>
                              i === k ? false : !modes[mode][k] || v,
                            ),
                          );
                          setMode("Quartet");
                        } else
                          setMuted(muted.map((v, k) => (i === k ? !v : v)));
                      }}
                    >
                      {off ? <VolumeX /> : <Volume2 />}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </section>
        <section className="card song">
          <header>
            <h2>Song</h2>
            <button className="smallbtn" onClick={() => show("songs")}>
              <Search />
              Find song
            </button>
          </header>
          <div className="now">
            <Landscape theme={Math.max(0, songs.indexOf(song))} />
            <div className="meta">
              <h1 title={song.title}>{song.title}</h1>
              <p>{song.artist}</p>
              <div>
                <Select
                  cls="key"
                  label="Song key"
                  value={key ?? ""}
                  options={keyOptions}
                  change={changeKey}
                >
                  <Music2 />
                  {key == null && song.key == null
                    ? active && engine.learned != null
                      ? "Auto · " + keyName(engine.key)
                      : "Auto key"
                    : keyName(engine.key)}
                </Select>
                <span>
                  {studio
                    ? song.bpm + " BPM"
                    : song.synced
                      ? "Timed lyrics"
                      : "Approx. timing"}
                </span>
              </div>
            </div>
          </div>
          {!studio && (
            <button
              className="upload"
              disabled={reading}
              title={song.file || ""}
              onClick={() => file.current.click()}
            >
              {reading ? <LoaderCircle className="spin" /> : <Upload />}
              {reading
                ? "Analyzing audio…"
                : song.buffer
                  ? "Replace backing track"
                  : "Lyrics only · Add backing track"}
              <ChevronRight />
            </button>
          )}
          <input
            type="file"
            accept="audio/*"
            hidden
            ref={file}
            onChange={load}
          />
          <LyricView song={song} time={time} playing={playing} seek={seek} />
          <div className="transport">
            <div className="timeline">
              <span>{clock(time)}</span>
              <input
                aria-label="Song position"
                type="range"
                min="0"
                step=".05"
                max={song.duration}
                value={time}
                style={{ "--value": (time / song.duration) * 100 + "%" }}
                onChange={(e) => seek(+e.target.value)}
              />
              <span>{clock(song.duration)}</span>
            </div>
            <div className="controls">
              <button
                title="Repeat song"
                aria-label="Repeat song"
                aria-pressed={repeat}
                className={"icon " + (repeat ? "selected" : "")}
                onClick={() => setRepeat(!repeat)}
              >
                <Repeat />
              </button>
              <div>
                <button
                  title="Previous line"
                  aria-label="Previous line"
                  className="icon"
                  onClick={() =>
                    seek(
                      song.lines[
                        Math.max(
                          0,
                          index -
                            (time - (song.lines[index]?.time || 0) < 1 ? 1 : 0),
                        )
                      ]?.time || 0,
                    )
                  }
                >
                  <SkipBack fill="currentColor" />
                </button>
                <button
                  aria-label={
                    playing
                      ? "Pause"
                      : studio || song.buffer
                        ? "Play song"
                        : "Start lyrics"
                  }
                  title={
                    playing
                      ? "Pause"
                      : studio || song.buffer
                        ? "Play song"
                        : "Start lyrics without audio"
                  }
                  className="play"
                  onClick={() => (playing ? pause() : play())}
                >
                  {playing ? (
                    <Pause fill="currentColor" />
                  ) : (
                    <Play fill="currentColor" />
                  )}
                </button>
                <button
                  title="Next line"
                  aria-label="Next line"
                  className="icon"
                  onClick={() => seek(song.lines[index + 1]?.time ?? 0)}
                >
                  <SkipForward fill="currentColor" />
                </button>
              </div>
              <button
                title="Backing volume"
                aria-label="Backing volume"
                className="icon"
                onClick={() => show("volume")}
              >
                {volume ? <Volume2 /> : <VolumeX />}
              </button>
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <span>
          <i />
          {active
            ? demo
              ? "Synthesized vocal demo"
              : group
                ? "Shared mic mode"
                : ids.length + " live input" + (ids.length > 1 ? "s" : "")
            : "Audio processed on this device"}
        </span>
        <button onClick={() => show("help")}>
          <Info />
          How it works
        </button>
      </footer>
      {modal === "songs" && <Library choose={choose} close={() => show("")} />}
      {modal === "audio" && (
        <Settings
          {...{ engine, ids, group, master, setMaster, devices, refresh }}
          close={() => show("")}
          save={(list, g) => {
            setGroup(g);
            setIds(list);
            show("");
            if (live && JSON.stringify(ids) !== JSON.stringify(list))
              start(list);
          }}
        />
      )}
      {modal === "volume" && (
        <Modal title="Backing volume" close={() => show("")}>
          <div className="trackvolume">
            <button
              className="icon"
              aria-label="Toggle backing mute"
              onClick={() => {
                if (volume) volumeMemory.current = volume;
                setVolume(volume ? 0 : volumeMemory.current);
              }}
            >
              {volume ? <Volume2 /> : <VolumeX />}
            </button>
            <input
              type="range"
              style={{ "--value": volume + "%" }}
              aria-label="Backing volume"
              value={volume}
              onChange={(e) => setVolume(+e.target.value)}
            />
            {volume}%
          </div>
          {!studio && !song.buffer && (
            <p>
              Add a backing track to hear music. The play button advances the
              lyrics on its own.
            </p>
          )}
        </Modal>
      )}
      {modal === "help" && (
        <Modal title="How it works" close={() => show("")}>
          <h3>Sing with the group</h3>
          <p>
            Wear wired headphones and start with the volume low. Press Start
            mic, allow access, then sing. Press play for accompaniment on a
            built-in song or added track. Try demo sends a synthetic singing
            tone through the same harmonizer.
          </p>
          <h3>Choose your parts</h3>
          <p>
            Quartet adds two voices above you and a bass octave. Smart duet
            picks a third or fifth using your pitch, the key and available
            chords. The third adjusts to the scale and chord. The fifth stays
            seven semitones above you. Use the speaker icons to mute individual
            parts.
          </p>
          <h3>Bring your own song</h3>
          <p>
            Find song searches for lyrics. Add a matching audio file to estimate
            the key and chords. Without music, Auto key learns from the notes
            you sing. Pick a key manually for better results. Changing the key
            transposes built-in music and only adjusts harmonies for imported
            tracks.
          </p>
          <h3>Sing with friends</h3>
          <p>
            In Audio settings, add a separate mic for each singer or enable
            shared mic mode for a group. The monitor shows the loudest input.
            Multiple pitches in one mic can make tracking less accurate.
          </p>
        </Modal>
      )}
      {error && (
        <div role="status" className="toast">
          {error}
          <button aria-label="Dismiss" onClick={() => setError("")}>
            <X />
          </button>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<Studio />);
