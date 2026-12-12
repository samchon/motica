import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCapturePlanRequest,
  IAutoMovieConstraintError,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionPickPoint,
  IAutoMovieInspectionTrail,
  IAutoMovieResult,
} from "@automovie/interface";
import {
  AutoMovieRenderCapture,
  AutoMovieRenderDraw,
  AutoMovieRenderInspection,
  AutoMovieRenderInspectionCamera,
  AutoMovieRenderInspectionOverlay,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderInspectionHandle,
} from "@automovie/render";
import * as THREE from "three";

import type { AutoMovieViewerInspector } from "../../inspector/AutoMovieViewerInspector";
import type { AutoMovieViewerInspectorPlayhead } from "../../inspector/AutoMovieViewerInspectorPlayhead";
import type { IAutoMovieViewerInspectorScene } from "../../inspector/IAutoMovieViewerInspectorScene";
import type { IAutoMovieViewerInspectorSceneHost } from "../../inspector/IAutoMovieViewerInspectorSceneHost";
import type { IInspectorBeauty } from "./IInspectorBeauty";
import type { IInspectorDiagnosticLog } from "./IInspectorDiagnosticLog";
import type { IInspectorLive } from "./IInspectorLive";
import type { IInspectorTransition } from "./IInspectorTransition";
import { assertInspectorRaster } from "./assertInspectorRaster";
import { changesObservedScene } from "./changesObservedScene";
import { createInspectorBeauty } from "./createInspectorBeauty";
import { createInspectorDiagnosticLog } from "./createInspectorDiagnosticLog";
import { createInspectorTransition } from "./createInspectorTransition";
import { disposeInspectorBeauty } from "./disposeInspectorBeauty";
import { disposeInspectorDiagnosticLog } from "./disposeInspectorDiagnosticLog";
import { disposeInspectorTransition } from "./disposeInspectorTransition";
import { drawInspectorBeauty } from "./drawInspectorBeauty";
import { finishInspectorTransition } from "./finishInspectorTransition";
import { firstInspectorSecond } from "./firstInspectorSecond";
import { followInspectorSize } from "./followInspectorSize";
import { inspectInspectorRequest } from "./inspectInspectorRequest";
import { installInspectorRequest } from "./installInspectorRequest";
import { isInspectorTransitionByShot } from "./isInspectorTransitionByShot";
import { messageOfInspectorError } from "./messageOfInspectorError";
import { observeInspectorDiagnostics } from "./observeInspectorDiagnostics";
import { overInspectorTransition } from "./overInspectorTransition";
import { placeInspectorTransition } from "./placeInspectorTransition";
import { readInspectorAddress } from "./readInspectorAddress";
import { readInspectorFacts } from "./readInspectorFacts";
import { readsInspectorPlacedScene } from "./readsInspectorPlacedScene";
import { releaseInspectorSteps } from "./releaseInspectorSteps";
import { reportInspectorLabels } from "./reportInspectorLabels";
import { resolveInspectorCamera } from "./resolveInspectorCamera";
import { writeInspectorInspection } from "./writeInspectorInspection";

/**
 * Mount a subject on the inspector's canvas and draw it every animation frame.
 *
 * Frames draw the playhead's second through the request's first view. The
 * instance is created at once and arrives later. On arrival the mount checks
 * its clock and raster, seeks it to the request's first second and waits until
 * it is ready there, lists its paths and that second's marks, applies the
 * newest request's inspection, sets the playhead's duration and second,
 * reports `ready` and schedules the first frame. When the scene refuses the
 * inspection, the mount applies the inspection of the request that asks for
 * nothing and reports the refusal through `refused`.
 *
 * Each frame advances a playing playhead by the wall time since the last
 * frame, follows the host's size, and redraws when the playhead's snapshot or
 * the request changed. A redraw places the instance; once the instance is
 * ready, it runs the subject's `beforeDraw` on a WebGL renderer, as the draw
 * host does, so surface feeds show the drawn second with the scene's own
 * materials, then updates the inspection with the second's marks, resolves the
 * view and renders. Beauty pictures draw through `drawInspectorBeauty` with
 * the subject's optics and indirect shading, as delivery draws one sample.
 * While a seek is pending no other starts, and the next frame seeks the newest
 * second, so a slow subject drops intermediate seconds. A trail request shares
 * Draw's bounded sampler; after sampling, the host restores the requested
 * pose, and a newer request or playhead jump discards the pending trace before
 * paint. A drawing error pauses playback and is reported once until a frame
 * draws again.
 *
 * The picture's aspect is the subject's raster, not the canvas's, so a view
 * frames what a capture of the same subject frames; the page gives the canvas
 * that aspect. The mount adds no listener and holds at most one pending frame,
 * so mounting, disposing and mounting again on one canvas, as React's
 * StrictMode runs an effect, leaves one renderer and one frame loop. A mount
 * disposed before its instance arrives or is ready disposes the instance then
 * and creates no renderer, and a seek that resolves after dispose draws
 * nothing.
 *
 * A subject with `beforeDraw` or `inspectPlaced` is sampled at the second
 * actually placed, before the inspection changes the scene. An inspection that
 * changes layers, materials, mark geometry or clipping is restored before the
 * seek and applied again after it; one that changes none of them, such as the
 * default request, stays applied and only updates its marks. An observed
 * subject's findings reach the report and the diagnostic log with the
 * playhead's playing flag and jump count, so uninterrupted playback can join
 * painted samples into an observed span. Its witness cubes are drawn under the
 * beauty shade unless `overlay(false)` hid them; hiding them stops no check
 * and no report.
 *
 * `placeInspectorTransition` places the subject with the shown shot last, so
 * diagnostics, marks, camera and inspection pictures follow it as in the draw
 * page. A plain beauty transition paints and holds its other layers first and
 * composites them by their `playbackLayersAt` weights under the full-strength
 * witness cubes, so a dissolve and a fade match delivery.
 *
 * The page draws the request's first view and first pass; the capture command
 * draws them all. While paused, the inspection places the labels the request
 * asks for on the picture's pixels and reports them in CSS pixels, with the
 * stamp's font pixel at least one CSS pixel of the canvas, as a capture keeps
 * it at least one sheet pixel; a named view with a focus frames what the focus
 * selects. While paused, `AutoMovieRenderInspection.pick` answers the points
 * the request picks on the placed scene through the painted camera, with a
 * scene-changing inspection lifted around the query, and `picks` reports them.
 *
 * @param props The subject and its name, the first request, the borrowed
 *   playhead, the canvas host and the report.
 * @returns The mount's request, overlay and release controls.
 */
export function mountInspectorScene(
  props: AutoMovieViewerInspector.ISceneProps,
): IAutoMovieViewerInspectorScene {
  const { host, playhead, report } = props;
  const diagnosticLog: IInspectorDiagnosticLog =
    createInspectorDiagnosticLog(report);
  const witnessCubes: ReturnType<
    typeof AutoMovieRenderInspectionOverlay.createDiagnosticOverlay
  > = AutoMovieRenderInspectionOverlay.createDiagnosticOverlay();
  let disposed: boolean = false;
  let witnesses: boolean = true;
  let wanted: IAutoMovieCapturePlanRequest = props.request;
  let live: IInspectorLive | undefined;
  let markFindings: readonly IAutoMovieConstraintError[] = [];
  function recordMarkFindings(findings: readonly IAutoMovieConstraintError[]): void {
    markFindings = findings;
  }
  let reportedTrails = false;
  let reportedPicks: boolean = false;
  let shadeDraw: AutoMovieRenderInspection.IPreparedShadeDraw | undefined;

  // The instance arrives later; one that arrives after dispose is released at once.
  props.subject
    .create()
    .then(async (instance: IAutoMovieRenderDrawScene): Promise<void> => {
      if (disposed) instance.dispose();
      else await arrive(instance);
    })
    .catch((error: unknown): void => {
      if (!disposed) report.error(messageOfInspectorError(error));
    });

  /**
   * Take an arrived instance into use once it is ready at its first second,
   * releasing it if anything fails.
   */
  async function arrive(instance: IAutoMovieRenderDrawScene): Promise<void> {
    let seconds: number;
    try {
      assertInspectorRaster(props.name, instance);
      const first: ReturnType<typeof firstSecond> = firstSecond(wanted, instance);
      if (!first.success) {
        if (!disposed) report.error(first.errors.map(({ reason }) => reason).join("\n"), first.errors);
        instance.dispose();
        return;
      }
      playhead.setDuration(instance.durationSeconds);
      playhead.seek(first.value);
      seconds = playhead.getSnapshot().seconds;
      await instance.seek(seconds);
    } catch (error) {
      if (!disposed) report.error(messageOfInspectorError(error));
      instance.dispose();
      return;
    }

    // A mount disposed while the subject got ready releases it unused.
    if (disposed) {
      instance.dispose();
      return;
    }
    const held: (() => void)[] = [(): void => instance.dispose()];
    try {
      // Facts are read before the inspection adds its own objects to the scene.
      const facts: IAutoMovieViewerInspectorScene.IFacts = readInspectorFacts({
        instance,
        seconds,
      });
      const { marks } = facts;

      const {
        renderer,
        compositor,
      }: IAutoMovieViewerInspectorSceneHost.ICreated = host.createRenderer();
      held.push((): void => renderer.dispose());
      const beauty: IInspectorBeauty = createInspectorBeauty();
      held.push((): void => disposeInspectorBeauty(beauty));
      const transition: IInspectorTransition = createInspectorTransition();
      held.push((): void => disposeInspectorTransition(transition));

      // The newest request, or the one that asks for nothing when the scene refuses it.
      let applied: IAutoMovieCapturePlanRequest =
        wanted.inspection.trail.length === 0
          ? wanted
          : {
              ...wanted,
              inspection: readInspectorAddress("").inspection,
            };
      let inspection: IAutoMovieRenderInspectionHandle;
      let refusal: string | null = null;
      try {
        inspection = inspectInspectorRequest({
          ...{ instance, renderer, marks },
          request: applied,
        });
      } catch (error) {
        refusal = messageOfInspectorError(error);
        applied = {
          ...readInspectorAddress(""),
          subject: wanted.subject,
        };
        wanted = applied;
        inspection = inspectInspectorRequest({
          ...{ instance, renderer, marks },
          request: applied,
        });
      }
      held.push((): void => inspection.restore());
      live = {
        instance,
        renderer,
        compositor,
        beauty,
        transition,
        resolveView: AutoMovieRenderInspectionCamera.createViewResolver(),
        resolveHeldView: AutoMovieRenderInspectionCamera.createViewResolver(),
        inspection,
        applied,
        readMarks: AutoMovieRenderDraw.prepareInspectionMarks(
          instance,
          applied.inspection,
          recordMarkFindings,
        ),
        frame: undefined,
        lastMs: undefined,
        drawn: undefined,
        size: undefined,
        dirty: true,
        seeking: false,
        trailRequestPending: false,
        error: null,
        labelled: false,
      };
      report.ready(facts);
      if (refusal !== null) report.refused(applied, refusal);
      report.legend([...inspection.legend]);
      live.frame = host.requestFrame(frame);
    } catch (error) {
      live = undefined;
      report.error(messageOfInspectorError(error));
      releaseInspectorSteps(held.reverse());
    }
  }

  /**
   * One animation frame: advance, follow the size, redraw when something
   * changed, schedule the next.
   */
  function frame(nowMs: number): void {
    const now: IInspectorLive | undefined = live;
    if (disposed || now === undefined) return;
    now.frame = undefined;
    const wall: number =
      now.lastMs === undefined ? 0 : (nowMs - now.lastMs) / 1000;
    now.lastMs = nowMs;
    playhead.advance(wall);

    const drawable: boolean = followInspectorSize(now, host.size());

    const snapshot: AutoMovieViewerInspectorPlayhead.ISnapshot =
      playhead.getSnapshot();
    if (drawable && !now.seeking && (now.dirty || snapshot !== now.drawn))
      draw(now, snapshot);
    now.frame = host.requestFrame(frame);
  }

  /**
   * Place one second and draw it once the subject is ready there; frames skip
   * drawing while a placement is pending.
   */
  function draw(
    now: IInspectorLive,
    snapshot: AutoMovieViewerInspectorPlayhead.ISnapshot,
  ): void {
    now.dirty = false;
    now.drawn = snapshot;
    now.seeking = true;
    const request: IAutoMovieCapturePlanRequest = wanted;
    const bindingTrails: boolean =
      now.trailRequestPending ||
      request.inspection.trail.length !== 0 ||
      now.applied.inspection.trail.length !== 0;
    function current(): boolean {
      const wantedPosition = playhead.getSnapshot();
      return (
        live === now &&
        wanted === request &&
        wantedPosition.jump === snapshot.jump &&
        wantedPosition.playing === snapshot.playing
      );
    }
    placePicture()
      .then((trails): void => {
        now.seeking = false;
        if (live !== now || (bindingTrails && !current())) return;
        paint(now, snapshot, bindingTrails ? { request, trails } : undefined);
      })
      .catch((error: unknown): void => {
        now.seeking = false;
        if (live === now && (!bindingTrails || current()))
          fail(now, snapshot, error);
      });

    async function placePicture(): Promise<IAutoMovieInspectionTrail[]> {
      // Sample the subject's objects before the previous inspection changes them.
      if (
        bindingTrails ||
        (readsInspectorPlacedScene(now.instance) &&
          changesObservedScene(now.applied.inspection))
      )
        now.inspection.restore();
      const trails: IAutoMovieInspectionTrail[] =
        request.inspection.trail.length === 0
          ? []
          : await AutoMovieRenderDraw.samplePlayedTrails(
              props.name,
              now.instance,
              request.inspection,
              snapshot.seconds,
              current,
            );
      if (bindingTrails && !current()) return [];
      // This last placement restores the actual playhead pose and any transition.
      await placeInspectorTransition(now.transition, {
        name: props.name,
        instance: now.instance,
        request: bindingTrails ? request.inspection : now.applied.inspection,
        compositor: now.compositor,
        seconds: snapshot.seconds,
        paint: (): void => {
          if (!bindingTrails || current())
            beauty(
              now,
              filmCamera(now, snapshot.seconds, now.resolveHeldView),
              snapshot.seconds,
            );
        },
      });
      return trails;
    }
  }

  /**
   * Draw the second the subject is now at through the applied request's first
   * view.
   */
  function paint(
    now: IInspectorLive,
    snapshot: AutoMovieViewerInspectorPlayhead.ISnapshot,
    traced?: IMountInspectorScenePaintTraced,
  ): void {
    const { instance } = now;
    markFindings = [];
    try {
      const authoredDiagnostics: IAutoMovieInspectionDiagnostics | undefined =
        AutoMovieRenderDraw.observeAutoMoviePlacedInspection(
          instance,
          snapshot.seconds,
          "viewer",
          undefined,
          isInspectorTransitionByShot(now.transition),
        );
      // The subject's render-target work, such as surface feeds, runs once on the placed scene's own materials before any shade applies, as the draw host runs it; only a WebGL renderer has render targets.
      if (now.compositor !== null)
        instance.beforeDraw?.(now.compositor, snapshot.seconds);
      let paintedTrails: readonly IAutoMovieInspectionTrail[] | undefined;
      const trailMarks:
        | ReturnType<typeof AutoMovieRenderInspection.markTrails>
        | undefined =
        traced === undefined
          ? undefined
          : AutoMovieRenderInspection.markTrails(
              traced.trails,
              snapshot.seconds,
            );
      if (traced !== undefined) {
        if (
          installInspection(now, traced.request, snapshot.seconds, trailMarks)
        ) {
          now.applied = traced.request;
          if (report.motionTrails !== undefined)
            paintedTrails = traced.trails.filter(
              (trail) => trail.motion !== undefined,
            );
        }
        now.trailRequestPending = false;
      } else if (
        readsInspectorPlacedScene(instance) &&
        (changesObservedScene(now.applied.inspection) ||
          changesObservedScene(wanted.inspection) ||
          writeInspectorInspection(wanted) !==
            writeInspectorInspection(now.applied))
      ) {
        now.inspection.restore();
        if (installInspection(now, wanted, snapshot.seconds))
          now.applied = wanted;
      } else now.inspection.update(now.readMarks?.(snapshot.seconds));
      const diagnostics: IAutoMovieInspectionDiagnostics | undefined =
        AutoMovieRenderDraw.reportMarkFindings(
          authoredDiagnostics, props.name, { filmTime: snapshot.seconds }, markFindings,
        );

      const camera: THREE.Camera = filmCamera(now, snapshot.seconds);
      const picks: IAutoMovieInspectionPick[] | null = pickPoints(
        now,
        snapshot,
        camera,
        trailMarks,
      );
      const shaded: boolean = now.applied.inspection.shade === "beauty";
      function shown(): void {
        return beauty(now, camera, snapshot.seconds);
      }
      // A composited transition takes its witness cubes over the composite, at full strength.
      const composited: boolean = shaded && finishInspectorTransition(now.transition, shown);
      const diagnosticLegend: ReturnType<typeof witnessCubes.render> =
        witnessCubes.render({
          scene: composited ? now.transition.displays.overlay : instance.scene,
          diagnostics: witnesses && shaded ? diagnostics : undefined,
          render: (): void => {
            // The beauty shade shows the delivered picture: the subject's optics, through the stage delivery draws with.
            if (composited) overInspectorTransition(now.transition, camera);
            else if (shaded) shown();
            else if (now.compositor !== null) {
              // The pipeline is mount-scoped; `dispose` releases it.
              shadeDraw ??= AutoMovieRenderInspection.prepareShadeDraw();
              shadeDraw.draw({
                renderer: now.compositor,
                webgl: true,
                scene: instance.scene,
                camera,
                shade: now.applied.inspection.shade,
                depth: now.applied.inspection.depth,
                pose: now.applied.inspection.pose,
                width: Math.round(now.size!.width * now.size!.pixelRatio),
                height: Math.round(now.size!.height * now.size!.pixelRatio),
              });
            } else now.renderer.render(instance.scene, camera);
          },
          width: now.size!.width,
          height: now.size!.height,
          stroke: now.applied.inspection.stroke,
        });
      if (diagnostics !== undefined) {
        observeInspectorDiagnostics(diagnosticLog, diagnostics, snapshot);
        report.diagnostics?.(diagnostics);
      }
      reportInspectorLabels({
        ...{ now, report, camera, diagnosticLegend },
        playing: snapshot.playing,
      });
      if (picks !== null) {
        reportedPicks = picks.length !== 0;
        report.picks?.(picks, snapshot.seconds);
      }
      if (paintedTrails !== undefined && paintedTrails.length !== 0) {
        reportedTrails = true;
        report.motionTrails?.(paintedTrails, snapshot.seconds);
      } else clearTrails(snapshot.seconds);
      if (now.error !== null) {
        now.error = null;
        report.error(null);
      }
    } catch (error) {
      fail(now, snapshot, error);
    }
  }

  /**
   * The applied view's camera at a placed second.
   */
  function filmCamera(
    now: IInspectorLive,
    seconds: number,
    resolveView: typeof AutoMovieRenderInspectionCamera.resolveView =
      now.resolveView,
  ): THREE.Camera {
    return resolveInspectorCamera({
      resolveView,
      instance: now.instance,
      text: now.applied.views[0]!,
      inspection: now.inspection,
      seconds,
    });
  }

  /**
   * Paint the placed scene's beauty picture through the stages delivery draws
   * one sample with.
   */
  function beauty(
    now: IInspectorLive,
    camera: THREE.Camera,
    seconds: number,
  ): void {
    drawInspectorBeauty(now.beauty, {
      renderer: now.renderer,
      instance: now.instance,
      camera,
      seconds,
      width: Math.floor(now.size!.width * now.size!.pixelRatio),
      height: Math.floor(now.size!.height * now.size!.pixelRatio),
    });
  }

  /**
   * Answer the applied request's picked points on the placed scene through the
   * painted camera, or null when nothing is to be reported.
   *
   * Picks are read while paused only, as labels are, since each one snapshots
   * the meshes its ray meets. They describe the delivered surfaces, so an
   * inspection that changes layers, materials or the scene's meshes is lifted
   * around the query and installed again with the same marks. While playing,
   * or once the request picks nothing, a prior report is cleared once with an
   * empty list.
   */
  function pickPoints(
    now: IInspectorLive,
    snapshot: AutoMovieViewerInspectorPlayhead.ISnapshot,
    camera: THREE.Camera,
    trailMarks:
      | ReturnType<typeof AutoMovieRenderInspection.markTrails>
      | undefined,
  ): IAutoMovieInspectionPick[] | null {
    const points: IAutoMovieCapturePlanRequest["inspection"]["pick"] =
      now.applied.inspection.pick;
    if (report.picks === undefined) return null;
    if (snapshot.playing || points.length === 0)
      return reportedPicks ? [] : null;
    const lifted: boolean = changesObservedScene(now.applied.inspection);
    if (lifted) now.inspection.restore();
    try {
      return points.map(
        (point: IAutoMovieInspectionPickPoint): IAutoMovieInspectionPick =>
          AutoMovieRenderInspection.pick({
            scene: now.instance.scene,
            camera,
            point,
          }),
      );
    } finally {
      if (lifted)
        installInspection(now, now.applied, snapshot.seconds, trailMarks);
    }
  }

  /** Clear the previous painted trace once when the selection loses it. */
  function clearTrails(seconds: number): void {
    if (!reportedTrails) return;
    reportedTrails = false;
    report.motionTrails?.([], seconds);
  }

  /**
   * Report a drawing error once until a frame draws again, and stop playback on
   * it.
   */
  function fail(
    now: IInspectorLive,
    snapshot: AutoMovieViewerInspectorPlayhead.ISnapshot,
    error: unknown,
  ): void {
    clearTrails(snapshot.seconds);
    if (snapshot.playing) playhead.pause();
    const message: string = messageOfInspectorError(error);
    if (message !== now.error) {
      now.error = message;
      report.error(message);
    }
  }

  /**
   * Install a request on the live subject; on refusal keep the applied one in
   * force and report the refusal.
   */
  function installInspection(
    now: IInspectorLive,
    request: IAutoMovieCapturePlanRequest,
    seconds: number,
    trailMarks?: ReturnType<typeof AutoMovieRenderInspection.markTrails>,
  ): boolean {
    return installInspectorRequest({
      ...{ now, request, seconds },
      reportMarkFindings: recordMarkFindings,
      ...(trailMarks === undefined ? {} : { trailMarks }),
      refused: (error: unknown): void => {
        wanted = now.applied;
        report.refused(now.applied, messageOfInspectorError(error));
      },
    });
  }

  function firstSecond(
    request: IAutoMovieCapturePlanRequest,
    instance: IAutoMovieRenderDrawScene,
  ): IAutoMovieResult<number, IAutoMovieCaptureAdmissionError, null> {
    if (request.cue === undefined)
      return { success: true, value: firstInspectorSecond(request) };
    const cue: ReturnType<typeof AutoMovieRenderCapture.resolveCue> = AutoMovieRenderCapture.resolveCue(
      {
        name: props.name,
        durationSeconds: instance.durationSeconds,
        ...(instance.playedCues === undefined
          ? {}
          : { playedCues: instance.playedCues }),
      },
      request.cue,
    );
    return cue.success ? { ...cue, value: cue.value.globalTime } : cue;
  }
  return {
    apply: (request: IAutoMovieCapturePlanRequest): void => {
      if (disposed || request === wanted) return;
      const previous: IAutoMovieCapturePlanRequest = wanted;
      wanted = request;
      const now: IInspectorLive | undefined = live;
      if (now === undefined) return;

      const next: ReturnType<typeof firstSecond> = firstSecond(request, now.instance);
      const prior: ReturnType<typeof firstSecond> = firstSecond(now.applied, now.instance);
      const refused = next.success ? (prior.success ? undefined : prior) : next;
      if (!next.success || !prior.success) {
        wanted = now.applied;
        const findings: readonly IAutoMovieCaptureAdmissionError[] = refused?.errors ?? [];
        report.refused(now.applied, findings.map(({ reason }) => reason).join("\n"), findings);
        return;
      }
      const nextSecond: number = next.value;
      const previousSecond: number = prior.value;

      if (request.inspection.trail.length === 0)
        clearTrails(playhead.getSnapshot().seconds);

      // Wait for the placed scene before binding a trail or observing an opted-in subject.
      now.trailRequestPending =
        now.trailRequestPending ||
        request.inspection.trail.length !== 0 ||
        previous.inspection.trail.length !== 0 ||
        now.applied.inspection.trail.length !== 0;
      if (now.instance.inspectPlaced !== undefined || now.trailRequestPending) {
        if (nextSecond !== previousSecond) playhead.seek(nextSecond);
        now.dirty = true;
        return;
      }

      // A generic subject keeps its inspection until its request changes.
      if (
        writeInspectorInspection(request) !==
        writeInspectorInspection(now.applied)
      ) {
        now.inspection.restore();
        const accepted: boolean = installInspection(
          now,
          request,
          playhead.getSnapshot().seconds,
        );
        if (!accepted) {
          now.dirty = true;
          return;
        }
        report.legend([...now.inspection.legend]);
      }
      if (nextSecond !== previousSecond) playhead.seek(nextSecond);
      now.applied = request;
      now.dirty = true;
    },
    overlay: (show: boolean): void => {
      if (disposed || show === witnesses) return;
      witnesses = show;
      if (live !== undefined) live.dirty = true;
    },
    dispose: (): void => {
      if (disposed) return;
      disposed = true;
      const now: IInspectorLive | undefined = live;
      live = undefined;
      if (now === undefined) return;
      releaseInspectorSteps([
        (): void => clearTrails(playhead.getSnapshot().seconds),
        (): void => {
          if (now.frame !== undefined) host.cancelFrame(now.frame);
          now.frame = undefined;
        },
        (): void => now.inspection.restore(),
        (): void => disposeInspectorTransition(now.transition),
        (): void => disposeInspectorBeauty(now.beauty),
        (): void => shadeDraw?.dispose(),
        (): void => now.renderer.dispose(),
        (): void => now.instance.dispose(),
        (): void => disposeInspectorDiagnosticLog(diagnosticLog),
        (): void => witnessCubes.dispose(),
      ]);
    },
  };
}

interface IMountInspectorScenePaintTraced {
  request: IAutoMovieCapturePlanRequest;
  trails: readonly IAutoMovieInspectionTrail[];
}
