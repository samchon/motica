import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionCoupling,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCarried,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { SIDES } from "../../reference-frames/SIDES";
import { ZERO } from "../../reference-frames/ZERO";
import type { IHumanCarriedGripGapsPlantedContact } from "../IHumanCarriedGripGapsPlantedContact";
import { humanCarriedCouplingLoadShares } from "../load/humanCarriedCouplingLoadShares";
import { prepareHumanCarriedCouplingLoadBearable } from "../load/prepareHumanCarriedCouplingLoadBearable";
import { prepareHumanCarriedCouplingPoseAnchor } from "../placement/prepareHumanCarriedCouplingPoseAnchor";
import { prepareHumanCarriedCouplingPoseKey } from "../placement/prepareHumanCarriedCouplingPoseKey";
import { prepareHumanCarriedCouplingPoseRegion } from "../placement/prepareHumanCarriedCouplingPoseRegion";
import { prepareHumanCarriedCouplingPoseStood } from "../placement/prepareHumanCarriedCouplingPoseStood";
import { prepareHumanCarriedPitch } from "../placement/prepareHumanCarriedPitch";
import { prepareReadHumanCarriedCouplingFit } from "../placement/prepareReadHumanCarriedCouplingFit";
import { prepareHumanCarriedNeckClear } from "../prepareHumanCarriedNeckClear";
import type { IHumanCarriedCouplingSeatSeat } from "../seat/IHumanCarriedCouplingSeatSeat";
import { prepareHumanCarriedCouplingSeatStand } from "../seat/prepareHumanCarriedCouplingSeatStand";
import { prepareReadHumanCarriedCouplingSeat } from "../seat/prepareReadHumanCarriedCouplingSeat";
import type { IHumanCarriedCouplingCoupleKeyed } from "./IHumanCarriedCouplingCoupleKeyed";
import type { IHumanCarriedCouplingCoupleRoles } from "./IHumanCarriedCouplingCoupleRoles";
import type { IHumanCarriedCouplingCoupleSecond } from "./IHumanCarriedCouplingCoupleSecond";
import type { Bones } from "./human-carried-coupling-couple-couple/Bones";
import type {
  HeldRegion,
} from "./human-carried-coupling-couple-couple/HeldRegion";
import type {
  IBearingContact,
} from "./human-carried-coupling-couple-couple/IBearingContact";
import type {
  IBearingSide,
} from "./human-carried-coupling-couple-couple/IBearingSide";
import type {
  IClingContact,
} from "./human-carried-coupling-couple-couple/IClingContact";
import type { IGripFit } from "./human-carried-coupling-couple-couple/IGripFit";
import type {
  IPalmSeat,
} from "./human-carried-coupling-couple-couple/IPalmSeat";
import type { ISeated } from "./human-carried-coupling-couple-couple/ISeated";
import type { ISupport } from "./human-carried-coupling-couple-couple/ISupport";
import {
  SEAT_ANCHOR,
} from "./human-carried-coupling-couple-couple/SEAT_ANCHOR";
import { part } from "./human-carried-coupling-couple-couple/part";
import {
  prepareLocal,
} from "./human-carried-coupling-couple-couple/prepareLocal";
import {
  prepareReaches,
} from "./human-carried-coupling-couple-couple/prepareReaches";
import { seatedOn } from "./human-carried-coupling-couple-couple/seatedOn";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The coupling of a borne body between its bearers, refused when a bearer
 * cannot balance the borne mass.
 * Parameter roles: The coupling's role names.
 * Parameter bearer: The first bearer's body.
 * Parameter borne: The borne body.
 * Parameter keyed: The borne body's key on the first bearer.
 * Parameter extra: Kilograms the borne person carries besides their body.
 * Parameter second: A second helper on the other side; none when absent.
 * Returns: The coupling, its key, holds and centre in the frame of the
 * bearer's bone the resting region rides on.
 * A `participant` refusal on `mass` with the feasible
 * borne mass, when no lean of the bearer balances it; a `reach` refusal on
 * `carry` when no bearer's stance and borne legs within their ranges bring
 * a held region within the bearer's arm (`fitHumanCarriedCouplingFit`) by
 * any of the key's grips; a `parameter` refusal on `mass` for a negative
 * extra mass.
 */
export function humanCarriedCouplingCoupleCouple(
  roles: IHumanCarriedCouplingCoupleRoles,
  bearer: IAutoMovieMotionHumanBody,
  borne: IAutoMovieMotionHumanBody,
  keyed: IHumanCarriedCouplingCoupleKeyed,
  extra: number = 0,
  second?: IHumanCarriedCouplingCoupleSecond,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieMotionCoupling, IAutoMovieMotionError, null> {
  const row: IAutoMovieMotionHumanCarried.IRow = keyed.row;
  if (extra < 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "mass",
      value: extra,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "kg" },
      reason: "a borne person carries no negative mass",
      fix: "give the mass they carry, or none",
    }, filmTime);
  // A lone bearer's stance and the borne legs are fitted so its arms
  // reach the holds; a second helper keeps both bearers upright. The
  // described grip is taken where it reaches, a nearer one only where it
  // does not, so a later grip costs a fit only when an earlier one missed.
  const grips: readonly (readonly [
    AutoMovieHumanoidRegion | null,
    AutoMovieHumanoidRegion | null,
  ])[] = keyed.grips;
  // A hand seat rests the body on the bearers' locked hands, touching
  // neither trunk, so nothing is fitted and both bearers stand upright.
  const seats: readonly IHumanCarriedCouplingSeatSeat[] = keyed.seats ?? [];
  const seated: boolean = seats.length > 0 && keyed.onHands === true;
  const elbow: number = keyed.elbow ?? 90;
  const secondBones: Bones | undefined =
    second === undefined
      ? undefined
      : prepareHumanCarriedCouplingPoseStood(second.body)({
          incline: 0,
          depth: 0,
        });
  // A second bearer on the common floor fixes the height of the region it
  // bears, unless the borne person stands on their own feet beside it.
  const planted: IHumanCarriedGripGapsPlantedContact | undefined =
    second === undefined || seated || second.keyed.row.stands === true
      ? undefined
      : {
          region: second.keyed.row.mine,
          height: prepareHumanCarriedCouplingPoseRegion(
            second.body,
            second.keyed.row.theirs,
          )(secondBones!).y,
        };
  const fitted:
    | ReturnType<typeof prepareReadHumanCarriedCouplingFit>
    | undefined = seated
      ? undefined
      : prepareReadHumanCarriedCouplingFit(
          bearer,
          borne,
          row,
          keyed.grips[0]!,
          second === undefined,
          planted,
        );
  // The grips are the carry's candidates in its order, each tested for
  // feasibility by the bearer's fit, and the first feasible one is held
  // (`humanTargetFeasible`, Miller and Allen 2004).
  const admitted: IAutoMovieResult<IGripFit, IAutoMovieMotionError, null> = seated
    ? { success: true, value: {
        read: prepareReadHumanCarriedCouplingSeat(bearer, borne, row)(
          seats,
          elbow,
        ),
        held: [null, null],
      } }
    : choose(fitted!);
  if (!admitted.success) return admitted;
  const chosen: IGripFit = admitted.value;
  // The borne body is pitched forward over its supports where its centre
  // lies behind all of them (`humanCarriedPitch`), and then its pelvis set
  // back off the bearer's neck where the pitched key rests it there
  // (`humanCarriedNeckClear`).
  const {
    read: { fit, mine, theirs },
    held,
  }: IGripFit = seated
    ? chosen
    : {
        ...chosen,
        read: prepareHumanCarriedNeckClear(
          bearer,
          borne,
        )(prepareHumanCarriedPitch(borne, row, chosen.held)(chosen.read)),
      };
  // The key frame is the bone the resting region rides on, so the borne
  // body goes with that bone wherever the bearer's action takes it.
  const anchor: AutoMovieHumanoidBone = prepareHumanCarriedCouplingPoseAnchor(
    bearer,
  )(seated ? SEAT_ANCHOR : row.theirs);
  const anchored: IAutoMovieResolvedBone =
    theirs[AutoMovieEngineBoneIndex[anchor]]!;
  const keyPosture: IAutoMovieMotionHumanPosture =
    prepareHumanCarriedCouplingPoseKey(row)(fit.legs);
  const keyHeading: IAutoMovieQuaternion = humanPostureHeading(keyPosture);
  const root: IAutoMovieVector3 = fit.place(ZERO);
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    anchored.worldRotation,
  );
  const local: (point: IAutoMovieVector3) => IAutoMovieVector3 = prepareLocal(
    inverse,
    anchored.worldPosition,
  );

  // A second helper stands where its side's region meets the borne
  // body's region on that side, facing as the first does.
  const besides: IBearingSide[] = [
    {
      role: roles.BEARER,
      row,
      held,
      seats: seated ? seatedOn(bearer, seats, elbow) : seats,
    },
  ];
  let secondFrame: IAutoMovieMotionCoupling.IBearerFrame | undefined;
  if (second !== undefined && seated) {
    // A second seat bearer stands turned to its key's heading about the
    // borne body, its palms under the regions its locks carry.
    const own: readonly IHumanCarriedCouplingSeatSeat[] =
      second.keyed.seats ?? [];
    const palms: readonly IPalmSeat[] = seatedOn(second.body, own, elbow);
    const placed: {
      rotation: IAutoMovieQuaternion;
      position: IAutoMovieVector3;
    } = prepareHumanCarriedCouplingSeatStand()(
      palms.map((seat: IPalmSeat) => ({
        placed: fit.place(
          prepareHumanCarriedCouplingPoseRegion(borne, seat.at)(mine),
        ),
        point: seat.point,
      })),
      row.turn - second.keyed.row.turn,
    );
    const bone: AutoMovieHumanoidBone = prepareHumanCarriedCouplingPoseAnchor(
      second.body,
    )(SEAT_ANCHOR);
    const at: IAutoMovieResolvedBone =
      secondBones![AutoMovieEngineBoneIndex[bone]]!;
    secondFrame = {
      position: local(
        AutoMovieEngineVector3.add(
          placed.position,
          AutoMovieEngineQuaternion.rotateVector(
            placed.rotation,
            at.worldPosition,
          ),
        ),
      ),
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(
          inverse,
          AutoMovieEngineQuaternion.multiply(placed.rotation, at.worldRotation),
        ),
      ),
      anchor: bone,
    };
    besides.push({
      role: roles.SECOND,
      row: second.keyed.row,
      held: [null, null],
      seats: palms.map(
        (seat: IPalmSeat): ISeated => ({
          ...seat,
          point: AutoMovieEngineVector3.add(
            placed.position,
            AutoMovieEngineQuaternion.rotateVector(placed.rotation, seat.point),
          ),
        }),
      ),
    });
  } else if (second !== undefined) {
    const still: Bones = secondBones!;
    const meet: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      fit.place(
        prepareHumanCarriedCouplingPoseRegion(
          borne,
          second.keyed.row.mine,
        )(mine),
      ),
      prepareHumanCarriedCouplingPoseRegion(
        second.body,
        second.keyed.row.theirs,
      )(still),
    );
    // Beside a person who stands, the second helper keeps the common floor
    // and its region its own height.
    const shift: IAutoMovieVector3 =
      second.keyed.row.stands === true ? { ...meet, y: 0 } : meet;
    const own: AutoMovieHumanoidBone = prepareHumanCarriedCouplingPoseAnchor(
      second.body,
    )(second.keyed.row.theirs);
    const bone: IAutoMovieResolvedBone = still[AutoMovieEngineBoneIndex[own]]!;
    secondFrame = {
      position: local(AutoMovieEngineVector3.add(bone.worldPosition, shift)),
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(inverse, bone.worldRotation),
      ),
      anchor: own,
    };
    // The second helper stands upright where it is placed, so its grip is
    // the first of its carry's whose every held region lies within its
    // arm there (`prepareHumanCarriedGripGapsGap`), or the described one.
    const reaches: (
      grip: readonly [
        AutoMovieHumanoidRegion | null,
        AutoMovieHumanoidRegion | null,
      ],
    ) => boolean = prepareReaches(second, borne, { fit, mine }, still, shift);
    const options: readonly (readonly [
    AutoMovieHumanoidRegion | null,
    AutoMovieHumanoidRegion | null,
  ])[] = second.keyed.grips;
    // A keyed role always lists at least one grip.
    const first: readonly [
      AutoMovieHumanoidRegion | null,
      AutoMovieHumanoidRegion | null,
    ] = options[0]!;
    besides.push({
      role: roles.SECOND,
      row: second.keyed.row,
      held: options.find(reaches) ?? first,
      seats: second.keyed.seats ?? [],
    });
  }

  // The contacts: each bearer's resting region, which a lift held at the
  // arms' reach leaves in the air (`IRow.rise`), its palms under the held
  // regions, and the clinging hands.
  const bearing: IBearingContact[] = [];
  for (const side of besides) {
    // A seat's locked palms carry their regions, at the palms themselves.
    for (const seat of side.seats)
      bearing.push({
        role: side.role,
        region: seat.at,
        on: seat.hand === "left" ? "palmLeft" : "palmRight",
        point: seat.point,
      });
    if (seated) continue;
    if ((side.row.rise ?? 0) <= 0)
      bearing.push({
        role: side.role,
        region: side.row.mine,
        on: side.row.theirs,
      });
    SIDES.forEach((hand: AutoMovieHumanSide, index: number): void => {
      const held: HeldRegion =
        side.row.holds[index] === null ? null : (side.held[index] ?? null);
      if (held !== null)
        bearing.push({
          role: side.role,
          region: held,
          on: hand === "left" ? "palmLeft" : "palmRight",
        });
    });
  }
  const model: IAutoMovieResolveCenterOfMass.IModel = borne.massModel;
  const centre: IAutoMovieVector3 = fit.place(
    AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(model)(
      mine,
    ),
  );

  // A drag (`HumanCarriedDrag.CARRIES`, its names the declared union
  // `IAutoMovieMotionHumanCarriedDrag.Name`) leaves the dragged body's lowest
  // region on the floor, which bears its share of the weight with the
  // dragger's contacts.
  if (keyed.ground) {
    let lowest: HeldRegion = null;
    let height: number = Number.POSITIVE_INFINITY;
    for (const name of Object.keys(
      borne.surfaces.regions,
    ) as AutoMovieHumanoidRegion[]) {
      const y: number = fit.place(
        prepareHumanCarriedCouplingPoseRegion(borne, name)(mine),
      ).y;
      if (y < height) {
        height = y;
        lowest = name;
      }
    }
    if (lowest !== null)
      bearing.push({ role: roles.GROUND, region: lowest, on: lowest });
  }
  // The clinging hands bear their share with the resting regions and the
  // palms under the held ones: each is a point support at its palm in the
  // same statics (`humanCarriedCouplingLoadShares`), so a borne centre
  // that lies ahead of the seat is balanced by the hands that hold on,
  // not put on the seat alone.
  const clinging: IClingContact[] = besides.flatMap(
    (side: IBearingSide): IClingContact[] =>
      SIDES.flatMap(
        (hand: AutoMovieHumanSide, index: number): IClingContact[] => {
          const cling: HeldRegion = side.row.clings[index] ?? null;
          return cling === null ? [] : [{ role: side.role, hand, cling }];
        },
      ),
  );
  const supports: readonly ISupport[] = [
    ...bearing.map(
      (b: IBearingContact): ISupport => ({
        part: part(borne.surfaces.regions[b.region].bone),
        region: b.region,
        on: { role: b.role, region: b.on },
        kind: "bear",
        point:
          b.point ??
          fit.place(
            prepareHumanCarriedCouplingPoseRegion(borne, b.region)(mine),
          ),
      }),
    ),
    // A clinging palm presses where it clings, on the first bearer's
    // region (its goal there), not where the key's arm happens to hang.
    ...clinging.map((c: IClingContact): ISupport => {
      const palm: AutoMovieHumanoidRegion =
        c.hand === "left" ? "palmLeft" : "palmRight";
      return {
        part: c.hand === "left" ? "leftHand" : "rightHand",
        region: palm,
        on: { role: c.role, region: c.cling },
        kind: "grip",
        point:
          c.role === roles.BEARER
            ? prepareHumanCarriedCouplingPoseRegion(bearer, c.cling)(theirs)
            : fit.place(
                prepareHumanCarriedCouplingPoseRegion(borne, palm)(mine),
              ),
      };
    }),
  ];
  const contacts: IAutoMovieMotionCoupling.IContact[] =
    humanCarriedCouplingLoadShares(
      supports.map((support: ISupport): IAutoMovieVector3 => support.point),
      centre,
    ).map((load: number, index: number): IAutoMovieMotionCoupling.IContact => {
      const { point, ...contact }: ISupport = supports[index]!;
      return { ...contact, load, at: local(point) };
    });
  const coupling: IAutoMovieMotionCoupling = {
    bearer: roles.BEARER,
    borne: roles.BORNE,
    contacts,
    mass: model.mass + extra,
    centre: local(centre),
    anchor,
    key: {
      position: local(root),
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(
          inverse,
          AutoMovieEngineQuaternion.multiply(fit.turn, keyHeading),
        ),
      ),
      legs: fit.legs,
      stance: fit.stance,
    },
    ...(secondFrame === undefined
      ? {}
      : { bearers: { [roles.SECOND]: secondFrame } }),
  };
  const lead: ReturnType<ReturnType<typeof prepareHumanCarriedCouplingLoadBearable>> = prepareHumanCarriedCouplingLoadBearable(
    bearer,
    coupling,
    roles.BEARER,
  )(theirs);
  const next: typeof lead | undefined = second === undefined
    ? undefined
    : prepareHumanCarriedCouplingLoadBearable(second.body, coupling, roles.SECOND)(secondBones!);
  const errors: readonly IAutoMovieMotionError[] = [
    ...(lead.success ? [] : lead.errors),
    ...(next?.success === false ? next.errors : []),
  ];
  if (errors.length !== 0) return { success: false, value: null, errors };
  return { ...admitted, value: coupling };

  function choose(read: ReturnType<typeof prepareReadHumanCarriedCouplingFit>): IAutoMovieResult<IGripFit, IAutoMovieMotionError, null> {
    const errors: IAutoMovieMotionError[] = [];
    for (const grip of grips) {
      const tried: ReturnType<typeof read> = read(grip);
      if (tried.success) return { ...tried, value: { read: tried.value, held: grip } };
      errors.push(...tried.errors);
    }
    return errors.length !== 0
      ? { success: false, value: null, errors }
      : refuseHumanMotion({
          kind: "parameter", axis: "candidates", value: grips.length,
          reason: "a carry is chosen among at least one candidate grip",
          fix: "declare the carry's candidate grips",
        }, filmTime);
  }
}
