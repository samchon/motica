import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDress,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { selectHeldPropHand } from "../prop-custody/selectHeldPropHand";
import { oppositeSide } from "./dress/oppositeSide";

/**
 * Putting on a hat or a pair of glasses held in one hand, with both hands,
 * while standing.
 *
 * The item is the wearable prop the hand holds since a pick-up (`prop`). That
 * hand lays it on the head (`AutoMovieMotionHumanCustody.place`, a wear on the
 * performer's own region): its `wear` socket comes onto the crown for a hat and
 * the nose's bridge for glasses, and from the stroke it is worn on the head
 * while the hand lets go. A hat is round about its crown, so its turn about the
 * crown's normal is left free and the arm's fit chooses it; spectacles are held
 * square to the face. A hat comes down onto the crown straight from where its
 * rim clears the head. The other hand steadies the item at a place on the
 * performer's own head, read live as the head moves
 * (`AutoMovieMotionHumanReach.arm`): a hat's palm on the temple, at the head's
 * girth beside the brim, and glasses' index fingertip at the ear, at the end of
 * the temple arm. A helmet, held by one side wall (its `hold` or its `brace`),
 * goes on in both hands instead: the other hand takes the opposite wall as the
 * helmet arrives before the head (`AutoMovieMotionHumanGrip.on`), and both let
 * go as it is worn, as helmet manuals have it held at its sides. Both hands
 * reach in the free-space movement time of the item's way to the head, set it
 * on over a beat, hold it briefly and return.
 *
 * Events: `ready` and `strokeStart` as the item arrives before the head,
 * `stroke` as it is worn, and `relax` as the hands leave; `stroke` is decisive.
 *
 * Refusals: the place's refusals of a hand not holding the item and a head
 * beyond reach.
 */
export function dress(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDress.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const params: IAutoMovieMotionHumanDress.IParams = context.params;
  const holder: AutoMovieHumanSide =
    params.hand ?? selectHeldPropHand(context.entry.holds, params.prop, undefined);
  const other: AutoMovieHumanSide = holder === "left" ? "right" : "left";
  const Other: "Left" | "Right" = other === "left" ? "Left" : "Right";
  // The head region the item is worn on: a hat on the crown, glasses on the
  // nose's bridge.
  const region: AutoMovieHumanoidRegion =
    params.item === "hat" ? "crown" : "noseBridge";
  const worn: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    site: region,
  };
  // The steadying hand's place on the head: a hat's palm on the temple, its
  // fingers up along the head (the temple's +Z, which a contact lays the
  // fingers along, runs down toward the jaw, so the frame is turned half a
  // turn about its normal); a pair of glasses' index fingertip at the ear.
  const steadied: IAutoMovieMotionFrameTarget =
    params.item === "hat"
      ? {
          type: "offset",
          of: { type: "site", site: `temple${Other}` },
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
              x: 0,
              y: 1,
              z: 0,
            })(180),
          },
        }
      : { type: "site", site: `ear${Other}` };
  const opposing: ReturnType<typeof oppositeSide> | undefined =
    params.item === "hat"
      ? oppositeSide(context, params.prop, holder)
      : undefined;
  if (opposing?.success === false) return opposing;
  const opposite: string | undefined = opposing?.value;
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: holder === "left" ? "leftArm" : "rightArm",
    side: holder,
    target: worn,
    effector: { type: "held", prop: params.prop, site: "wear" },
  })(0);
  if (!measured.success) return withContactWarnings(measured, opposing);
  const reach: number = measured.value.travel;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, "ready">> =
    AutoMovieMotionHumanPhases.sequenceResult<string, "ready">(context, {
      ...(params.manner === undefined ? {} : { manner: params.manner }),
      phases: [
        {
          name: "approach",
          length: { type: "transport", reach },
          event: false,
        },
        {
          name: "strokeStart",
          length: AutoMovieMotionHumanPhases.pause("beat"),
        },
        { name: "stroke", length: AutoMovieMotionHumanPhases.pause("brief") },
        { name: "relax", length: { type: "transport", reach } },
      ],
      names: { strokeStart: "ready" },
    });
  if (!timed.success) return withContactWarnings(timed, opposing, measured);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "dress",
    interrupts: {
      stand: [
        {
          window: { start: "relax", end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: AutoMovieMotionHumanCut.blend("deliberate"),
        },
      ],
      walk: [
        {
          window: { start: "relax", end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: AutoMovieMotionHumanCut.blend("deliberate"),
        },
      ],
    },
    overlay: true,
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop: params.prop,
        side: holder,
        target: {
          type: "wear",
          on: worn,
          ...(params.item === "glasses"
            ? {
                // Oppose the nose's normal and turn the spectacles upright.
                offset: {
                  position: { x: 0, y: 0, z: 0 },
                  rotation: { x: 1, y: 0, z: 0, w: 0 },
                },
              }
            : {}),
        },
        via: "wear",
        // Approach along the socket's inward +Y. The empty hand returns along
        // its own clear path after release.
        ...(params.item === "glasses"
          ? {
              approach: { x: 0, y: 1, z: 0 },
              freedom: { type: "fixed" },
              retreat: 0,
            }
          : {
              retreat: AutoMovieMotionHumanDefaults.number(context, {
                key: "place.setback",
              }).value,
            }),
        start: "start",
        time: "stroke",
        end: "end",
      }),
      // A helmet held by one side wall goes on in both hands: the other hand
      // takes the opposite wall as it arrives before the head and both let go
      // as it is worn; any other item is steadied on the head.
      opposite === undefined
        ? AutoMovieMotionHumanReach.arm(context, {
            phases,
            side: other,
            shape: params.item === "hat" ? "flat" : "point",
            stages: [
              {
                type: "goal",
                goal: {
                  effector: {
                    type: "hand",
                    side: other,
                    surface: params.item === "hat" ? "palm" : "indexTip",
                  },
                  target: steadied,
                  align: "contact",
                },
                start: "strokeStart",
                end: "relax",
              },
            ],
            start: "start",
            back: "end",
          })
        : AutoMovieMotionHumanGrip.on(context, {
            phases,
            target: { type: "site", entity: params.prop, site: opposite },
            side: other,
            time: "strokeStart",
            release: "stroke",
            back: "end",
            take: false,
          }),
    ],
    decisive: "stroke",
  }), opposing, measured, timed);
}
