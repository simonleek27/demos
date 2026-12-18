# [Browser experiments](https://simonleek27.github.io/demos/)

| Try it | What it does | Source |
| --- | --- | --- |
| [Tapdesk](https://simonleek27.github.io/demos/tapdesk/) | Type with hand tracking or the on-screen keyboard | [Camera keyboard](apps/tapdesk/) |
| [Crux](https://simonleek27.github.io/demos/crux/) | Replay a climb, inspect poses and explore load estimates | [Climbing analysis](apps/crux/) |
| [Overtone](https://simonleek27.github.io/demos/overtone/) | Sing with live harmonies or try the synthesized demo | [Harmony studio](apps/overtone/) |

The apps run in the browser. Audio, camera feeds and imported media stay on the device. Overtone sends song searches to LRCLIB. Tapdesk stores preferences and the draft in browser storage.

## Development

Use Node.js 24 and npm. Run `node publish.mjs` from the repository root to install missing dependencies and regenerate the site in `docs/`. Each app also builds a standalone HTML file in its own directory. Run `npm test` in each app directory to run its checks.

To preview, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs` and open [localhost](http://127.0.0.1:8000/). Use HTTPS when hosting for others so the browser can request device access. GitHub Pages serves the committed `docs/` directory on `main`.

The web builds load tracking models on demand. The collection page and preview images live directly in `docs/`. See each project for usage, third-party notices and limitations.
