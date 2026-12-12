import { COPLANAR_DISTANCE } from "./COPLANAR_DISTANCE";

/**
 * Largest axis gap admitted by the coplanar predicate.
 *
 * The dropped axis has the largest unit normal component, at least 1/sqrt(3).
 * Projected overlap therefore allows at most sqrt(3) times the plane distance
 * along that axis and requires overlap along the other two.
 */
export const COPLANAR_AXIS_GAP: number = Math.sqrt(3) * COPLANAR_DISTANCE;
