# Crux

Open Crux.html directly in Chrome on a computer. Safari may work better for iPhone HEVC video. All models and the example are embedded. This is a local, single-tab app. Closing or reloading it clears the session, so export before closing.

## Record and import

1. Film one climber with the whole body in view. For motion estimates, use a level, fixed camera roughly perpendicular to the wall at normal playback speed. AirDrop or copy the original file from the phone.
2. Select **Import climb**. Use browser-playable MOV, MP4 or WebM, or a HEIC, JPEG or PNG still. If the codec is unsupported, export the clip as H.264 MP4. A Live Photo needs its video portion for movement analysis.
3. Enter the climber's height and mass. Set an assumed fraction of vertical load shared by the hands. Disable **Fixed camera** for pans, zooms and slow motion. Optional pixels per metre overrides height scaling. Choose a measured reference length in the climber's plane.
4. After the local pass, press Space to play and pause, or use the arrow keys to step between pose samples. Select a key frame or a point on the hand chart. Use the pencil to drag misidentified joints on a single sample. Changes update nearby derived values. Use Reset while editing to restore the original pose.
5. Export the CSV, single annotated PNG or JSON pose series. The numbers update during playback. Export does not render a new video.

## Calibrate against measured force

Prepare one CSV for each climb. Times are seconds. Left and right refer to the climber's own hands. Supply positive upward vertical support in newtons and zero for no contact. Sum simultaneous contacts separately for each hand. Do not mix in grip dynamometer readings, total force magnitude, model predictions or unrelated footage.

```csv
time_s,left_n,right_n
```

Open **Calibration** and load the CSV. If an event at sensor time 2.0 s occurs at 2.3 s in the video, set the offset to 0.3 s. Samples align to the nearest tracked image and multiple readings in a time bin are averaged. At least ten matched frames are needed to run the fit. Use many independent climbs to assess reliability.

**Test accuracy** evaluates a baseline or a saved model without changing it. **Fit to this climb** learns a regularized linear correction across both hands. Use **Add to fit** on additional recordings with the same baseline assumption and camera mode. Save the fit as JSON to reuse it in another session.

Keep a separate set of climbers, routes and sessions for evaluation. The app checks simple file fingerprints, so you must still exclude re-encodes and overlapping cuts yourself. Compare baseline and fitted mean absolute error, 90th percentile error and percentage inside your chosen tolerance. Test per climber, movement type, wall angle and camera setup. Only tracked samples with both wrists visible are scored. A high score on one clip cannot establish general accuracy.

## Interpretation

See **How it works** for equations and assumptions. Values are 2D scenarios. The tracker cannot verify which holds are loaded. Vertical support uses a torso proxy, and the hand model assumes the hands and feet provide all support. Ropes, assistance, contact changes, depth and camera motion can invalidate those assumptions. Elbow torque is the magnitude of the projected external moment of the assumed vertical load. Grip strength, internal joint loading and injury risk cannot be determined.

## Rebuild

With Node.js 22.12+ or 24, run `npm install`, `npm test`, then `npm run build` inside this directory. The output is Crux.html. The tests verify calculations with synthetic loads and do not establish sensor accuracy.

- src/tracker.js loads the embedded assets and samples poses locally.
- src/math.js computes metrics, selects moments, and fits and evaluates calibration.
- src/view.jsx renders synchronized playback, overlays and metrics.
- src/entry.jsx and src/dialogs.jsx manage the session, imports and exports.
- sample.mp4 is an edited excerpt of [Pavel Danilyuk's climbing video](https://www.pexels.com/video/slow-motion-video-of-a-female-climber-7591840/). example.json contains its precomputed landmarks and thumbnails. Demo measurements are illustrative.
- pose.task is [Google MediaPipe Pose Landmarker Full](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task). Third-party notices and decoder source links are included in the app.
