import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSurface,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { UP as HUMAN_SUPPORT_STEP_DATA_UP } from "../../reference-frames/UP";
import { HEAD_ON as HUMAN_SUPPORT_STEP_PLANTS_HEAD_ON } from "./HEAD_ON";
import type { IAssigned as IHumanSupportStepPlantsAssigned } from "./IAssigned";
import type { IPlant as IHumanSupportStepPlantsPlant } from "./IPlant";
import type { IStep as IHumanSupportStepPlantsStep } from "./IStep";
import type { ISurface as IHumanSupportStepPlantsSurface } from "./ISurface";
import type { PrepareMoved as HumanSupportStepPlantsPrepareMoved } from "./PrepareMoved";
import { fit as humanSupportStepPlantsFit } from "./fit";
import { holds as humanSupportStepPlantsHolds } from "./holds";
import { local as humanSupportStepPlantsLocal } from "./local";
import { outside } from "./outside";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/*
 * The footprints of a support step (`HumanSupportStep`): which support each of
 * the walk's plants bears on, read from the supports' declared surfaces where
 * the foot lands, and how far a footprint is slid to keep off an edge or lifted
 * onto a moving surface it arrives on.
 */

/**
 * Each foot's plants in time order and the support each bears on: the entry's
 * on the support left, each new one on the support whose surface holds the
 * middle of the foot where it lands. A new footprint is slid along the
 * surface, the least it takes, to lie wholly on the moving support that bears
 * it, or wholly off the one beside it. A step off the support that crosses
 * its edge head-on keeps its lane beside the other foot.
 * Parameter step: The step.
 * Returns: A reader of each foot's plants for the walk planned on the support
 * left, the last touchdown (seconds of the step) and the first touchdown on the
 * support arrived on (seconds of the step).
 */
export function prepareAssign(
  step: IHumanSupportStepPlantsStep,
): (
  walked: IAutoMovieMotionHumanActionPlan,
  land: number,
  leave: number,
) => IAutoMovieResult<IHumanSupportStepPlantsAssigned, IAutoMovieMotionError, null> {
  const {
    context,
    prepareMoved,
    fromSurfaces,
    opening: leftSurfaces,
    ontoSurfaces,
    soles,
    level,
    settled,
  }: IHumanSupportStepPlantsStep = step;
  const { to, from, onto }: IAutoMovieMotionHumanSurface.ISupportStepParams =
    context.params;
  const turnUp: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(HUMAN_SUPPORT_STEP_DATA_UP);
  // The way the arrival lies from the entry's root.
  const toward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    to,
    context.entry.posture.root,
  );
  return (
    walked: IAutoMovieMotionHumanActionPlan,
    land: number,
    leave: number,
  ): IAutoMovieResult<IHumanSupportStepPlantsAssigned, IAutoMovieMotionError, null> => {
    const arrival: ReturnType<NonNullable<typeof ontoSurfaces>> | undefined =
      ontoSurfaces?.(land);
    if (arrival?.success === false) return { ...arrival, value: null };
    const rightSurfaces: IHumanSupportStepPlantsSurface[] = arrival?.value ?? [];
    const warnings: IAutoMovieMotionError[] = [...(arrival?.warnings ?? [])];
    const errors: IAutoMovieMotionError[] = [];
    function observed(
      read: IHumanSupportStepPlantsStep["fromSurfaces"],
      down: number,
    ): IHumanSupportStepPlantsSurface[] | null {
      if (read === undefined) return [];
      if (read === fromSurfaces && down === 0) return leftSurfaces;
      if (read === ontoSurfaces && down === land) return rightSurfaces;
      const result: ReturnType<typeof read> = read(down);
      warnings.push(...(result.warnings ?? []));
      if (result.success) return result.value;
      errors.push(...result.errors);
      return null;
    }
    // A point carried by a support from a second of the step to another; the
    // support is read only where it moves the point.
    const prepareSpan = (
      prop: string | undefined,
      begin: number,
      end: number,
    ): ((point: IAutoMovieVector3) => IAutoMovieVector3) => {
      if (prop === undefined || begin === end)
        return (point: IAutoMovieVector3): IAutoMovieVector3 => point;
      const moved: ReturnType<HumanSupportStepPlantsPrepareMoved> = prepareMoved(
        prop,
        begin,
      );
      return (point: IAutoMovieVector3): IAutoMovieVector3 =>
        moved(end, point);
    };
    const duration: number = walked.end;
    const leftPlants: IHumanSupportStepPlantsPlant[] = [];
    const rightPlants: IHumanSupportStepPlantsPlant[] = [];
    // A ground plant bears at the height it stands at: a landing need not be
    // the scene's floor.
    const supportOf = (
      plant: IHumanSupportStepPlantsPlant,
    ): IAutoMovieMotionHumanContactWindow.ISupport => {
      const prop: string | undefined = plant.arrived ? onto : from;
      return prop === undefined
        ? { kind: "ground", height: plant.floor }
        : {
            kind: "prop",
            subject: prop,
            ...(plant.surface?.id === undefined ? {} : { point: plant.surface.id }),
          };
    };
    const contacts: IAutoMovieMotionHumanContactWindow[] =
      walked.contacts.map(
        (
          window: IAutoMovieMotionHumanContactWindow,
        ): IAutoMovieMotionHumanContactWindow => {
          if (
            window.kind !== "plant" ||
            (window.part !== "leftFoot" && window.part !== "rightFoot")
          )
            return window;
          const left: boolean = window.part === "leftFoot";
          const side: AutoMovieHumanSide = left ? "left" : "right";
          const down: number = window.start * duration;
          const middle: IAutoMovieMotionHumanPosture = walked.posture(
            ((window.start + window.end) / 2) * duration,
          );
          const goal: IAutoMovieHumanLimbGoal | undefined = left
            ? middle.limbs.leftLeg
            : middle.limbs.rightLeg;
          const plant: IHumanSupportStepPlantsPlant = {
            window,
            arrived: false,
            down,
            shift: { x: 0, y: 0, z: 0 },
            floor: 0,
          };
          if (goal !== undefined) {
            const sole: IAutoMovieVector3[] = (left
              ? soles.left
              : soles.right)({
              ankle: goal.point,
              rotation: goal.rotation ?? turnUp(middle.yaw),
            });
            const centre: IAutoMovieVector3 =
              AutoMovieEngineVector3.prepareLerp(sole[0]!, sole[2]!)(0.5);
            if (window.start > 0) {
              if (onto === undefined)
                plant.arrived =
                  from !== undefined &&
                  !leftSurfaces.some((s: IHumanSupportStepPlantsSurface): boolean =>
                    humanSupportStepPlantsHolds(s, centre),
                  );
              else if (rightSurfaces.length > 0) {
                const leaving: IAutoMovieVector3 = prepareSpan(
                  from,
                  0,
                  leave,
                )(centre);
                plant.arrived = rightSurfaces.some((s: IHumanSupportStepPlantsSurface): boolean =>
                  humanSupportStepPlantsHolds(s, leaving),
                );
              }
            }
            // Where the plant lands in the world at its touchdown: on the
            // support arrived on, from where the support left stood as the
            // first foot left it; else on the support left.
            let placed: (point: IAutoMovieVector3) => IAutoMovieVector3;
            if (plant.arrived) {
              const leaving: (point: IAutoMovieVector3) => IAutoMovieVector3 =
                prepareSpan(from, 0, leave);
              const landing: (point: IAutoMovieVector3) => IAutoMovieVector3 =
                prepareSpan(onto, land, down);
              placed = (point: IAutoMovieVector3): IAutoMovieVector3 =>
                landing(leaving(point));
            } else placed = prepareSpan(from, 0, down);
            const bearing: string | undefined = plant.arrived ? onto : from;
            const surfacesOf: IHumanSupportStepPlantsStep["fromSurfaces"] =
              plant.arrived ? ontoSurfaces : fromSurfaces;
            const beside: IHumanSupportStepPlantsStep["fromSurfaces"] =
              plant.arrived ? fromSurfaces : ontoSurfaces;
            const mid: IAutoMovieVector3 = placed(centre);
            const owned: IHumanSupportStepPlantsSurface[] | null = observed(surfacesOf, down);
            if (owned === null) return window;
            const candidates: IHumanSupportStepPlantsSurface[] = owned.filter(
              (surface: IHumanSupportStepPlantsSurface): boolean => humanSupportStepPlantsHolds(surface, mid),
            );
            const own: IHumanSupportStepPlantsSurface | undefined =
              candidates.find(
                (surface: IHumanSupportStepPlantsSurface): boolean =>
                  surface.width < Infinity && surface.depth < Infinity,
              ) ?? candidates[0];
            if (own?.id !== undefined) plant.surface = own;
            if (window.start > 0) {
              const footprint: IAutoMovieVector3[] = sole.map(placed);
              let shift: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
              if (own !== undefined) {
                const correction: IAutoMovieVector3 | null = humanSupportStepPlantsFit(
                  own,
                  footprint,
                );
                if (correction === null) {
                  errors.push(...humanValidationFailure(context, [{
                    kind: "reach",
                    axis: "support",
                    value: bearing,
                    reason: `the ${side} sole is larger than the support it lands on`,
                    fix: "choose a wider or deeper landing surface",
                  }], down, mid).errors);
                  return window;
                }
                shift = plant.arrived
                  ? { ...correction, y: correction.y - humanSupportStepPlantsLocal(own, mid).y }
                  : correction;
              } else if (bearing === undefined && beside !== undefined) {
                const neighbors: IHumanSupportStepPlantsSurface[] | null = observed(beside, down);
                if (neighbors === null) return window;
                for (const s of neighbors) {
                  const edge: IAutoMovieVector3 =
                    AutoMovieEngineQuaternion.rotateVector(s.rotation, {
                      x: 0,
                      y: 0,
                      z: 1,
                    });
                  const ahead: boolean =
                    AutoMovieEngineVector3.dot(edge, toward) > 0;
                  const shifted: IAutoMovieVector3[] = footprint.map(
                    (p: IAutoMovieVector3): IAutoMovieVector3 =>
                      AutoMovieEngineVector3.add(p, shift),
                  );
                  const along: number = outside(
                    s,
                    shifted,
                    ahead === plant.arrived,
                  );
                  const length: IAutoMovieVector3 =
                    AutoMovieEngineVector3.normalize(
                      AutoMovieEngineVector3.subtract(
                        footprint[2]!,
                        footprint[0]!,
                      ),
                    );
                  const facing: number = AutoMovieEngineVector3.dot(
                    length,
                    edge,
                  );
                  shift = AutoMovieEngineVector3.add(
                    shift,
                    Math.abs(facing) > HUMAN_SUPPORT_STEP_PLANTS_HEAD_ON
                      ? AutoMovieEngineVector3.scale(length, along / facing)
                      : AutoMovieEngineVector3.scale(edge, along),
                  );
                }
              }
              // The travel reader applies a plant's shift before carrying it.
              // Convert the displacement seen at touchdown back to that frame.
              let unplace: (point: IAutoMovieVector3) => IAutoMovieVector3;
              if (plant.arrived) {
                const leaving: (point: IAutoMovieVector3) => IAutoMovieVector3 =
                  prepareSpan(onto, down, land);
                const departing: (
                  point: IAutoMovieVector3,
                ) => IAutoMovieVector3 = prepareSpan(from, leave, 0);
                unplace = (point: IAutoMovieVector3): IAutoMovieVector3 =>
                  departing(leaving(point));
              } else unplace = prepareSpan(from, down, 0);
              plant.shift = AutoMovieEngineVector3.subtract(
                unplace(AutoMovieEngineVector3.add(mid, shift)),
                unplace(mid),
              );
            }
            // A fixed landing's height: the entry's floor for the feet that
            // start there, the arrival point's for those that arrive on it.
            plant.floor = plant.arrived ? to.y + settled : level;
          }
          (left ? leftPlants : rightPlants).push(plant);
          return { ...window, support: supportOf(plant) };
        },
      );
    const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> =
      warnings.length === 0 ? {} : { warnings };
    if (errors.length > 0) return { success: false, value: null, errors, ...notes };
    const byDown = (a: IHumanSupportStepPlantsPlant, b: IHumanSupportStepPlantsPlant): number => a.down - b.down;
    return {
      success: true,
      value: { left: leftPlants.sort(byDown), right: rightPlants.sort(byDown), contacts },
      ...notes,
    };
  };
}
