import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createEquineTeamArchetype } from "../internal/equine-equipment/createEquineTeamArchetype";
import { prepareArchetypeOperation } from "../internal/seeded-parameters/prepareArchetypeOperation";
import { AutoMovieArchetypeCart } from "../vehicles/AutoMovieArchetypeCart";
import { AutoMovieArchetypeEquine } from "./AutoMovieArchetypeEquine";
import type { AutoMovieArchetypeEquineTeamPlan } from "./AutoMovieArchetypeEquineTeamPlan";

/** Operations for harnessing a team of equines to one pole vehicle. */
export namespace AutoMovieArchetypeEquineTeam {
  /**
   * A team of harnessed horses put to one pole vehicle: a pair, a tandem, a
   * four-in-hand, a six-up or a quadriga, each horse on its own ride in its own
   * place, the vehicle drawn by its pole head.
   *
   * The hitch expands into places (`AutoMovieArchetypeEquineTeamPlan.IPlace`):
   * wheelers abreast `spacing` apart either side of the pole, each with its
   * chest's front at the pole head, and each further rank `length` ahead; a
   * quadriga's outer pair runs abreast of the poled pair as trace horses. Each
   * horse's trajectory is the team's path offset to its place, so in a turn the
   * outside horse travels farther in proportion to its radius, and each horse
   * keeps its own gait phase on its own ride
   * (`AutoMovieArchetypeHorseRide.ride`). The vehicle is the existing towed
   * contract (`AutoMovieArchetypeCart.towing`, `AutoMovieArchetypeRide.towed`)
   * drawn by a pole head that follows the team's own trajectory at the wheelers'
   * hitch height.
   *
   * Pole straps run from each poled wheeler's inner point of draft to the pole
   * head. Mounted guides run from each rank's transverse member to the moving
   * trace eyes. Wheelers' neutral eyes sit `trace` metres behind the pole
   * head. The leaders' guides sit beside their places at the head. Every
   * trace keeps its initially fitted length between the eye and the posed
   * point of draft.
   * When the vehicle has a box driver's hand stations (`leftLineGrip`,
   * `rightLineGrip`), each horse's reins run from its bit rings to the hand on
   * their side, the near reins to the left hand; the team's `vehicle` ride is
   * the moving support that driver, or a postilion's horse ride from `rides`,
   * is carried on. While drawing every trace is taut. While braking to the
   * trajectory's end the wheelers hold the vehicle on the pole straps and
   * breeching. The guides return toward their neutral positions and a trace
   * drapes as soon as its endpoints come inside its fitted reach. This is
   * kinematic guide and cable motion with authored draught states.
   *
   * Refused: a horse count that does not match the hitch, an unharnessed horse,
   * spacing that lets two barrels touch, a rank length shorter than a horse, a
   * trajectory whose first or last leg is not a straight longer than every rank's
   * offset, and a turn whose inside or outside horse would leave the gait's
   * declared speeds, with the least admissible radius; the towing refuses a
   * front axle turned past its lock. A sample also refuses a separation that
   * the fixed trace and its eye's guide travel cannot span.
   *
   * @param horses The harnessed horses, in place order: wheelers first, left
   *   before right, then each rank forward.
   * @param vehicle A pole vehicle from `AutoMovieArchetypeCart.create`.
   * @param params The hitch, spacings, trajectory and authored states.
   * @returns The team, sampled by film second, or findings about the hitch or ride.
   */
  export function create(
    horses: readonly AutoMovieArchetype<
      AutoMovieArchetypeEquine.Affordance,
      AutoMovieArchetypeEquine.Dimension
    >[],
    vehicle: AutoMovieArchetype<
      AutoMovieArchetypeCart.Affordance,
      AutoMovieArchetypeCart.Dimension
    >,
    params: AutoMovieArchetypeEquineTeamPlan.IParams,
  ): IAutoMovieResult<AutoMovieArchetypeEquineTeamPlan.ITeam<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension>, IAutoMovieArchetypeError, AutoMovieArchetypeEquineTeamPlan.ITeam<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension> | null> {
    const result = prepareArchetypeOperation(() => createEquineTeamArchetype(horses, vehicle, params));
    return result.success ? result.value : result;
  }
}
