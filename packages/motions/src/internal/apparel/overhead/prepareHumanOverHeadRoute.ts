import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHumanCollidersPlaced } from "../../collider-placement/prepareHumanCollidersPlaced";
import { custodySiteExtent } from "../../prop-custody/custodySiteExtent";
import { HUMAN_REACH_OPPOSED } from "../../reach-placement/HUMAN_REACH_OPPOSED";
import { wardrobeAffordanceFrame } from "../hands/wardrobeAffordanceFrame";
import type { IOverHeadRoute } from "./IOverHeadRoute";
import type { IOverheadSweep } from "./IOverheadSweep";
import type { RigidOverHeadInput } from "./RigidOverHeadInput";
import { clearsOverheadOriginSpan } from "./clearsOverheadOriginSpan";
import { UPPER } from "./prepare-human-over-head-route/UPPER";
import { refuseWear } from "./prepare-human-over-head-route/refuseWear";
import { prepareHumanOverHeadClearance } from "./prepareHumanOverHeadClearance";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Bind the shell, the two side walls and the receiver's displayed crown.
 *
 * Source: packages/motions/src/dressing/internal/dress.ts and
 * placeOverHeadPath.ts at eb9a001caed3a263b994c92a27c0cd49d8ac988f.
 * The existing side-wall grasp and crown-normal descent drive both wrists.
 */
function prepareRoute(
  context: IAutoMovieMotionHumanActionContext,
  props: RigidOverHeadInput,
): IAutoMovieResult<IOverHeadRoute, IAutoMovieMotionError, null> {
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop);
  if (!binding.success) return binding;
  const reader: typeof binding.value = binding.value;
  const sites: readonly IAutoMovieAffordance[] = reader.prop.affordances ?? [];
  const wear: IAutoMovieAffordance | undefined =
    sites.find((site) => site.id === props.wear && site.kind === "socket");
  const hold: IAutoMovieAffordance | undefined =
    sites.find((site) => site.id === "hold" && site.kind === "handle");
  const brace: IAutoMovieAffordance | undefined =
    sites.find((site) => site.id === "brace" && site.kind === "handle");
  if (wear === undefined || hold === undefined || brace === undefined)
    return refuseWear(props.wear, "the rigid shell needs a wear socket and hold and brace side walls");
  const side: AutoMovieHumanSide =
    context.entry.holds.right === props.prop ? "right" : "left";
  if (context.entry.holds[side] !== props.prop)
    return refuseWear(props.prop, "take one side wall of the shell before lifting it");
  const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const entry: IAutoMovieRigidTransform = reader.frame(context.entry.time);
  const world = AutoMovieEngineRigidTransform.preparePoint(entry);
  const handFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "link", link: `${side}Hand` },
  })(0);
  if (!handFrame.success) return handFrame;
  const hand: IAutoMovieVector3 = handFrame.value.position;
  const heldBrace: boolean =
    AutoMovieEngineVector3.distance(hand, world(brace.frame.translation)) <
    AutoMovieEngineVector3.distance(hand, world(hold.frame.translation));
  const own: boolean = props.partner === undefined || props.partner === context.subject;
  const partner = own ? undefined : context.performer(props.partner!);
  const crownFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "site", site: "crown", ...(own ? {} : { entity: props.partner! }) },
  })(0);
  if (!crownFrame.success) return withContactWarnings(crownFrame, handFrame);
  const crown: IAutoMovieRigidTransform = crownFrame.value;
  const placed: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareParent(wardrobeAffordanceFrame(wear))({
      position: crown.position,
      rotation: AutoMovieEngineQuaternion.multiply(
        crown.rotation,
        HUMAN_REACH_OPPOSED,
      ),
    });
  // The wear socket's inward +Y measures the shell above its rim.
  const depth: number = custodySiteExtent(reader.prop, wear.frame, "above");
  const upward: IAutoMovieVector3 =
    AutoMovieEngineQuaternion.rotateVector(crown.rotation, {
      x: 0,
      y: 1,
      z: 0,
    });
  const lifted: IAutoMovieRigidTransform = {
    rotation: placed.rotation,
    position: AutoMovieEngineVector3.add(
      placed.position,
      AutoMovieEngineVector3.scale(
        upward,
        depth + AutoMovieEngineFilmTolerance.SITE,
      ),
    ),
  };
  const actor: readonly IAutoMovieMotionHumanColliders.IPlaced[] =
    prepareHumanCollidersPlaced(context.body, UPPER)(
      preparePoseBones(context.body, UPPER)(context.entry.pose),
    );
  const receiving: readonly IAutoMovieMotionHumanColliders.IPlaced[] =
    partner === undefined
      ? []
      : prepareHumanCollidersPlaced(partner.body, UPPER)(
          partner.prepareBones(UPPER)(context.offset),
        );
  const sweep: IOverheadSweep = prepareHumanOverHeadClearance(
    reader.prop.shapes ?? [],
    [...actor, ...receiving],
  );
  const failure = certify("lift", entry, lifted) ?? certify("descent", lifted, placed);
  if (failure !== undefined) return withContactWarnings(failure, handFrame, crownFrame);

  function certify(
    phase: string,
    from: IAutoMovieRigidTransform,
    to: IAutoMovieRigidTransform,
  ): ReturnType<typeof refuseHumanMotion> | undefined {
    const minimum: number = -AutoMovieEngineFilmTolerance.RIGID;
    const measured: { failure?: ReturnType<typeof refuseHumanMotion> } = {};
    clearsOverheadOriginSpan(from, to, sweep, minimum,
      (ratio: number, gap: number): void => {
        measured.failure ??= refuseHumanMotion({
          kind: "reach",
          axis: "prop",
          value: { prop: props.prop, phase, ratio, gap },
          reason: `the rigid shell's ${phase} cannot be certified at ${(ratio * 100).toFixed(1)}% with its head or body gap at ${(gap * 1000).toFixed(2)} mm against a ${(minimum * 1000).toFixed(2)} mm minimum`,
          fix: "present the shell farther out, lower the recipient's head or use a shell that fits",
        }, undefined, AutoMovieEngineVector3.prepareLerp(from.position, to.position)(ratio));
      });
    return measured.failure;
  }
  const value: IOverHeadRoute = {
    entry,
    lifted,
    placed,
    side,
    other,
    hold: heldBrace ? brace : hold,
    brace: heldBrace ? hold : brace,
    bothHeld: context.entry.holds[other] === props.prop,
  };
  return withContactWarnings({ success: true, value }, handFrame, crownFrame);
}

export { prepareRoute as prepareHumanOverHeadRoute };
