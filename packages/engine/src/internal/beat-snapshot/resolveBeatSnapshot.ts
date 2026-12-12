import {
  IAutoMovieBeatEndActorState,
  IAutoMovieBeatEndFootPlant,
  IAutoMovieBeatEndState,
  IAutoMovieConstraintError,
  IAutoMovieMotion,
  IAutoMovieMountBinding,
  IAutoMovieSceneNode,
  IAutoMovieShot,
  type IAutoMovieResolveBeatProps,
  type IAutoMovieResult,
  type IAutoMovieStagedSet,
} from "@automovie/interface";

import { ISampleClipSequence } from "../keyframes/clip-playback/ISampleClipSequence";
import { prepareSampleClipSequence } from "../keyframes/clip-playback/prepareSampleClipSequence";
import { prepareSamplePose } from "../keyframes/motionSampling";
import type { IAuthoredMotion } from "./IAuthoredMotion";
import type { IBeatSnapshotContext } from "./IBeatSnapshotContext";
import type { IPerformanceEntry } from "./IPerformanceEntry";
import { actorAt } from "./actorAt";
import { translatedNodes } from "./translatedNodes";

interface IPreparedBeatSnapshot {
  /** Independent actor states at a shot-local instant. */
  readonly sample: (instant: number) => IAutoMovieBeatEndState;

  /** Nodes omitted because their supplied bindings failed admission. */
  readonly unresolvedNodes: ReadonlySet<string>;
}

export function resolveBeatSnapshot(
  props: IAutoMovieResolveBeatProps,
  instant: number,
): IAutoMovieBeatEndState {
  const prepared = prepareBeatSnapshot(props);
  if (!prepared.success) throw new Error(prepared.errors[0]!.reason);
  return prepared.value.sample(instant);
}

/** Admit authored bindings once before sampling the independent beat states. */
export function prepareBeatSnapshot(
  props: IAutoMovieResolveBeatProps,
  path: string = "$input",
  plantPaths?: readonly string[],
): IAutoMovieResult<IPreparedBeatSnapshot, IAutoMovieConstraintError, IPreparedBeatSnapshot | null> {
  const errors: IAutoMovieConstraintError[] = [];
  const unresolvedNodes: Set<string> = new Set();
  const duplicateMotions: Set<string> = new Set();
  const motionById: Map<string, IAuthoredMotion> =
    new Map();
  props.motions.forEach((motion: IAutoMovieMotion, index: number): void => {
    const existing: IAuthoredMotion | undefined = motionById.get(
      motion.id,
    );
    if (existing !== undefined) {
      duplicateMotions.add(motion.id);
      errors.push(bindingError(
        `${path}.motions[${index}].id`,
        motion.id,
        `motion "${motion.id}" is duplicated at props.motions[${index}].id; first declared at props.motions[${existing.index}].id`,
        "Supply each motion ID once",
      ));
      return;
    }
    let sample: ReturnType<typeof prepareSamplePose> | undefined;
    motionById.set(motion.id, {
      motion,
      index,
      sample: (instant) => (sample ??= prepareSamplePose(motion))(instant),
    });
  });
  const performanceByNode: Map<string, IPerformanceEntry> = new Map();
  props.shot.performances.forEach(
    (
      performance: IAutoMovieShot["performances"][number],
      index: number,
    ): void => {
      const existing: IPerformanceEntry | undefined = performanceByNode.get(
        performance.node,
      );
      if (existing !== undefined) {
        unresolvedNodes.add(performance.node);
        errors.push(bindingError(
          `${path}.shot.performances[${index}].node`,
          performance.node,
          `performance for node "${performance.node}" is duplicated at props.shot.performances[${index}].node; first declared at props.shot.performances[${existing.index}].node`,
          "Supply one performance for the node",
        ));
        return;
      }
      performanceByNode.set(performance.node, { performance, index });
    },
  );
  const mountByNode: Map<string, IAutoMovieMountBinding> = new Map();
  (props.mounts ?? []).forEach(
    (mount: IAutoMovieStagedSet.IMount, index: number): void => {
      if (mountByNode.has(mount.node)) {
        unresolvedNodes.add(mount.node);
        errors.push(bindingError(
          `${path}.mounts[${index}].node`,
          mount.node,
          `mount for node "${mount.node}" is duplicated at props.mounts[${index}].node`,
          "Supply one mount binding for the node",
        ));
        return;
      }
      mountByNode.set(mount.node, mount.binding);
    },
  );
  const plantsByNode: Map<string, readonly IAutoMovieBeatEndFootPlant[]> =
    new Map();
  (props.plants ?? []).forEach(
    (
      entry: { node: string; plants: readonly IAutoMovieBeatEndFootPlant[] },
      index: number,
    ): void => {
      if (plantsByNode.has(entry.node)) {
        unresolvedNodes.add(entry.node);
        errors.push(bindingError(
          plantPaths?.[index] ?? `${path}.plants[${index}].node`,
          entry.node,
          `plants for node "${entry.node}" are duplicated at props.plants[${index}].node`,
          "Supply one list of foot plants for the node",
        ));
        return;
      }
      plantsByNode.set(entry.node, entry.plants);
    },
  );

  const nodes: IAutoMovieSceneNode[] = props.scene.nodes.filter((node, index) => {
    if (unresolvedNodes.has(node.id)) return false;
    const performed: IPerformanceEntry | undefined = performanceByNode.get(node.id);
    const motionId: string | null = performed === undefined
      ? node.motion
      : performed.performance.motion;
    if (motionId === null) return true;
    if (!motionById.has(motionId)) {
      errors.push(bindingError(
        performed === undefined
          ? `${path}.scene.nodes[${index}].motion`
          : `${path}.shot.performances[${performed.index}].motion`,
        motionId,
        `motion "${motionId}" was not provided`,
        "Supply the referenced motion or explicitly hold the node",
      ));
    } else if (!duplicateMotions.has(motionId)) return true;
    unresolvedNodes.add(node.id);
    return false;
  });
  if (errors.length !== 0 && nodes.length === 0 && props.scene.nodes.length !== 0)
    return { success: false, value: null, errors };

  let objects: ISampleClipSequence | undefined;
  let bakedNodes: ReadonlySet<string> | undefined;
  const value: IPreparedBeatSnapshot = {
    unresolvedNodes,
    sample: (instant) => {
      const sequence: ISampleClipSequence = (objects ??=
        prepareSampleClipSequence(props.shot.objectMotions));
      const channels: ReturnType<typeof sequence.sample> = sequence.sample(instant);
      // Consecutive baked actors with the same velocity window share its sample.
      let sampledAt: number = instant;
      let sampledChannels: ReturnType<typeof sequence.sample> = channels;
      const context: IBeatSnapshotContext = {
        instant,
        keys: sequence.keys,
        channels,
        channelsAt: (time: number): ReturnType<typeof sequence.sample> => {
          if (time !== sampledAt) {
            sampledChannels = sequence.sample(time);
            sampledAt = time;
          }
          return sampledChannels;
        },
        bakedNodes: (bakedNodes ??= translatedNodes(props.shot.objectMotions)),
        motionById,
        performanceByNode,
        mountByNode,
        plantsByNode,
      };
      return {
        beat: props.beat,
        shot: props.shot.id,
        actors: nodes.map(
          (node: IAutoMovieSceneNode): IAutoMovieBeatEndActorState => actorAt(context, node),
        ),
      };
    },
  };
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value, errors };
}

function bindingError(
  path: string,
  value: string,
  reason: string,
  fix: string,
): IAutoMovieConstraintError {
  return {
    domain: "constraint",
    kind: "type",
    severity: "error",
    path,
    value,
    reason,
    fix,
    expected: fix,
  };
}
