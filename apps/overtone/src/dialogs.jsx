import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  Search,
  X,
  AudioLines,
  Music2,
  LoaderCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { songs, imported, keyName } from "./music";
import { Landscape } from "./art";

export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <div className="dialogbody">
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Library({ choose, close }) {
  const [tab, setTab] = useState(0),
    [q, setQ] = useState(""),
    [results, setResults] = useState([]),
    [status, setStatus] = useState(""),
    [title, setTitle] = useState(""),
    [lyrics, setLyrics] = useState("");
  const abort = useRef();
  useEffect(() => () => abort.current?.abort(), []);
  const search = async (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    abort.current?.abort();
    const controller = (abort.current = new AbortController()),
      timer = setTimeout(() => controller.abort(), 13000);
    setResults([]);
    setStatus("Searching…");
    try {
      const response = await fetch(
        "https://lrclib.net/api/search?q=" + encodeURIComponent(q.trim()),
        {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        },
      );
      if (!response.ok) throw Error();
      const rows = (await response.json())
        .filter((r) => r.syncedLyrics || r.plainLyrics)
        .map((r) =>
          imported(
            r.trackName,
            r.artistName,
            r.syncedLyrics || r.plainLyrics,
            r.duration,
          ),
        );
      setResults(rows);
      setStatus(
        rows.length
          ? ""
          : "No lyrics found. Try a shorter title or paste your own.",
      );
    } catch {
      setStatus(
        "Couldn’t reach LRCLIB. Check your connection or paste lyrics.",
      );
    } finally {
      clearTimeout(timer);
    }
  };
  return (
    <Modal title="Find a song" close={close}>
      <div className="tabs">
        {["Song library", "Paste lyrics"].map((t, i) => (
          <button
            key={i}
            className={i === tab ? "active" : ""}
            onClick={() => setTab(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <form onSubmit={search} className="searchbox">
            <input
              aria-label="Song or artist"
              autoFocus
              value={q}
              placeholder="Song title or artist"
              onChange={(e) => {
                setQ(e.target.value);
                if (!e.target.value) {
                  abort.current?.abort();
                  setResults([]);
                  setStatus("");
                }
              }}
            />
            <button
              className="primary"
              disabled={!q.trim() || status === "Searching…"}
            >
              <Search />
              Search
            </button>
          </form>
          <p>
            Search LRCLIB for lyrics, then add your own audio file or sing a
            cappella. Only your search goes online.
          </p>
          {status && q && (
            <p role="status" className="status">
              {status}
            </p>
          )}
          {results.length > 0 ? (
            <>
              <h3>Lyrics results</h3>
              <div className="results">
                {results.map((s, i) => (
                  <button className="choice" key={i} onClick={() => choose(s)}>
                    <Music2 />
                    <span>
                      <b>{s.title}</b>
                      <small>
                        {s.artist} · {s.synced ? "Timed" : "Plain"} lyrics
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h3>With accompaniment</h3>
              {songs.map((s, i) => (
                <button
                  className="choice"
                  key={s.title}
                  onClick={() => choose(s)}
                >
                  <Landscape theme={i} />
                  <span>
                    <b>{s.title}</b>
                    <small>
                      {keyName(s.key)} · {s.bpm} BPM
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </>
          )}
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const s = imported(
              title.trim() || "My song",
              "Custom lyrics",
              lyrics,
            );
            if (s.lines.length) choose(s);
          }}
        >
          <label>
            Song title
            <input
              placeholder="My song"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Lyrics
            <textarea
              rows="8"
              placeholder="One line at a time"
              required
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
            />
          </label>
          <p>
            Paste plain text or timestamped LRC lyrics. Plain lines are spaced
            evenly across the track. Click any line to jump there.
          </p>
          <button className="primary full" disabled={!lyrics.trim()}>
            <Check />
            Use lyrics
          </button>
        </form>
      )}
    </Modal>
  );
}
export function Settings({
  engine,
  ids,
  group,
  master,
  setMaster,
  save,
  close,
  devices,
  refresh,
}) {
  const [local, set] = useState(ids),
    [blend, change] = useState(group);
  useEffect(() => {
    refresh();
  }, []);
  const options = devices.filter(
    (d) =>
      d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications",
  );
  const available = options.filter((d) => !local.includes(d.deviceId));
  return (
    <Modal title="Audio settings" close={close}>
      <h3>Microphones</h3>
      {local.map((id, i) => (
        <div className="dev" key={i}>
          <select
            aria-label={"Microphone " + (i + 1)}
            value={id}
            onChange={(e) =>
              set(local.map((v, j) => (j === i ? e.target.value : v)))
            }
          >
            {local.length === 1 && (
              <option value="">System default microphone</option>
            )}
            {options.map((d, k) => (
              <option
                key={d.deviceId}
                value={d.deviceId}
                disabled={d.deviceId !== id && local.includes(d.deviceId)}
              >
                {d.label || "Mic " + (k + 1)}
              </option>
            ))}
            {id && !options.some((d) => d.deviceId === id) && (
              <option value={id}>Unavailable device</option>
            )}
          </select>
          {local.length > 1 && (
            <button
              aria-label="Remove microphone"
              className="icon"
              onClick={() => set(local.filter((_, k) => k !== i))}
            >
              <Trash2 />
            </button>
          )}
        </div>
      ))}
      {options.length > local.length && local.length < 4 && (
        <button
          className="smallbtn"
          onClick={() =>
            set(
              local[0]
                ? [...local, available[0].deviceId]
                : options.slice(0, 2).map((d) => d.deviceId),
            )
          }
        >
          <Plus />
          Add microphone
        </button>
      )}
      <p>
        {options.length < 2
          ? "Start the mic to reveal available devices. Connect another microphone to add a singer."
          : "Use one device per singer for independent pitch tracking. You can connect up to four."}
      </p>
      <label className="switch">
        <input
          type="checkbox"
          checked={blend}
          onChange={(e) => change(e.target.checked)}
        />
        Several singers share a mic
      </label>
      <p>
        This shifts each mic’s whole mix using the dominant pitch. It can’t
        isolate voices sharing a microphone.
      </p>
      <label className="master">
        Master volume <span>{master}%</span>
        <input
          aria-label="Master volume"
          type="range"
          style={{ "--value": master + "%" }}
          min="0"
          max="100"
          value={master}
          onChange={(e) => setMaster(+e.target.value)}
        />
      </label>
      <p>
        Use wired headphones to reduce delay and prevent feedback. Your audio
        stays on this device.
      </p>
      <button className="primary full" onClick={() => save(local, blend)}>
        <AudioLines />
        {engine.inputs.some((x) => x.stream) ? "Apply to live mics" : "Done"}
      </button>
    </Modal>
  );
}
