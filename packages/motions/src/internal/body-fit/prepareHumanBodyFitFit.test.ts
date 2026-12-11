import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanJacobian,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionHumanPosture } from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { HUMAN_BODY_FIT_TOLERANCE } from "./HUMAN_BODY_FIT_TOLERANCE";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanBodyFitExterior } from "./exterior/prepareHumanBodyFitExterior";
import { prepareHumanBodyFitFit } from "./prepareHumanBodyFitFit";

/** The left arm's clinical angles: the only variables the fit moves. */
const ARM: readonly IAutoMovieMotionHumanJacobian.IVariable[] = [
  { kind: "angle", bone: "leftUpperArm", axis: 0 },
  { kind: "angle", bone: "leftUpperArm", axis: 1 },
  { kind: "angle", bone: "leftUpperArm", axis: 2 },
  { kind: "angle", bone: "leftLowerArm", axis: 0 },
];

describe("prepareHumanBodyFitFit", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // The arms held 25 degrees out, clear of the trunk's colliders: at rest the
  // fixture's arm lies within the fit's clearance of the trunk.
  const standing: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: body.measure.hipHeight, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: { leftUpperArm: [0, 25, 0], rightUpperArm: [0, 25, 0] },
    limbs: {},
  };
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const readFit = prepareHumanBodyFitFit({ body, variables: ARM });
  const bones = (posture: IAutoMovieMotionHumanPosture): IAutoMovieResolvedBones =>
    body.poseResolution.resolveMap(display(posture));
  const rest: IAutoMovieResolvedBones = bones(standing);
  const wrist: IAutoMovieVector3 = rest[AutoMovieEngineBoneIndex.leftHand]!.worldPosition;
  const fit = (goal?: IAutoMovieVector3): IAutoMovieMotionHumanBodyFitTypes.IResult =>
    readFit({ posture: standing, targets: goal === undefined ? [] : [{ bone: "leftHand", goal }] });

  test("keeps the preferred posture, feasible, with no target", () => {
    const still: IAutoMovieMotionHumanBodyFitTypes.IResult = fit();
    assert.ok(still.feasible);
    assert.ok(vclose(bones(still.posture)[AutoMovieEngineBoneIndex.leftHand]!.worldPosition, wrist, 1e-9));
  });

  test("lands the wrist on a reachable goal within the fit's tolerance, the other arm, no variable, still", () => {
    const goal: IAutoMovieVector3 = { x: wrist.x, y: wrist.y + 0.15, z: wrist.z + 0.2 };
    const reached: IAutoMovieMotionHumanBodyFitTypes.IResult = fit(goal);
    const shown: IAutoMovieResolvedBones = bones(reached.posture);
    assert.ok(reached.feasible && reached.converged);
    // Residuals are in millimetres.
    assert.ok(reached.residuals[0]!.point <= 0.5);
    assert.ok(AutoMovieEngineVector3.distance(shown[AutoMovieEngineBoneIndex.leftHand]!.worldPosition, goal) <= 0.0005);
    assert.ok(
      vclose(
        shown[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
        rest[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
        1e-9,
      ),
    );
  });

  test("reports a goal two metres away, past the arm's reach, infeasible with over a metre of residual", () => {
    const far: IAutoMovieMotionHumanBodyFitTypes.IResult = fit({ x: wrist.x + 2, y: wrist.y, z: wrist.z });
    assert.ok(!far.feasible);
    assert.ok(far.residuals[0]!.point > 1000);
  });
});

describe("prepareHumanBodyFitFit balance forms", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const posture: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: body.measure.hipHeight, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: { leftUpperArm: [0, 25, 0], rightUpperArm: [0, 25, 0] },
    limbs: {},
  };
  const left: RegExp = /^left(Foot|Toes)$/;
  const right: RegExp = /^right(Foot|Toes)$/;
  const fit = prepareHumanBodyFitFit({
    body,
    variables: [{ kind: "angle", bone: "leftUpperArm", axis: 0 }],
    self: false,
  });

  test("reads a saved untagged named support as the tagged one", () => {
    const untagged: IAutoMovieMotionHumanBodyFitTypes.IResult = fit({
      posture,
      bearing: [left, right],
      balance: { parts: [left] },
    });
    const tagged: IAutoMovieMotionHumanBodyFitTypes.IResult = fit({
      posture,
      bearing: [left, right],
      balance: { type: "parts", parts: [left] },
    });
    assert.equal(untagged.balance, tagged.balance);
    assert.equal(untagged.feasible, tagged.feasible);
    assert.equal(untagged.reason, tagged.reason);
  });
});

describe("prepareHumanBodyFitFit exterior", async () => {
  const RADIUS: number = 1 / 8;
  const ROUNDOFF: number = 1e-12;
  // sco's constraint tolerance, metres: trajopt's 1e-4 m (0.1 mm in the fit's millimetre rows).
  const REQUIRED_CONTACT_PRECISION: number = 1e-4;
  const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
  const SPHERE: IAutoMoviePhysicalShape = {
    id: "sphere",
    material: "solid",
    kind: "sphere",
    radius: RADIUS,
    transform: { position: ZERO, rotation: IDENTITY },
  };
  const frame = (position: IAutoMovieVector3): IAutoMovieRigidTransform => ({ position, rotation: IDENTITY });
  const surrounding = (position: IAutoMovieVector3): IAutoMovieMotionHumanBodyFitTypes.IExterior => ({
    bones: ["hips"],
    obstacles: [{ subject: "fixture", part: "sphere", pose: frame(position), shapes: [SPHERE] }],
  });
  const fixture: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // The hips' only collider is the sphere.
  const body: IAutoMovieMotionHumanBody = {
    ...fixture,
    colliders: { bones: ["hips"], segments: [{ bone: "hips", offset: ZERO, rotation: IDENTITY, shapes: [SPHERE] }] },
  };
  const posture: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: body.measure.hipHeight, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: { leftUpperArm: [0, 25, 0], rightUpperArm: [0, 25, 0] },
    limbs: {},
  };
  const hipOf = (b: IAutoMovieMotionHumanBody, p: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
    preparePoseBones(b)(prepareResolveHumanPosture(b)(p).pose)[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const hip: IAutoMovieVector3 = hipOf(body, posture);
  const carrier: IAutoMovieRigidTransform = {
    position: hip,
    rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90),
  };

  test("moves the root outward to the physical boundary of an overlapping obstacle", () => {
    const separation: number = 3 / 16;
    const fitted: IAutoMovieMotionHumanBodyFitTypes.IResult = prepareHumanBodyFitFit({
      body,
      variables: [{ kind: "place", axis: "x" }],
    }, requireMotionValue(prepareHumanBodyFitExterior(body, surrounding({ ...hip, x: hip.x + separation }))))({ posture });
    assert.ok(nclose(fitted.posture.root.x, -1 / 16, HUMAN_BODY_FIT_TOLERANCE));
    assert.equal(fitted.exteriorContacts, undefined);
    assert.equal(fitted.feasible, separation - fitted.posture.root.x - 2 * RADIUS >= 0);
  });

  test("admits an exact touch and refuses a penetration inside the old row band when no variable moves the hips", () => {
    const overlap: number = HUMAN_BODY_FIT_TOLERANCE / 8;
    const held = (gap: number): IAutoMovieMotionHumanBodyFitTypes.IResult =>
      prepareHumanBodyFitFit(
        { body, variables: [{ kind: "angle", bone: "head", axis: 0 }] },
        requireMotionValue(prepareHumanBodyFitExterior(body, surrounding({ ...hip, x: hip.x + 2 * RADIUS + gap }))),
      )({ posture });
    const touching: IAutoMovieMotionHumanBodyFitTypes.IResult = held(0);
    assert.ok(touching.feasible);
    assert.equal(touching.exterior?.separation, 0);
    const penetrating: IAutoMovieMotionHumanBodyFitTypes.IResult = held(-overlap);
    assert.ok(!penetrating.feasible);
    assert.deepEqual(
      [penetrating.exterior?.bone, penetrating.exterior?.subject, penetrating.exterior?.part],
      ["hips", "fixture", "sphere"],
    );
    assert.ok(nclose(penetrating.exterior!.separation, -overlap, ROUNDOFF));
    assert.ok(nclose(penetrating.posture.root.x, 0, ROUNDOFF));
  });

  test("holds a point on a turned frame's material Y and Z within the real material X bound", () => {
    const placed: IAutoMovieMotionHumanBodyFitTypes.IResult = prepareHumanBodyFitFit({
      body,
      variables: [
        { kind: "place", axis: "x" },
        { kind: "place", axis: "z" },
      ],
    })({
      posture: { ...posture, root: { ...posture.root, z: 1 / 8 } },
      start: posture,
      targets: [
        { bone: "hips", frame: carrier, axes: ["y", "z"], goal: { x: 0, y: 0, z: 1 / 16 } },
        { bone: "hips", frame: carrier, axes: ["x"], goal: { x: -1 / 8, y: 0, z: 0 }, bound: 1 / 16 },
      ],
    });
    const shown: IAutoMovieVector3 = hipOf(body, placed.posture);
    assert.ok(placed.feasible);
    assert.equal(placed.exterior, undefined);
    // A quarter turn about +Y maps material Z to world X and material X to world -Z.
    assert.ok(nclose(shown.x - hip.x, 1 / 16, HUMAN_BODY_FIT_TOLERANCE));
    assert.ok(nclose(shown.y, hip.y, ROUNDOFF));
    assert.ok(nclose(shown.z - hip.z, 1 / 8, HUMAN_BODY_FIT_TOLERANCE));
  });

  test("corrects a required contact's seed miss inside the old soft band, or refuses it when locked", () => {
    // A 0.244 mm seed miss fits inside the first 1 mm trust step and the old 0.25 mm band.
    const near: IAutoMovieMotionHumanPosture = { ...posture, root: { ...posture.root, x: 1 / 16 - 1 / 4096 } };
    const corrected: IAutoMovieMotionHumanBodyFitTypes.IResult = prepareHumanBodyFitFit({
      body,
      variables: [{ kind: "place", axis: "x" }],
    })({ posture: near, targets: [{ bone: "hips", frame: carrier, axes: ["z"], goal: { x: 0, y: 0, z: 1 / 16 }, required: true }] });
    assert.ok(corrected.feasible);
    assert.ok(nclose(corrected.posture.root.x, 1 / 16, REQUIRED_CONTACT_PRECISION));
    const locked: IAutoMovieMotionHumanBodyFitTypes.IResult = prepareHumanBodyFitFit({
      body,
      variables: [{ kind: "place", axis: "z" }],
    })({ posture: near, targets: [{ bone: "hips", axes: ["x"], goal: { ...hip, x: hip.x + 1 / 16 }, required: true }] });
    assert.ok(!locked.feasible);
    assert.equal(locked.reason, "failed");
    assert.ok(nclose(locked.posture.root.x, near.root.x, ROUNDOFF));
  });

  test("bears a rotated collider on its named part, where a tangent decoy of another subject cannot substitute", () => {
    const group: IAutoMovieMotionHumanBodyFitTypes.IExteriorContact = { bone: "hips", subject: "fixture", part: "sphere" };
    const offset: IAutoMoviePhysicalShape = { ...SPHERE, transform: frame({ x: 1 / 4, y: 0, z: 0 }) };
    const turned: IAutoMovieMotionHumanPosture = { ...posture, yaw: 90 };
    const turnedBody: IAutoMovieMotionHumanBody = {
      ...body,
      colliders: { ...body.colliders, segments: [{ bone: "hips", offset: ZERO, rotation: IDENTITY, shapes: [offset] }] },
    };
    const turnedHip: IAutoMovieVector3 = hipOf(turnedBody, turned);
    const tangent = surrounding({ ...turnedHip, z: turnedHip.z - 1 / 2 });
    const apart = surrounding({ ...turnedHip, z: turnedHip.z - 5 / 8 });
    const heldFit = (
      obstacles: IAutoMovieMotionHumanBodyFitTypes.IExterior["obstacles"],
    ): IAutoMovieMotionHumanBodyFitTypes.IResult =>
      prepareHumanBodyFitFit(
        { body: turnedBody, variables: [{ kind: "angle", bone: "head", axis: 0 }] },
        requireMotionValue(prepareHumanBodyFitExterior(turnedBody, { ...tangent, obstacles, contacts: [group] })),
      )({ posture: turned });
    const matches: IAutoMovieMotionHumanBodyFitTypes.IResult = heldFit(tangent.obstacles);
    const witness = matches.exteriorContacts?.[0];
    assert.ok(matches.feasible);
    assert.equal(matches.exterior?.separation, 0);
    assert.equal(witness?.separation, 0);
    assert.ok(nclose(witness!.normal.z, -1, ROUNDOFF));
    assert.ok(nclose(witness!.pointA.z, turnedHip.z - 3 / 8, ROUNDOFF));
    assert.ok(nclose(witness!.pointB.z, turnedHip.z - 3 / 8, ROUNDOFF));
    const decoy: IAutoMovieMotionHumanBodyFitTypes.IResult = heldFit([
      ...apart.obstacles,
      { ...tangent.obstacles[0]!, subject: "other" },
    ]);
    assert.ok(!decoy.feasible);
    assert.equal(decoy.exterior?.subject, "other");
    assert.equal(decoy.exterior?.separation, 0);
    assert.equal(decoy.exteriorContacts?.length, 1);
    assert.equal(decoy.exteriorContacts![0]?.subject, "fixture");
    assert.ok(nclose(decoy.exteriorContacts![0]!.separation, 1 / 8, ROUNDOFF));
  });
});
