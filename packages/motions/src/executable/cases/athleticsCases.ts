import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { SPRINT_FRONT_KNEE } from "../../internal/sprint-start/SPRINT_FRONT_KNEE";
import { SPRINT_START_CENTRE_OF_MASS_OFFSET } from "../../internal/sprint-start/SPRINT_START_CENTRE_OF_MASS_OFFSET";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import { AutoMovieMotionHumanSport } from "../../sport/AutoMovieMotionHumanSport";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { HumanPopulation } from "../population/HumanPopulation";
import type { HumanPopulationEnds } from "../population/HumanPopulationEnds";
import type { HumanPopulationSurvey } from "../population/HumanPopulationSurvey";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { StanceVerdicts } from "./StanceVerdicts";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture case of the sprint start: `athletics-set`, the crouch from quiet
 * standing into the set position, held 1.5 s to the gun.
 *
 * It reports foot slip at most 5 mm in the set (the issue's block contact bound
 * before block clearance) and no range-of-motion overshoot; through the hold,
 * the front knee's included angle within 10 degrees of 90 and the rear knee's
 * within one standard deviation (11 degrees) of 117 (Cavedon et al. 2019, table
 * 2, anthropometry-driven setting). Each bridge hand's thumb and index distal
 * phalanges, which the set bears on the track, stay within 10 mm of the floor,
 * and the centre of mass stays its sex's distance behind the line within the
 * limb fit's 1 mm: 22.9 cm for a man (Slawinski et al. 2010, as Valamatos et
 * al. 2022, section 4.1.2, report it), 16.2 cm for a woman (Ciacci et al.
 * 2017). Each body is made with its surveyed person's sex. The block settings determine hip height; it is not a fixed level
 * relative to the shoulders.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* athleticsCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  for (const id of bodies) {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    // The surveyed person's sex: the set's centre-of-mass stratum is the
    // body's own.
    const sex: HumanPopulationSurvey.Sex | undefined = HumanPopulation.ENDS.find(
      (end: HumanPopulationEnds.IEnd): boolean => end.name === id,
    )?.sex;
    if (sex === undefined) throw new Error(`No population body is named ${id}`);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
      man.body.anthropometry,
      sex,
    );
    const name: string = `athletics-set${bodies.length === 1 ? "" : `-${id}`}`;
    let performance: IAutoMovieMotionHumanPerformance.IView;

    // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
    try {
      performance = requireCapturePerformance({
        seed: "athletics",
        performers: [
          {
            subject: "a",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" as const },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject("a").play({
          name: "athletics",
          template: AutoMovieMotionHumanSport.athletics,
          params: {},
        }).node,
      });
    } catch (error) {
      out.push(FamilyCaseKit.refused(name, error));
      continue;
    }
    const set: number = TouchVerdicts.event(performance, "a", "set");
    const gun: number = TouchVerdicts.event(performance, "a", "gun");
    const window: number[] = [];
    for (let t: number = set; t <= gun + 1e-9; t += 1 / 24) window.push(t);
    const mass: IAutoMovieResolveCenterOfMass.IModel =
      AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass(
        body.skeleton,
        body.profile,
      );
    const legs: Record<
      AutoMovieHumanSide,
      [AutoMovieHumanoidBone, AutoMovieHumanoidBone, AutoMovieHumanoidBone]
    > = {
      left: ["leftUpperLeg", "leftLowerLeg", "leftFoot"],
      right: ["rightUpperLeg", "rightLowerLeg", "rightFoot"],
    };
    function knee(
      side: AutoMovieHumanSide,
      want: number,
      limit: number,
    ): IMotionCaptureCase.IVerdict {
      const included: ReturnType<typeof StanceVerdicts.prepareIncluded> =
        StanceVerdicts.prepareIncluded(performance, "a", ...legs[side]);
      return everydayVerdicts.within(
        `${side} knee's included angle off ${want} deg through the set`,
        Math.max(
          ...window.map((t: number): number => Math.abs(included(t) - want)),
        ),
        limit,
        "deg",
      );
    }
    const bonesOf: ReturnType<typeof performance.bones> =
      performance.bones("a");
    const verdicts: IMotionCaptureCase.IVerdict[] = [
      ...everydayVerdicts.standard(performance, "a", body),
      knee("left", SPRINT_FRONT_KNEE, 10),
      knee("right", 117, 11),
    ];
    // The set's bridge hand bears on the thumb's and the index finger's
    // distal phalanges, its palm raised: the set fit bears each on the track.
    for (const side of ["left", "right"] as const)
      for (const digit of ["Thumb", "Index"] as const) {
        const bone: string = `${side}${digit}Distal`;
        const lowest: (t: number) => number = FamilyCaseKit.prepareLowest(
          performance,
          body,
          "a",
          (b: string): boolean => b === bone,
        );
        verdicts.push(
          TouchVerdicts.within(
            `${side} ${digit.toLowerCase()} on the floor`,
            (t: number): number => Math.abs(lowest(t)),
            window,
            0.01,
          ),
        );
      }
    const place: ReturnType<
      typeof AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace
    > =
      AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(mass);
    verdicts.push(
      TouchVerdicts.within(
        "centre of mass behind the start line",
        (t: number): number => {
          const bones: IAutoMovieResolvedBones = bonesOf(t);
          const centre: IAutoMovieVector3 = place(bones);
          return Math.abs(
            body.measure.footLength -
              centre.z -
              SPRINT_START_CENTRE_OF_MASS_OFFSET[sex],
          );
        },
        window,
        0.001,
      ),
    );
    out.push({
      name,
      times: TouchVerdicts.times(performance.end, 0.125, [
        [set, "set"],
        [gun, "gun"],
      ]),
      performers: [TouchVerdicts.figure(performance, "a", man)],
      verdicts,
    });
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}
