# Direct film optics

## Camera response

<!-- @reference `IAutoMovieFilmOptics`, `AutoMovieToneMapping` and `AutoMovieEngineExposure` own the response inputs and limits. -->

Return the camera response through the film's `optics` as [source layout](../../development/source-layout.md#source) places it. Set the exposure, white balance and tone curve for the adopted look. Set glare and ASC CDL grade when the look calls for them. With no optics the render uses the renderer's own response. Film shading and a scene medium require optics.

Under the adopted [metering rule](../../production/project-context.md#finishing-approach), meter the key subject with `AutoMovieEngineExposure.meterAutoMovieIlluminance`. Use `autoMovieIncidentEv100` when direct light gives a positive lux reading. Check exposure in beauty for lighting the meter cannot see, such as a sky image or occlusion. Check cuts with `checkAutoMovieExposureContinuity`, grouped by screenplay scene. Set `change: true` only for a screenplay exposure cue. Review diagnostics and record the reason for any deliberate change you retain.

## Focus and motion blur

<!-- @reference `AutoMovieEngineCamera.resolveAutoMovieLensAt` defines the focus marks. `AutoMovieRenderDrawFilm.IBeauty.sample` and `AutoMovieRenderDrawFilm.accumulateSamples` in `@automovie/render` hold each placed layer's optics through its shutter samples. -->

Set `fNumber` and `focus` on a frame action when the shot calls for depth of field. Resolve `optics.lens` with `AutoMovieEngineCamera.resolveAutoMovieLensAt`. Pass shot-local `time` and the camera's world position and forward axis at that time. Use timed marks or a wider depth of field for moving subjects. The resolver reads world-space marks and does not track them.

Set `shutter` for the desired motion blur. Use `samples` for shutter or lens blur. Resolve optics for each contributing shot at the output frame. The renderer places the scene and camera at each sample while holding the frame's optics. Check focus and blur on consecutive beauty frames around fast moves and cuts.

### Pan speed

Measure a fast pan in frame widths per second. Adjust [RED's starting point](https://www.reddigitalcinema.com/red-101/camera-panning-speed) of one frame width in seven seconds at 24 fps and 180° to the shot's cadence and shutter. Judge judder in continuous playback. If it obscures the shot, adjust the path, edit or shutter.
