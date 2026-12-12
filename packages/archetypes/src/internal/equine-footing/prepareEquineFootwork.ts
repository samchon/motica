import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineBank } from "../../animals/AutoMovieArchetypeEquineBank";
import type { AutoMovieArchetypeEquineScramble } from "../../animals/AutoMovieArchetypeEquineScramble";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IEquineEdgeEdge } from "../equine-body-placement/IEquineEdgeEdge";
import type { IEquineLateralWindow } from "../equine-body-placement/IEquineLateralWindow";
import { admitEquineBankArchetype } from "../equine-body-placement/admitEquineBankArchetype";
import { admitEquineLateral } from "../equine-body-placement/admitEquineLateral";
import { admitEquineScrambleArchetype } from "../equine-body-placement/admitEquineScrambleArchetype";
import { ofEquineEdge } from "../equine-body-placement/ofEquineEdge";
import type { IEquineJumpRequest } from "../equine-flight/IEquineJumpRequest";
import { admitEquineJump } from "../equine-flight/admitEquineJump";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { EquineFootworkTechnique } from "./EquineFootworkTechnique";
import type { IEquineFootworkInstant } from "./IEquineFootworkInstant";
import type { IEquineFootworkPlan } from "./IEquineFootworkPlan";
import type { IEquineFootworkSlide } from "./IEquineFootworkSlide";

/**
 * Freeze authored equine technique choices after validating their route
 * context.
 * @param archetype Exact source archetype identity.
 * @param trajectory Caller-owned trajectory before sampling.
 * @param plan Its admitted geometry and speed profile.
 * @param gait Optional fixed gait in the public ride request.
 * @param hooves The neutral hoof endpoints in model metres, which fix the
 * pirouette heading.
 * @param centred The moving stance centres, under each attachment, which fix
 * the shoulder-in heading.
 * @param reach The fore limb's length, attachment to hoof, metres, which
 * bounds a scramble's climb per bound.
 * @param tail The rigid tail, which bounds a bank slide's sit.
 * @returns The registered techniques or the finding from their authored leg.
 */
export function prepareEquineFootwork(
  archetype: string,
  trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  gait: AutoMovieArchetypeQuadrupedGait.Gait | undefined,
  hooves: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieVector3>
  >,
  centred: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieVector3>
  >,
  reach: number,
  tail: AutoMovieArchetypeEquineBank.ITail,
): AutoMovieArchetype.IAdmission<IEquineFootworkPlan> {
  const backing: Set<number> = new Set();
  const lateral: IEquineLateralWindow[] = [];
  const bank: AutoMovieArchetypeEquineBank.IWindow[] = [];
  const scramble: AutoMovieArchetypeEquineScramble.IWindow[] = [];
  const edges: IEquineEdgeEdge[] = [];
  const cues: IEquineFootworkInstant[] = [];
  let jump: IEquineJumpRequest | undefined;
  let slide: IEquineFootworkSlide | undefined;
  for (let index: number = 0; index < trajectory.legs.length; ++index) {
    const leg: AutoMovieArchetypeQuadruped.IRideLeg = trajectory.legs[index]!;
    const technique: EquineFootworkTechnique | undefined = leg.equineFootwork;
    if (technique === undefined) continue;
    if (technique === null)
      return refuse(index, "Equine footwork requires an authored technique record");
    if (archetype !== "horse" && archetype !== "pony")
      return refuse(index, "Equine footwork requires a horse or pony source");
    const span: AutoMovieArchetypeTrajectory.ILegSpan = plan.legSpans[index]!;
    const first: number = plan.when(span.from);
    const end: number = plan.when(span.from + span.span);
    if (
      technique.kind === "shoulder-in" ||
      technique.kind === "leg-yield" ||
      technique.kind === "half-pass" ||
      technique.kind === "pirouette"
    ) {
      const admitted: AutoMovieArchetype.IAdmission<IEquineLateralWindow> = admitEquineLateral(
        archetype,
        index,
        leg,
        technique,
        plan,
        hooves,
        centred,
      );
      if (!admitted.success) return admitted;
      const window: IEquineLateralWindow = admitted.value;
      lateral.push(window);
      cues.push(
        { time: window.from, label: `${window.kind}Start` },
        { time: window.to, label: `${window.kind}End` },
      );
      continue;
    }
    if (technique.kind === "jump" || technique.kind === "baulk") {
      const admitted: AutoMovieArchetype.IAdmission<IEquineJumpRequest | undefined> = admitEquineJump(
        archetype,
        index,
        leg,
        technique,
        plan,
        trajectory.footing,
      );
      if (!admitted.success) return admitted;
      const request: IEquineJumpRequest | undefined = admitted.value;
      if (request === undefined)
        cues.push(
          { time: end, label: "baulkStop" },
          { time: end + leg.pause!, label: "baulkSettle" },
        );
      else if (jump !== undefined) return refuse(index, "One ride plans one jump");
      else jump = request;
      continue;
    }
    if (technique.kind === "bank-slide") {
      const admitted: AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineBank.IWindow> =
        admitEquineBankArchetype(
          archetype,
          index,
          leg,
          technique,
          trajectory.legs.length,
          plan,
          trajectory.footing,
          hooves.leftHind.z,
          tail,
        );
      if (!admitted.success) return admitted;
      const window: AutoMovieArchetypeEquineBank.IWindow = admitted.value;
      bank.push(window);
      edges.push(...ofEquineEdge(trajectory.legs, index, plan, hooves));
      cues.push(
        { time: window.from, label: "bankSlideStart" },
        { time: window.from + window.entry, label: "bankSlideSat" },
        { time: window.to - window.exit, label: "bankSlideRise" },
        { time: window.to, label: "bankSlideEnd" },
      );
      continue;
    }
    if (technique.kind === "bank-scramble") {
      const admitted: AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineScramble.IWindow> =
        admitEquineScrambleArchetype(
          archetype,
          index,
          leg,
          technique,
          trajectory.legs.length,
          plan,
          trajectory.footing,
          reach,
        );
      if (!admitted.success) return admitted;
      const window: AutoMovieArchetypeEquineScramble.IWindow = admitted.value;
      scramble.push(window);
      edges.push(...ofEquineEdge(trajectory.legs, index, plan, hooves));
      cues.push(
        { time: window.from, label: "bankScrambleStart" },
        ...window.bounds
          .slice(1, -1)
          .map(
            (time: number): IEquineFootworkInstant => ({ time, label: "bankBound" }),
          ),
        { time: window.to, label: "bankScrambleEnd" },
      );
      continue;
    }
    if (leg.kind !== "straight" || (leg.rise ?? 0) !== 0)
      return refuse(index, "Equine footwork requires a level straight trajectory leg");
    switch (technique.kind) {
      case "rein-back": {
        if (
          !leg.reverse ||
          (leg.gait ?? gait ?? "walk") !== "walk" ||
          plan.at(first).speed !== 0 ||
          plan.at(end).speed !== 0
        )
          return refuse(
            index,
            "Rein-back requires a backward walk from rest to rest",
          );
        backing.add(index);
        break;
      }
      case "slide-stop": {
        const { duration, entry, advance } = technique;
        const from: number = end - duration;
        const contact: number = from + entry;
        if (
          leg.reverse ||
          index !== trajectory.legs.length - 1 ||
          advance <= 0 ||
          from < first ||
          contact <= from ||
          end <= contact ||
          plan.at(end).speed !== 0 ||
          plan.at(from).speed <= plan.at(contact).speed ||
          plan.at(contact).speed <= 0
        )
          return refuse(
            index,
            "A slide needs an entry and positive stance advance inside a terminal deceleration to rest",
          );
        slide = { from, contact, advance };
        break;
      }
      default:
        return refuse(index, "Unknown equine footwork");
    }
  }
  const value: IEquineFootworkPlan = {
    backing,
    instants: [
      ...cues,
      ...(slide === undefined
        ? []
        : [
            { time: slide.from, label: "slideStopEntry" },
            { time: slide.contact, label: "slideStopContact" },
            { time: slide.contact, label: "leftHindOn" },
            { time: slide.contact, label: "rightHindOn" },
            { time: plan.end, label: "slideStopEnd" },
          ]),
    ],
    slide,
    lateral,
    bank,
    scramble,
    edges,
    distance: (t: number): number => plan.at(t).distance,
    ...(jump === undefined ? {} : { jump }),
  };
  return { success: true, value };

  /**
   * Report the authored leg that cannot supply the requested footwork.
   */
  function refuse(index: number, reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: `legs[${index}].equineFootwork`,
      value: null,
      feasible: null,
      reason,
      fix: "Choose a matching route and film-animation parameters.",
    });
  }
}
