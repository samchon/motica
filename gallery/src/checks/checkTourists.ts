import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePhysicalShape,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  type AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanVerdicts,
} from "@automovie/motions";
import { strict as assert } from "node:assert";
import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";
import { SceneArchetype } from "../scenes/package/SceneArchetype";
import type { IScene } from "../scenes/structures/IScene";
import type { checkSceneTakes } from "./checkSceneTakes";
import { sceneAffordanceFrame } from "./sceneAffordanceFrame";

/**
 * The bound, metres, for the screen at the nose bridge, the support hand on the
 * shell and the head's tangle depth.
 */
const TOUCH: number = 0.01;

/** The left hand's bones, whose colliders support the camera. */
const LEFT_HAND: RegExp = /^left(Hand|Thumb|Index|Middle|Ring|Little)/;

/**
 * Verify the two-handed steady camera during the original Tourists photograph
 * on the two published body combinations.
 *
 * Scenarios, at the left hand's support window's start, middle and end:
 *
 * 1. The camera's screen is at the photographer's nose bridge.
 * 2. A left-hand collider touches the camera's shell.
 * 3. Nothing tangles with the head deeper than the bound.
 *
 * Each body combination's take is read as its job plays it.
 */
export namespace checkTourists {
  /** The played takes it reads: the two published body combinations. */
  export const READERS: readonly checkSceneTakes.IReader[] = [
    { scene: "tourists", takes: [0, 2], read },
  ];
}

/** The camera's support window on one played take. */
function read(played: checkSceneTakes.IPlayed): void {
  const take: IScene.ITake = played.take;
  const input: IPlaygroundComposition = played.composition;
  const performance: AutoMovieMotionHumanPerformance = played.performance;
  const photo: IAutoMovieMotionHumanSegment = performance
    .segments("ivy")
    .find(
      ({ name }: IAutoMovieMotionHumanSegment): boolean =>
        name === "photograph",
    )!;
  const support: IAutoMovieMotionHumanPreparedContact = photo.motion.contacts.find(
    ({ part, support }: IAutoMovieMotionHumanPreparedContact): boolean =>
      part === "leftHand" &&
      support.kind === "prop" &&
      support.subject === "camera",
  )!;
  assert(support.end > support.start, take.label);
  const camera: SceneArchetype.Model = SceneArchetype.model(
    input.objects!.find(
      ({ subject }: IPlaygroundComposition.IObject): boolean =>
        subject === "camera",
    )!,
  );
  const shell: IAutoMoviePhysicalShape[] = camera.shapes();
  const body: IAutoMovieMotionHumanBody = photo.context.body;
  const nose = body.surfaces.regions.noseBridge;
  const nosePoint = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(nose);
  const place = AutoMovieMotionHumanPosture.prepareColliderPlacement(body);
  const tangle = AutoMovieMotionHumanVerdicts.prepareTangle(body);
  const bonesAt = performance.bones("ivy");
  const propAt = performance.prop("camera");
  for (const share of [
    support.start,
    (support.start + support.end) / 2,
    support.end,
  ]) {
    const at: number = photo.offset + photo.motion.end * share;
    const frame: IAutoMovieRigidTransform = propAt(at);
    const screen: IAutoMovieVector3 = sceneAffordanceFrame(
      performance,
      camera,
      "camera",
      "screen",
      at,
    ).pose.translation;
    const bones: IAutoMovieResolvedBones =
      bonesAt(at);
    assert(
      AutoMovieEngineVector3.distance(
        nosePoint(bones[AutoMovieEngineBoneIndex[nose.bone]]!),
        screen,
      ) <= TOUCH,
      take.label + " screen at the eye",
    );
    const left: IAutoMovieMotionHumanColliders.IPlaced[] =
      place(bones).filter(
        ({ bone }: IAutoMovieMotionHumanColliders.IPlaced): boolean =>
          LEFT_HAND.test(bone),
      );
    assert(left.length > 0);
    const gaps: number[] = left.flatMap(
      ({ pose, shapes }: IAutoMovieMotionHumanColliders.IPlaced): number[] =>
        shapes.flatMap((shape: IAutoMoviePhysicalShape): number[] =>
          shell.map((part: IAutoMoviePhysicalShape): number =>
            AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, part)(pose, frame),
          ),
        ),
    );
    assert(Math.min(...gaps) <= TOUCH, take.label + " left hand on camera");
    for (const pair of tangle(bones))
      if (pair.a === "head" || pair.b === "head")
        assert(pair.depth <= TOUCH, take.label + " " + pair.a + " " + pair.b);
  }
}
