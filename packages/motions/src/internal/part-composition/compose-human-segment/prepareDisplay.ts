import type {
  AutoMovieHumanLimb,
  AutoMovieMotionHumanChannel,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanComposed,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { humanCarriedGoal } from "../../assisted-transitions/humanCarriedGoal";
import { prepareRefitHumanPosture } from "../../body-kinematics/prepareRefitHumanPosture";
import { preparePosedHumanFrame } from "../../frame-composition/preparePosedHumanFrame";
import { prepareBearingFootPlants } from "../../group-contact/prepareBearingFootPlants";
import type { IPreparedPostureClosed } from "../../prepared-track-sampling/IPreparedPostureClosed";
import { preparePlantPreparedPosture } from "../../prepared-track-sampling/preparePlantPreparedPosture";
import { SIDES } from "../../reference-frames/SIDES";
import { prepareBearPreparedToes } from "../../stair-contact/prepareBearPreparedToes";
import { ARM } from "./ARM";
import type { Build } from "./Build";
import type { CarryAdmission } from "./CarryAdmission";
import type { Evaluate } from "./Evaluate";
import type { IBuilt } from "./IBuilt";
import type { IDisplay } from "./IDisplay";
import type { IDisplayOverlay } from "./IDisplayOverlay";
import type { IDisplaySource } from "./IDisplaySource";
import type { ILaid } from "./ILaid";
import type { IPlacedOverlay } from "./IPlacedOverlay";
import type { ISegment } from "./ISegment";
import { continued } from "./continued";
import { none } from "./none";
import { omitted } from "./omitted";
import { placedAt } from "./placedAt";
import { plantedOf } from "./plantedOf";
import { prepareBuild } from "./prepareBuild";
import { prepareCarryAdmission } from "./prepareCarryAdmission";
import { prepareEvaluation } from "./prepareEvaluation";
import { prepareIndependentBuild } from "./prepareIndependentBuild";
import { prepareOverlay } from "./prepareOverlay";
import { preparePlaced } from "./preparePlaced";
import { written } from "./written";

/**
 * The display of an action on one body, staged as its inputs become known.
 *
 * The body's own preparation reads the person and the action as placed: its
 * overlays bound to the body, its limb fits, carry admission, clamp and plant,
 * and the foot plants a transition offset needs. Whether the action enters by
 * an offset is fixed when it is placed by its transition's kind and blend; a
 * later transition replaces only the offset itself.
 *
 * The tracks come next, since a placement installed after the action is first
 * shown replaces them: the evaluation, the overlay branches over it, and the
 * placed writers. The transition and the anchors come last and prepare
 * nothing.
 */
export function prepareDisplay(
  {
    person,
    segment,
    source,
    layers,
    overlays: placedOverlays,
    borne,
    beneath,
    unladen,
  }: IDisplaySource,
  body: IAutoMovieMotionHumanBody,
): (
  base: IAutoMovieMotionHumanPreparedPart,
  motion: IAutoMovieMotionHumanPrepared,
  tracks: readonly IAutoMovieMotionHumanPreparedTrack[],
) => (
  transition: ISegment["transition"],
  anchors: ISegment["anchors"],
) => Pick<IAutoMovieMotionHumanComposed, "read" | "leaf" | "own"> {
  const overlays: readonly IDisplayOverlay[] = placedOverlays.map(
    (prior: IPlacedOverlay): IDisplayOverlay => ({
      ...prior,
      build: prepareOverlay(person, body, prior),
    }),
  );
  const refit: ReturnType<typeof prepareRefitHumanPosture> =
    prepareRefitHumanPosture(body);
  const { single }: ReturnType<typeof prepareRefitHumanPosture> = refit;
  const admitCarry: CarryAdmission = prepareCarryAdmission(body, person.holds);
  const posed: ReturnType<typeof preparePosedHumanFrame> =
    preparePosedHumanFrame(body);
  let bear: ReturnType<typeof prepareBearPreparedToes> | undefined;
  const plant: ReturnType<typeof preparePlantPreparedPosture> =
    preparePlantPreparedPosture(body, refit);
  const holding: boolean = person.holds.length !== 0;
  const unoverlaid: boolean = person.overlays.length === 0;
  const { stops, transition: placedTransition }: ISegment = segment;
  const bearing: ReturnType<typeof prepareBearingFootPlants> =
    placedTransition === undefined ||
    placedTransition.kind === "redirect" ||
    placedTransition.offset === undefined
      ? undefined
      : prepareBearingFootPlants(body, segment.motion, segment.offset);

  return (base, motion, tracks) => {
    const evaluate: Evaluate = prepareEvaluation(source, body, motion, beneath);
    const display: IDisplay = {
      source,
      holding,
      body,
      base,
      layers,
      end: motion.end,
      overlays,
      single,
      admitCarry,
      evaluate,
      posed,
      beneath,
    };
    const build: Build =
      prepareIndependentBuild(display) ?? prepareBuild(display, 0, []);
    const slots: number = base.tracks.reduce(
      (count, track): number => count + Number(track.type === "posture"),
      0,
    );
    const write: ReturnType<typeof preparePlaced> = preparePlaced(
      segment,
      tracks,
      body,
    );

    return (transition, anchors) => {
      const offset: IAutoMovieMotionHumanSegment.ITransition["offset"] =
        transition?.kind === "redirect" ? undefined : transition?.offset;
      const readFootPlant: ReturnType<typeof prepareBearingFootPlants> =
        offset === undefined ? undefined : bearing;

      // The pose under the overlays and the carried holds, its open contacts
      // placed.
      function laid(
        t: number,
        near: IAutoMovieMotionHumanComposed.INear | undefined,
        entering: number | undefined,
      ): ILaid {
        const carried: readonly IAutoMovieMotionHumanSegment.IHeld[] = borne(t);
        const built: IBuilt = build(
          t,
          carried,
          near,
          entering,
          near === undefined ? anchors?.(t) : undefined,
        );
        if (none(built.contacts))
          return { ...built, carried, contact: undefined };
        const fitted: ReturnType<typeof refit.result> = refit.result(
          posed(built.posture),
          built.contacts,
          near === undefined ? {} : continued(near.fits.contact, near.tolerance),
        );
        return {
          ...built,
          carried,
          fits: admitted(built.fits, fitted),
          posture: fitted.value === null ? built.posture : written(built.posture, fitted.value.pose),
          contacts: fitted.success ? built.contacts : Object.fromEntries(
            Object.entries(built.contacts).filter(([limb]: [string, IAutoMovieHumanLimbGoal]): boolean =>
              fitted.value !== null && limb in fitted.value.seeds,
            ),
          ),
          contact: fitted.value?.seeds,
        };
      }
      return {
        own: (
          t: number,
          channels?: readonly AutoMovieMotionHumanChannel[],
        ): IAutoMovieMotionHumanPosture =>
          evaluate(t, channels, undefined).posture,
        leaf: (
          t: number,
          near?: IAutoMovieMotionHumanComposed.INear,
        ): IAutoMovieMotionHumanComposed.IShown => {
          const { posture, fits, contact }: ILaid = laid(t, near, undefined);
          return { posture, fits: { ...fits, contact } };
        },
        read: (
          t: number,
          channels?: readonly AutoMovieMotionHumanChannel[],
          near?: IAutoMovieMotionHumanComposed.INear,
          entering?: number,
        ): IAutoMovieMotionHumanComposed.IShown => {
          const moved: boolean =
            offset !== undefined && t - transition!.cut < transition!.duration;
          // A read of the root alone, with nothing laid on the action, evaluates
          // it alone. A placed writer can replace the root on the completed
          // pose.
          if (
            channels !== undefined &&
            channels.every(
              (channel: AutoMovieMotionHumanChannel): boolean =>
                channel === "root",
            ) &&
            !moved &&
            unladen &&
            write === undefined
          ) {
            const { posture } = evaluate(t, channels, undefined);
            return { posture, fits: { leaf: [], carried: {} } };
          }
          const built: ILaid = laid(t, near, entering);
          const { carried, contacts }: ILaid = built;
          let { posture }: ILaid = built;

          // The fits of the goals displayed, which a later stage's limb is
          // placed at: never swept or refined afresh, so every reader of the
          // second reads one placement. A read that continues another second
          // continues that.
          const closedList: readonly IPreparedPostureClosed[] = built.closed;
          const closedCount: number = closedList.length;
          let allOwn: boolean = true;
          const shown: Partial<
            Record<AutoMovieHumanLimb, IAutoMovieSwivelSeed | null>
          > = {};
          for (let i: number = 0; i < closedCount; ++i) {
            const closed: IPreparedPostureClosed = closedList[i]!;
            if (closed.slot >= slots) allOwn = false;
            Object.assign(shown, closed.seeds);
          }
          let own: readonly IPreparedPostureClosed[];
          if (allOwn) {
            own = closedList;
          } else {
            const filtered: IPreparedPostureClosed[] = [];
            for (let i: number = 0; i < closedCount; ++i) {
              const closed: IPreparedPostureClosed = closedList[i]!;
              if (closed.slot < slots) filtered.push(closed);
            }
            own = filtered;
          }

          // A carried hand no overlay drives keeps its goal as a planted one,
          // so the transition's offset never moves what it holds.
          const hasContacts: boolean = !none(contacts);
          const extra: IAutoMovieMotionHumanPosture["limbs"] = hasContacts
            ? { ...contacts }
            : {};
          let added: boolean = hasContacts;
          let leaf: IAutoMovieMotionHumanComposed.IFits | undefined;
          for (let i: number = 0; i < carried.length; ++i) {
            const held: IAutoMovieMotionHumanSegment.IHeld = carried[i]!;
            if (held.carry === undefined) continue;
            let driven: boolean = false;
            for (let o: number = 0; o < overlays.length; ++o) {
              const overlay: IDisplayOverlay = overlays[o]!;
              if (overlay.drives[held.side] && overlay.runs(t, entering)) {
                driven = true;
                break;
              }
            }
            if (driven) continue;
            if (leaf === undefined) {
              leaf = built.fits;
              while (leaf.over !== undefined) leaf = leaf.over;
            }
            if (leaf.carried[ARM[held.side]] === undefined && leaf.admission?.success === false) continue;
            extra[ARM[held.side]] = humanCarriedGoal(held.carry);
            added = true;
          }

          // A stopped weapon's limb holds its contact.
          let fits: IAutoMovieMotionHumanComposed.IFits = built.fits;
          const stopped: Partial<
            Record<AutoMovieHumanLimb, IAutoMovieSwivelSeed | null>
          > = {};
          for (let i: number = 0; i < stops.length; ++i) {
            const stop: ISegment["stops"][number] = stops[i]!;
            if (t <= stop.time) continue;
            const fitted: ReturnType<typeof single[typeof stop.limb]> = single[stop.limb](
              posed(posture),
              stop.goal,
              SIDES,
              undefined,
              near === undefined
                ? placedAt(shown, stop.limb)
                : continued(near.fits.stop, near.tolerance)[stop.limb],
              undefined,
              undefined,
              t,
            );
            fits = admitted(fits, fitted);
            if (!fitted.success) continue;
            extra[stop.limb] = stop.goal;
            added = true;
            stopped[stop.limb] = fitted.value.seed;
            posture = written(posture, fitted.value.pose);
          }
          const plants: IAutoMovieMotionHumanPosture["limbs"] =
            own.length === 0
              ? extra
              : added
                ? { ...plantedOf(own), ...extra }
                : plantedOf(own);
          if (moved) {
            const before: IAutoMoviePose = posed(posture);
            if (readFootPlant !== undefined)
              for (const side of SIDES) {
                const limb = `${side}Leg` as const;
                if (
                  plants[limb] !== undefined ||
                  overlays.some(
                    ({ overlay, runs }: IDisplayOverlay): boolean =>
                      overlay.channels.includes(limb) && runs(t, entering),
                  )
                )
                  continue;
                const goal: IAutoMovieHumanLimbGoal | undefined = readFootPlant(
                  side,
                  t,
                  before,
                  posture,
                );
                if (goal !== undefined) {
                  extra[limb] = goal;
                  plants[limb] = goal;
                  added = true;
                }
              }
            bear ??= prepareBearPreparedToes(body);
            // The offset pose is clamped first and the planted limbs placed
            // last, so no later step moves a plant.
            posture = plant(
              bear(
                plants,
                posture,
                written(
                  posture,
                  offset!(Math.max(0, t - transition!.cut), before),
                ),
              ),
              [],
              false,
            ).posture;
          }
          const plain: boolean =
            unoverlaid && carried.length === 0 && !added && !moved;
          let whole: boolean = true;
          let bare: boolean = true;
          for (let i: number = 0; i < own.length; ++i) {
            const closed: IPreparedPostureClosed = own[i]!;
            if (closed.weight !== 1) whole = false;
            if (!closed.bare) bare = false;
          }
          const plantedNear:
            | IAutoMovieMotionHumanResolveHumanPosture.INear
            | undefined =
            near === undefined
              ? undefined
              : continued(near.fits.planted, near.tolerance);
          let closedArg: readonly IPreparedPostureClosed[];
          if (own.length === 0 && !added && closedCount === 0) {
            closedArg = [];
          } else if (whole) {
            closedArg = [
              plantedNear === undefined
                ? {
                    slot: 0,
                    goals: {},
                    plants,
                    seeds: shown,
                    bare,
                    weight: 1,
                  }
                : {
                    slot: 0,
                    goals: {},
                    plants,
                    seeds: shown,
                    bare,
                    weight: 1,
                    near: plantedNear,
                  },
            ];
          } else {
            const list: IPreparedPostureClosed[] =
              new Array<IPreparedPostureClosed>(own.length + 1);
            for (let i: number = 0; i < own.length; ++i) {
              const closed: IPreparedPostureClosed = own[i]!;
              list[i] =
                plantedNear === undefined
                  ? {
                      ...closed,
                      plants: omitted(closed.plants, extra),
                    }
                  : {
                      ...closed,
                      plants: omitted(closed.plants, extra),
                      near: plantedNear,
                    };
            }
            list[own.length] =
              plantedNear === undefined
                ? {
                    slot: 0,
                    goals: {},
                    plants: extra,
                    seeds: shown,
                    bare,
                    weight: 1,
                  }
                : {
                    slot: 0,
                    goals: {},
                    plants: extra,
                    seeds: shown,
                    bare,
                    weight: 1,
                    near: plantedNear,
                  };
            closedArg = list;
          }
          const last: ReturnType<typeof plant> = plant(
            posture,
            closedArg,
            plain,
          );
          return {
            posture: write === undefined ? last.posture : write(t, last.posture),
            fits: {
              ...(last.admission === undefined ? fits : admitted(fits, last.admission)),
              contact: built.contact,
              stop: stopped,
              planted: last.seeds,
            },
          };
        },
      };
    };
  };

  /** Preserve earlier fitting diagnostics on the retained branch of a display. */
  function admitted(
    fits: IAutoMovieMotionHumanComposed.IFits,
    result: IAutoMovieResult<unknown, IAutoMovieMotionError>,
  ): IAutoMovieMotionHumanComposed.IFits {
    if (result.success && !result.warnings?.length) return fits;
    const previous: IAutoMovieMotionHumanComposed.IFits["admission"] = fits.admission;
    const errors: readonly IAutoMovieMotionError[] = [
      ...(previous?.success === false ? previous.errors : []),
      ...(result.success ? [] : result.errors),
    ];
    const warnings: readonly IAutoMovieMotionError[] = [
      ...(previous?.warnings ?? []),
      ...(result.warnings ?? []),
    ];
    const admission: IAutoMovieResult<null, IAutoMovieMotionError> = errors.length === 0
      ? { success: true, value: null, warnings }
      : { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
    return { ...fits, admission };
  }
}
