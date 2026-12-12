import {
  type IAutoMovieAuthoringDiagnostic,
  IAutoMovieCompiledFormation,
  IAutoMovieModel,
  IAutoMovieSceneNode,
  IAutoMovieShotPerformance,
  IAutoMovieShotPredicateJointAngle,
  IAutoMovieShotSpatialSelector,
  IAutoMovieSkeleton,
  IAutoMovieSubjectBox,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieWorldLandmark,
  type IAutoMovieRealizeShotContractProps,
  type IAutoMovieResult,
  type IAutoMovieSampledFormationMotion,
  type IAutoMovieShotContractSubjectReader,
} from "@automovie/interface";

import { AutoMovieEngineBeat } from "../../film/AutoMovieEngineBeat";
import { AutoMovieEngineFraming } from "../../film/AutoMovieEngineFraming";
import { AutoMovieEngineMotionSampling } from "../../motion/AutoMovieEngineMotionSampling";
import { AutoMovieEnginePopulationFormation } from "../../populationRuntime/AutoMovieEnginePopulationFormation";
import { AutoMovieEngineResolve } from "../../resolve/AutoMovieEngineResolve";
import type { IPreparedClipSequence } from "../keyframes/clip-playback/IPreparedClipSequence";
import { prepareClipSequence } from "../keyframes/clip-playback/prepareClipSequence";
import { prepareProjectClipSequence } from "../keyframes/clip-playback/prepareProjectClipSequence";
import type { ICameraSubjectReading } from "./ICameraSubjectReading";
import { IDENTITY_SCALE } from "./IDENTITY_SCALE";
import type { IMotionReading } from "./IMotionReading";
import type { INodeReading } from "./INodeReading";
import type { SampleObjects } from "./SampleObjects";
import { prepareShotClip } from "./prepareShotClip";
import { shotContractDiagnostic } from "./shotContractDiagnostic";

/**
 * Build the subject reader one {@link realizeShotContract} call grades
 * through.
 *
 * The compiled scene nodes, models, formations, shot performances, motions
 * and world landmarks are resolved by id, keeping the first record
 * of a repeated id. The reader prepares skeletal clips and locates each node's
 * object-motion channels once. Model-space and member extents are retained
 * because the grade asks for them at each camera sample. The
 * caller must keep compiled artifacts, world landmarks and fallback rig
 * lookup answers stable for this one grading call. This reader is not a live
 * view across edits; changed inputs require a new reader.
 *
 * @param props The grading inputs; read, never mutated.
 * @returns A reader over `props` that holds its prepared actor readers.
 */
export function createShotContractSubjectReader(
  props: IAutoMovieRealizeShotContractProps,
): IAutoMovieShotContractSubjectReader {
  const compiled: IAutoMovieRealizeShotContractProps["compiled"] =
    props.compiled;
  const models: readonly IAutoMovieModel[] = compiled.models ?? [];
  const formations: readonly IAutoMovieCompiledFormation[] = compiled.formations ?? [];
  const performances: readonly IAutoMovieShotPerformance[] = compiled.shot.performances;
  const landmarks: readonly IAutoMovieWorldLandmark[] = props.world?.landmarks ?? [];

  // Every object track is admitted here, whichever channels the subjects
  // later request, so the first refusal does not depend on the subject.
  const objects = prepareShotClip(
    () => prepareClipSequence(compiled.shot.objectMotions, "$shot.compiled.shot.objectMotions"),
    {
      expected: "Object motion clips have sampleable tracks and distinct channels.",
      fix: "Correct the object motion clip and track named by the finding.",
    },
  );
  const keys: readonly string[] = objects.value?.keys ?? [];
  const sceneNodes: Map<string, INodeReading> = new Map();
  for (const node of compiled.scene.nodes) {
    if (sceneNodes.has(node.id)) continue;
    const performance: IAutoMovieShotPerformance | undefined = performances.find(
      (entry) => entry.node === node.id,
    );
    const motion: string | null =
      performance === undefined ? node.motion : performance.motion;
    const channelPlace = (path: "translation" | "rotation" | "scale"): number =>
      keys.indexOf(
        AutoMovieEngineResolve.channelKey({
          kind: "node",
          node: node.id,
          path,
        }),
      );
    sceneNodes.set(node.id, {
      node,
      motion,
      startOffset: performance?.startOffset,
      translation: channelPlace("translation"),
      rotation: channelPlace("rotation"),
      scale: channelPlace("scale"),
    });
  }
  const motions: Map<string, IMotionReading> = new Map();
  compiled.motions.forEach((motion, index) => {
    const id: string = motion.id;
    if (!motions.has(id)) motions.set(id, { motion, index });
  });

  function skeleton(node: IAutoMovieSceneNode): IAutoMovieSkeleton | null {
    return skeletonOf(
      node,
      models.find((entry) => entry.id === node.model),
    );
  }

  function skeletonOf(
    node: IAutoMovieSceneNode,
    model: IAutoMovieModel | undefined,
  ): IAutoMovieSkeleton | null {
    return model === undefined
      ? (props.skeleton?.(node.id) ?? null)
      : model.skeleton;
  }

  function prepareJointAngle(
    actor: string,
    bone: IAutoMovieShotPredicateJointAngle["bone"],
    axis: IAutoMovieShotPredicateJointAngle["axis"],
  ): ReturnType<IAutoMovieShotContractSubjectReader["prepareJointAngle"]> {
    const entry: INodeReading | undefined = sceneNodes.get(actor);
    if (entry === undefined) return missingNode(actor);
    const rig: IAutoMovieSkeleton | null = skeleton(entry.node);
    if (rig === null || !rig.bones.some((item) => item.bone === bone))
      return refusal({
        kind: "type",
        path: "$shot.compiled.models.skeleton.bones",
        value: bone,
        location: { subject: actor },
        expected: "The performed node's rig defines the requested bone.",
        reason: `node "${actor}" has no bone "${bone}"`,
        fix: "Select a bone present on the node's rig or correct that rig.",
      });
    if (entry.motion === null) {
      const held: number = entry.node.pose?.joints.find((joint) => joint.bone === bone)?.[axis] ?? 0;
      return { success: true, value: () => held };
    }
    const motion: IMotionReading | undefined = motions.get(entry.motion);
    if (motion === undefined) return missingMotion(actor, entry.motion);
    const angle = prepareMotionValue(
      motion,
      () => AutoMovieEngineMotionSampling.prepareSampleJointAngle(motion.motion, bone, axis),
    );
    if (!angle.success) return angle;
    const offset: number | undefined = entry.startOffset;
    return offset === undefined
      ? angle
      : { success: true, value: (t) => angle.value(Math.max(0, t - offset)) };
  }

  function prepareNodeRoot(
    entry: INodeReading,
  ): NonNullable<IMotionReading["root"]> {
    const motionId: string | null = entry.motion;
    if (motionId === null) {
      const held: IAutoMovieTransform | null = entry.node.pose?.root ?? null;
      return { success: true, value: () => held };
    }
    const motion: IMotionReading | undefined = motions.get(motionId);
    if (motion === undefined) return missingMotion(entry.node.id, motionId);
    const root = (motion.root ??= prepareMotionValue(
      motion,
      () => AutoMovieEngineMotionSampling.prepareSampleRoot(motion.motion),
    ));
    if (!root.success) return root;
    const offset: number | undefined = entry.startOffset;
    return offset === undefined
      ? root
      : { success: true, value: (t) => root.value(Math.max(0, t - offset)) };
  }

  function preparePlacedNode(
    entry: INodeReading,
    rig: IAutoMovieSkeleton | null,
  ): IAutoMovieResult<
    (t: number, sampleObjects?: SampleObjects) => IAutoMovieTransform,
    IAutoMovieAuthoringDiagnostic,
    null
  > {
    const node: IAutoMovieSceneNode = entry.node;
    const root = rig === null ? null : prepareNodeRoot(entry);
    if (root !== null && !root.success) return root;
    if (!objects.success) return objects;
    let own: SampleObjects | undefined;
    return { success: true, value: (t, sampleObjects) => {
      const posed: IAutoMovieTransform | null = root?.value(t) ?? null;
      const readObjects: SampleObjects =
        sampleObjects ?? (own ??= prepareSampleObjects(objects.value, [entry]));
      const channels: (place: number) => number[] | undefined = readObjects(
        t,
      );
      const translation: number[] | undefined = channels(entry.translation);
      const rotation: number[] | undefined = channels(entry.rotation);
      const scale: number[] | undefined = channels(entry.scale);
      const placed: IAutoMovieTransform = {
        translation:
        translation === undefined
          ? node.transform.translation
          : { x: translation[0]!, y: translation[1]!, z: translation[2]! },
        rotation:
        rotation === undefined
          ? node.transform.rotation
          : {
              x: rotation[0]!,
              y: rotation[1]!,
              z: rotation[2]!,
              w: rotation[3]!,
            },
        scale:
        scale === undefined
          ? node.transform.scale
          : { x: scale[0]!, y: scale[1]!, z: scale[2]! },
      };
      return posed === null
        ? placed
        : AutoMovieEngineBeat.foldRoot(placed, {
            ...posed,
            scale: IDENTITY_SCALE,
          });
    } };
  }

  function prepareSpatial(
    selector: IAutoMovieShotSpatialSelector,
  ): IAutoMovieResult<
    (t: number, sampleObjects?: SampleObjects) => IAutoMovieVector3,
    IAutoMovieAuthoringDiagnostic,
    null
  > {
    if (selector.kind === "point") return { success: true, value: () => selector.position };
    if (selector.kind === "landmark") {
      const landmark: IAutoMovieWorldLandmark | undefined = landmarks.find(
        (item) => item.id === selector.id,
      );
      if (landmark === undefined)
        return refusal({
          kind: "type",
          path: "$shot.world.landmarks",
          value: selector.id,
          expected: "The world defines the selected landmark.",
          reason: `landmark "${selector.id}" is absent`,
          fix: "Publish the named landmark or reference an existing one.",
        });
      return { success: true, value: () => landmark.position };
    }
    if (selector.kind === "node") {
      const entry: INodeReading | undefined = sceneNodes.get(selector.id);
      if (entry === undefined) return missingNode(selector.id);
      const transform = preparePlacedNode(entry, skeleton(entry.node));
      if (!transform.success) return transform;
      return {
        success: true,
        value: (t, sampleObjects) => transform.value(t, sampleObjects).translation,
      };
    }
    const formation: IAutoMovieCompiledFormation | undefined = formations.find(
      (item) => item.id === selector.id,
    );
    if (formation === undefined)
      return missingFormation(selector.id);
    const motion: (t: number) => IAutoMovieSampledFormationMotion =
      AutoMovieEnginePopulationFormation.prepareSampleFormationMotion(
        compiled.formationMotions ?? [],
        formation.id,
      );
    const point = prepareFormationPoint(formation);
    return { success: true, value: (t) => point(motion(t)) };
  }

  function prepareSpatialPair(
    from: IAutoMovieShotSpatialSelector,
    to: IAutoMovieShotSpatialSelector,
  ): ReturnType<IAutoMovieShotContractSubjectReader["prepareSpatialPair"]> {
    const readFrom = prepareSpatial(from);
    const readTo = prepareSpatial(to);
    if (!readFrom.success || !readTo.success)
      return {
        success: false,
        value: null,
        errors: [
          ...(readFrom.success ? [] : readFrom.errors),
          ...(readTo.success ? [] : readTo.errors),
        ],
      };
    const nodes: INodeReading[] = [];
    if (from.kind === "node") nodes.push(sceneNodes.get(from.id)!);
    if (to.kind === "node" && (from.kind !== "node" || from.id !== to.id))
      nodes.push(sceneNodes.get(to.id)!);
    const read: SampleObjects | undefined =
      nodes.length > 0 && objects.success
        ? prepareSampleObjects(objects.value, nodes)
        : undefined;
    return {
      success: true,
      value: (t) => {
        const channels: SampleObjects | undefined =
          read === undefined ? undefined : readSceneChannels(read, t);
        return {
          from: readFrom.value(t, channels),
          to: readTo.value(t, channels),
        };
      },
    };
  }

  function prepareFormationPoint(formation: IAutoMovieCompiledFormation) {
    return AutoMovieEnginePopulationFormation.prepareTransformFormationPoint(
      formation.centroid,
      formation.anchor,
      formation.facingDeg,
    );
  }

  // Project only the channel places of `entries`, each place once, so a
  // subject group evaluates the tracks it reads and no others (#4699).
  function prepareSampleObjects(
    sequence: IPreparedClipSequence,
    entries: readonly INodeReading[],
  ): SampleObjects {
    const places: number[] = [];
    const slots: Map<number, number> = new Map();
    for (const entry of entries)
      for (const place of [entry.translation, entry.rotation, entry.scale])
        if (place !== -1 && !slots.has(place))
          slots.set(place, places.push(place) - 1);
    const project: (t: number) => (number[] | undefined)[] =
      prepareProjectClipSequence(sequence, places);
    return (t: number): ((place: number) => number[] | undefined) => {
      const values: (number[] | undefined)[] = project(t);
      return (place: number): number[] | undefined => {
        const slot: number | undefined = slots.get(place);
        return slot === undefined ? undefined : values[slot];
      };
    };
  }

  // One frame of a group reads its projection at most once, and only when a
  // subject of that frame is placed.
  function readSceneChannels(read: SampleObjects, t: number): SampleObjects {
    let channels: ReturnType<SampleObjects> | undefined;
    return (): ReturnType<SampleObjects> => {
      channels ??= read(t);
      return channels;
    };
  }

  function nodeExtent(
    model: IAutoMovieModel | undefined,
    rig: IAutoMovieSkeleton | null,
  ): IAutoMovieSubjectBox {
    // A rig span and the stand-in height are both measured from the
    // placement itself: neither states a floor or a width, so neither may
    // invent one.
    return AutoMovieEngineFraming.nodeSubjectExtent(
      model === undefined
        ? null
        : AutoMovieEngineFraming.computeModelRestExtent(model),
      rig === null ? null : AutoMovieEngineFraming.computeRestHeight(rig),
    );
  }

  function prepareCameraSubjects(
    subjects: readonly string[],
  ): ReturnType<IAutoMovieShotContractSubjectReader["prepareCameraSubjects"]> {
    const readingsById: Map<string, ICameraSubjectReading> = new Map();
    const prepared: ICameraSubjectReading[] = subjects.map((id) => {
      let existing: ICameraSubjectReading | undefined = readingsById.get(id);
      if (existing === undefined) {
        existing = prepareCameraSubject(id);
        readingsById.set(id, existing);
      }
      return existing;
    });
    const nodes: INodeReading[] = [...readingsById.values()].flatMap(
      (subject) => subject.nodes,
    );
    const read: SampleObjects | undefined =
      nodes.length > 0 && objects.success
        ? prepareSampleObjects(objects.value, nodes)
        : undefined;
    return (t) => {
      const frameChannels: SampleObjects | undefined =
        read === undefined ? undefined : readSceneChannels(read, t);
      const sampled = new Map<ICameraSubjectReading, ReturnType<ICameraSubjectReading["sample"]>>();
      return prepared.map(
        (subject): ReturnType<ICameraSubjectReading["sample"]> => {
          let value = sampled.get(subject);
          if (value === undefined) {
            value = subject.sample(t, frameChannels);
            sampled.set(subject, value);
          }
          return value;
        },
      );
    };
  }

  function prepareCameraSubject(id: string): ICameraSubjectReading {
    if (props.formations.has(id)) {
      const formation: IAutoMovieCompiledFormation | undefined = formations.find(
        (item) => item.id === id,
      );
      if (formation === undefined)
        return unreadableSubject(missingFormation(id));
      const motion = AutoMovieEnginePopulationFormation.prepareSampleFormationMotion(
        compiled.formationMotions ?? [],
        formation.id,
      );
      const box = AutoMovieEngineFraming.prepareFormationSubjectBox(
        formation,
        AutoMovieEngineFraming.formationMemberExtent(
          formation,
          compiled.models,
        ),
      );
      return {
        nodes: [],
        sample: (t) => {
          const placed: IAutoMovieSampledFormationMotion = motion(t);
          const boxTime: number = Math.max(0, t);
          return {
            success: true,
            value: box(Object.is(t, boxTime) ? placed : motion(boxTime)),
          };
        },
      };
    }
    const entry: INodeReading | undefined = sceneNodes.get(id);
    if (entry === undefined) return unreadableSubject(missingNode(id));
    const model: IAutoMovieModel | undefined = models.find(
      (item) => item.id === entry.node.model,
    );
    const rig: IAutoMovieSkeleton | null = skeletonOf(entry.node, model);
    const placement = preparePlacedNode(entry, rig);
    if (!placement.success) return unreadableSubject(placement);
    const extent: IAutoMovieSubjectBox = nodeExtent(model, rig);
    return {
      nodes: [entry],
      sample: (t, channels) => {
        const transform: IAutoMovieTransform = placement.value(t, channels);
        return {
          success: true,
          value: AutoMovieEngineFraming.nodeSubjectBox(transform, extent),
        };
      },
    };
  }

  return {
    node: (id: string): IAutoMovieSceneNode | undefined => sceneNodes.get(id)?.node,
    formation: (id: string): IAutoMovieCompiledFormation | undefined =>
      formations.find((item) => item.id === id),
    performance: (node: string): IAutoMovieShotPerformance | undefined =>
      performances.find((item) => item.node === node),
    skeleton,
    prepareJointAngle,
    prepareSpatial,
    prepareSpatialPair,
    prepareCameraSubjects,
  };
}

function prepareMotionValue<Value>(
  entry: IMotionReading,
  prepare: () => Value,
): IAutoMovieResult<Value, IAutoMovieAuthoringDiagnostic, null> {
  const motion = entry.motion;
  if (motion.keyframes.length === 0)
    return refusal({
      kind: "type",
      path: `$shot.compiled.motions[${entry.index}].keyframes`,
      value: motion.id,
      expected: "The selected motion has at least one pose keyframe.",
      reason: `motion "${motion.id}" must have keyframes to sample`,
      fix: "Supply pose keyframes for the selected motion.",
    });
  return { success: true, value: prepare() };
}

function missingMotion(subject: string, id: string) {
  return refusal({
    kind: "type",
    path: "$shot.compiled.motions",
    value: id,
    location: { subject },
    expected: "The performed node's motion is present in the compiled shot.",
    reason: `motion "${id}" is absent`,
    fix: "Provide the named motion or select a motion compiled by the shot.",
  });
}

function missingNode(id: string) {
  return refusal({
    kind: "type",
    path: "$shot.compiled.scene.nodes",
    value: id,
    location: { subject: id },
    expected: "The scene contains the named node.",
    reason: `node "${id}" is absent`,
    fix: "Stage the named node or reference an existing scene node.",
  });
}

function missingFormation(id: string) {
  return refusal({
    kind: "type",
    path: "$shot.compiled.formations",
    value: id,
    location: { subject: id },
    expected: "The shot materializes the named formation.",
    reason: `formation "${id}" has no slots`,
    fix: "Materialize the named formation for this shot or use a staged subject.",
  });
}

function refusal(
  finding: Parameters<typeof shotContractDiagnostic>[0],
): IAutoMovieResult.IFailure<null, IAutoMovieAuthoringDiagnostic> {
  return { success: false, value: null, errors: [shotContractDiagnostic(finding)] };
}

function unreadableSubject(
  failure: IAutoMovieResult.IFailure<null, IAutoMovieAuthoringDiagnostic>,
): ICameraSubjectReading {
  return { nodes: [], sample: () => failure };
}
