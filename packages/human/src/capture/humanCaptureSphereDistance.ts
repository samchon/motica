/**
 * Frame a sphere in the square Human camera with a 35 degree field of view.
 *
 * At 3.6 radii, the sphere subtends asin(1/3.6) or about 16.13 degrees
 * on either side of the centre, inside the 17.5 degree half field.
 *
 * @param radius Radius of the subject or landmark bounds in metres.
 * @returns Camera distance from the sphere centre in metres.
 */
export function humanCaptureSphereDistance(radius: number): number {
  return 3.6 * radius;
}
