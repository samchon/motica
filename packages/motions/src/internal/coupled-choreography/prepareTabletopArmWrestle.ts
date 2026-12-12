import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmWrestle,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMovieMotionMeetingTiming,
  IAutoMovieRigidTransform,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareFrame } from "../hand-placement/human-hand/prepareFrame";
import { prepareReach } from "../hand-placement/human-hand/prepareReach";
import type { IHumanMaterialContactFace } from "../material-contact/geometry/IHumanMaterialContactFace";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { TABLETOP_COSINE } from "../material-contact/geometry/TABLETOP_COSINE";
import { prepareHumanMaterialContactBody } from "../material-contact/geometry/prepareHumanMaterialContactBody";
import { prepareHumanMaterialContactPoint } from "../material-contact/geometry/prepareHumanMaterialContactPoint";
import { prepareHumanMaterialContactWorld } from "../material-contact/geometry/prepareHumanMaterialContactWorld";
import type { IHumanMaterialContactSnapshot } from "../material-contact/site/IHumanMaterialContactSnapshot";
import { readHumanMaterialContactSnapshot } from "../material-contact/site/readHumanMaterialContactSnapshot";
import { prepareHumanMaterialContact } from "../material-contact/site/prepareHumanMaterialContact";
import type { IHumanPreparedMaterialContactSite } from "../material-contact/site/IHumanPreparedMaterialContactSite";
import { UP } from "../reference-frames/UP";
import { prepareHumanTrunkPosePivot } from "../trunk-pose/prepareHumanTrunkPosePivot";
import type { IArmWrestleElbowPlacement, IArmWrestleElbowTrial } from "./IArmWrestleElbowPlacement";
import type { IArmWrestleSurface } from "./IArmWrestleSurface";
import type { IArmWrestleTabletop } from "./IArmWrestleTabletop";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Fit a joined palm frame and two seated elbow bearings on their finite faces.
 * The elbow remains on the horizontal section of its wrist-centred forearm
 * sphere. The least seated pitch fit places the upper arm on that joint.
 *
 * WAF rules §8.3.1 supply the requirement that the elbow keeps material
 * contact. The joint test follows MoveIt2's validity-before-admission model
 * while reusing the motion engine's ordinary rig fit and material queries.
 * @see https://www.waf-armwrestling.com/wp-content/uploads/2026/10/2026-WAF-Rules.pdf#page=18
 * @see https://github.com/moveit/moveit2/blob/7c7fcaefc/moveit_core/robot_state/src/robot_state.cpp#L1612-L1628
 */
export function prepareTabletopArmWrestle(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanArmWrestle.IParams,
  pads: Readonly<Record<IAutoMovieMotionHumanArmWrestle.Role, IAutoMovieMotionHumanArmWrestle.IParamsPad>>,
): NonNullable<IAutoMovieMotionMeetingKind["tabletop"]> {
  type Pad = IAutoMovieMotionHumanArmWrestle.IParamsPad;
  type Opening = (point: string) => IHumanPreparedMaterialContactSite | undefined;
  return (
    roles: readonly IAutoMovieMotionMeetingRole[],
    instants: IAutoMovieMotionMeetingTiming,
  ): IAutoMovieResult<IArmWrestleTabletop, IAutoMovieMotionError, null> => {
    const loser: IAutoMovieMotionMeetingRole | undefined = roles.find(({ name }: IAutoMovieMotionMeetingRole): boolean => name === "loser");
    const winner: IAutoMovieMotionMeetingRole | undefined = roles.find(({ name }: IAutoMovieMotionMeetingRole): boolean => name === "winner");
    if (loser === undefined || winner === undefined ||
        loser.seated !== true || winner.seated !== true ||
        loser.entry === undefined || winner.entry === undefined)
      return { success: false, value: null, errors: [toHumanMotionError({
        kind: "participant", axis: "roles", value: roles.map(({ subject }: IAutoMovieMotionMeetingRole): string => subject),
        performer: context.subject,
        reason: "arm wrestling needs a seated winner and loser",
        fix: "seat both performers at the table before their contest",
      }, instants.stroke)] };
    // Roles can name the same prop and even the same face. Read each prop
    // at the shared stroke and report each refused face only once.
    const deck: ReturnType<typeof opening> = opening(props.surface, instants, context.subject);
    const loserPad: ReturnType<typeof opening> = pads.loser.prop === props.surface.prop
      ? deck : opening(pads.loser, instants, loser.subject);
    const winnerPad: ReturnType<typeof opening> = pads.winner.prop === props.surface.prop
      ? deck : pads.winner.prop === pads.loser.prop
        ? loserPad : opening(pads.winner, instants, winner.subject);
    const table: ReturnType<typeof surface> = surface(deck, props.surface, instants, context.subject);
    const a: ReturnType<typeof surface> = loserPad === deck && pads.loser.point === props.surface.point
      ? table : surface(loserPad, pads.loser, instants, loser.subject);
    const b: ReturnType<typeof surface> = winnerPad === deck && pads.winner.point === props.surface.point
      ? table : winnerPad === loserPad && pads.winner.point === pads.loser.point
        ? a : surface(winnerPad, pads.winner, instants, winner.subject);
    const openings: ReturnType<typeof surface>[] = [...new Set([table, a, b])];
    if (!table.success || !a.success || !b.success)
      return withContactWarnings({
        success: false,
        value: null,
        errors: openings.flatMap((outcome: ReturnType<typeof surface>): IAutoMovieMotionError[] =>
          outcome.success ? [] : [...outcome.errors]),
      }, ...openings);
    const centre: IAutoMovieVector3 = { ...props.table, y: table.value.face.frame.position.y };
    if (prepareHumanMaterialContactPoint(table.value.face)(centre) === undefined)
      return withContactWarnings(refuse("table", props.table, "the clasp centre projects outside the table face", instants.stroke), ...openings);

    const across = AutoMovieEngineVector3.horizontal(
      AutoMovieEngineVector3.subtract(winner.posture.root, loser.posture.root),
    );
    if (AutoMovieEngineVector3.length(across) <= AutoMovieEngineFilmTolerance.SITE)
      return withContactWarnings(refuse("table", props.table, "the seated performers have no distinct sides of the table", instants.stroke), ...openings);
    const normal = AutoMovieEngineVector3.normalize(across);
    const reverse = AutoMovieEngineVector3.scale(normal, -1);
    const position: IAutoMovieVector3 = {
      ...centre,
      y: Math.min(
        a.value.face.frame.position.y + loser.body.measure.forearm,
        b.value.face.frame.position.y + winner.body.measure.forearm,
      ),
    };
    const frames = { loser: palm(normal), winner: palm(reverse) };
    const first: ReturnType<typeof fit> = fit(loser, a.value, position, normal, instants.stroke);
    const second: ReturnType<typeof fit> = fit(winner, b.value, position, reverse, instants.stroke);
    if (!first.success || !second.success)
      return withContactWarnings({
        success: false,
        value: null,
        errors: [first, second].flatMap((outcome: ReturnType<typeof fit>): IAutoMovieMotionError[] =>
          outcome.success ? [] : [...outcome.errors]),
      }, ...openings, first, second);
    return withContactWarnings({
      success: true,
      value: {
        frames,
        elbows: { loser: first.value.support, winner: second.value.support },
        poses: { loser: first.value.pose, winner: second.value.pose },
        pitch: { loser: first.value.pitch, winner: second.value.pitch },
        bearings: { loser: first.value.bearing, winner: second.value.bearing },
      },
    }, ...openings, first, second);

    function palm(outward: IAutoMovieVector3): IAutoMovieRigidTransform {
      return {
        position,
        rotation: AutoMovieEngineMath.quaternionFromBasis(
          AutoMovieEngineVector3.cross(outward, UP), outward, UP,
        ),
      };
    }
  };

  function opening(
    pad: Pad,
    instants: IAutoMovieMotionMeetingTiming,
    performer: string,
  ): IAutoMovieResult<Opening, IAutoMovieMotionError, null> {
    const bound: ReturnType<typeof readHumanPropBinding> =
      readHumanPropBinding(context, pad.prop, instants.stroke - context.offset);
    if (!bound.success) return bound;
    const reader: IAutoMovieMotionHumanPropReader = bound.value;
    if (reader.restsThrough?.(instants.relax) !== true)
      return refuse("surface", pad, "the contest needs a stationary finite receiving face", instants.stroke, performer);
    const sample: IHumanMaterialContactSnapshot | undefined =
      reader.snapshot === undefined && reader.prepareSite !== undefined
        ? undefined : readHumanMaterialContactSnapshot(reader, instants.stroke);
    return { ...bound, value: (point: string): IHumanPreparedMaterialContactSite | undefined =>
      prepareHumanMaterialContact(reader, point)(instants.stroke, sample) };
  }

  function surface(
    openedProp: ReturnType<typeof opening>,
    pad: Pad,
    instants: IAutoMovieMotionMeetingTiming,
    performer: string,
  ): IAutoMovieResult<IArmWrestleSurface, IAutoMovieMotionError, null> {
    if (!openedProp.success) return openedProp;
    const site: IHumanPreparedMaterialContactSite | undefined = openedProp.value(pad.point);
    if (site === undefined)
      return refuse("surface", pad, "the contest needs a stationary finite receiving face", instants.stroke, performer);
    const opened: ReturnType<typeof site.opening> = site.opening();
    if (!opened.success) return { ...opened, value: null };
    const face: IHumanMaterialContactFace = opened.value;
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, UP);
    if (AutoMovieEngineVector3.dot(up, UP) < TABLETOP_COSINE)
      return withContactWarnings(refuse("surface", pad, "the receiving face does not point up", instants.stroke, performer), opened);
    return { ...opened, value: { site, face } };
  }

  function fit(
    role: IAutoMovieMotionMeetingRole,
    { site, face }: IArmWrestleSurface,
    palm: IAutoMovieVector3,
    normal: IAutoMovieVector3,
    time: number,
  ): IAutoMovieResult<IArmWrestleElbowPlacement, IAutoMovieMotionError, null> {
    const { body } = role;
    const entry = role.entry!;
    const wrist = prepareReach(body, "right", "palm", "flat")({
      point: palm, normal, forward: UP,
    });
    const shoulder = role.bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const inPlane = AutoMovieEngineVector3.horizontal(AutoMovieEngineVector3.subtract(shoulder, wrist.point));
    const toward = AutoMovieEngineVector3.length(inPlane) > AutoMovieEngineFilmTolerance.SITE
      ? AutoMovieEngineVector3.normalize(inPlane)
      : AutoMovieEngineVector3.scale(normal, -1);
    const lean = prepareHumanTrunkPosePivot(body);
    const shoulderAt = preparePoseBones(body, ["rightUpperArm"]);
    const resolve = prepareResolveHumanPosture(body);
    const entered: IAutoMovieMotionHumanPosture = entry.posture;
    const onFace = prepareHumanMaterialContactPoint(face);
    const world = prepareHumanMaterialContactWorld(face);
    const read = preparePoseBones(body, ["rightLowerArm", "rightHand"]);
    const readPalm = prepareFrame(body, "right", "palm", "flat");
    const material: ReturnType<typeof prepareHumanMaterialContactBody> =
      prepareHumanMaterialContactBody(body, ["rightLowerArm"], site.prepareContact());
    if (!material.success) return material;
    const contact: typeof material.value = material.value;
    const initialY: number = face.frame.position.y + body.measure.forearmRadius;
    const initial: ReturnType<typeof place> = place(initialY);
    if (!initial.success) return withContactWarnings(initial, material);
    // The nominal radius starts the fit. The actual collider supplies its
    // vertical correction where a fleshy elbow bears on the receiving face.
    const settled: ReturnType<typeof place> =
      Math.abs(initial.value.bearing.clearance) <= AutoMovieEngineFilmTolerance.REFINEMENT
        ? initial : place(initialY - initial.value.bearing.clearance);
    if (!settled.success) return withContactWarnings(settled, material, initial);
    if (settled.value.bearing.clearance > AutoMovieEngineFilmTolerance.SITE ||
        settled.value.bearing.clearance < -AutoMovieEngineFilmTolerance.RIGID)
      return withContactWarnings(refuse("clasp", role.subject, "the planted elbow is outside the material contact tolerance", time, role.subject), material, initial, settled === initial ? undefined : settled);
    return withContactWarnings({
      success: true,
      value: {
        pose: settled.value.pose,
        support: { ...face.frame, position: world(settled.value.bearing.point) },
        pitch: settled.value.pitch,
        bearing: { support: site.support, material: settled.value.bearing, read: measure },
      },
    }, material, initial, settled === initial ? undefined : settled);

    function measure(bones: IAutoMovieResolvedBones): ReturnType<typeof contact> {
      return contact(bones, face.frame);
    }

    function place(elbowY: number): IAutoMovieResult<IArmWrestleElbowTrial, IAutoMovieMotionError, null> {
      const sq = body.measure.forearm ** 2 - (wrist.point.y - elbowY) ** 2;
      if (sq < 0) return refuse("clasp", role.subject, "the clasp is above the braced forearm's reach", time, role.subject);
      const elbow = AutoMovieEngineVector3.addScaled({ ...wrist.point, y: elbowY }, toward, Math.sqrt(sq));
      if (onFace(elbow) === undefined)
        return refuse("surface", role.subject, "the shoulder-side elbow point falls outside its receiving face", time, role.subject);
      const towardTable = AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(elbow, shoulder), normal) >= 0;
      const reach: ReturnType<typeof AutoMovieEngineMath.bracketedMinimum> = AutoMovieEngineMath.bracketedMinimum(miss,
        towardTable ? 0 : -90, towardTable ? 90 : 0, AutoMovieEngineRomTolerance);
      if (reach.value > AutoMovieEngineFilmTolerance.SITE)
        return refuse(
          "clasp", role.subject,
          `the seated shoulder does not close its upper arm onto the elbow point (${(reach.value * 1000).toFixed(1)} mm gap at ${reach.at.toFixed(2)} degrees of pitch)`,
          time, role.subject, elbow,
        );
      const set = leaning(reach.at);
      const pose = resolve({
        ...set,
        limbs: {
          ...set.limbs,
          rightArm: { point: wrist.point, rotation: wrist.rotation, bend: elbow, elbow: "placed" },
        },
      }).pose;
      const bones = read(pose);
      const lower = bones[AutoMovieEngineBoneIndex.rightLowerArm]!;
      const reached = bones[AutoMovieEngineBoneIndex.rightHand]!;
      const shown = readPalm(bones);
      const bearing = measure(bones);
      if (AutoMovieEngineVector3.distance(lower.worldPosition, elbow) > AutoMovieEngineFilmTolerance.SITE ||
          AutoMovieEngineVector3.distance(reached.worldPosition, wrist.point) > AutoMovieEngineFilmTolerance.SITE ||
          AutoMovieEngineVector3.distance(shown.point, palm) > AutoMovieEngineFilmTolerance.SITE ||
          AutoMovieEngineVector3.dot(shown.normal, normal) < TABLETOP_COSINE ||
          AutoMovieEngineVector3.dot(shown.forward, UP) < TABLETOP_COSINE ||
          bearing === undefined)
        return refuse("clasp", role.subject, "the solved palm and elbow cannot share the authored key within the film contact bounds", time, role.subject);
      return { success: true, value: { pose, bearing, pitch: reach.at } };

      function leaning(pitch: number): IAutoMovieMotionHumanPosture {
        return lean(entered, { pitch, roll: 0 });
      }
      function miss(pitch: number): number {
        const at = shoulderAt(resolve(leaning(pitch)).pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
        return Math.abs(AutoMovieEngineVector3.distance(at, elbow) - body.measure.upperArm);
      }
    }
  }

  function refuse(
    axis: string,
    value: unknown,
    reason: string,
    time: number,
    performer: string = context.subject,
    point?: IAutoMovieVector3,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: axis === "surface" ? "affordance" : "reach", axis, value, reason, performer,
      fix: "put both seats and the clasp within reach of the receiving table faces",
    }, time, point)] };
  }
}
