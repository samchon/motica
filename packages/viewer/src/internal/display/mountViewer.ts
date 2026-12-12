import {
  AutoMovieRenderSceneRenderMode,
  AutoMovieRenderSceneResource,
  AutoMovieRenderSceneShadow,
} from "@automovie/render";
import * as THREE from "three";

import type { AutoMovieViewerDisplay } from "../../display/AutoMovieViewerDisplay";
import type { AutoMovieViewer } from "../../mount/AutoMovieViewer";
import { controlDisplayFrame } from "./controlDisplayFrame";
import { createDisplayClock } from "./createDisplayClock";
import { createViewportResize } from "./createViewportResize";
import { publishDisplayFrame } from "./publishDisplayFrame";
import { redrawDisplayFrame } from "./redrawDisplayFrame";
import { releaseViewer } from "./releaseViewer";

/**
 * Mount a WebGL viewer on a canvas: keep its viewport in step, run the frame
 * loop through the producer and publish completed frames. A failure while
 * mounting releases what was created.
 *
 * @param canvas Canvas to draw into.
 * @param scene Scene to render.
 * @param camera Camera whose aspect follows the canvas.
 * @param onFrame Producer called with each frame's scene seconds.
 * @param options Graphics context and frame producer settings.
 * @returns The handle that controls and releases the mount.
 */
export function mountViewer(
  canvas: HTMLCanvasElement,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  onFrame: AutoMovieViewer.FrameProducer,
  options?: AutoMovieViewer.IMountOptions,
): AutoMovieViewer.IHandle {
  const renderer: THREE.WebGLRenderer = new THREE.WebGLRenderer({
    canvas,
    antialias: options?.antialias ?? true,
    preserveDrawingBuffer: options?.preserveDrawingBuffer ?? false,
  });
  let running: boolean = true;
  let scheduled: number | undefined;
  let frameControl: AutoMovieViewerDisplay.IFrameControl | undefined;
  try {
    const resize: ReturnType<typeof createViewportResize> =
      createViewportResize({ renderer, camera });
    function synchronizeViewport(): boolean {
      return resize(
        canvas.clientWidth || 1,
        canvas.clientHeight || 1,
        options?.pixelRatio ??
          (window.devicePixelRatio > 0 ? window.devicePixelRatio : 1),
      );
    }
    synchronizeViewport();

    let startMs: number | null = null;
    const clock: AutoMovieViewerDisplay.IClock = createDisplayClock();
    let timeOffset: number = 0;
    let lastCompleted:
      | Omit<AutoMovieViewerDisplay.ICompletedFrame, "control">
      | undefined;
    let completions: number = 0;
    function active(): void {
      if (!running) throw new Error("The mounted viewer is closed.");
    }
    const ownedControl: AutoMovieViewerDisplay.IFrameControl =
      controlDisplayFrame({
        camera,
        currentSeconds: (): number => clock.current(),
        assertActive: active,
        rebase: (seconds: number): void => {
          timeOffset = seconds;
          startMs = null;
        },
        redraw,
        freezeCompleted: options?.freezeCompleted,
      });
    frameControl = ownedControl;
    const control: NonNullable<
      AutoMovieViewerDisplay.ICompletedFrame["control"]
    > = ownedControl.control;
    function draw(seconds: number, explicitDraw: boolean = false): void {
      active();
      clock.run(seconds, (): void => {
        const handled: boolean = onFrame(seconds) === true;
        if (!running) return;
        if (!handled) {
          AutoMovieRenderSceneRenderMode.guardRetirement(scene);
          AutoMovieRenderSceneShadow.guardRetirement(scene, renderer);
          renderer.render(scene, camera);
        }
        // Explicit handled redraws are admitted by the enclosing freshness
        // boundary, or by the original producer's own completeFrame call.
        // Automatic completion here would relabel an unchanged untimed record.
        if (handled && explicitDraw) return;
        complete(
          handled
            ? undefined
            : { scene, camera, pass: "beauty", elapsedSeconds: seconds },
          explicitDraw ? seconds : undefined,
          explicitDraw,
        );
      });
    }
    function complete(
      ordinary?: Omit<AutoMovieViewerDisplay.ICompletedFrame, "control">,
      seconds?: number,
      explicitDraw: boolean = false,
    ): void {
      active();
      const completed:
        | Omit<AutoMovieViewerDisplay.ICompletedFrame, "control">
        | undefined = options?.completedFrame?.() ?? ordinary;
      if (completed !== undefined)
        publishCompleted(completed, seconds, explicitDraw);
    }
    function publishCompleted(
      completed: Omit<AutoMovieViewerDisplay.ICompletedFrame, "control">,
      seconds?: number,
      explicitDraw: boolean = false,
    ): void {
      active();
      if (!explicitDraw && completed === lastCompleted) return;
      if (
        seconds !== undefined &&
        completed.elapsedSeconds !== undefined &&
        seconds !== completed.elapsedSeconds
      )
        throw new Error(
          "Requested completion time differs from the original producer's completed time.",
        );

      // An idle handled frame has not advanced the published viewport clock.
      const elapsedSeconds: number = clock.complete(
        seconds ?? completed.elapsedSeconds,
      );
      lastCompleted = completed;
      ++completions;
      publishDisplayFrame({
        canvas,
        frame: { ...completed, elapsedSeconds, control },
        explicitDraw,
      });
    }
    function redraw(seconds: number = clock.current()): void {
      active();
      clock.run(seconds, (): void => {
        redrawDisplayFrame({
          seconds,
          options: {
            completedCount: (): number => completions,
            completedSeconds: (): number => clock.current(),
            readFrame: ():
              | Omit<AutoMovieViewerDisplay.ICompletedFrame, "control">
              | undefined => options?.completedFrame?.(),
            produce: (time: number): void => {
              if (options?.redrawCompleted !== undefined)
                options.redrawCompleted(time);
              else draw(time, true);
            },
            publish: (
              frame: Omit<AutoMovieViewerDisplay.ICompletedFrame, "control">,
              time: number,
            ): void => publishCompleted(frame, time, true),
          },
        });
      });
    }

    const stop: () => void = AutoMovieRenderSceneRenderMode.restoreOnce(
      (): void => {
        releaseViewer(renderer, scene, (): void => {
          running = false;
          if (scheduled !== undefined) cancelAnimationFrame(scheduled);
          scheduled = undefined;
          ownedControl.dispose();
        });
      },
    );
    function loop(nowMs: number): void {
      scheduled = undefined;
      if (!running) return;
      if (startMs === null) startMs = nowMs;
      try {
        if (synchronizeViewport() && completions > 0) redraw(clock.current());
        ownedControl.frame((): void =>
          draw(timeOffset + (nowMs - startMs!) / 1000),
        );
        if (running) scheduled = requestAnimationFrame(loop);
      } catch (error) {
        AutoMovieRenderSceneRenderMode.restoreState([stop], { error });
      }
    }
    scheduled = requestAnimationFrame(loop);

    return {
      renderer,
      completeFrame: (seconds: number | undefined): void => {
        active();
        function publish(): void {
          complete({ scene, camera, pass: "beauty" }, seconds, true);
        }
        if (seconds === undefined) publish();
        else clock.run(seconds, publish);
      },
      stop,
    };
  } catch (error) {
    AutoMovieRenderSceneRenderMode.restoreState(
      [
        (): void => {
          running = false;
          if (scheduled !== undefined) cancelAnimationFrame(scheduled);
        },
        (): void => {
          frameControl?.dispose();
        },
        (): void => {
          AutoMovieRenderSceneResource.releaseRenderer(renderer);
        },
      ],
      { error },
    );
  }
}
