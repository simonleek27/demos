# Overtone

Open the supplied Overtone.html in Chrome. Use wired headphones and start with the volume low. Try demo plays a synthesized guide vocal through the live processor. Start mic asks for browser permission and sends your mic to your headphones. Stop mic releases the selected inputs.

## Singing

* Press play for the built-in accompaniment. Clicking a lyric jumps to that line. Changing the key on a built-in song also changes the accompaniment.
* Choose Quartet to add a third, a perfect fifth and a bass octave. Smart duet picks one upper harmony, favoring a chord tone. The pitch shifter keeps vocal vibrato and any tuning errors. It can sound synthetic, especially on the bass part.
* Find song looks up lyrics on [LRCLIB](https://lrclib.net/docs). Search sends your query to that service. Studio audio stays local. You can also paste plain text or timestamped LRC lyrics.
* Search results contain lyrics only. Add a matching audio file, ideally an instrumental in the same arrangement. Imported audio stays at its original pitch. The key control overrides the estimate for harmonies. With no backing file, play advances the lyrics silently. Plain lyrics use approximate, evenly spaced timing.
* In Audio settings, pick a separate input device for each singer. If devices are hidden, allow mic access first. Browser and hardware support for simultaneous devices varies. The mixer controls each part across all inputs. For two singers and four parts, try Smart duet with two mics.
* If several people share a microphone, enable the shared mic option. It shifts the combined signal using the dominant pitch. Separate pitches on a shared mic may confuse the tracker. Use a separate device per singer for independent shifts.

## Development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev` for a loopback development server. Run `npm test` for pitch, interval, key estimation, synthesis and timing checks. Run `npm run build` to create Overtone.html in this folder. The standalone app includes the font, audio processor and third-party notices. The build regenerates src/inline.js, so rerun the prepare script after editing the processor during development.

- src/processor.js handles pitch detection and synchronized overlapping audio grains.
- src/audio.js manages microphone streams, playback, stereo mixing and dynamics.
- src/music.js contains the guide arrangements, lyric parser and key and chord estimates.
- src/studio.jsx, src/dialogs.jsx, src/art.jsx and src/studio.css implement the interface.

Local file access to microphone and AudioWorklet varies by browser. If needed, use the development server or serve the built file over HTTPS. Ear-to-ear latency depends on the device and browser. Wireless headphones can add an audible delay.
