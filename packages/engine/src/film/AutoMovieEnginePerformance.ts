import {
  AutoMovieBodyRegion,
  IAutoMovieActionCall,
  IAutoMovieActionTarget,
  IAutoMovieBeatEndState,
  IAutoMovieClip,
  IAutoMovieInteractionEvent,
  IAutoMovieLaunchAction,
  IAutoMovieMotion,
  IAutoMoviePose,
  IAutoMovieReactAction,
  IAutoMovieVector3,
  type IAutoMovieActionSynthesizer,
  type IAutoMovieActorContext,
  type IAutoMovieActorWorldFrame,
  type IAutoMovieBallisticSolution,
  type IAutoMovieBeatEndActorState,
  type IAutoMovieCompileLaunch,
  type IAutoMovieCompiledPerformance,
  type IAutoMovieConstraintError,
  type IAutoMovieGait,
  type IAutoMovieKeyframe,
  type IAutoMovieLaunchResult,
  type IAutoMovieLookAtAction,
  type IAutoMovieMaskedContent,
  type IAutoMoviePlacement,
  type IAutoMovieProjectile,
  type IAutoMovieProjectileState,
  type IAutoMovieRecoilPush,
  type IAutoMovieYawPitch,
} from "@automovie/interface";

import { GAIT_SAMPLES } from "../internal/actor-performance/GAIT_SAMPLES";
import type { IActionDisplacement } from "../internal/actor-performance/IActionDisplacement";
import type { IAutoMovieMaskedChannels } from "../internal/actor-performance/IAutoMovieMaskedChannels";
import type { IAutoMovieRegionPlacement } from "../internal/actor-performance/IAutoMovieRegionPlacement";
import type { IPerformanceLane } from "../internal/actor-performance/IPerformanceLane";
import type { IPresetExpression } from "../internal/actor-performance/IPresetExpression";
import type { IScheduledMotion } from "../internal/actor-performance/IScheduledMotion";
import { REACT_CHAIN } from "../internal/actor-performance/REACT_CHAIN";
import { REACT_MAX_DEFLECTION } from "../internal/actor-performance/REACT_MAX_DEFLECTION";
import { REACT_UNBALANCE_GAIN } from "../internal/actor-performance/REACT_UNBALANCE_GAIN";
import { ROOT_REGIONS } from "../internal/actor-performance/ROOT_REGIONS";
import { STILL_SPEED } from "../internal/actor-performance/STILL_SPEED";
import { assertUniqueActorGaits } from "../internal/actor-performance/assertUniqueActorGaits";
import { eventTimeKey } from "../internal/actor-performance/eventTimeKey";
import { firstActor } from "../internal/actor-performance/firstActor";
import { fitDeclaredSpan } from "../internal/actor-performance/fitDeclaredSpan";
import { layerClips } from "../internal/actor-performance/layerClips";
import { maskMotionToRegion } from "../internal/actor-performance/maskMotionToRegion";
import { maskedAnything } from "../internal/actor-performance/maskedAnything";
import { padRestLeadIn } from "../internal/actor-performance/padRestLeadIn";
import { seedRestArticulation } from "../internal/actor-performance/seedRestArticulation";
import { actorAimPoint } from "../internal/actor-synthesis/actorAimPoint";
import { actorContextWorldFrame } from "../internal/actor-synthesis/actorContextWorldFrame";
import { indexPreviousActorSynthesis } from "../internal/actor-synthesis/indexPreviousActorSynthesis";
import { prepareActorPointInModelSpace } from "../internal/actor-synthesis/prepareActorPointInModelSpace";
import { resumeActorSynthesisRuntime } from "../internal/actor-synthesis/resumeActorSynthesisRuntime";
import { synthesizeActorReach } from "../internal/actor-synthesis/synthesizeActorReach";
import { readTargetPoint } from "../internal/film-shared/readTargetPoint";
import { AutoMovieEngineKinematics } from "../kinematics/AutoMovieEngineKinematics";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../math/AutoMovieEngineVector3";
import { AutoMovieEngineMotionClip } from "../motion/AutoMovieEngineMotionClip";
import { AutoMovieEngineMotionTrajectory } from "../motion/AutoMovieEngineMotionTrajectory";
import { AutoMovieEngineAir } from "../physics/AutoMovieEngineAir";
import { AutoMovieEngineGravity } from "../physics/AutoMovieEngineGravity";
import { AutoMovieEngineText } from "../text/AutoMovieEngineText";

/** Synthesize actor performances and launches. */
export namespace AutoMovieEnginePerformance {
  /**
   * Create the reference actor action callback from borrowed contexts and
   * placements. It supports gait locomotion, hold, gaze, expression, reference
   * gestures, analytic arm targets and ROM-bounded reactions; unknown actors or
   * unsupported/unresolvable content return null. Duplicate gait names throw at
   * construction.
   */
  export function makeActorSynthesizer(
    contexts: Map<string, IAutoMovieActorContext>,
    placements: Map<string, IAutoMovieVector3>,
    boneTargetAt?: (
      target: IAutoMovieActionTarget,
      t: number,
    ) => IAutoMovieVector3 | null,
    actorFrameAt?: (
      actor: string,
      t: number,
    ) => IAutoMovieActorWorldFrame | null,
  ): IAutoMovieActionSynthesizer {
    for (const [actor, ctx] of contexts) assertUniqueActorGaits(actor, ctx.gaits);
    function synthesize(
      action: IAutoMovieActionCall,
      actor: string,
      previous?: IAutoMovieBeatEndState | null,
    ): IAutoMovieMotion | null {
      const context: IAutoMovieActorContext | undefined = contexts.get(actor);
      return context === undefined
        ? null
        : synthesizeActor(
            action,
            actor,
            context,
            indexPreviousActorSynthesis(previous),
          );
    }
    function bindPrevious(
      previous: IAutoMovieBeatEndState | null | undefined,
      report?: (action: IAutoMovieActionCall, actor: string, finding: IAutoMovieConstraintError) => void,
    ): IAutoMovieActionSynthesizer {
      const prior: ReadonlyMap<string, IAutoMovieBeatEndActorState> | undefined =
        indexPreviousActorSynthesis(previous);
      return (action, actor) => {
        const context: IAutoMovieActorContext | undefined = contexts.get(actor);
        return context === undefined
          ? null
          : synthesizeActor(action, actor, context, prior, report);
      };
    }
    function synthesizeActor(
      action: IAutoMovieActionCall,
      actor: string,
      context: IAutoMovieActorContext,
      prior: ReadonlyMap<string, IAutoMovieBeatEndActorState> | undefined,
      report?: (action: IAutoMovieActionCall, actor: string, finding: IAutoMovieConstraintError) => void,
    ): IAutoMovieMotion | null {
      const previousActor: IAutoMovieBeatEndActorState | undefined = prior?.get(
        actor,
      );
      const ctx: IAutoMovieActorContext = resumeActorSynthesisRuntime(
        context,
        previousActor,
      );
      const staticFrame: IAutoMovieActorWorldFrame =
        actorContextWorldFrame(ctx);
      const actorFrame: ((t: number) => IAutoMovieActorWorldFrame | null) | undefined =
        actorFrameAt === undefined ? undefined : (t) => actorFrameAt(actor, t);
      function frame(t: number): IAutoMovieActorWorldFrame {
        return actorFrame?.(t) ?? staticFrame;
      }
      function prepareTarget(
        target: IAutoMovieActionTarget,
        aim?: typeof actorAimPoint,
      ): (t: number) => IAutoMovieVector3 | null {
        if (target.kind === "bone")
          return (t: number): IAutoMovieVector3 | null =>
            boneTargetAt?.(target, t) ?? null;
        const point: IAutoMovieVector3 | null = readTargetPoint(target, (node) => {
          const placed: IAutoMovieVector3 | undefined = placements.get(node);
          if (placed === undefined) return undefined;
          const previousNode: IAutoMovieBeatEndActorState | undefined =
            node === actor ? previousActor : prior?.get(node);
          const position: IAutoMovieVector3 =
            previousNode?.transform.translation ?? placed;
          return aim === undefined
            ? position
            : (aim({
                node,
                position,
                context: (node === actor ? context : contexts.get(node)) ?? null,
              }) ?? undefined);
        });
        return (): IAutoMovieVector3 | null => point;
      }
      if (action.verb === "locomote") {
        const gait: IAutoMovieGait | undefined = ctx.gaits.find(
          (g: IAutoMovieGait): boolean => g.name === action.gait,
        );
        if (gait === undefined) return null;
        const phase: number = ctx.gaitPhase ?? 0;
        const previousPeriod: number | undefined = ctx.gaitPeriod;
        const cycle: IAutoMovieMotion = seedRestArticulation(
          AutoMovieEngineMotionClip.prepareGaitMotion(
            ctx.skeleton,
            gait,
            GAIT_SAMPLES,
          )(
            `${actor}:${action.gait}`,
            previousPeriod !== undefined &&
              previousPeriod > 0 &&
              previousPeriod !== gait.period
              ? (phase / previousPeriod) * gait.period
              : phase,
          ),
          ctx.restPose,
        );
        const dest: IAutoMovieVector3 | null = prepareTarget(action.to)(
          action.start,
        );

        if (dest === null) return fitDeclaredSpan(cycle, action.duration); // relative/unresolved → step in place

        const local: IAutoMovieVector3 = prepareActorPointInModelSpace(staticFrame)(
          dest,
        );
        const displacement: IActionDisplacement =
          AutoMovieEngineMotionTrajectory.classifyLocomoteGroundDisplacement(
            local,
          );
        if (displacement.alreadyThere)
          return fitDeclaredSpan(cycle, action.duration); // already there → step in place

        if (displacement.verticalOnly) return null;

        const travelSpeed: number =
          ctx.speed *
          (displacement.travelDistance / displacement.groundDistance);
        const travel: ReturnType<typeof AutoMovieEngineMotionTrajectory.locomoteMotion> =
          AutoMovieEngineMotionTrajectory.locomoteMotion(
            `${actor}:${action.gait}:travel`,
            cycle,
            displacement.travelDistance,
            travelSpeed,
            local,
            action.faceTravel === true,
          );
        if (report !== undefined) {
          for (const warning of travel.warnings ?? []) report(action, actor, warning);
          if (!travel.success)
            for (const error of travel.errors) report(action, actor, error);
        }
        return travel.success
          ? fitDeclaredSpan(travel.value, action.duration)
          : travel.value;
      }
      if (action.verb === "hold")
        return AutoMovieEngineMotionClip.holdMotion(
          `${actor}:hold`,
          ctx.skeleton,
          ctx.restPose,
          action.duration,
        );
      if (action.verb === "lookAt") {
        const look: IAutoMovieLookAtAction = action;
        const targetAt: (t: number) => IAutoMovieVector3 | null =
          prepareTarget(look.to, actorAimPoint);
        const gazeJoints: ReturnType<typeof AutoMovieEngineKinematics.prepareGazeChainJoints> =
          AutoMovieEngineKinematics.prepareGazeChainJoints(ctx.rig ?? null);
        const eyeHeight: IAutoMovieVector3 = { x: 0, y: ctx.eyeHeight, z: 0 };
        const skeleton: string = ctx.skeleton;

        const duration: number =
          action.duration === "auto" ? 1 : action.duration;

        function poseAt(t: number): IAutoMoviePose | null {
          const shotTime: number = look.start + t;
          const current: IAutoMovieActorWorldFrame = frame(shotTime);
          const eye: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            current.position,
            AutoMovieEngineQuaternion.rotateVector(current.rotation, eyeHeight),
          );
          const target: IAutoMovieVector3 | null = targetAt(shotTime);
          if (target === null) return null;
          const { yawDeg, pitchDeg }: IAutoMovieYawPitch =
            AutoMovieEngineKinematics.aimYawPitch(
              eye,
              target,
              current.facingDeg,
            );
          return {
            skeleton,
            root: null,
            joints: gazeJoints(-pitchDeg, yawDeg),
          };
        }
        if (
          action.to.kind === "bone" ||
          (actorFrame?.(action.start) ?? null) !== null
        )
          return AutoMovieEngineMotionClip.createDynamicActorPoseClip({
            id: `${actor}:lookAt`,
            skeleton: ctx.skeleton,
            duration,
            poseAt,
          });
        const pose: IAutoMoviePose | null = poseAt(0);
        return pose === null
          ? null
          : {
              id: `${actor}:lookAt`,
              skeleton: ctx.skeleton,
              duration,
              loop: "none",
              keyframes: [
                {
                  time: 0,
                  pose,
                  expression: null,
                  easing: "linear",
                  bezier: null,
                },
                {
                  time: duration,
                  pose,
                  expression: null,
                  easing: "linear",
                  bezier: null,
                },
              ],
            };
      }
      if (action.verb === "emote") {
        const duration: number =
          action.duration === "auto" ? 1 : action.duration;
        const expression: IPresetExpression = {
          preset: action.preset,
          intensity: action.intensity,
          blendshapes: null,
        };
        function emoteFrame(t: number): IAutoMovieKeyframe {
          return {
            time: t,
            pose: { skeleton, root: null, joints: [] },
            expression,
            easing: "linear",
            bezier: null,
          };
        }
        const skeleton: string = ctx.skeleton;
        return {
          id: `${actor}:emote`,
          skeleton: ctx.skeleton,
          duration,
          loop: "none",
          keyframes: [emoteFrame(0), emoteFrame(duration)],
        };
      }
      if (action.verb === "gesture") {
        const duration: number =
          action.duration === "auto" ? 1 : action.duration;

        if (action.kind === "point" && ctx.rig !== undefined) {
          return synthesizeActorReach({
            kind: "point",
            action,
            duration,
            actor,
            ctx,
            staticFrame,
            frame,
            actorFrame,
            prepareTarget,
          });
        }

        if (action.kind === "strike" && ctx.rig !== undefined) {
          return synthesizeActorReach({
            kind: "strike",
            action,
            duration,
            actor,
            ctx,
            staticFrame,
            frame,
            actorFrame,
            prepareTarget,
          });
        }

        return AutoMovieEngineMotionClip.gestureMotion(
          `${actor}:${action.kind}`,
          ctx.skeleton,
          action.kind,
          duration,
        );
      }
      if (action.verb === "reach") {
        return synthesizeActorReach({
          kind: "reach",
          action,
          actor,
          ctx,
          staticFrame,
          frame,
          actorFrame,
          prepareTarget,
        });
      }
      if (action.verb === "react") {
        if (ctx.rig === undefined) return null;
        const duration: number =
          action.duration === "auto" ? 0.5 : action.duration;
        const magnitude: number =
          REACT_MAX_DEFLECTION *
          Math.max(0, Math.min(1, action.force)) *
          (action.unbalance === true ? REACT_UNBALANCE_GAIN : 1);

        const source: IAutoMovieVector3 | null = prepareTarget(action.from)(
          action.start,
        );
        const facing: number = (ctx.facingDeg * Math.PI) / 180;
        const forward: IAutoMovieVector3 = {
          x: Math.sin(facing),
          y: 0,
          z: Math.cos(facing),
        };

        const right: IAutoMovieVector3 = {
          x: -Math.cos(facing),
          y: 0,
          z: Math.sin(facing),
        };
        let push: IAutoMovieRecoilPush;
        if (source === null) push = { flexion: -magnitude }; // unknown → snap back
        else {
          const away: IAutoMovieVector3 = {
            x: ctx.position.x - source.x,
            y: 0,
            z: ctx.position.z - source.z,
          };
          const dir: IAutoMovieVector3 =
            AutoMovieEngineVector3.length(away) < 1e-6
              ? forward
              : AutoMovieEngineVector3.normalize(away);
          push = {
            flexion: AutoMovieEngineVector3.dot(dir, forward) * magnitude,
            abduction: AutoMovieEngineVector3.dot(dir, right) * magnitude,
          };
        }
        return AutoMovieEngineMotionClip.reactMotion(
          `${actor}:react`,
          ctx.rig,
          push,
          [...REACT_CHAIN],
          duration,
        );
      }
      return null;
    }
    // A plain member, read by bindPreviousActorSynthesis, lets a shot index
    // the verified prior rows once instead of once per synthesis (#4756).
    return Object.assign(synthesize, { bindPrevious });
  }

  /**
   * Compile admitted actions through an injected synthesizer into exact
   * actor-keyed timelines and deterministic region-loss reports. Null synthesis
   * is skipped; repeat expands one returned cycle, same-region nonoverlapping
   * actions arrange into lanes, and concurrent lanes layer sampled poses.
   */
  export function compilePerformance(
    actions: IAutoMovieActionCall[],
    synthesize: IAutoMovieActionSynthesizer,
  ): IAutoMovieCompiledPerformance {
    // 1. fan each action to every actor that performs it, grouped by body region
    const byActor: Map<string, Map<AutoMovieBodyRegion, IAutoMovieRegionPlacement[]>> =
      new Map();
    actions.forEach((action: IAutoMovieActionCall, index: number): void => {
      const actors: string[] =
        typeof action.actor === "string" ? [action.actor] : action.actor;
      for (const actor of actors) {
        const base: IAutoMovieMotion | null = synthesize(action, actor);
        if (base === null) continue; // no motion for this actor, skip

        // 2. repeat: concatenate the base cycle N times within the action's span
        const cycles: number =
          action.repeat !== undefined && action.repeat > 1 ? action.repeat : 1;
        const motion: IAutoMovieMotion =
          cycles > 1
            ? AutoMovieEngineMotionClip.sequenceMotion(
                `${base.id}:x${cycles}`,
                Array.from({ length: cycles }, (): IAutoMovieMotion => base),
              )
            : base;

        const region: AutoMovieBodyRegion =
          AutoMovieEngineKinematics.actionRegion(action);
        let regions: Map<AutoMovieBodyRegion, IAutoMovieRegionPlacement[]> | undefined =
          byActor.get(actor);
        if (regions === undefined) {
          regions = new Map();
          byActor.set(actor, regions);
        }
        let placements: IAutoMovieRegionPlacement[] | undefined = regions.get(region);
        if (placements === undefined) {
          placements = [];
          regions.set(region, placements);
        }
        placements.push({
          start: action.start,
          motion,
          action: index,
          ownsKeyframes: cycles > 1,
        });
      }
    });

    // 3. Per actor, arrange non-overlapping placements into region lanes, then
    // layer every lane. Most regions need one lane. Content-disjoint actions may
    // overlap under the same broad region, though, and a second lane preserves
    // both instead of making arrangeMotion truncate one by timestamp.
    const performances: Record<string, IAutoMovieMotion> = {};
    const masked: IAutoMovieMaskedContent[] = [];
    for (const [actor, regions] of byActor) {
      const layered: boolean = regions.size > 1;
      const regionClips: IAutoMovieMotion[] = [...regions].flatMap(
        ([region, placements]): IAutoMovieMotion[] => {
          const keepRoot: boolean = !layered || ROOT_REGIONS.includes(region);
          const lanes: Array<IPerformanceLane> = [];
          for (const placement of [...placements].sort(
            (
              a: IAutoMovieRegionPlacement,
              b: IAutoMovieRegionPlacement,
            ): number => a.start - b.start || a.action - b.action,
          )) {
            const trimmed: IAutoMovieMaskedChannels & {
              motion: IAutoMovieMotion;
            } = maskMotionToRegion(
              placement.motion,
              region,
              keepRoot,
              placement.ownsKeyframes,
            );
            if (maskedAnything(trimmed))
              masked.push({
                action: placement.action,
                actor,
                region,
                bones: trimmed.bones,
                root: trimmed.root,
                expression: trimmed.expression,
              });
            const item: IScheduledMotion = {
              start: placement.start,
              motion: trimmed.motion,
            };
            const lane: IPerformanceLane | undefined = lanes.find(
              (candidate: {
                end: number;
                placements: IAutoMoviePlacement[];
              }): boolean => candidate.end <= item.start + 1e-9,
            );
            if (lane === undefined)
              lanes.push({
                end: item.start + item.motion.duration,
                placements: [item],
              });
            else {
              lane.placements.push(item);
              lane.end = item.start + item.motion.duration;
            }
          }
          return lanes.map(
            (
              lane: { end: number; placements: IAutoMoviePlacement[] },
              index: number,
            ): IAutoMovieMotion =>
              AutoMovieEngineMotionClip.arrangeMotion(
                `perform:${actor}:${region}:${index}`,
                lane.placements,
              ),
          );
        },
      );
      Object.defineProperty(performances, actor, {
        value: padRestLeadIn(
          regionClips.length === 1
            ? { ...regionClips[0]!, id: `perform:${actor}` }
            : layerClips(`perform:${actor}`, regionClips),
        ),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    // Action order first, then actor, so the report reads in the order the author
    // wrote the shot, before it was grouped by actor.
    masked.sort(
      (a: IAutoMovieMaskedContent, b: IAutoMovieMaskedContent): number =>
        a.action - b.action ||
        AutoMovieEngineText.compareCodeUnits(a.actor, b.actor),
    );
    return { performances, masked };
  }

  /**
   * Compose the `launch` verb's engine primitives into one result: the
   * projectile's flight and the struck target's reaction, timed to the
   * engine-computed hit rather than a number the model had to guess.
   *
   * It {@link AutoMovieEngineAir.prepareSolveBallisticLaunch solves the aim}
   * that connects `origin` to `target` at `action.speed`,
   * {@link projectileTrajectory bakes the flight} into the projectile node's
   * clip, and, when the launch carries an `onHit` and strikes a node, schedules
   * that node's `react` at the contact. Pass `targetAt` to lead a moving
   * target: the aim then solves through {@link solveMovingLaunch} against where
   * the mover will be when the projectile arrives, and `target` only names the
   * fallback sightline.
   *
   * Times differ by output. The clip is flight-local, keyed over `[0, hitTime]`
   * with id `trajectory:<projectile>`, and the caller shifts it by
   * `action.start` onto the shot clock. The `react` start, the event times, and
   * `targetAt`'s argument are shot-local seconds, so the hit lands at
   * `action.start + hitTime`. The events are a `contact` always, a `hit` when a
   * node is struck, and a `fall` when the react unbalances it; their
   * `actionIndex` is null for the caller to stamp.
   *
   * Returns null when the target is out of range at that speed. Throws
   * `RangeError` when `onHit` has no `targetNode`, because no actor can perform
   * that requested reaction.
   */
  export function compileLaunch(
    props: IAutoMovieCompileLaunch.IProps,
  ): IAutoMovieLaunchResult | null {
    const action: IAutoMovieLaunchAction = props.action;
    if (action.onHit !== undefined && props.targetNode === null)
      throw new RangeError(
        "A launch's onHit requires a targetNode identifying the struck actor; point and group aims identify no actor to recoil.",
      );
    const gravity: IAutoMovieVector3 = props.gravity ?? AutoMovieEngineGravity.DOWN;
    const arc: "direct" | "high" = props.arc ?? "direct";
    const targetAt: ((t: number) => IAutoMovieVector3) | undefined =
      props.targetAt;

    // The lead solver measures time from the release, so the mover is read at
    // the release instant plus flight time on the shot clock.
    const solution: IAutoMovieBallisticSolution | null =
      targetAt !== undefined
        ? AutoMovieEngineAir.solveMovingLaunch(
            props.origin,
            (flight: number): IAutoMovieVector3 =>
              targetAt(action.start + flight),
            action.speed,
            gravity,
            arc,
          )
        : AutoMovieEngineAir.prepareSolveBallisticLaunch(
            props.origin,
            action.speed,
            gravity,
            arc,
          )(props.target);
    if (solution === null) return null;

    const projectile: IAutoMovieProjectile = {
      origin: props.origin,
      velocity: solution.velocity,
      gravity,
    };
    const clip: IAutoMovieClip = AutoMovieEngineAir.projectileTrajectory(
      action.projectile,
      projectile,
      solution.time,
      props.fps,
    );
    const landing: IAutoMovieProjectileState =
      AutoMovieEngineAir.prepareProjectile(projectile)(solution.time);
    const hitAt: number = action.start + solution.time;
    const targetNode: string | null = props.targetNode;

    let react: IAutoMovieReactAction | null = null;
    if (action.onHit !== undefined && targetNode !== null) {
      // The blow comes from one metre upstream along the incoming velocity, so
      // `target - from` points down the projectile's travel and the synthesiser
      // recoils the body that way. A projectile arriving still has no direction,
      // so the sightline from the origin to the impact is used instead.
      const aimRef: IAutoMovieVector3 =
        targetAt !== undefined ? landing.position : props.target;
      const incoming: IAutoMovieVector3 =
        AutoMovieEngineVector3.length(landing.velocity) < STILL_SPEED
          ? AutoMovieEngineVector3.normalize(
              AutoMovieEngineVector3.subtract(aimRef, props.origin),
            )
          : AutoMovieEngineVector3.normalize(landing.velocity);
      react = {
        verb: "react",
        actor: targetNode,
        start: hitAt,
        duration: "auto",
        from: {
          kind: "point",
          point: AutoMovieEngineVector3.subtract(landing.position, incoming),
        },
        force: action.onHit.force,
        unbalance: action.onHit.unbalance,
      };
    }
    const sourceActor: string | null = firstActor(action);
    const eventTime: string = eventTimeKey(hitAt);
    const events: IAutoMovieInteractionEvent[] = [
      {
        id: `contact:${action.projectile}:${targetNode ?? "point"}:${eventTime}`,
        kind: "contact",
        source: "collisionSolver",
        time: hitAt,
        actor: sourceActor,
        target: targetNode,
        object: action.projectile,
        point: landing.position,
        actionIndex: null,
        reaction: null,
        velocity: landing.velocity,
      },
    ];
    if (targetNode !== null) {
      events.push({
        id: `hit:${action.projectile}:${targetNode}:${eventTime}`,
        kind: "hit",
        source: "impactOutput",
        time: hitAt,
        actor: sourceActor,
        target: targetNode,
        object: action.projectile,
        point: landing.position,
        actionIndex: null,
        reaction: react === null ? null : targetNode,
        velocity: landing.velocity,
      });
      if (react?.unbalance === true)
        events.push({
          id: `fall:${targetNode}:${eventTime}`,
          kind: "fall",
          source: "impactOutput",
          time: hitAt,
          actor: targetNode,
          target: null,
          object: action.projectile,
          point: landing.position,
          actionIndex: null,
          reaction: targetNode,
        });
    }

    return {
      clip,
      react,
      hitTime: solution.time,
      hitPoint: landing.position,
      velocity: solution.velocity,
      events,
    };
  }
}
