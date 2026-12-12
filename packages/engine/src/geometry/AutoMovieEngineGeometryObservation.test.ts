import { nclose, throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBone,
  IAutoMovieCamera,
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryQuery,
  IAutoMovieGeometrySelector,
  IAutoMovieKeyframe,
  IAutoMovieModel,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieSceneNode,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineGeometryObservation,
  AutoMovieEngineKinematics,
  AutoMovieEngineValidation,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import {
  cameraGeometryQueryFixture,
} from "../internal/test/engine/cameraGeometryQueryFixture";
import { createModel } from "../internal/test/engine/createModel";
import {
  GEOMETRY_SELECTOR_TEST_WORLD as WORLD,
} from "../internal/test/engine/GEOMETRY_SELECTOR_TEST_WORLD";
import {
  geometrySelectorTestAsk as ask,
} from "../internal/test/engine/geometrySelectorTestAsk";
import {
  geometrySelectorTestMeters as meters,
} from "../internal/test/engine/geometrySelectorTestMeters";
import {
  geometrySelectorTestPoint as point,
} from "../internal/test/engine/geometrySelectorTestPoint";
import {
  geometrySelectorTestValues as values,
} from "../internal/test/engine/geometrySelectorTestValues";
import type {
  IGeometrySelectorTestActorExtra,
} from "../internal/test/engine/IGeometrySelectorTestActorExtra";

function isGeometryRefusal(
  result: ReturnType<typeof AutoMovieEngineGeometryObservation.measure>,
  reason: string,
): boolean {
  return !result.success &&
    result.value === null &&
    result.errors.some((finding) => finding.reason.includes(reason));
}

describe("AutoMovieEngineGeometryObservation.measure", (): void => {
  /**
   * Distance, ground and pose queries resolve selectors, actors and terrain from
   * the compiled records they are handed, and refuse by name what those records
   * cannot answer.
   *
   * Every expected number is hand geometry. The shared humanoid's left hand rests
   * 0.75 m out and 1.4 m up in model space, which doubled in scale and turned a
   * quarter about +Y becomes 1.5 m toward -z and 2.8 m up; its head rests 1.7 m
   * up. The slope rises from one metre at z = 0 to five at z = 10.
   *
   * Scenarios:
   *
   * 1. Point, landmark, actor-root and actor-bone selectors measure 13, 10, 5 and
   *    zero metres, the bone through its actor's scale and turn; the same actor
   *    in another shot measures its head 1.7 m above its root.
   * 2. An object motion moves an actor's root along its path, and an absent sample
   *    time measures at zero.
   * 3. An invalid distance time, an absent landmark, a bone on an actor without a
   *    skeleton, an unresolved bone, an actor in several shots without a shot, an
   *    absent actor with and without a shot, and an actor whose model is absent
   *    each refuse by name.
   * 4. Ground under a point answers the first containing surface's height and
   *    walkability, and zero and not walkable over no surface or no world.
   * 5. A performed actor's root is its node plus the pose root at the performance's
   *    local time; a held actor reports its node, its authored pose, or an empty
   *    pose; a time outside the shot and a missing motion refuse.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the actual distance/ground/pose dispatcher through existing compiled-record fixtures, observing selector resolution, object/performance-local root sampling, terrain height/walkability and contextual failures instead of fabricated zero distances.
   * @evidence contracts/development/testing.md#independent-expectations Literal 3/4/12 and 6/8 geometry, rig rest offsets, quarter-turn/doubled-scale placement, linear path and ramp laws supply expected metres independently of the query. This uses the existing incomplete test rig rather than a measured Human model; successful records do not prove compiled-source freshness or rendered appearance.
   * @evidence contracts/development/common.md#meaningful-documentation Point, landmark, root and bone selectors exercise Euclidean queries. Motion and performed root samples change world position, and missing selectors and ground overlap exercise refusal and first-surface choice.
   */
  test("distance, ground and pose queries resolve selectors, actors and terrain from the compiled records they are handed, and refuse by name what those records cannot answer", (): void => {
    const handWorld: IAutoMovieVector3 = { x: 10, y: 2.8, z: -1.5 };
    assert.deepEqual(namedFacts([
        [
          "points",
          (): boolean =>
            nclose(
              meters({
                query: "distance",
                from: point(0, 0, 0),
                to: point(3, 4, 12),
              }),
              13,
              0,
            ),
        ],
        [
          "landmark",
          (): boolean =>
            nclose(
              meters({
                query: "distance",
                from: { kind: "landmark", landmark: "well" },
                to: point(0, 0, 0),
              }),
              10,
              0,
            ),
        ],
        [
          "actorRoot",
          (): boolean =>
            nclose(
              meters({
                query: "distance",
                from: { kind: "actor", actor: "crate" },
                to: point(1, 5, 6),
              }),
              5,
              0,
            ),
        ],
        [
          "turnedScaledBone",
          (): boolean =>
            nclose(
              meters({
                query: "distance",
                shot: "a",
                from: { kind: "actor", actor: "hero", bone: "leftHand" },
                to: point(handWorld.x, handWorld.y, handWorld.z),
              }),
              0,
              1e-9,
            ),
        ],
        [
          "headInOtherShot",
          (): boolean =>
            nclose(
              meters({
                query: "distance",
                shot: "b",
                from: { kind: "actor", actor: "hero", bone: "head" },
                to: point(0, 0, 0),
              }),
              1.7,
              1e-12,
            ),
        ],
        [
          "pathMidway",
          (): boolean =>
            nclose(
              meters({
                query: "distance",
                time: 2,
                from: { kind: "actor", actor: "cart" },
                to: point(0, 0, 0),
              }),
              4,
              1e-12,
            ),
        ],
        [
          "pathStart",
          (): boolean =>
            nclose(
              meters({
                query: "distance",
                from: { kind: "actor", actor: "cart" },
                to: point(0, 0, 0),
              }),
              0,
              0,
            ),
        ],
      ]), {
        points: true,
        landmark: true,
        actorRoot: true,
        turnedScaledBone: true,
        headInOtherShot: true,
        pathMidway: true,
        pathStart: true,
      }, "selectors resolve to hand-computed world points");

    function actor(
      name: string,
      extra: IGeometrySelectorTestActorExtra = {},
    ): Extract<IAutoMovieGeometrySelector, { kind: "actor" }> {
      return {
        kind: "actor" as const,
        actor: name,
        ...extra,
      };
    }
    assert.deepEqual(namedFacts([
        [
          "negativeTime",
          (): boolean =>
            isGeometryRefusal(
              ask({
                query: "distance",
                time: -1,
                from: point(0, 0, 0),
                to: point(1, 0, 0),
              }),
              "Distance sample time -1 is invalid",
            ),
        ],
        [
          "landmark",
          (): boolean =>
            isGeometryRefusal(
              ask({
                query: "distance",
                from: { kind: "landmark", landmark: "nope" },
                to: point(0, 0, 0),
              }),
              'Landmark "nope" does not exist',
            ),
        ],
        [
          "landmarkWithoutWorld",
          (): boolean =>
            isGeometryRefusal(
              ask(
                {
                  query: "distance",
                  from: { kind: "landmark", landmark: "well" },
                  to: point(0, 0, 0),
                },
                null,
              ),
              'Landmark "well" does not exist',
            ),
        ],
        [
          "boneWithoutSkeleton",
          (): boolean =>
            isGeometryRefusal(
              ask({
                query: "distance",
                from: actor("crate", { bone: "head" }),
                to: point(0, 0, 0),
              }),
              'Actor "crate" has no skeleton, so bone "head" cannot resolve.',
            ),
        ],
        [
          "unresolvedBone",
          (): boolean =>
            isGeometryRefusal(
              ask({
                query: "distance",
                shot: "a",
                from: actor("hero", { bone: "rightHand" }),
                to: point(0, 0, 0),
              }),
              'Actor "hero" has no resolved bone "rightHand"',
            ),
        ],
        [
          "ambiguous",
          (): boolean =>
            isGeometryRefusal(
              ask({
                query: "distance",
                from: actor("hero"),
                to: point(0, 0, 0),
              }),
              'Actor "hero" appears in multiple compiled shots (a, b)',
            ),
        ],
        [
          "absent",
          (): boolean =>
            isGeometryRefusal(
              ask({
                query: "distance",
                from: actor("nobody"),
                to: point(0, 0, 0),
              }),
              'Actor "nobody" does not exist in current compiled scenes',
            ),
        ],
        [
          "absentInShot",
          (): boolean =>
            isGeometryRefusal(
              ask({
                query: "distance",
                shot: "a",
                from: actor("nobody"),
                to: point(0, 0, 0),
              }),
              'Actor "nobody" does not exist in shot "a"',
            ),
        ],
        [
          "absentShot",
          (): boolean =>
            isGeometryRefusal(
              ask({
                query: "distance",
                shot: "zzz",
                from: actor("crate"),
                to: point(0, 0, 0),
              }),
              'Actor "crate" does not exist in shot "zzz"',
            ),
        ],
        [
          "absentModel",
          (): boolean =>
            throwsError(
              (): number =>
                meters({
                  query: "distance",
                  from: actor("ghost"),
                  to: point(0, 0, 0),
                }),
              'Actor "ghost" references missing model "absent" in shot "c"',
            ),
        ],
      ]), {
        negativeTime: true,
        landmark: true,
        landmarkWithoutWorld: true,
        boneWithoutSkeleton: true,
        unresolvedBone: true,
        ambiguous: true,
        absent: true,
        absentInShot: true,
        absentShot: true,
        absentModel: true,
      }, "a selector the records cannot resolve refuses by name");

    function ground(
      x: number,
      z: number,
      world: typeof WORLD | null = WORLD,
    ): NonNullable<ReturnType<typeof ask>["value"]> {
      const result = ask({ query: "ground", point: { x, z } }, world);
      assert.ok(result.success);
      return result.value;
    }
    assert.deepEqual(namedFacts([
        [
          "slope",
          (): boolean => {
            const answer: ReturnType<typeof ground> = ground(0, 5);
            return (
              answer.kind === "ground" &&
              nclose(answer.height, 3, 1e-12) &&
              answer.surface === "slope" &&
              answer.walkable === true
            );
          },
        ],
        [
          "ledge",
          (): boolean => {
            const answer: ReturnType<typeof ground> = ground(20, 5);
            return (
              answer.kind === "ground" &&
              nclose(answer.height, 3, 1e-12) &&
              answer.surface === "ledge" &&
              answer.walkable === false
            );
          },
        ],
        [
          "nothing",
          (): boolean => {
            const answer: ReturnType<typeof ground> = ground(100, 100);
            return (
              answer.kind === "ground" &&
              nclose(answer.height, 0, 0) &&
              answer.surface === null &&
              answer.walkable === false
            );
          },
        ],
        [
          "noWorld",
          (): boolean => {
            const answer: ReturnType<typeof ground> = ground(0, 5, null);
            return (
              answer.kind === "ground" &&
              nclose(answer.height, 0, 0) &&
              answer.surface === null
            );
          },
        ],
      ]), { slope: true, ledge: true, nothing: true, noWorld: true }, "ground answers the first containing surface or none");

    const walker: ReturnType<typeof values> = values({
      query: "pose",
      actor: "walker",
      shot: "a",
      time: 1,
    });
    const statue: ReturnType<typeof values> = values({
      query: "pose",
      actor: "statue",
      shot: "a",
      time: 0,
    });
    const idle: ReturnType<typeof values> = values({
      query: "pose",
      actor: "idle",
      shot: "a",
      time: 0,
    });
    const crate: ReturnType<typeof values> = values({
      query: "pose",
      actor: "crate",
      shot: "a",
      time: 0,
    });
    assert.deepEqual(namedFacts([
        [
          "walkerRoot",
          (): boolean =>
            walker.held === false &&
            nclose(walker.rootX as number, 0, 0) &&
            nclose(walker.rootY as number, 0, 0) &&
            nclose(walker.rootZ as number, 6, 1e-12),
        ],
        [
          "walkerJoints",
          (): boolean =>
            walker.jointCount === 1 &&
            walker.shot === "a" &&
            walker.actor === "walker",
        ],
        [
          "statue",
          (): boolean =>
            statue.held === true &&
            statue.jointCount === 1 &&
            nclose(statue.rootX as number, 3, 0),
        ],
        [
          "idle",
          (): boolean =>
            idle.held === true &&
            idle.jointCount === 0 &&
            nclose(idle.rootX as number, 4, 0),
        ],
        [
          "crate",
          (): boolean =>
            crate.held === true &&
            crate.jointCount === 0 &&
            nclose(crate.rootY as number, 2, 0),
        ],
        [
          "late",
          (): boolean =>
            isGeometryRefusal(
              ask({ query: "pose", actor: "crate", shot: "a", time: 5 }),
              'Actor sample time 5 is outside shot "a" duration 0..4',
            ),
        ],
        [
          "early",
          (): boolean =>
            isGeometryRefusal(
              ask({ query: "pose", actor: "crate", shot: "a", time: -1 }),
              'Actor sample time -1 is outside shot "a"',
            ),
        ],
        [
          "missingMotion",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof values> =>
                values({ query: "pose", actor: "dancer", shot: "a", time: 0 }),
              'Actor "dancer" references missing motion "missing-motion"',
            ),
        ],
      ]), {
        walkerRoot: true,
        walkerJoints: true,
        statue: true,
        idle: true,
        crate: true,
        late: true,
        early: true,
        missingMotion: true,
      }, "a pose query reports the performed or held root and joints");
  });
});

describe("AutoMovieEngineGeometryObservation.measure", (): void => {
  const { camera, shot: look, measure, ask: queryCamera } = cameraGeometryQueryFixture;

  /**
   * Camera queries report hand-computable projection facts, and refuse what
   * they cannot place.
   *
   * With the camera at the origin looking down -Z, a 90 degree field of view and
   * a two-to-one frame, a root five metres ahead on the axis projects to the
   * centre, one fifteen metres to the right projects at 1.5 across and is out of
   * frame, one five metres behind has negative depth, and one two hundred metres
   * ahead is past the far plane.
   *
   * Scenarios:
   *
   * 1. Five subjects, one of them absent, resolve four roots: two inside the depth
   *    range, one of those inside the frame, and a least margin of -0.5 from the
   *    wide root; occlusion is reported as not measured.
   * 2. Only absent subjects resolve no roots and report a margin of -1.
   * 3. A camera query refuses an absent shot, an absent contract, a time outside the
   *    shot, an empty or repeated subject list, an absent camera, and a
   *    production without a frame format.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the actual geometry dispatcher over authored compiled roots and camera, observing projection counts/margins, explicit unmeasured occlusion and correction-bearing query refusals.
   * @evidence contracts/development/testing.md#independent-expectations A 90-degree vertical pinhole lens, aspect two and literal root positions determine the projection oracle. Existing tolerances cover derived projection, while directly carried floating fields retain zero-tolerance comparisons.
   * @evidence contracts/development/common.md#meaningful-documentation Mixed present and absent subjects exercise camera margin, including an empty resolved set.
   */
  test("camera queries report hand-computable projection facts, and refuse what they cannot place", (): void => {
    const framed: ReturnType<typeof measure> = measure({
      request: camera(["front", "wide", "behind", "distant", "absent"]),
    });
    const nothing: ReturnType<typeof measure> = measure({
      request: camera(["absent"]),
    });
    assert.deepEqual(namedFacts([
        [
          "requested",
          (): boolean =>
            framed.requestedSubjects === 5 && framed.missingSubjects === 1,
        ],
        ["resolved", (): boolean => framed.resolvedSubjectRootPoints === 4],
        [
          "inDepth",
          (): boolean =>
            framed.inDepthRangeRootPoints === 2 &&
            framed.clippedOrBehindRootPoints === 2,
        ],
        [
          "inFrame",
          (): boolean =>
            framed.inFrameRootPoints === 1 && framed.outsideFrameRootPoints === 1,
        ],
        [
          "margin",
          (): boolean =>
            nclose(framed.minimumRootPointMargin as number, -0.5, 1e-12),
        ],
        [
          "occlusion",
          (): boolean =>
            nclose(framed.maxAllowedOcclusionRatio as number, 0.25, 0) &&
            framed.occlusionMeasured === false,
        ],
        ["time", (): boolean => nclose(framed.sampledTime as number, 1, 0)],
        [
          "noRoots",
          (): boolean =>
            nothing.resolvedSubjectRootPoints === 0 &&
            nclose(nothing.minimumRootPointMargin as number, -1, 0),
        ],
      ]), {
        requested: true,
        resolved: true,
        inDepth: true,
        inFrame: true,
        margin: true,
        occlusion: true,
        time: true,
        noRoots: true,
      }, "a camera query counts projected subject roots by hand geometry");

    assert.deepEqual(namedFacts([
        [
          "absentShot",
          (): boolean =>
            isGeometryRefusal(
              queryCamera({ request: camera(["front"], 1, "gone") }),
              'Shot "gone" is not current compiled output',
            ),
        ],
        [
          "absentContract",
          (): boolean =>
            isGeometryRefusal(
              queryCamera({ request: camera(["front"]), contracts: new Map() }),
              'Shot "look" is not current compiled output',
            ),
        ],
        [
          "late",
          (): boolean =>
            isGeometryRefusal(
              queryCamera({ request: camera(["front"], 5) }),
              'Camera sample time 5 is outside shot "look" duration 0..4',
            ),
        ],
        [
          "early",
          (): boolean =>
            isGeometryRefusal(
              queryCamera({ request: camera(["front"], -1) }),
              "Camera sample time -1 is outside",
            ),
        ],
        [
          "empty",
          (): boolean =>
            isGeometryRefusal(
              queryCamera({ request: camera([]) }),
              "non-empty list of unique compiled scene-node ids",
            ),
        ],
        [
          "repeated",
          (): boolean =>
            isGeometryRefusal(
              queryCamera({ request: camera(["front", "front"]) }),
              "non-empty list of unique compiled scene-node ids",
            ),
        ],
        [
          "absentCamera",
          (): boolean =>
            isGeometryRefusal(
              queryCamera({
                request: camera(["front"]),
                compiled: new Map([["look", look("gone")]]),
              }),
              'Shot "look" references missing camera "gone"',
            ),
        ],
        [
          "noProduction",
          (): boolean =>
            isGeometryRefusal(
              queryCamera({ request: camera(["front"]), production: null }),
              "requires current production frame format",
            ),
        ],
      ]), {
        absentShot: true,
        absentContract: true,
        late: true,
        early: true,
        empty: true,
        repeated: true,
        absentCamera: true,
        noProduction: true,
      }, "a camera query refuses what it cannot project");
  });
});

describe("AutoMovieEngineGeometryObservation.measure", (): void => {
  const { camera, root, shot: look, measure } = cameraGeometryQueryFixture;

  /**
   * Camera root queries sample the shot placement and the clip root only.
   *
   * Scenarios:
   * 1. Seek across an offset repeat seam, its opening hold and both moving
   *    segments. Shot-local translation, node scale and clip-local root travel
   *    set the exact projected margins without reading authored joint lists.
   * 2. A pose query uses the same motion and world root while reading its joints.
   * 3. Missing motion and empty keyframes still give their located corrections.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Locates the root motion, playback offset, independent shot placement and failure controls.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public camera and pose queries with the same native motion and counts the authored joint accessors each demands.
   * @evidence contracts/development/testing.md#independent-expectations The placement is 1 + t metres and doubles the authored triangular root travel, with a 0.5-second delayed start and a two-second repeat. The pinhole lens divides the resulting world X by ten at five metres depth.
   */
  test("camera root queries sample the shot placement and the clip root only", (): void => {
    const compiled: IAutoMovieCompiledShotSource = look();
    const rig = createSkeleton();
    let jointReads: number = 0;
    const joints: IAutoMoviePose["joints"] = [
      { bone: "spine", flexion: 15, abduction: null, twist: null },
    ];
    function key(time: number, x: number): IAutoMovieKeyframe {
      return {
        time,
        pose: {
          skeleton: rig.id,
          root: root("clip", 0, x).transform,
          get joints(): IAutoMoviePose["joints"] {
            ++jointReads;
            return joints;
          },
        },
        expression: null,
        easing: "linear",
        bezier: null,
      };
    }
    compiled.scene.nodes[0]!.transform.scale.x = 2;
    compiled.models = [{ ...createModel(rig), id: "prop" }];
    compiled.motions = [
      {
        id: "moving",
        skeleton: rig.id,
        duration: 2,
        loop: "repeat",
        keyframes: [key(0, 0), key(1, 4), key(2, 0)],
      },
    ];
    compiled.shot.performances = [
      { node: "front", motion: "moving", startOffset: 0.5 },
    ];
    compiled.shot.objectMotions = [
      {
        id: "front-placement",
        name: null,
        duration: 4,
        loop: "none",
        tracks: [
          {
            channel: { kind: "node", node: "front", path: "translation" },
            times: [0, 4],
            values: [1, 0, -5, 5, 0, -5],
            interpolation: "linear",
          },
        ],
      },
    ];
    const shots = new Map([["look", compiled]]);
    const project = (time: number): ReturnType<typeof measure> =>
      measure({ request: camera(["front"], time), compiled: shots });
    const expected: readonly (readonly [number, number])[] = [
      [2.5, 0.65],
      [0.25, 0.875],
      [4, 0.1],
      [1.25, 0.175],
    ];
    for (const [time, margin] of expected) {
      const result = project(time);
      assert.equal(result.inFrameRootPoints, 1, "one in-frame root");
      assert.ok(nclose(result.minimumRootPointMargin as number, margin, 1e-12), `projection margin at ${time} seconds`);
    }
    assert.equal(jointReads, 0, "camera root query skips joint preparation");
    const pose = measure({
      request: { query: "pose", shot: "look", actor: "front", time: 1.25 },
      compiled: shots,
    });
    assert.ok(nclose(pose.rootX as number, 8.25, 1e-12), "same world root");
    assert.equal(pose.jointCount, 1, "pose still sees the joint");
    assert.ok(jointReads > 0, "pose reads joint lists");

    compiled.motions[0]!.keyframes = [];
    assert.ok(throwsError(
        () => project(1.25),
        'motion "moving" must have keyframes to sample',
      ), "empty motion still refuses camera sampling");
    compiled.motions = [];
    assert.ok(throwsError(
        () => project(1.25),
        'Actor "front" references missing motion "moving"',
      ), "missing motion retains its correction");
  });
});

describe("AutoMovieEngineGeometryObservation.measure", (): void => {
  function place(
    translation: { x: number; y: number; z: number },
    rotation: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 },
    scale: IAutoMovieVector3 = { x: 1, y: 1, z: 1 },
  ): IAutoMovieTransform {
    return { translation, rotation, scale };
  }

  const QUARTER_Y: IAutoMovieQuaternion = {
    x: 0,
    y: Math.SQRT1_2,
    z: 0,
    w: Math.SQRT1_2,
  };

  /** The shared humanoid with its left lower arm collapsed onto the upper arm. */
  function collapsedLeftSkeleton(): IAutoMovieSkeleton {
    const skeleton: IAutoMovieSkeleton = createSkeleton();
    return {
      id: "collapsed-left",
      bones: [
        ...skeleton.bones.map(
          (bone: IAutoMovieBone): IAutoMovieBone =>
            bone.bone === "leftLowerArm"
              ? { ...bone, rest: place({ x: 0, y: 0, z: 0 }) }
              : bone,
        ),
        {
          bone: "rightHand",
          parent: "rightLowerArm",
          rest: place({ x: -0.25, y: 0, z: 0 }),
          constraint: null,
        },
      ],
    };
  }

  /** A spine and head with no arms at all. */
  function armlessSkeleton(): IAutoMovieSkeleton {
    return {
      id: "armless",
      bones: createSkeleton().bones.filter(
        (bone: IAutoMovieBone): boolean =>
          bone.bone.includes("Arm") === false &&
          bone.bone.includes("Hand") === false,
      ),
    };
  }

  function model(
    id: string,
    skeleton: IAutoMovieSkeleton | null,
  ): IAutoMovieModel {
    return {
      ...createModel(skeleton),
      id,
    };
  }

  function node(
    id: string,
    modelId: string,
    transform: IAutoMovieTransform = place({ x: 0, y: 0, z: 0 }),
  ): IAutoMovieSceneNode {
    return {
      id,
      model: modelId,
      transform,
      motion: null,
      pose: null,
    };
  }

  const camera: IAutoMovieCamera = {
    id: "cam",
    transform: place({ x: 0, y: 1, z: 10 }),
    fovY: 60,
    near: 0.1,
    far: 100,
    depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
  };

  const shot: IAutoMovieCompiledShotSource = {
    eventSamples: [],
    scene: {
      id: "reach-scene",
      name: null,
      nodes: [
        node("hero", "rigged"),
        node("turned", "rigged", place({ x: 10, y: 0, z: 0 }, QUARTER_Y)),
        node(
          "flatX",
          "rigged",
          place({ x: 0, y: 0, z: 0 }, undefined, { x: 0, y: 1, z: 1 }),
        ),
        node(
          "flatY",
          "rigged",
          place({ x: 0, y: 0, z: 0 }, undefined, { x: 1, y: 0, z: 1 }),
        ),
        node(
          "flatZ",
          "rigged",
          place({ x: 0, y: 0, z: 0 }, undefined, { x: 1, y: 1, z: 0 }),
        ),
        node("collapsed", "collapsed-left"),
        node("armless", "armless"),
        node("crate", "crate"),
      ],
      cameras: [camera],
      lights: [],
    },
    motions: [],
    shot: {
      id: "reach",
      name: null,
      scene: "reach-scene",
      camera: "cam",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 4,
    },
    models: [
      model("rigged", createSkeleton()),
      model("collapsed-left", collapsedLeftSkeleton()),
      model("armless", armlessSkeleton()),
      model("crate", null),
    ],
    formations: [],
    instanceSets: [],
    formationMotions: [],
    formationSlotMotions: [],
    effects: [],
  };

  function queryReach(
    actor: string,
    target: { x: number; y: number; z: number },
    time?: number,
  ): ReturnType<typeof AutoMovieEngineGeometryObservation.measure> {
    const request: IAutoMovieGeometryQuery = {
      query: "reach",
      actor,
      shot: "reach",
      target: { kind: "point", position: target },
      ...(time === undefined ? {} : { time }),
    };
    return AutoMovieEngineGeometryObservation.measure({
        request,
        design: {
          production: null,
          world: null,
          formations: new Map(),
          shots: new Map(),
        },
        compiled: new Map([["reach", shot]]),
      });
  }

  function measure(...args: Parameters<typeof queryReach>): Record<string, number | string | boolean> {
    const result = queryReach(...args);
    assert.ok(result.success && result.value.kind === "measurement");
    return result.value.values;
  }

  /**
   * A reach query answers each arm's gap from its own rest chain, in the actor's
   * model space, and refuses an actor that has no arm to measure.
   *
   * The shared humanoid's left arm starts at the chest's side, 0.2 m out and 1.4
   * m up, with a 0.3 m upper arm and a 0.25 m forearm, so its chain reaches 0.55
   * m. Its right arm has no hand, so it is not a measurable chain. Every gap
   * below is that hand arithmetic; whether a solved reach stays inside the rig's
   * range is the engine's reach solver and pose validator, which this query
   * reports rather than decides.
   *
   * Scenarios:
   *
   * 1. A target 0.3 m from the left shoulder is reachable with no gap at the default
   *    time zero; the handless right arm is reported unmeasurable with no gap and
   *    no pose.
   * 2. A target 2 m from the shoulder leaves a 1.45 m gap and is unreachable at the
   *    asked time.
   * 3. The same reachable target expressed in the world for an actor turned a
   *    quarter about +Y and moved 10 m along x is still reachable, because the
   *    target is taken into model space before it is measured.
   * 4. An actor whose left forearm has zero length and whose right arm is whole
   *    reports the left arm unmeasurable and the right arm's own gap.
   * 5. A collapsed scale on any one axis, an actor with no skeleton, and a skeleton
   *    with no arm chain at all each refuse by name.
   * 6. A root quarter turn under nonuniform node scale preserves the two affine
   *    stages: a model target at x=2.2 maps to world z=-2.2, and the rest hand
   *    maps to z=-0.75. Flattening these stages doubles the wrong axis.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public reach and distance query entry; asserts arm gaps, measurability, ROM reporting and named refusal, including affine composition.
   * @evidence contracts/development/testing.md#independent-expectations Shoulder x=0.2 plus lengths 0.3+0.25 gives far gap 1.45; a +Y quarter turn sends x to -z before node x scaling. ROM comparisons only verify delegation to the separately tested pose validator.
   * @evidence contracts/development/common.md#meaningful-documentation Reachable and out-of-range shoulder targets expose distance and gap. Turned and nonuniformly scaled actors, a zero forearm and missing or collapsed rigs exercise frame and admission cases.
   */
  test("a reach query answers each arm's gap from its own rest chain, in the actor's model space, and refuses an actor that has no arm to measure", (): void => {
    const skeleton: IAutoMovieSkeleton = createSkeleton();
    const near: IAutoMovieVector3 = { x: 0.5, y: 1.4, z: 0 };
    const reach = AutoMovieEngineKinematics.prepareReachPose(skeleton, "left");
    function expectedLeftRom(target: IAutoMovieVector3): boolean {
      const pose = reach(target);
      if (pose === null) return false;
      const validation = AutoMovieEngineValidation.validatePoseResult(
        pose,
        skeleton,
      );
      return validation.success && (validation.warnings?.length ?? 0) === 0;
    }

    const reachable: ReturnType<typeof measure> = measure("hero", near);
    const far: ReturnType<typeof measure> = measure(
      "hero",
      { x: 2.2, y: 1.4, z: 0 },
      2,
    );
    const turned: ReturnType<typeof measure> = measure("turned", {
      x: 10,
      y: 1.4,
      z: -0.5,
    });
    const collapsed: ReturnType<typeof measure> = measure("collapsed", {
      x: -0.5,
      y: 1.4,
      z: 0,
    });
    const affineShot: IAutoMovieCompiledShotSource = {
      ...shot,
      scene: {
        ...shot.scene,
        nodes: [
          {
            ...node(
              "affine",
              "rigged",
              place({ x: 0, y: 0, z: 0 }, undefined, { x: 2, y: 1, z: 1 }),
            ),
            pose: {
              skeleton: skeleton.id,
              root: place({ x: 0, y: 0, z: 0 }, QUARTER_Y),
              joints: [],
            },
          },
        ],
      },
    };
    function affineAsk(
      request: IAutoMovieGeometryQuery,
    ): ReturnType<typeof AutoMovieEngineGeometryObservation.measure> {
      return AutoMovieEngineGeometryObservation.measure({
        request,
        design: {
          production: null,
          world: null,
          formations: new Map(),
          shots: new Map(),
        },
        compiled: new Map([[shot.shot.id, affineShot]]),
      });
    }
    const affineReach: ReturnType<typeof affineAsk> = affineAsk({
      query: "reach",
      actor: "affine",
      shot: "reach",
      target: { kind: "point", position: { x: 0, y: 1.4, z: -2.2 } },
    });
    const affineHand: ReturnType<typeof affineAsk> = affineAsk({
      query: "distance",
      shot: "reach",
      from: { kind: "actor", actor: "affine", bone: "leftHand" },
      to: { kind: "point", position: { x: 0, y: 1.4, z: -0.75 } },
    });
    assert.ok(affineReach.success && affineReach.value.kind === "measurement" &&
        nclose(affineReach.value.values.leftGap as number, 1.45, 1e-9), "root turn is applied before nonuniform node scale for reach");
    assert.ok(affineHand.success && affineHand.value.kind === "distance" && nclose(affineHand.value.meters, 0, 1e-9), "bone selector preserves both affine stages");

    assert.deepEqual(namedFacts([
        [
          "reachable",
          (): boolean =>
            reachable.reachable === true &&
            nclose(reachable.sampledTime as number, 0, 0),
        ],
        [
          "leftChain",
          (): boolean =>
            reachable.leftMeasurable === true &&
            nclose(reachable.leftGap as number, 0, 1e-12),
        ],
        [
          "leftRomReported",
          (): boolean => reachable.leftPoseWithinRom === expectedLeftRom(near),
        ],
        [
          "rightHandless",
          (): boolean =>
            reachable.rightMeasurable === false &&
            nclose(reachable.rightGap as number, 0, 0) &&
            reachable.rightPoseWithinRom === false,
        ],
        [
          "farGap",
          (): boolean =>
            nclose(far.leftGap as number, 1.45, 1e-12) && far.reachable === false,
        ],
        ["askedTime", (): boolean => nclose(far.sampledTime as number, 2, 0)],
        [
          "modelSpace",
          (): boolean =>
            turned.reachable === true &&
            nclose(turned.leftGap as number, 0, 1e-9),
        ],
        [
          "collapsedLeft",
          (): boolean =>
            collapsed.leftMeasurable === false &&
            nclose(collapsed.leftGap as number, 0, 0) &&
            collapsed.leftPoseWithinRom === false,
        ],
        [
          "wholeRight",
          (): boolean =>
            collapsed.rightMeasurable === true &&
            nclose(collapsed.rightGap as number, 0, 1e-12) &&
            collapsed.reachable === true,
        ],
      ]), {
        reachable: true,
        leftChain: true,
        leftRomReported: true,
        rightHandless: true,
        farGap: true,
        askedTime: true,
        modelSpace: true,
        collapsedLeft: true,
        wholeRight: true,
      }, "a reach query measures each arm's own chain in model space");

    assert.deepEqual(namedFacts([
        [
          "flatX",
          (): boolean =>
            isGeometryRefusal(
              queryReach("flatX", near),
              'Actor "flatX" has a degenerate current scale',
            ),
        ],
        [
          "flatY",
          (): boolean =>
            isGeometryRefusal(
              queryReach("flatY", near),
              'Actor "flatY" has a degenerate current scale',
            ),
        ],
        [
          "flatZ",
          (): boolean =>
            isGeometryRefusal(
              queryReach("flatZ", near),
              'Actor "flatZ" has a degenerate current scale',
            ),
        ],
        [
          "noSkeleton",
          (): boolean =>
            isGeometryRefusal(
              queryReach("crate", near),
              'Actor "crate" has no skeleton',
            ),
        ],
        [
          "noArms",
          (): boolean =>
            isGeometryRefusal(
              queryReach("armless", near),
              'Actor "armless" has no measurable upper-arm, lower-arm and hand chain',
            ),
        ],
      ]), { flatX: true, flatY: true, flatZ: true, noSkeleton: true, noArms: true }, "a reach query refuses an actor with nothing to measure");
  });
});
