import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import {
  AutoMovieArchetypeCyclingHelmet,
  AutoMovieArchetypeFrame,
  AutoMovieArchetypeNecklace,
  AutoMovieArchetypeStageFootwear,
} from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPhases,
} from "../../../../index";
import assert from "node:assert/strict";

import { motionActionContext } from "../motionActionContext";
import { requireMotionValue } from "../requireMotionValue";
import { requireArchetypeFixture } from "../../requireArchetypeFixture";

/** A shoe and the seated entry that holds its rear pull. */
interface IWardrobeShoeEntry {
  shoe: IAutoMovieMotionHumanProp;
  held: IAutoMovieMotionHumanPosture;
}

/** Keep shared wardrobe props, cue reads and test constants together. */
export namespace wardrobeTemplatePlanFixtures {
  /** Compare authored phase cues in seconds. */
  export const CLOCK_ERROR: number = 1e-9;

  /** Origin for staged props and local offsets. */
  export const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  /** Unit scale for staged affordance frames. */
  export const ONE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

  /** Read one named event and fail clearly if it was omitted. */
  export function eventTime(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    const event: IAutoMovieMotionHumanPrepared["events"][number] | undefined =
      motion.events.find((candidate) => candidate.name === name);
    assert.ok(event, `missing ${name} event`);
    return event.time;
  }

  /** Hang the shoe from the displayed wrist by hooking its rear pull. */
  export function stagedWardrobeShoe(
    body: IAutoMovieMotionHumanBody,
    posture: IAutoMovieMotionHumanPosture,
  ): IWardrobeShoeEntry {
    const local: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "shoe",
      requireArchetypeFixture(AutoMovieArchetypeStageFootwear.create({
        id: "shoe",
        kind: "shoe",
        length: 0.34,
        width: 0.15,
        height: 0.045,
      })),
      { at: ZERO, yaw: 0 },
    );
    const pull: IAutoMoviePhysicalShape | undefined = local.shapes?.find(
      ({ id }) => id === "pull",
    );
    const hold: IAutoMovieAffordance | undefined = local.affordances?.find(
      ({ id }) => id === "hold",
    );
    const middle = AutoMovieEngineBoneIndex.leftMiddleProximal;
    const hand = AutoMovieEngineBoneIndex.leftHand;
    const pad = body.profile.segments
      .find(({ bone }) => bone === "leftMiddleProximal")
      ?.shapes.find((shape) => shape.kind === "capsule");
    assert.ok(pull && hold?.aperture && pad);
    const grip = body.surfaces.sockets.gripLeft;
    const display = motionActionContext.prepareDisplay(body);
    const open = display(posture).bones;
    const wrist = AutoMovieEngineRigidTransform.bone(open[hand]!);
    // Give the straight proximal pad one pad radius of room to close.
    // Keep the stock pull's axis across the fingers and approach from behind.
    const center: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.subtract(body.rest[middle]!, body.rest[hand]!),
      pad.transform.position,
    );
    const pullAt = AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.addScaled(
        center,
        grip.normal,
        2 * pad.radius + hold.aperture / 2,
      ),
      AutoMovieEngineVector3.scale(grip.normal, -1),
      grip.forward,
    );
    const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareParent({
      position: hold.frame.translation,
      rotation: hold.frame.rotation,
    })(AutoMovieEngineRigidTransform.prepareCompose(wrist)({
      position: pullAt.translation, rotation: pullAt.rotation,
    }));
    const shoe: IAutoMovieMotionHumanProp = { ...local, frame };
    const context = motionActionContext(body, {}, { posture, props: [shoe] });
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "ready"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "ready", length: 1, fixed: true, event: false }],
    }));
    const closure: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [
          requireMotionValue(AutoMovieMotionHumanHand.close(context, {
            phases,
            side: "left",
            grip: "hook",
            start: "start",
            target: { type: "site", entity: shoe.subject, site: "hold" },
          })),
        ],
      }));
    const { joints } = AutoMovieMotionHumanEvaluator.prepareRead(body, closure)(
      phases.end / 2,
      [],
      ["leftHand"],
      posture,
    );
    const held: IAutoMovieMotionHumanPosture = { ...posture, joints };
    const { bones } = display(held);
    // The actual pull must clear the open fingers and meet the closed fingers.
    let initial: number = Infinity;
    let closest: number = Infinity;
    for (const segment of body.profile.segments) {
      if (
        !/^left(?:Index|Middle|Ring|Little)(?:Proximal|Intermediate|Distal)$/.test(
          segment.bone,
        )
      )
        continue;
      const index: number =
        AutoMovieEngineBoneIndex[segment.bone as AutoMovieHumanoidBone];
      const straight = AutoMovieEngineRigidTransform.bone(open[index]!);
      const digit = AutoMovieEngineRigidTransform.bone(bones[index]!);
      for (const phalanx of segment.shapes) {
        const gap = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
          phalanx,
          pull,
        );
        initial = Math.min(initial, gap(straight, frame));
        closest = Math.min(closest, gap(digit, frame));
      }
    }
    assert.ok(
      initial > AutoMovieEngineFilmTolerance.SITE,
      `expected the open fingers to clear the shoe pull, gap ${initial} m`,
    );
    assert.ok(
      closest >= -AutoMovieEngineFilmTolerance.RIGID &&
        closest <= AutoMovieEngineFilmTolerance.SITE,
      `expected a displayed finger on the shoe pull, gap ${closest} m`,
    );
    return { shoe, held };
  }

  /** A rigid stage ribbon with grips angled for passage to the nape. */
  export function stagedWardrobeNeckLoop(
    crown: IAutoMovieRigidTransform,
  ): IAutoMovieMotionHumanProp {
    // At crown + 20 mm the rear ribbon already penetrates the dresser's chest.
    const ribbon: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "medal",
      requireArchetypeFixture(AutoMovieArchetypeNecklace.create({
        kind: "ribbon",
        length: 0.9,
        breadth: 0.22,
      })),
      { at: { x: 0, y: crown.position.y + 0.04, z: 0.17 }, yaw: 0 },
    );
    const shapes: IAutoMoviePhysicalShape[] = [...ribbon.shapes!];
    const affordances: IAutoMovieAffordance[] =
      ribbon.affordances!.filter(({ kind }) => kind !== "handle");
    const points: Record<string, IAutoMovieMotionHumanProp.IPointsEntry> = {
      ...ribbon.points,
    };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const pitch = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
      30,
    );
    const yaw = AutoMovieEngineQuaternion.prepareAxisAngle(up);
    for (const [id, sign] of [
      ["holdLeft", 1],
      ["holdRight", -1],
    ] as const) {
      // The shoulders stay fixed as the loop descends. Angle the material bars
      // so the starting grip can follow that descent within the wrist's range.
      const position: IAutoMovieVector3 = { x: sign * 0.175, y: 0.11, z: 0.03 };
      const turn = AutoMovieEngineQuaternion.multiply(yaw(sign * 25), pitch);
      const frame = AutoMovieArchetypeFrame.facing(
        position,
        AutoMovieEngineQuaternion.rotateVector(turn, { x: sign, y: 0.25, z: 0 }),
        AutoMovieEngineQuaternion.rotateVector(turn, { x: 0, y: -0.35, z: -1 }),
      );
      const radius: number = 0.013;
      const halfLength: number = 0.055;
      affordances.push({
        id,
        kind: "handle",
        frame,
        extent: null,
        grip: "power",
        symmetry: "round",
        aperture: 2 * radius,
        length: 2 * halfLength,
      });
      shapes.push({
        id: `${id}-bar`,
        kind: "capsule",
        material: "plastic",
        radius,
        halfLength,
        transform: {
          position,
          rotation: AutoMovieEngineMath.rotationBetween(
            up,
            AutoMovieArchetypeFrame.axis(frame, "x"),
          ),
        },
      });
      points[id] = { point: position, normal: AutoMovieArchetypeFrame.axis(frame, "y") };
    }
    return { ...ribbon, shapes, affordances, points };
  }

  /** A rigid stage helmet with two padded grips outside the crown clearance. */
  export function stagedWardrobeHelmet(
    crown: IAutoMovieRigidTransform,
  ): IAutoMovieMotionHumanProp {
    const shell: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "helmet",
      requireArchetypeFixture(AutoMovieArchetypeCyclingHelmet.create({
        id: "helmet",
        width: 0.22,
        depth: 0.28,
        height: 0.14,
      })),
      { at: ZERO, yaw: 0 },
    );
    const entry: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(crown)(
      {
        position: { x: 0, y: -0.005, z: 0.19 },
        rotation: shell.frame.rotation,
      },
    );
    const wear: IAutoMovieAffordance = shell.affordances!.find(
      ({ id }) => id === "wear",
    )!;
    const sites: IAutoMovieAffordance[] = [{
      ...wear,
      // The opposed crown axes keep the shell's front facing along the wearer.
      frame: AutoMovieArchetypeFrame.facing(
        wear.frame.translation,
        { x: 0, y: -1, z: 0 },
        { x: -1, y: 0, z: 0 },
      ),
    }];
    // The stock cavity is 6 mm inside this body's head at its upper side
    // vertices. Add 15% horizontal room to the rigid stage shell.
    function widen(point: IAutoMovieVector3): IAutoMovieVector3 {
      return { x: 1.15 * point.x, y: point.y, z: 1.15 * point.z };
    }
    const shapes: IAutoMoviePhysicalShape[] = shell.shapes!.map(
      (shape): IAutoMoviePhysicalShape =>
        shape.kind === "hull"
          ? {
              ...shape,
              transform: {
                ...shape.transform,
                position: widen(shape.transform.position),
              },
              points: shape.points.map(widen),
            }
          : shape,
    );
    for (const [id, sign] of [
      ["brace", 1],
      ["hold", -1],
    ] as const) {
      // The bars place the wrists outside the shoulders, with the fingers up
      // and aft along the forearms as the helmet descends.
      const position: IAutoMovieVector3 = { x: sign * 0.175, y: 0.09, z: 0.03 };
      const frame = AutoMovieArchetypeFrame.facing(
        position,
        { x: sign, y: 0.25, z: 0 },
        { x: 0, y: -0.35, z: -1 },
      );
      const axis: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(frame, "x");
      const radius: number = 0.013;
      const halfLength: number = 0.055;
      sites.push({
        id,
        kind: "handle",
        frame,
        extent: null,
        grip: "power",
        symmetry: "round",
        aperture: 2 * radius,
        length: 2 * halfLength,
      });
      shapes.push({
        id: `${id}-bar`,
        material: "plastic",
        kind: "capsule",
        radius,
        halfLength,
        transform: {
          position,
          rotation: AutoMovieEngineMath.rotationBetween(
            { x: 0, y: 1, z: 0 },
            axis,
          ),
        },
      });
      // The cantilever joins the aft end to the shell outside its cavity.
      const end: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        position,
        axis,
        halfLength,
      );
      const inner: number = sign * 0.08;
      shapes.push({
        id: `${id}-mount`,
        material: "plastic",
        kind: "box",
        transform: {
          position: { ...end, x: (inner + end.x) / 2 },
          rotation: shell.frame.rotation,
        },
        halfExtents: { x: Math.abs(end.x - inner) / 2, y: 0.009, z: 0.009 },
      });
    }
    return {
      ...shell,
      frame: entry,
      affordances: sites,
      shapes,
      points: Object.fromEntries(
        sites.map((site) => [
          site.id,
          {
            point: site.frame.translation,
            normal: AutoMovieArchetypeFrame.axis(site.frame, "y"),
          },
        ]),
      ),
    };
  }
}
