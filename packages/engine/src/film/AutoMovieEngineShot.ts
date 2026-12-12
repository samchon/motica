import {
  IAutoMovieActionCall,
  IAutoMovieActionTarget,
  IAutoMovieCamera,
  IAutoMovieClip,
  IAutoMovieCompiledFormation,
  IAutoMovieConstraintViolation,
  IAutoMovieFormationMotion,
  IAutoMovieInteractionEvent,
  IAutoMovieLight,
  IAutoMovieMotion,
  IAutoMoviePerformance,
  IAutoMovieQuaternion,
  IAutoMovieSceneNode,
  IAutoMovieScript,
  IAutoMovieShot,
  IAutoMovieShotPerformance,
  IAutoMovieSkeleton,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  type IAutoMovieActionSynthesizer,
  type IAutoMovieCompiledPerformance,
  type IAutoMovieCoupleObjects,
  type IAutoMovieDefinedShot,
  type IAutoMovieEnginePerformShotActionPlan,
  type IAutoMovieEnginePerformShotGateContext,
  type IAutoMovieFootfall,
  type IAutoMoviePerformShotProps,
  type IAutoMoviePerformedShot,
  type IAutoMovieConstraintError,
  type IAutoMovieResult,
  type IAutoMovieResolvePerformShotTarget,
  type IAutoMovieResumeActorSynthesisRuntime,
  type IAutoMovieShotDefinition,
  type IAutoMovieStagedSet,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import { bindPreviousActorSynthesis } from "../internal/actor-synthesis/bindPreviousActorSynthesis";
import { positionalTargetFault } from "../internal/actor-synthesis/positionalTargetFault";
import type { ICameraCompilation } from "../internal/camera-moves/ICameraCompilation";
import { compilePerformShotCameras } from "../internal/camera-moves/compilePerformShotCameras";
import { readTargetPoint } from "../internal/film-shared/readTargetPoint";
import { appendLightMotionsArtifact } from "../internal/shot-artifacts/appendLightMotionsArtifact";
import { appendPolygonBodyCuesArtifact } from "../internal/shot-artifacts/appendPolygonBodyCuesArtifact";
import { EVENT_KIND_ORDER } from "../internal/shot-compilation/EVENT_KIND_ORDER";
import type { ILaunchOutcome } from "../internal/shot-compilation/ILaunchOutcome";
import type { IShotSynthesisTable } from "../internal/shot-compilation/IShotSynthesisTable";
import { compilePerformShotLaunches } from "../internal/shot-compilation/compilePerformShotLaunches";
import { copyPolygonBodyCue } from "../internal/shot-compilation/copyPolygonBodyCue";
import { gatePerformShotActions } from "../internal/shot-compilation/gatePerformShotActions";
import { gatePerformShotBlocking } from "../internal/shot-compilation/gatePerformShotBlocking";
import { gatePerformShotCamera } from "../internal/shot-compilation/gatePerformShotCamera";
import { gatePerformShotCompiledMotions } from "../internal/shot-compilation/gatePerformShotCompiledMotions";
import { gatePerformShotFrameOverlaps } from "../internal/shot-compilation/gatePerformShotFrameOverlaps";
import { gatePerformShotRegionOverlaps } from "../internal/shot-compilation/gatePerformShotRegionOverlaps";
import { gatePerformShotScript } from "../internal/shot-compilation/gatePerformShotScript";
import { performShotFootfalls } from "../internal/shot-compilation/performShotFootfalls";
import { plantPerformShotStanceFeet } from "../internal/shot-compilation/plantPerformShotStanceFeet";
import { prepareShotSynthesis } from "../internal/shot-compilation/prepareShotSynthesis";
import { readShotSynthesis } from "../internal/shot-compilation/readShotSynthesis";
import { scenePlacements } from "../internal/shot-compilation/scenePlacements";
import { validateTargetIds } from "../internal/shot-compilation/validateTargetIds";
import { admitPerformShotSurfaces } from "../internal/shot-practicals/admitPerformShotSurfaces";
import { compilePerformShotPracticalLights } from "../internal/shot-practicals/compilePerformShotPracticalLights";
import { describeInvalidValue } from "../internal/validation-diagnostics/describeInvalidValue";
import { admitShotEditorialMarkers } from "../internal/validation-shared/admitShotEditorialMarkers";
import { foldConstraintFindings } from "../internal/validation-shared/foldConstraintFindings";
import { toValidation } from "../internal/validation-shared/toValidation";
import { AutoMovieEngineSkeletonPose } from "../kinematics/AutoMovieEngineSkeletonPose";
import { AutoMovieEnginePositionalTargetShape } from "../perform/AutoMovieEnginePositionalTargetShape";
import { AutoMovieEnginePopulationFormation } from "../populationRuntime/AutoMovieEnginePopulationFormation";
import { AutoMovieEngineText } from "../text/AutoMovieEngineText";
import { AutoMovieEngineProductionValidation } from "../validation/AutoMovieEngineProductionValidation";
import { AutoMovieEngineViolationCollector } from "../validation/AutoMovieEngineViolationCollector";
import { AutoMovieEngineCoupling } from "./AutoMovieEngineCoupling";
import { AutoMovieEngineFlame } from "./AutoMovieEngineFlame";
import { AutoMovieEngineGate } from "./AutoMovieEngineGate";
import { AutoMovieEnginePerformance } from "./AutoMovieEnginePerformance";

/** Define and perform a shot and resolve its targets. */
export namespace AutoMovieEngineShot {
  /**
   * Register one coding-agent-authored shot under `id`.
   *
   * Returns a new record of exactly id, scene, contract and build; the id
   * argument is authoritative and extra definition fields are dropped. The
   * builder is not called and values are not validated here; compileDefinedShot
   * owns those phases and their structured diagnostics. Reading definition
   * fields can invoke author-supplied accessors, so registration does not
   * sandbox module evaluation. The contract and builder are shared by
   * reference.
   */
  export function defineShot<Context>(
    id: string,
    definition: IAutoMovieShotDefinition<Context>,
  ): IAutoMovieDefinedShot<Context> {
    return {
      id,
      scene: definition.scene,
      contract: definition.contract,
      build: definition.build,
    };
  }

  /**
   * Fold one beat's action calls into an {@link IAutoMovieShot} through
   * {@link compilePerformance}, gating both sides of the seam.
   *
   * The performing list is `revise.final` when the revise pass produced one and
   * `draft` otherwise. The stages run in order, and the first stage group that
   * reports a violation returns every violation of that group and stops:
   *
   * 1. Input: unique script beat ids, the shot's `lightMotions` against the staged
   *    lights and its polygon body cues against staged rigs, flame cues by
   *    {@link admitPerformShotFlames}, a planned beat, a positive duration,
   *    authored editorial markers, every action by
   *    {@link gatePerformShotActions}, the live camera's moves by
   *    {@link gatePerformShotFrameOverlaps}, the blocking by
   *    {@link gatePerformShotBlocking}, the cameras by
   *    {@link gatePerformShotCamera}, and then practical surface and surface
   *    graphic tracks against the staged nodes, the registered models and the
   *    live camera that gate chose by {@link admitPerformShotSurfaces}, so a
   *    feed of the shot's own camera is an authoring finding.
   * 2. Synthesis: only an admitted input reaches the synthesizer, which runs
   *    once per performed action and actor; same-actor content overlaps are
   *    then refused by {@link gatePerformShotRegionOverlaps}.
   * 3. Launches: each flight is solved and its recoil scheduled and
   *    synthesized by {@link compilePerformShotLaunches}.
   * 4. Performance: the stage list compiles, stance feet are planted by
   *    {@link plantPerformShotStanceFeet}, every channel a region mask would
   *    drop is reported at the author's `region` (or `onHit`) field, and every
   *    clip must pass `validateMotion` against its rig, both by
   *    {@link gatePerformShotCompiledMotions}.
   * 5. Coupling: per-beat `attachTo` handoffs and staged mounts are baked by
   *    {@link coupleObjects}.
   * 6. Authored object clips are gated by {@link gateAuthoredObjectMotions}.
   * 7. Practical lights bind staged emitters to the final object clips and share
   *    light channel admission with authored clips.
   * 8. Cameras: the live camera's move and each coverage take compile through the
   *    framing grammar, subjects measured by
   *    {@link createPerformShotSubjectFramer}, and any physical clearance
   *    envelope is checked by {@link compileCameraClearanceReports}.
   *
   * A shot with no frame action is locked off on the scene's first camera.
   * Positional targets resolve against every staged placement, cameras
   * included, so an actor may look down the lens, but a camera performs only
   * frame. Only a camera subject may name a formation. The assembled artifact
   * is checked independently and a failure throws as a compilation defect. This
   * does not prove every possible authored failure was located earlier: typed
   * outer containers, generated event-id collisions, mutable callbacks and
   * downstream arithmetic remain distinct exception boundaries.
   */
  export function performShot(
    props: IAutoMoviePerformShotProps,
  ): IAutoMoviePerformedShot {
    const staged: IAutoMovieStagedSet = props.staged;
    const performance: IAutoMoviePerformance = props.performance;
    const skeleton: (node: string) => IAutoMovieSkeleton | null = props.skeleton;
    const out: IAutoMovieViolationCollector =
      new AutoMovieEngineViolationCollector();
    function blocked(): boolean {
      return out.items.some(
        (finding: IAutoMovieConstraintViolation): boolean => finding.severity === "error",
      );
    }
    function failure(): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
      return { success: false, value: null, ...foldConstraintFindings(out.items) };
    }
    const formationMotions: readonly IAutoMovieFormationMotion[] =
      props.formationMotions ?? [];
    const formationById: Map<string, IAutoMovieCompiledFormation> = new Map(
      (props.formations ?? []).map(
        (
          formation: IAutoMovieCompiledFormation,
        ): [string, IAutoMovieCompiledFormation] => [formation.id, formation],
      ),
    );
    const rotations: Map<string, IAutoMovieQuaternion> = new Map(
      staged.scene.nodes.map(
        (node: IAutoMovieSceneNode): [string, IAutoMovieQuaternion] => [
          node.id,
          node.transform.rotation,
        ],
      ),
    );
    const context: IAutoMovieEnginePerformShotGateContext = {
      out,
      staged,
      performance,
      base:
        performance.revise.final !== null
          ? "$input.revise.final"
          : "$input.draft",
      skeleton,
      hasActorContext: props.hasActorContext,
      gaits: props.gaits,
      nodeIds: new Set(rotations.keys()),
      cameraIds: new Set(
        staged.scene.cameras.map((camera: IAutoMovieCamera): string => camera.id),
      ),
      nodePositions: scenePlacements(staged.scene),
      formationById,
      formationPoints: new Map(
        [...formationById].map(
          ([id, formation]: [string, IAutoMovieCompiledFormation]): [
            string,
            IAutoMovieVector3,
          ] => [
            id,
            AutoMovieEnginePopulationFormation.prepareTransformFormationPoint(
              formation.centroid,
              formation.anchor,
              formation.facingDeg,
            )(
              AutoMovieEnginePopulationFormation.prepareSampleFormationMotion(
                formationMotions,
                id,
              )(0),
            ),
          ],
        ),
      ),
      targetAt: props.targetAt,
    };

    // 1. Input.
    const beat: IAutoMovieScript["beats"][number] | undefined =
      gatePerformShotScript(context, props.script);
    const lightMotions: IAutoMovieClip[] | undefined =
      props.lightMotions === undefined ? undefined : [...props.lightMotions];
    appendLightMotionsArtifact(
      lightMotions,
      "$input.lightMotions",
      new Map(
        staged.scene.lights.map(
          (light: IAutoMovieLight): [string, IAutoMovieLight["type"]] => [
            light.id,
            light.type,
          ],
        ),
      ),
      out.items,
    );
    if (beat === undefined)
      out.push(
        "type",
        "$input.beat",
        `beat "${describeInvalidValue(performance.beat)}" must be one of the script's beats`,
        performance.beat,
      );
    if (performance.duration <= 0)
      out.push(
        "range",
        "$input.duration",
        `shot duration must be > 0 seconds, but was ${describeInvalidValue(performance.duration)}`,
        performance.duration,
      );
    const editorialMarkers: IAutoMovieShot["editorialMarkers"] =
      admitShotEditorialMarkers(
        performance.editorialMarkers,
        performance.duration,
        out.items,
      );
    appendPolygonBodyCuesArtifact(
      props.polygonBodyCues,
      staged.scene.nodes,
      performance.duration,
      out,
      skeleton,
    );
    const polygonBodyCues: IAutoMovieShot["polygonBodyCues"] =
      !blocked()
        ? props.polygonBodyCues?.map(copyPolygonBodyCue)
        : undefined;
    const flames: IAutoMovieShot["flames"] = AutoMovieEngineFlame.admitPerformShotFlames(
      props,
      staged.scene.nodes,
      performance.duration,
      out,
    );
    const actions: IAutoMovieActionCall[] =
      performance.revise.final ?? performance.draft;
    const plan: IAutoMovieEnginePerformShotActionPlan = gatePerformShotActions(
      context,
      actions,
    );
    gatePerformShotFrameOverlaps(context, plan.frames);
    if (props.blocking !== undefined)
      gatePerformShotBlocking(
        context,
        props.blocking,
        plan.stageActions,
        plan.frames,
      );
    const cameras: ICameraCompilation = gatePerformShotCamera(context, {
      liveCamera: plan.liveCamera,
      frames: plan.frames,
      coverage: props.blocking?.coverage ?? [],
    });
    // Surfaces come after the camera gate, so a feed of the live camera it chose
    // is refused here as an authoring finding.
    const surfaces: Pick<
      IAutoMovieShot,
      "practicalSurfaces" | "surfaceGraphics" | "fonts"
    > = admitPerformShotSurfaces(
      props,
      staged.scene.nodes,
      performance.duration,
      out,
      {
        ids: context.cameraIds,
        ...(cameras.liveCamera === null ? {} : { shot: cameras.liveCamera }),
      },
    );
    if (blocked()) return failure();

    // 2. Synthesis: every performed action once, after the input is admitted,
    // then the content each actor's overlapping actions author.
    const bound: IAutoMovieActionSynthesizer = bindPreviousActorSynthesis(
      props.synthesize,
      props.previous,
      (action, actor, finding): void => {
        const located: IAutoMovieConstraintError = {
          ...finding,
          location: {
            ...finding.location,
            subject: finding.location?.subject ?? actor,
            act: finding.location?.act ?? action.verb,
          },
        };
        out.items.push(located);
      },
    );
    const synthesize: IAutoMovieActionSynthesizer = (
      action: IAutoMovieActionCall,
      actor: string,
    ): IAutoMovieMotion | null => bound(action, actor, props.previous);
    const synthesis: IShotSynthesisTable = prepareShotSynthesis(
      actions,
      synthesize,
    );
    const motionOf: IAutoMovieActionSynthesizer = readShotSynthesis(synthesis);
    gatePerformShotRegionOverlaps(context, actions, motionOf);
    if (blocked()) return failure();

    // 3. Launches.
    const launched: ILaunchOutcome = compilePerformShotLaunches(
      context,
      plan,
      synthesis,
      synthesize,
      rotations,
    );
    if (blocked()) return failure();
    const objectMotions: IAutoMovieClip[] = launched.clips;
    const events: IAutoMovieInteractionEvent[] = launched.events;

    // 4. Performance.
    const compiled: IAutoMovieCompiledPerformance = AutoMovieEnginePerformance.compilePerformance(
      plan.stageActions,
      motionOf,
    );
    const motions: Record<string, IAutoMovieMotion> = compiled.performances;
    const plants: IAutoMoviePerformedShot.IPlant[] =
      plantPerformShotStanceFeet(
        {
          staged,
          motions,
          previous: props.previous,
          skeleton,
          jointAxes: props.jointAxes,
          restFrames: props.restFrames,
        },
        { duration: performance.duration, out },
      );
    gatePerformShotCompiledMotions(
      out,
      compiled,
      plan.stageActionPaths,
      skeleton,
    );
    if (blocked()) return failure();

    // 5. Admitted parent rigs can prepare only their demanded attachment ancestry.
    const coupled: IAutoMovieCoupleObjects.IResult =
      AutoMovieEngineCoupling.coupleObjects({
        attachments: plan.attachments,
        mounts: staged.mounts,
        scene: staged.scene,
        motions,
        skeleton,
        jointAxes: props.jointAxes,
        restFrames: props.restFrames,
        prepareRig: AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution,
        duration: performance.duration,
      });
    objectMotions.push(...coupled.clips);
    events.push(...coupled.events);
    out.items.push(...coupled.violations);
    if (blocked()) return failure();

    // 6. Authored object clips, once the performed and baked nodes are settled.
    const authored: readonly IAutoMovieClip[] = props.objectMotions ?? [];
    out.items.push(
      ...AutoMovieEngineGate.gateAuthoredObjectMotions({
        scene: staged.scene,
        props: props.props,
        clips: authored,
        baked: objectMotions,
        performed: new Set(Object.keys(motions)),
        duration: performance.duration,
        path: "$input.objectMotions",
      }),
    );
    if (blocked()) return failure();
    objectMotions.push(...authored);

    // 7. Bind practical lights to the completed object clips.
    const resolvedLightMotions: IAutoMovieClip[] | undefined =
      compilePerformShotPracticalLights(
        { ...props, flames },
        objectMotions,
        lightMotions,
        out,
      );
    if (blocked()) return failure();

    // 8. Cameras.
    const liveCamera: string = cameras.liveCamera!;
    const camera: Pick<
      IAutoMovieShot,
      "cameraMotion" | "cameraIntent" | "coverage" | "cameraClearance"
    > = compilePerformShotCameras(context, {
      liveCamera,
      frames: plan.frames,
      coverageJobs: cameras.coverageJobs,
      scope: props.shotId ?? performance.beat,
      frameFormat: props.frameFormat,
      models: props.models,
      formationMotions,
      motions,
      objectMotions,
      rotations,
      runtime: props.cameraClearance,
    });
    if (blocked()) return failure();

    const footfalls: IAutoMovieFootfall[] = performShotFootfalls(plants);
    // Keys keep their historical order, because the artifact is serialized.
    const shot: IAutoMovieShot = {
      id: props.shotId ?? `shot:${performance.beat}`,
      name: beat!.name,
      scene: staged.scene.id,
      camera: liveCamera,
      cameraMotion: camera.cameraMotion,
      performances: Object.entries(motions).map(
        ([node, motion]: [
          string,
          IAutoMovieMotion,
        ]): IAutoMovieShotPerformance => ({
          node,
          motion: motion.id,
          startOffset: 0,
        }),
      ),
      objectMotions,
      ...(resolvedLightMotions === undefined
        ? {}
        : { lightMotions: resolvedLightMotions }),
      ...surfaces,
      ...(flames === undefined ? {} : { flames }),
      ...(polygonBodyCues === undefined ? {} : { polygonBodyCues }),
      events: [...events].sort(
        (a: IAutoMovieInteractionEvent, b: IAutoMovieInteractionEvent): number =>
          a.time - b.time ||
          EVENT_KIND_ORDER[a.kind] - EVENT_KIND_ORDER[b.kind] ||
          AutoMovieEngineText.compareCodeUnits(a.id, b.id),
      ),
      ...(footfalls.length === 0 ? {} : { footfalls }),
      ...(editorialMarkers === undefined ? {} : { editorialMarkers }),
      cameraIntent: camera.cameraIntent,
      coverage: camera.coverage,
      ...(camera.cameraClearance === undefined
        ? {}
        : { cameraClearance: camera.cameraClearance }),
      duration: performance.duration,
    };

    const assembled: IAutoMovieConstraintValidation = AutoMovieEngineProductionValidation.validateShotArtifact(
      shot,
      staged.scene,
      new Set(
        Object.values(motions).map(
          (motion: IAutoMovieMotion): string => motion.id,
        ),
      ),
    );
    if (assembled.success === false)
      throw new Error(
        `performShot produced a shot that violates the shot artifact contract, which is an engine defect rather than an authoring fault: ${assembled.errors
          .slice(0, 5)
          .map(
            (item: IAutoMovieConstraintViolation): string =>
              `${item.kind} at ${item.path}: ${item.expected}`,
          )
          .join("; ")}`,
      );
    out.items.push(...(assembled.warnings ?? []));
    return toValidation(out.items, (): IAutoMoviePerformedShot.IData => ({
      shot,
      motions,
      plants,
    }));
  }

  /** Gate one positional target and resolve it to a world point, or null. */
  export function resolvePerformShotTarget(
    context: Pick<
      IAutoMovieEnginePerformShotGateContext,
      | "out"
      | "nodeIds"
      | "nodePositions"
      | "formationPoints"
      | "formationById"
      | "skeleton"
      | "hasActorContext"
      | "targetAt"
    >,
    props: IAutoMovieResolvePerformShotTarget.IProps,
  ): IAutoMovieVector3 | null {
    const target: IAutoMovieActionTarget = props.target;
    const path: string = props.path;
    const subject: string = props.subject;
    if (props.formationsFramed === false && target.kind === "group") {
      const named: readonly string[] = target.formations ?? [];
      if (named.length > 0) {
        context.out.push(
          "type",
          path,
          `${subject} must resolve to a point (${AutoMovieEnginePositionalTargetShape}), but its group names formation ${named
            .map((formation: string): string => `"${formation}"`)
            .join(
              ", ",
            )}: a formation is a mass a camera frames, not one body with one point to aim at; name the staged nodes to aim at instead`,
          target,
        );
        return null;
      }
    }
    if (!validateTargetIds(context, target, path, props.label)) return null;
    if (
      target.kind === "direction" ||
      target.kind === "offscreen" ||
      (target.kind === "node" && !context.nodePositions.has(target.node)) ||
      (target.kind === "group" &&
        target.nodes.length + (target.formations?.length ?? 0) === 0)
    ) {
      context.out.push(
        "type",
        path,
        `${subject} must resolve to a point (${AutoMovieEnginePositionalTargetShape}), but ${positionalTargetFault(target)}`,
        target,
      );
      return null;
    }
    const point: IAutoMovieVector3 | null | undefined =
      context.targetAt?.(target, props.seconds) ??
      resolveTargetPoint(target, context.nodePositions, context.formationPoints);
    if (point === null || point === undefined) {
      context.out.push(
        "type",
        path,
        `${subject} must resolve to a point (${AutoMovieEnginePositionalTargetShape}), but ${positionalTargetFault(target)}`,
        target,
      );
      return null;
    }
    return point;
  }

  /**
   * Resolve a staged node, literal point or complete group to world metres.
   * Node and point results alias their supplied vectors. A group returns a
   * fresh centroid with each named node or formation weighted once; an empty
   * group or any absent member returns null, so resolution never changes the
   * authored group.
   *
   * Relative goals and live bones need facing, camera or rig inputs and return
   * null here. Callers validate target shapes and finite coordinates first. A
   * group naming formations requires their world-point table too.
   *
   * @param target The admitted positional target or unsupported relative/live
   *   kind.
   * @param nodes Staged node and camera positions, read without mutation.
   * @param formations Compact formation positions, each one centroid member.
   * @returns The aliased node/point vector, a fresh group centroid, or null.
   */
  export function resolveTargetPoint(
    target: IAutoMovieActionTarget,
    nodes: ReadonlyMap<string, IAutoMovieVector3>,
    formations?: ReadonlyMap<string, IAutoMovieVector3>,
  ): IAutoMovieVector3 | null {
    return readTargetPoint(target, (node) => nodes.get(node), formations);
  }

  /** Bind a target resolver to the staged nodes of one actor action. */
  export function prepareStagedTargetPoint(
    entries: IAutoMovieResumeActorSynthesisRuntime.IResult,
    positionOf: (entry: IAutoMovieResumeActorSynthesisRuntime.IStaged) => IAutoMovieVector3 | null =
      (entry) => entry.position,
  ): (target: IAutoMovieActionTarget) => IAutoMovieVector3 | null {
    function pointOf(node: string): IAutoMovieVector3 | undefined {
      const entry = entries.find((candidate) => candidate.node === node);
      return entry === undefined ? undefined : (positionOf(entry) ?? undefined);
    }
    return (target: IAutoMovieActionTarget): IAutoMovieVector3 | null =>
      readTargetPoint(target, pointOf);
  }
}
