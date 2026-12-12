import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPlay,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanMaterialContactBody } from "../material-contact/geometry/prepareHumanMaterialContactBody";
import { prepareHumanMaterialContact } from "../material-contact/site/prepareHumanMaterialContact";
import { UP } from "../reference-frames/UP";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import type { IWornInstrumentVoice } from "./IWornInstrumentVoice";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

interface ISupportedInstrument {
  mounting: IWornInstrumentVoice;
  contact: IAutoMovieMotionHumanPreparedContact;
}

/** Admit the displayed attachment and its real material contacts before playing. */
export function prepareSupportedInstrument(
  context: IAutoMovieMotionHumanActionContext,
  instrument: IAutoMovieMotionHumanPropReader,
  support: IAutoMovieMotionHumanPlay.ISupport,
): IAutoMovieResult<ISupportedInstrument, IAutoMovieMotionError, null> {
  const left: boolean = support.side === "left";
  const bone: AutoMovieHumanoidBone = support.type === "strap"
    ? "chest"
    : left ? "leftUpperLeg" : "rightUpperLeg";
  const region: AutoMovieHumanoidRegion = support.type === "strap"
    ? left ? "shoulderLeft" : "shoulderRight"
    : left ? "thighFrontLeft" : "thighFrontRight";
  const film: number = context.offset;
  const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
  function refuse(
    axis: string,
    value: unknown,
    reason: string,
    fix: string,
  ): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({ performer: context.subject, kind: "affordance", axis, value, reason, fix }, film);
  }
  function exactWear(reader: IAutoMovieMotionHumanPropReader): ReturnType<typeof refuse> | undefined {
    const wear: ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["wearerAt"]>> = reader.wearerAt === undefined ? reader.prop.worn : reader.wearerAt(film);
    if (wear?.subject !== context.subject || wear.bone !== bone)
      return refuse("support", reader.prop.subject, `the prop must ride the player's ${bone}`, "attach the model to the declared supporting bone before playing");
    return undefined;
  }
  if (support.type === "lap" && context.entry.base.kind !== "seated")
    return refuse("support", support, "thigh support requires a seated player", "seat the player before placing the instrument on the thigh");
  const attachment: ReturnType<typeof exactWear> = exactWear(instrument);
  if (attachment !== undefined) return attachment;
  const origin: IAutoMovieRigidTransform = instrument.frame(film);
  const anchor: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =
    prepareHumanFrame(context, { type: "link", link: bone })().at(0);
  if (!anchor.success) return anchor;
  const offset: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(anchor.value)(origin);
  let bearing: IAutoMovieMotionHumanPropReader = instrument;
  const bearingSite: string = support.type === "lap" ? support.site : support.shoulder;
  let bearingFrame: IAutoMovieRigidTransform = origin;
  if (support.type === "strap") {
    const strap: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, support.strap);
    if (strap === undefined)
      return withContactWarnings(refuse("support.strap", support.strap, "the player has no such strap", "name a strap worn by the player"), anchor);
    bearing = strap;
    const worn: ReturnType<typeof exactWear> = exactWear(bearing);
    if (worn !== undefined) return withContactWarnings(worn, anchor);
    const [a, b]: typeof support.anchors = support.anchors;
    if (bearing.prop.subject === instrument.prop.subject || a.instrument === b.instrument || a.strap === b.strap)
      return withContactWarnings(refuse("support.anchors", support.anchors, "the strap and instrument need two distinct connections", "name a separate strap and the two modeled ends of each object"), anchor);
    bearingFrame = bearing.frame(film);
    for (const [index, joint] of support.anchors.entries()) {
      const axis: string = `support.anchors[${index}]`;
      function end(reader: IAutoMovieMotionHumanPropReader, frame: IAutoMovieRigidTransform, id: string): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
        const named: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(({ id: name }: IAutoMovieAffordance): boolean => name === id);
        return named === undefined
          ? refuse(axis, id, "the connection lacks a modeled attachment point", "name an affordance on the actual strap or instrument")
          : { success: true, value: AutoMovieEngineRigidTransform.preparePoint(frame)(named.frame.translation) };
      }
      const from: ReturnType<typeof end> = end(instrument, origin, joint.instrument);
      const to: ReturnType<typeof end> = end(bearing, bearingFrame, joint.strap);
      if (!from.success || !to.success)
        return withContactWarnings<ReturnType<typeof prepareSupportedInstrument>>({ success: false, value: null, errors: [
          ...(from.success ? [] : from.errors), ...(to.success ? [] : to.errors),
        ] }, anchor, from, to);
      const gap: number = AutoMovieEngineVector3.distance(
        from.value,
        to.value,
      );
      if (gap > tolerance)
        return withContactWarnings(refuse(axis, gap, "the actual strap end does not meet the instrument's anchor", "place the modeled ends within the film's site tolerance"), anchor, from, to);
    }
  }
  const face: ReturnType<ReturnType<typeof prepareHumanMaterialContact>> = prepareHumanMaterialContact(bearing, bearingSite)(film, {
    frame: bearingFrame, posed: undefined, placed: undefined,
  });
  if (face === undefined)
    return withContactWarnings(refuse("support", bearingSite, "the bearing site has no finite material face", "name a sized face on the guitar rim or shoulder strap"), anchor);
  const resolved: (typeof context.body.surfaces.regions)[typeof region] = context.body.surfaces.regions[region];
  const opening: ReturnType<typeof face.opening> = face.opening();
  if (!opening.success) return withContactWarnings({ ...opening, value: null }, anchor);
  const shown: IAutoMovieRigidTransform = opening.value.frame;
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body, [resolved.bone])(context.entry.pose);
  const contact: ReturnType<typeof prepareHumanMaterialContactBody> =
    prepareHumanMaterialContactBody(context.body, [resolved.bone], face.prepareContact());
  if (!contact.success) return withContactWarnings(contact, anchor, opening);
  const material: IAutoMovieMotionHumanContactWindow.IMaterial | undefined = contact.value(bones, shown);
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(shown.rotation, UP);
  if (material === undefined || Math.abs(material.clearance) > tolerance || normal.y >= 0)
    return withContactWarnings(refuse("support", material?.clearance ?? bearingSite, "the bearing face must meet the upper exterior of the player without a gap or penetration", "align the actual rim or strap face against the player's supporting surface"), anchor, opening, contact);
  return withContactWarnings({ ...contact, value: {
    mounting: { bone, offset },
    contact: {
      part: support.type === "lap" ? `${support.side}UpperLeg` : "chest",
      region,
      kind: "bear",
      support: face.support,
      start: 0,
      end: 1,
      load: 0,
      material,
    },
  } }, anchor, opening);
}
