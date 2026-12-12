import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanMeeting,
  AutoMovieMotionHumanPosture,
} from "../../../index";
import { prepareMotionMeeting } from "../../meeting-timing/prepareMotionMeeting";
import { prepareHumanColliderPlacementPlace } from "../../collider-placement/prepareHumanColliderPlacementPlace";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { testAffordance } from "../../test/motions/testAffordance";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { prepareFrame as humanHandPrepareFrame } from "./prepareFrame";
import { prepareReach as humanHandPrepareReach } from "./prepareReach";
import { open as humanClaspOpen } from "../../meeting-contacts/human-clasp/open";

/** The original projected entry and its requested, unreachable clasp point. */
function prepareUnreachable(
  body: IAutoMovieMotionHumanBody,
  rest: IAutoMovieMotionHumanPosture,
  name: string,
  subject: string,
  side: AutoMovieHumanSide,
  sign: number,
): [ITabletopEntry, IAutoMovieVector3] {
  const limb = `${side}Arm` as const;
  const upper = `${side}UpperArm` as const;
  const chain = body.chains[limb]!;
  const base = seated(body, rest, side);
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const shoulder = body.poseResolution.resolveMap(
    display(base),
  )[AutoMovieEngineBoneIndex[upper]]!.worldPosition;
  const elbow = AutoMovieEngineVector3.addScaled(
    shoulder,
    AutoMovieEngineVector3.normalize({ x: sign * 0.12, y: -0.18, z: 0.22 }),
    AutoMovieEngineVector3.length(chain.lowerOffset),
  );
  const wrist = AutoMovieEngineVector3.addScaled(
    elbow,
    AutoMovieEngineVector3.normalize({ x: sign * 0.09, y: 0.22, z: 0.06 }),
    AutoMovieEngineVector3.length(chain.effectorOffset),
  );
  const normal: IAutoMovieVector3 = { x: sign, y: 0, z: 0 };
  const reach = humanHandPrepareReach(body, side, "palm", "flat")({
    point: wrist,
    normal,
    forward: UP,
  });
  const palm = AutoMovieEngineVector3.add(
    wrist,
    AutoMovieEngineVector3.subtract(wrist, reach.point),
  );
  const shift: IAutoMovieVector3 = { x: -palm.x, y: 0, z: 0 };
  const posture: IAutoMovieMotionHumanPosture = {
    ...base,
    root: AutoMovieEngineVector3.add(base.root, shift),
    limbs: {
      [limb]: {
        point: AutoMovieEngineVector3.add(wrist, shift),
        bend: AutoMovieEngineVector3.add(elbow, shift),
        rotation: reach.rotation,
        elbow: "strain",
      },
    },
  };
  return [
    displayedEntry(body, name, subject, side, posture, display),
    AutoMovieEngineVector3.add(palm, shift),
  ];
}

function seated(
  body: IAutoMovieMotionHumanBody,
  rest: IAutoMovieMotionHumanPosture,
  side: AutoMovieHumanSide,
): IAutoMovieMotionHumanPosture {
  return {
    ...rest,
    root: { ...rest.root, y: rest.root.y - 0.4 },
    limbs: {},
    joints: {
      leftUpperLeg: [90, 0, 0],
      rightUpperLeg: [90, 0, 0],
      leftLowerLeg: [90, 0, 0],
      rightLowerLeg: [90, 0, 0],
      ...humanClaspOpen(body, side),
    },
  };
}

function armJoints(
  side: AutoMovieHumanSide,
  [upper, lower, hand]: ArmAngles,
): IAutoMovieMotionHumanPosture["joints"] {
  return {
    [`${side}UpperArm`]: upper,
    [`${side}LowerArm`]: lower,
    [`${side}Hand`]: hand,
  };
}

function displayedEntry(
  body: IAutoMovieMotionHumanBody,
  name: string,
  subject: string,
  side: AutoMovieHumanSide,
  posture: IAutoMovieMotionHumanPosture,
  display: (input: IAutoMovieMotionHumanPosture) => IAutoMoviePose,
): ITabletopEntry {
  const pose = display(posture);
  const bones = body.poseResolution.resolveMap(pose);
  const rotation = AutoMovieEngineQuaternion.identity();
  return {
    role: {
      name,
      subject,
      body,
      posture,
      bones,
      seated: true,
      entry: { pose, posture },
    },
    pad: {
      subject: `pad-${name}`,
      frame: { position: bottomOf(body, side, bones), rotation },
      fixed: true,
      points: {},
      affordances: [
        testAffordance("top", "surface", { x: 0, y: 0, z: 0 }, rotation, {
          width: PAD_WIDTH,
          depth: PAD_WIDTH,
        }),
      ],
    },
    side,
    palm: humanHandPrepareFrame(body, side, "palm", "flat")(bones),
  };
}

function supports(a: ITabletopEntry, b: ITabletopEntry): IAutoMovieMotionHumanMeeting.IShareArmWrestle["elbows"] {
  return {
    first: { prop: a.pad.subject, point: "top" },
    second: { prop: b.pad.subject, point: "top" },
  };
}

function bottomOf(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  bones: IAutoMovieResolvedBones,
): IAutoMovieVector3 {
  const affected = body.colliders.segments.filter(
    (segment) => segment.bone === `${side}LowerArm`,
  );
  const segments = prepareHumanColliderPlacementPlace(affected)(bones);
  const points = segments.flatMap((segment) =>
    segment.shapes.map((shape) =>
      AutoMovieEnginePhysics.preparePhysicalShapeSupport(shape)(
        segment.pose,
        DOWN,
      ),
    ),
  );
  assert.ok(points.length > 0);
  return points.reduce((least, point) => point.y < least.y ? point : least);
}

/** Use opposing half-spaces for every solid except the two clasping hands. */
function checkCrossOverlap(
  body: IAutoMovieMotionHumanBody,
  [first, second]: readonly [IAutoMovieResolvedBones, IAutoMovieResolvedBones],
  position: IAutoMovieVector3,
  normal: IAutoMovieVector3,
): void {
  const place = prepareHumanColliderPlacementPlace(body.colliders.segments);
  const a = place(first);
  const b = place(second);
  const back = AutoMovieEngineVector3.scale(normal, -1);
  const aHand = a.find(({ bone }) => bone === "leftHand")!;
  const bHand = b.find(({ bone }) => bone === "rightHand")!;
  function extent(
    segments: ReturnType<typeof place>,
    hand: (typeof segments)[number],
    towards: IAutoMovieVector3,
  ): { whole: number; withoutHand: number } {
    let whole: number = -Infinity;
    let withoutHand: number = -Infinity;
    for (const segment of segments)
      for (const shape of segment.shapes) {
        const support = AutoMovieEnginePhysics.preparePhysicalShapeSupport(shape)(
          segment.pose,
          towards,
        );
        const reach = AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(support, position),
          towards,
        );
        whole = Math.max(whole, reach);
        if (segment !== hand) withoutHand = Math.max(withoutHand, reach);
      }
    return { whole, withoutHand };
  }
  const firstExtent = extent(a, aHand, normal);
  const secondExtent = extent(b, bHand, back);
  assert.ok(
    firstExtent.withoutHand + secondExtent.whole <= 0,
    "first performer's other solids clear the second performer",
  );
  assert.ok(
    secondExtent.withoutHand + firstExtent.whole <= 0,
    "second performer's other solids clear the first performer",
  );
  for (const one of aHand.shapes)
    for (const other of bHand.shapes)
      assert.ok(
        AutoMovieEnginePhysics.preparePhysicalShapePairDistance(one, other)(aHand.pose, bHand.pose)
          >= -AutoMovieEngineFilmTolerance.SELF,
        "cross-performer hand overlap stays within skin give",
      );
}

interface ITabletopEntry {
  role: IAutoMovieMotionMeetingRole;
  pad: IAutoMovieMotionHumanProp;
  side: AutoMovieHumanSide;
  palm: IAutoMovieMotionHumanHand.IFrame;
}

type ArmAngles = readonly [
  upper: readonly [number, number, number],
  lower: readonly [number, number, number],
  wrist: readonly [number, number, number],
];

const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

const DOWN: IAutoMovieVector3 = { x: 0, y: -1, z: 0 };

const RIGID: number = AutoMovieEngineFilmTolerance.RIGID;

const PAD_WIDTH: number = 0.1;

// The canonical upper and lower arm turns put the forearm up and outward.
// The wrist extends until its palm normal is horizontal, then the yaw aligns
// it with +X. The same clinical angles and opposite yaw mirror the other role.
const CLOSED_ARM: ArmAngles = [
  [-10, 50, 65],
  [80, 0, 60],
  [-58.1737035833, 0, 0],
];

const CLOSED_YAW: number = 26.5425923738;

// Rotate the closed elbow 10 degrees about the fixed shoulder-to-wrist axis.
// Decompose the turned upper arm, then assign the axial share of the original
// world palm rotation to the forearm and its remaining swing to the wrist.
const SWIVELED_ARM: ArmAngles = [
  [-15.7258733861, 53.2725781463, 56.7134032106],
  [80, 0, 52.0619446083],
  [-61.6908023285, -5.2184278109, 0],
];

function near(a: IAutoMovieVector3, b: IAutoMovieVector3, limit: number = AutoMovieEngineFilmTolerance.SITE): boolean {
  return AutoMovieEngineVector3.distance(a, b) <= limit;
}

/**
 * A seated tabletop clasp keeps both authored elbow supports and palm frames.
 *
 * Scenarios:
 * 1. Side-by-side seated partners use different inward hands and distinct
 *    finite supports. Either sign of the clasp rotation reads the same key.
 *    A different attitude has its own key.
 * 2. Both palms start away from the clasp and reach it with their displayed
 *    elbows still bearing on their own support points.
 * 3. A standing role, a moving support, an unavailable or misplaced finite
 *    face, the wrong hand, a high clasp, and a clasp beyond wrist deviation
 *    refuse. Changing a support or the clasp position changes the identity.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the fixed contacts, role agreement and the independently altered inputs.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the fixed key through Meeting.share and resolves the returned canonical poses on the stock bodies.
 * @evidence contracts/development/testing.md#independent-expectations Reads the clasp from two direct joint poses and each pad from its proximal forearm collider. A swivel about the shoulder-to-wrist axis preserves both arm spans. Opening only the wrist preserves the selected elbow and pad. The displayed solids check pad penetration and cross-performer overlap separately.
 */
describe("prepareReach tabletop clasp", () => {
  test("keeps both authored elbow supports and palm frames in a seated tabletop clasp", async () => {
    // The f-small hand hull allows exact socket closure within the skin bound.
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const rest: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      limbs: {},
      joints: {},
    };
    const a: ITabletopEntry = prepareClosed("first", "a", "left", CLOSED_YAW, 0);
    const b: ITabletopEntry = prepareClosed(
      "second",
      "b",
      "right",
      -CLOSED_YAW,
      2 * a.palm.point.x,
    );
    const closed = [a, b] as const;
    const cast = closed.map(({ role }) => role);
    const { point: position, normal, forward } = a.palm;
    assert.ok(AutoMovieEngineVector3.dot(normal, { x: 1, y: 0, z: 0 }) > 0.996);
    assert.ok(AutoMovieEngineVector3.dot(forward, UP) > 0.996);
    assert.ok(
      near(b.palm.point, position, AutoMovieEngineFilmTolerance.REFINEMENT),
    );
    assert.ok(
      near(b.palm.normal, AutoMovieEngineVector3.scale(normal, -1), 1e-8),
    );
    assert.ok(near(b.palm.forward, forward, 1e-8));
    assert.ok(
      AutoMovieEngineVector3.distance(a.pad.frame.position, b.pad.frame.position) > PAD_WIDTH,
    );
    const rotation = AutoMovieEngineMath.quaternionFromBasis(
      AutoMovieEngineVector3.cross(normal, forward),
      normal,
      forward,
    );
    const props: IAutoMovieMotionHumanMeeting.IShareArmWrestle = {
      kind: "armWrestle",
      roles: [
        { name: "first", subject: "a", side: "left" },
        { name: "second", subject: "b", side: "right" },
      ],
      elbows: supports(a, b),
      clasp: { type: "world", transform: { position, rotation } },
      hold: 1,
    };
    const byName = new Map<string, IAutoMovieMotionMeeting.IResult>();
    let attempted: string = "";

    function context(
      subject: string,
      roles: readonly IAutoMovieMotionMeetingRole[],
      stationary: boolean = true,
      pads: readonly IAutoMovieMotionHumanProp[] = [a.pad, b.pad],
    ): IAutoMovieMotionHumanActionContext {
      const own = roles.find((role) => role.subject === subject)!;
      return {
        ...motionActionContext(own.body, {}, {
          subject,
          props: pads,
          posture: own.entry!.posture,
          pose: own.entry!.pose,
        }),
        prop: (subject: string): IAutoMovieMotionHumanPropReader => {
          const prop = pads.find((pad) => pad.subject === subject);
          assert.ok(prop);
          return { prop, frame: () => prop.frame, restsThrough: () => stationary };
        },
        meeting: (kind: IAutoMovieMotionMeetingKind): IAutoMovieMotionMeeting.IResult => {
          attempted = kind.name;
          const existing = byName.get(kind.name);
          if (existing !== undefined) return existing;
          const meeting = prepareMotionMeeting(kind)(roles, { start: 0 });
          byName.set(kind.name, meeting);
          return meeting;
        },
      };
    }

    const left = requireMotionValue(AutoMovieMotionHumanMeeting.share(context("a", cast), props));
    const id: string = attempted;
    const { x, y, z, w } = rotation;
    const right = requireMotionValue(AutoMovieMotionHumanMeeting.share(
      context("b", [...cast].reverse()),
      {
        ...props,
        roles: [...props.roles].reverse(),
        clasp: {
          ...props.clasp,
          transform: { position, rotation: { x: -x, y: -y, z: -z, w: -w } },
        },
      },
    ));
    assert.equal(left.meeting, right.meeting);
    assert.ok(
      Math.abs(left.meeting.instants.relax - left.meeting.instants.stroke - 1) < 1e-9,
    );

    const shownClosed = checkClasp(left, closed);
    for (const [{ role, side }, bones] of [[a, shownClosed[0]], [b, shownClosed[1]]] as const)
      for (const bone of [`${side}UpperArm`, `${side}LowerArm`, `${side}Hand`] as const) {
        const index: number = AutoMovieEngineBoneIndex[bone];
        assert.ok(
          near(bones[index]!.worldPosition, role.bones[index]!.worldPosition),
          bone,
        );
      }

    const tilted = requireMotionValue(AutoMovieMotionHumanMeeting.share(context("a", cast), {
      ...props,
      clasp: {
        ...props.clasp,
        transform: {
          position,
          rotation: AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.prepareAxisAngle(normal)(1),
            rotation,
          ),
        },
      },
    }));
    assert.notEqual(tilted.meeting, left.meeting);

    const first = prepareOpenEntry(a, 10);
    const second = prepareOpenEntry(b, -10);
    const enters = [first, second] as const;
    const fitted = requireMotionValue(AutoMovieMotionHumanMeeting.share(
      context(
        "a",
        enters.map(({ role }) => role),
        true,
        enters.map(({ pad }) => pad),
      ),
      { ...props, elbows: supports(first, second) },
    ));
    assert.notEqual(attempted, id);
    assert.ok(
      AutoMovieEngineVector3.distance(first.pad.frame.position, second.pad.frame.position) > PAD_WIDTH,
    );
    const shownRefit = checkClasp(fitted, enters);
    for (const [{ role, side }, bones] of [
      [first, shownRefit[0]],
      [second, shownRefit[1]],
    ] as const) {
      const elbow: number = AutoMovieEngineBoneIndex[`${side}LowerArm`];
      assert.ok(
        near(bones[elbow]!.worldPosition, role.bones[elbow]!.worldPosition, RIGID),
        `${role.name} displayed elbow stays at entry`,
      );
    }

    const standing = readMotionFinding(
      AutoMovieMotionHumanMeeting.share(
        context("a", [{ ...a.role, seated: false }, b.role]),
        { ...props, hold: 0.5 },
      ),
    );
    assert.equal(standing?.axis, "roles.first");
    const moving = readMotionFinding(
      AutoMovieMotionHumanMeeting.share(context("a", cast, false), {
        ...props,
        hold: 0.5,
      }),
    );
    assert.equal(moving?.axis, "elbows.first");
    const missing = readMotionFinding(
      AutoMovieMotionHumanMeeting.share(context("a", cast), {
        ...props,
        elbows: {
          ...props.elbows,
          second: { ...props.elbows.second, point: "absent" },
        },
      }),
    );
    assert.equal(missing?.axis, "elbows.second");
    assert.notEqual(attempted, id);

    const raised: IAutoMovieMotionHumanProp = {
      ...a.pad,
      subject: "pad-first-raised",
      frame: {
        ...a.pad.frame,
        position: {
          ...a.pad.frame.position,
          y: a.pad.frame.position.y + 2 * RIGID,
        },
      },
    };
    const sunken = readMotionFinding(
      AutoMovieMotionHumanMeeting.share(
        context("a", cast, true, [raised, b.pad]),
        {
          ...props,
          elbows: {
            ...props.elbows,
            first: { prop: raised.subject, point: "top" },
          },
        },
      ),
    );
    assert.ok(sunken);
    assert.equal(sunken.kind, "affordance");
    assert.equal(sunken.axis, "elbows.first");
    assert.notEqual(attempted, id);

    const high = readMotionFinding(
      AutoMovieMotionHumanMeeting.share(context("a", cast), {
        ...props,
        clasp: {
          ...props.clasp,
          transform: { position: { ...position, y: position.y + 0.3 }, rotation },
        },
      }),
    );
    assert.equal(high?.kind, "reach");
    assert.notEqual(attempted, id);

    const wrongSide = readMotionFinding(
      AutoMovieMotionHumanMeeting.share(context("a", cast), {
        ...props,
        roles: [{ ...props.roles[0]!, side: "right" }, props.roles[1]!],
      }),
    );
    assert.equal(wrongSide?.kind, "affordance");
    assert.equal(wrongSide?.axis, "elbows.first");
    assert.notEqual(attempted, id);

    const originalBody: IAutoMovieMotionHumanBody = await humanFixtureBody(
      "m-average",
    );
    const originalRest = motionActionContext(originalBody, {}).entry.posture;
    const [oldA, oldPosition] = prepareUnreachable(
      originalBody,
      originalRest,
      "first",
      "a",
      "left",
      1,
    );
    const [oldB] = prepareUnreachable(
      originalBody,
      originalRest,
      "second",
      "b",
      "right",
      -1,
    );
    const unreachable = readMotionFinding(
      AutoMovieMotionHumanMeeting.share(
        context("a", [oldA.role, oldB.role], true, [oldA.pad, oldB.pad]),
        {
          ...props,
          elbows: supports(oldA, oldB),
          clasp: {
            type: "world",
            transform: {
              position: oldPosition,
              rotation: AutoMovieEngineMath.quaternionFromBasis(
                { x: 0, y: 0, z: 1 },
                { x: 1, y: 0, z: 0 },
                UP,
              ),
            },
          },
        },
      ),
    );
    assert.ok(unreachable);
    assert.equal(unreachable.kind, "reach");
    assert.equal(unreachable.axis, "elbows.first");

    function prepareClosed(
      name: string,
      subject: string,
      side: AutoMovieHumanSide,
      yaw: number,
      x: number,
    ): ITabletopEntry {
      const seat = seated(body, rest, side);
      return displayedEntry(
        body,
        name,
        subject,
        side,
        {
          ...seat,
          root: { ...seat.root, x },
          yaw,
          joints: { ...seat.joints, ...armJoints(side, CLOSED_ARM) },
        },
        display,
      );
    }

    function prepareOpenEntry(entry: ITabletopEntry, turn: number): ITabletopEntry {
      const { role, side } = entry;
      const hand = `${side}Hand` as const;
      const upper = AutoMovieEngineBoneIndex[`${side}UpperArm`];
      const lower = AutoMovieEngineBoneIndex[`${side}LowerArm`];
      const wrist = AutoMovieEngineBoneIndex[hand];
      const shoulder = role.bones[upper]!.worldPosition;
      const elbow = role.bones[lower]!.worldPosition;
      const wristPoint = role.bones[wrist]!.worldPosition;
      const swivel = AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineVector3.subtract(wristPoint, shoulder),
      )(turn);
      const bend = AutoMovieEngineVector3.add(
        shoulder,
        AutoMovieEngineQuaternion.rotateVector(
          swivel,
          AutoMovieEngineVector3.subtract(elbow, shoulder),
        ),
      );
      const posture: IAutoMovieMotionHumanPosture = {
        ...role.entry!.posture,
        joints: {
          ...role.entry!.posture.joints,
          ...armJoints(side, SWIVELED_ARM),
        },
      };
      const key = displayedEntry(
        body,
        `${role.name}-refit`,
        role.subject,
        side,
        posture,
        display,
      );
      const placedElbow = key.role.bones[lower]!.worldPosition;
      assert.ok(near(placedElbow, bend, RIGID));
      assert.ok(near(key.role.bones[wrist]!.worldPosition, wristPoint, RIGID));
      assert.ok(
        near(key.palm.point, position, AutoMovieEngineFilmTolerance.REFINEMENT),
      );
      assert.ok(near(key.palm.normal, entry.palm.normal, 1e-8));
      assert.ok(near(key.palm.forward, forward, 1e-8));
      assert.ok(
        AutoMovieEngineVector3.distance(placedElbow, elbow) > 2 * AutoMovieEngineFilmTolerance.SITE,
        `${role.name} supported elbow differs from the other admissible elbow`,
      );

      // Extend only the wrist from this admissible key, retaining its forearm.
      const open: IAutoMovieMotionHumanPosture = {
        ...posture,
        joints: { ...posture.joints, [hand]: [-79, SWIVELED_ARM[2][1], 0] },
      };
      const result = displayedEntry(
        body,
        role.name,
        role.subject,
        side,
        open,
        display,
      );
      assert.ok(
        AutoMovieEngineVector3.distance(result.palm.point, position) > 2 * AutoMovieEngineFilmTolerance.SITE,
        `${role.name} enters with palm away from the clasp`,
      );
      assert.ok(near(result.pad.frame.position, key.pad.frame.position, RIGID));
      assert.ok(near(result.role.bones[wrist]!.worldPosition, wristPoint, RIGID));
      return { ...result, pad: key.pad };
    }

    function checkClasp(
      fit: IAutoMovieMotionHumanMeeting.IShared,
      entries: readonly [ITabletopEntry, ITabletopEntry],
    ): [IAutoMovieResolvedBones, IAutoMovieResolvedBones] {
      function read(
        { role, side, pad }: ITabletopEntry,
        expectedNormal: IAutoMovieVector3,
      ): [IAutoMovieResolvedBones, IAutoMovieMotionHumanHand.IFrame] {
        const pose = fit.meeting.tabletop?.poses[role.name];
        assert.ok(pose);
        const bones = body.poseResolution.resolveMap(pose);
        const palm = humanHandPrepareFrame(body, side, "palm", "flat")(bones);
        const frame = fit.frames[role.name]!;
        const bottom = bottomOf(body, side, bones);
        assert.ok(near(fit.elbows![role.name]!.position, pad.frame.position));
        assert.ok(
          near(bottom, pad.frame.position, RIGID),
          `${role.name} displayed forearm stays on the pad`,
        );
        assert.ok(near(frame.position, position) && near(palm.point, position));
        assert.ok(
          AutoMovieEngineVector3.dot(palm.normal, expectedNormal) > 0.996,
        );
        assert.ok(AutoMovieEngineVector3.dot(palm.forward, forward) > 0.996);
        assert.ok(AutoMovieEngineVector3.dot(palm.forward, UP) > 0.996);
        return [bones, palm];
      }
      const [firstBones, firstPalm] = read(entries[0], a.palm.normal);
      const [secondBones, secondPalm] = read(entries[1], b.palm.normal);
      assert.ok(near(firstPalm.point, secondPalm.point));
      assert.ok(
        AutoMovieEngineVector3.dot(firstPalm.normal, secondPalm.normal) < -0.996,
      );
      checkCrossOverlap(body, [firstBones, secondBones], position, normal);
      return [firstBones, secondBones];
    }
  });
});
