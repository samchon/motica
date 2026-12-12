# src/capture/humanCaptureSphereDistance.ts#humanCaptureSphereDistance

## @evidence contracts/development/common.md#meaningful-documentation

The radius and distance use metres. The result assumes the square Human camera with a 35 degree field of view, aimed at the sphere centre.

## @evidence contracts/development/implementation.md#principled-implementation

The established body framing distance is 1.8 times the box diagonal. Expressed in radii, this gives 3.6 times the radius. The half angle to the sphere tangent is about 16.13 degrees, inside the 17.5 degree camera half field. The body and contact tests project articulated landmarks in the resulting views. Skin outside the landmark bounds still needs visual inspection.

## @evidence contracts/development/implementation.md#efficient-algorithms

The caller computes the radius from the box or articulated envelope. One multiplication converts the radius to a distance shared across directions.
