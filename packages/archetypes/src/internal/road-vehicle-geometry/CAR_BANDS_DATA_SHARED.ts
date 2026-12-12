import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import { CAR_BANDS_DATA_J1100 } from "./CAR_BANDS_DATA_J1100";
import { CAR_BANDS_DATA_PACKAGE } from "./CAR_BANDS_DATA_PACKAGE";

/**
 * The bands every class shares.
 */
export const CAR_BANDS_DATA_SHARED: Readonly<
  Record<
    | "steeringDiameter"
    | "steeringAngle"
    | "doorSwing"
    | "pedalTravel"
    | "bonnetSwing"
    | "recline"
    | "bumpTravel"
    | "droopTravel",
    IAutoMovieArchetypeBand
  >
> = {
  steeringDiameter: AutoMovieArchetypeBand.metres(
    0.35,
    0.39,
    `${CAR_BANDS_DATA_J1100}: class A steering wheel diameter below 450 mm; the band itself is a typical passenger car wheel, not read at a source`,
    true,
  ),
  steeringAngle: AutoMovieArchetypeBand.of(
    "degrees",
    15,
    30,
    CAR_BANDS_DATA_PACKAGE,
    true,
  ),
  doorSwing: AutoMovieArchetypeBand.of(
    "degrees",
    60,
    70,
    "US patent 6817062 B2, a door hinge whose full opening is set at about 60 to 70 degrees (https://patents.google.com/patent/US6817062B2/en)",
  ),
  pedalTravel: AutoMovieArchetypeBand.metres(
    0.04,
    0.07,
    "pedal travel, not read at a source",
    true,
  ),
  bonnetSwing: AutoMovieArchetypeBand.of(
    "degrees",
    45,
    55,
    "a bonnet's opening: 54.6 degrees in a hood-linkage study (https://dergipark.org.tr/en/download/article-file/450731) and about 50 degrees held by a hood hinge's springs (US patent 12486704), seen in search results only",
    true,
  ),
  recline: AutoMovieArchetypeBand.of(
    "degrees",
    0,
    30,
    "a seat back reclined from the 23-degree torso angle of the SAE J826 manikin to 53 degrees, the settings of a seat-back study (Traffic Injury Prevention 2019, https://informahealthcare.com/doi/abs/10.1080/15389588.2019.1630733), seen in search results only",
    true,
  ),
  bumpTravel: AutoMovieArchetypeBand.metres(
    0.05,
    0.1,
    "a road car's jounce, at least 50 mm and preferably 100 mm (https://www.eng-tips.com/viewthread.cfm?qid=21552), seen in search results only",
    true,
  ),
  droopTravel: AutoMovieArchetypeBand.metres(
    0.03,
    0.135,
    "a road car's rebound, about 30 mm on a small car to 120 to 135 mm on a large sedan (https://www.eng-tips.com/viewthread.cfm?qid=21552), seen in search results only",
    true,
  ),
};
