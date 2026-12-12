import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieSoftBodyDomain,
  IAutoMovieSoftCollider,
  IAutoMovieValidateSoftBodyDomain,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { isSoftBodyEndRow } from "../soft-body-lattice/isSoftBodyEndRow";
import { shortestRestLength } from "../soft-body-lattice/shortestRestLength";
import {
  softBodyParticleCount,
} from "../soft-body-lattice/softBodyParticleCount";
import { SOFT_MAX_COLLIDERS } from "../soft-body-limits/SOFT_MAX_COLLIDERS";
import { SOFT_MAX_ITERATIONS } from "../soft-body-limits/SOFT_MAX_ITERATIONS";
import { SOFT_MAX_PARTICLES } from "../soft-body-limits/SOFT_MAX_PARTICLES";
import { SOFT_MAX_STEPS } from "../soft-body-limits/SOFT_MAX_STEPS";
import { validateSoftAnchors } from "../soft-body-skin/validateSoftAnchors";
import { validateSoftBounded } from "../soft-body-skin/validateSoftBounded";
import { validateSoftSkin } from "../soft-body-skin/validateSoftSkin";
import {
  prepareSoftBodyEmbedded,
} from "../soft-body-surface/prepareSoftBodyEmbedded";
import {
  AutoMovieEngineViolationCollector,
} from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { softVectorMagnitude } from "./softVectorMagnitude";
import { validateSoftAerodynamics } from "./validateSoftAerodynamics";
import { validateSoftCompliance } from "./validateSoftCompliance";
import { validateSoftIdentity } from "./validateSoftIdentity";
import { validateSoftInteger } from "./validateSoftInteger";
import { validateSoftNumeric } from "./validateSoftNumeric";
import {
  validateSoftParticleArrayLength,
} from "./validateSoftParticleArrayLength";
import { validateSoftPressure } from "./validateSoftPressure";
import { validateSoftRestCoincidence } from "./validateSoftRestCoincidence";
import { validateSoftVector } from "./validateSoftVector";

/**
 * Collect every violation of a soft-body domain or indexed cloth, reading an
 * indexed cloth's shortest rest edge through `readIndexed`.
 *
 * A `RangeError` from `readIndexed` becomes an index violation; any other
 * error propagates.
 */
export function inspectSoftBodyDomain(
  props: IAutoMovieValidateSoftBodyDomain.IProps,
  readIndexed: (domain: IAutoMovieIndexedSoftCloth) => number,
): IAutoMovieConstraintValidation {
  const { domain }: typeof props = props;
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  if (domain.version !== 1)
    out.push(
      "type",
      `${root}.version`,
      `soft body schema version must be 1, but was ${String(domain.version)}`,
      domain.version,
    );
  if (domain.units !== "meter")
    out.push(
      "type",
      `${root}.units`,
      `soft body units must be "meter", but was ${String(domain.units)}`,
      domain.units,
    );

  const count: number = softBodyParticleCount(domain);
  if ("lattice" in domain) {
    const { columns, rows }: IAutoMovieSoftBodyDomain["lattice"] = domain.lattice;
    validateSoftInteger(
      out,
      `${root}.lattice.columns`,
      "lattice columns",
      columns,
      1,
      Infinity,
    );
    validateSoftInteger(
      out,
      `${root}.lattice.rows`,
      "lattice rows",
      rows,
      1,
      Infinity,
    );
    // The particle cap also applies to products beyond the safe integers.
    if (count > SOFT_MAX_PARTICLES)
      out.push(
        "range",
        `${root}.lattice`,
        `a soft body lattice may hold at most ${SOFT_MAX_PARTICLES} particles, but declared ${count}`,
        count,
        count - SOFT_MAX_PARTICLES,
      );
    if (count < 2)
      out.push(
        "range",
        `${root}.lattice`,
        "a soft body lattice must hold at least two particles, or it carries no constraint at all",
        count,
      );
  }

  validateSoftNumeric(
    out,
    `${root}.solver.fixedStepSeconds`,
    "fixed step",
    domain.solver.fixedStepDuration,
    0,
    true,
    Infinity,
  );
  for (const axis of ["x", "y", "z"] as const)
    validateSoftNumeric(
      out,
      `${root}.solver.gravity.${axis}`,
      `gravity ${axis}`,
      domain.solver.gravity[axis],
      -Infinity,
      false,
      Infinity,
    );
  validateSoftNumeric(
    out,
    `${root}.solver.drag`,
    "drag",
    domain.solver.drag,
    0,
    false,
    Infinity,
  );
  validateSoftInteger(
    out,
    `${root}.solver.iterations`,
    "relaxation iterations",
    domain.solver.iterations,
    1,
    SOFT_MAX_ITERATIONS,
  );
  if ("lattice" in domain)
    for (const family of ["structural", "shear", "bend"] as const)
      validateSoftNumeric(
        out,
        `${root}.solver.stiffness.${family}`,
        `${family} stiffness`,
        domain.solver.stiffness[family],
        0,
        false,
        1,
      );
  validateSoftNumeric(
    out,
    `${root}.solver.referenceSpeed`,
    "reference speed",
    domain.solver.referenceSpeed,
    0,
    true,
    Infinity,
  );
  validateSoftInteger(
    out,
    `${root}.solver.maxSteps`,
    "max steps",
    domain.solver.maxSteps,
    1,
    SOFT_MAX_STEPS,
  );

  validateSoftParticleArrayLength(
    out,
    `${root}.rest`,
    "rest",
    domain.rest.length,
    count * 3,
  );
  validateSoftParticleArrayLength(
    out,
    `${root}.mass`,
    "mass",
    domain.mass.length,
    count,
  );
  domain.rest.forEach((value: number, index: number): void =>
    validateSoftNumeric(
      out,
      `${root}.rest[${index}]`,
      "rest coordinate",
      value,
      -Infinity,
      false,
      Infinity,
    ),
  );
  domain.mass.forEach((value: number, index: number): void =>
    validateSoftNumeric(
      out,
      `${root}.mass[${index}]`,
      "particle mass",
      value,
      0,
      true,
      Infinity,
    ),
  );

  // A coincident pair has no direction to project along, so the constraint
  // between them is silently dropped by the solver. Refusing it here is what
  // keeps a mis-generated rest mesh from reading as a panel that simply will
  // not hold together.
  let shortest: number = Infinity;
  if ("lattice" in domain) {
    const { columns, rows }: IAutoMovieSoftBodyDomain["lattice"] = domain.lattice;
    const sphere: boolean = domain.pressure?.closure === "sphere";
    if (domain.rest.length === count * 3)
      for (let row: number = 0; row < rows; ++row)
        for (let column: number = 0; column < columns; ++column) {
          const particle: number = row * columns + column;
          if (column + 1 < columns && !(sphere && isSoftBodyEndRow(row, rows)))
            validateSoftRestCoincidence(out, root, domain, particle, particle + 1);
          if (row + 1 < rows)
            validateSoftRestCoincidence(out, root, domain, particle, particle + columns);
        }
    shortest = shortestRestLength(domain);
  } else {
    try {
      shortest = readIndexed(domain);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      out.push("range", `${root}.indices`, error.message, domain.indices);
    }
    if (domain.uvs !== undefined)
      validateSoftParticleArrayLength(out, `${root}.uvs`, "uvs", domain.uvs.length, count * 2);
  }
  validateSoftCompliance(out, root, domain);
  if ("lattice" in domain) {
    validateSoftPressure(out, root, domain);
    validateSoftAerodynamics(out, root, domain);
  }
  const travel: number = shortest === Infinity
    ? 0
    : (domain.solver.fixedStepDuration * domain.solver.referenceSpeed) / shortest;
  if (travel > 1)
    out.push(
      "range",
      `${root}.solver.fixedStepSeconds`,
      `a position-based step may not travel further than the shortest constraint: dt·referenceSpeed/shortestRestLength <= 1, but the travel number is ${travel}`,
      domain.solver.fixedStepDuration,
      travel === Infinity ? undefined : travel - 1,
    );

  validateSoftAnchors(out, root, domain, count);
  if ("lattice" in domain) validateSoftSkin(out, root, domain, count);

  validateSoftBounded(
    out,
    `${root}.colliders`,
    "colliders",
    domain.colliders.length,
    SOFT_MAX_COLLIDERS,
  );
  const colliderIds: string[] = domain.colliders.map(
    (collider: IAutoMovieSoftCollider): string => collider.id,
  );
  domain.colliders.forEach(
    (collider: IAutoMovieSoftCollider, index: number): void => {
      const path: string = `${root}.colliders[${index}]`;
      validateSoftIdentity(
        out,
        path,
        "collider",
        collider.id,
        colliderIds.slice(0, index),
      );
      if (collider.kind === "plane") {
        validateSoftVector(out, `${path}.normal`, collider.normal);
        if (softVectorMagnitude(collider.normal) === 0)
          out.push(
            "type",
            `${path}.normal`,
            "collider plane normal must be a non-zero vector",
            collider.normal,
          );
        validateSoftNumeric(
          out,
          `${path}.offset`,
          "collider plane offset",
          collider.offset,
          -Infinity,
          false,
          Infinity,
        );
      } else if (collider.kind === "sphere") {
        validateSoftVector(out, `${path}.center`, collider.center);
        validateSoftNumeric(
          out,
          `${path}.radius`,
          "collider radius",
          collider.radius,
          0,
          true,
          Infinity,
        );
      } else if (collider.kind === "box") {
        validateSoftVector(out, `${path}.min`, collider.min);
        validateSoftVector(out, `${path}.max`, collider.max);
        for (const axis of ["x", "y", "z"] as const)
          if (collider.max[axis] <= collider.min[axis])
            out.push(
              "range",
              `${path}.max.${axis}`,
              `collider box max ${axis} must be strictly above its min (${collider.min[axis]})`,
              collider.max[axis],
            );
      } else {
        if (collider.capsule.from === collider.capsule.to)
          out.push(
            "range",
            `${path}.capsule.to`,
            "body-capsule endpoints must name two distinct bones",
            collider.capsule.to,
          );
        validateSoftNumeric(
          out,
          `${path}.capsule.radius`,
          "body-capsule radius",
          collider.capsule.radius,
          0,
          true,
          Infinity,
        );
      }
    },
  );

  // A panel that starts inside furniture is a panel whose first step teleports.
  if (domain.rest.length === count * 3)
    domain.colliders.forEach(
      (collider: IAutoMovieSoftCollider, index: number): void => {
        const embedded: (point: IAutoMovieVector3) => boolean =
          prepareSoftBodyEmbedded(collider);
        for (let particle: number = 0; particle < count; ++particle)
          if (
            embedded({
              x: domain.rest[particle * 3],
              y: domain.rest[particle * 3 + 1],
              z: domain.rest[particle * 3 + 2],
            })
          ) {
            out.push(
              "type",
              `${root}.colliders[${index}]`,
              `rest particle ${particle} starts inside collider "${collider.id}"`,
              particle,
            );
            return;
          }
      },
    );

  if (domain.wind !== null) {
    validateSoftVector(out, `${root}.wind.direction`, domain.wind.direction);
    if (softVectorMagnitude(domain.wind.direction) === 0)
      out.push(
        "type",
        `${root}.wind.direction`,
        "wind direction must be a non-zero vector",
        domain.wind.direction,
      );
    validateSoftNumeric(
      out,
      `${root}.wind.acceleration`,
      "wind acceleration",
      domain.wind.acceleration,
      -Infinity,
      false,
      Infinity,
    );
    validateSoftNumeric(
      out,
      `${root}.wind.gustAcceleration`,
      "wind gust acceleration",
      domain.wind.gustAcceleration,
      0,
      false,
      Infinity,
    );
    validateSoftNumeric(
      out,
      `${root}.wind.gustHz`,
      "wind gust frequency",
      domain.wind.gustHz,
      0,
      false,
      Infinity,
    );
  }

  return out.toValidation();
}
