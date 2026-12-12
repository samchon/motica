import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeSphericalBall } from "../../sport/AutoMovieArchetypeSphericalBall";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { BALL_BUILD_COLORS } from "./BALL_BUILD_COLORS";
import { SPHERICAL_BALL_GREEN } from "./SPHERICAL_BALL_GREEN";
import { SPHERICAL_BALL_THIN_SHELL } from "./SPHERICAL_BALL_THIN_SHELL";
import { contactsBallBuild } from "./contactsBallBuild";
import { drawBallBuild } from "./drawBallBuild";

/** A spherical ball with a centre grip and upper surface. */
export function createSphericalBallArchetype(
  params: AutoMovieArchetypeSphericalBall.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSphericalBall.Affordance,
  AutoMovieArchetypeSphericalBall.Dimension
> {
  const kind: AutoMovieArchetypeSphericalBall.Kind =
    params.kind === undefined ? "football" : params.kind;
  const { restitution, rolling } = params;
  const errors: IAutoMovieArchetypeError[] = [];
  for (const [axis, value] of [["rolling", rolling], ["restitution", restitution]] as const)
    if (value !== undefined && (value < 0 || value > 1 || (axis === "rolling" && !Number.isFinite(value))))
      errors.push(createArchetypeError({
        kind: "parameter", archetype: "sphericalBall", axis, value,
        feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
        reason: `${axis} is a dimensionless coefficient for the authored contact pair`,
        fix: `give a ${axis} coefficient in [0, 1]`,
      }));

  const prepared = !AutoMovieArchetypeSphericalBall.KINDS.includes(kind)
    ? refuseArchetypeVariant(
        "sphericalBall", "kind", kind,
        Object.fromEntries(AutoMovieArchetypeSphericalBall.KINDS.map((name) => [name, true])),
      )
    : drawBallBuild<AutoMovieArchetypeSphericalBall.Affordance>(
    kind,
    params,
    seed,
    "composite",
    // Resin, celluloid and solid-core balls ring; leather, felt and
    // inflated ones are damped within a period.
    kind === "pool" ||
      kind === "bowling" ||
      kind === "golf" ||
      kind === "tableTennis" ||
      kind === "fieldHockey"
      ? "plastic"
      : "soft",
  );
  if (!prepared.success)
    return {
      success: false,
      value: null,
      errors: [...prepared.errors, ...refusedArchetypeConstruction(errors).errors],
    };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const { builder, d } = prepared.value;
  const diameter: number = d.diameter!;

  builder.ball(
    "ball",
    diameter / 2,
    AutoMovieEngineVector3.create(0, diameter / 2, 0),
    {
      color: BALL_BUILD_COLORS[kind],
    },
  );
  contactsBallBuild(builder, diameter, diameter);
  // Restitution is the square root of a rule's rebound over its drop height,
  // at the midpoint of its band: FIBA 2.4 drops the basketball 1.8 m and
  // takes 1.035 to 1.085 m back; ITF Rules of Tennis, Appendix I, drops the
  // tennis ball 254 cm onto a rigid base and takes 135 to 147 cm back; the
  // FIFA Quality Programme drops the football 2 m and takes 1.35 to 1.65 m
  // back. ITTF Technical Leaflet T3 (2018) drops the table tennis ball
  // 305 mm onto a steel block and takes 240 to 265 mm back; the FIP drops
  // the padel ball 2.54 m onto a hard surface and takes 1.35 to 1.45 m
  // back; the WSF drops the double-yellow squash ball 254 cm and takes 25 to
  // 30 % back at its 45 degree playing temperature. The cricket ball's and
  // the field hockey ball's are measured: 0.609 and 0.653 dropped 1.5 m onto
  // steel (Haron and Ismail 2012, IOP Conf. Ser.: Mater. Sci. Eng. 36
  // 012038, table 3). The basketball's rubber slides as rubber on dry
  // concrete, an outdoor court; the tennis ball's felt slides on a hard
  // court's medium pace rating.
  // An inflated ball and a celluloid one are thin shells (`THIN_SHELL`).
  const profile: AutoMovieArchetypeBuilder.IBuildContact | undefined = kind === "basketball"
      ? {
          rests: "rubber",
          restitution: Math.sqrt(1.06 / 1.8),
          outcome: { gyration: SPHERICAL_BALL_THIN_SHELL },
        }
      : kind === "tennis"
        ? { rests: "felt", restitution: Math.sqrt(1.41 / 2.54) }
        : kind === "golf"
          ? { outcome: { rolling: SPHERICAL_BALL_GREEN } }
          : kind === "football"
            ? {
                restitution: Math.sqrt(1.5 / 2),
                outcome: { gyration: SPHERICAL_BALL_THIN_SHELL },
              }
            : kind === "tableTennis"
              ? {
                  restitution: Math.sqrt(0.2525 / 0.305),
                  outcome: { gyration: SPHERICAL_BALL_THIN_SHELL },
                }
              : kind === "futsal" ||
                  kind === "volleyball" ||
                  kind === "handball"
                ? { outcome: { gyration: SPHERICAL_BALL_THIN_SHELL } }
                : kind === "padel"
                  ? { restitution: Math.sqrt(1.4 / 2.54) }
                  : kind === "squash"
                    ? { restitution: Math.sqrt(0.275) }
                    : kind === "cricket"
                      ? { restitution: 0.609 }
                      : kind === "fieldHockey"
                        ? { restitution: 0.653 }
                        : undefined;
  return {
    success: true,
    value: builder.build(d.mass!, {
      ...profile,
      ...(restitution === undefined ? {} : { restitution }),
      ...(rolling === undefined ? {} : { outcome: { ...profile?.outcome, rolling } }),
    }),
  };
}
