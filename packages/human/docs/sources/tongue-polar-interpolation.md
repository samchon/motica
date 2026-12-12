# Tongue binding at the root and tip

## Sources

SciPy 1.15.3, [FITPACK spgrid](https://github.com/scipy/scipy/blob/v1.15.3/scipy/interpolate/fitpack/spgrid.f#L3-L33), [BSD 3-Clause](https://github.com/scipy/scipy/blob/v1.15.3/LICENSE.txt). Conditions 1 and 3 give each pole one value independent of longitude. Condition 5 gives the angular coordinate a periodic seam. The same boundary conditions apply to a closed tongue with one point at each end. The tongue uses the given marginal means and does not fit FITPACK's spherical spline.

GLM 1.0.1, [detail::fade](https://github.com/g-truc/glm/blob/1.0.1/glm/detail/_noise.hpp#L56-L71), [MIT option](https://github.com/g-truc/glm/blob/1.0.1/copying.txt). The quintic Hermite interpolant from zero to one has zero first and second derivatives at both ends. Human already provides this polynomial in `smoothstep5`.

## Application

### Chain and surface landmarks

The central chain has four rotational pivots. Its sagittal lever arms scale with tongue length, like the slides. The other helpers track the surface sections. Treating a pivot as a fraction of the local floor-to-dorsum height changes the lever arm when tissue thickens. On the first specimen the blade then sat 7.48 mm too high relative to the root after scaling the measured rest offsets. The protrusion control moved the tip helper about 6 mm too far from its scaled reference displacement.

Derived. Express each central pivot by the horizontal distance back from the tip and the rise above it, both divided by the anatomical length. These are bilateral measurements of a single local reference subject. Apply the recipient's length to both coordinates, with the height constrained to the recipient section. Section helpers retain the vertical and lateral shares of their own sections. The rest frame stays attached to the recipient, independently of the retargeted rotations. Compare [Three.js r180, `SkeletonUtils.retarget`](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/utils/SkeletonUtils.js#L35-L178), [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE), which preserves target bone positions during retargeting. A parent's rotation acts on the entire local offset to its child. Thus two equal-length chains with the same tip and head turn have the same excursion if both fit inside their sections.

### Contact fitting

Each sign of a control can drive different joints. A central difference through zero averages two different motions. At a bound, compare the inward derivative with the residual to decide whether that coordinate can descend. See [SciPy 1.15.3, dogbox](https://github.com/scipy/scipy/blob/v1.15.3/scipy/optimize/_lsq/dogbox.py) and [bounded differences](https://github.com/scipy/scipy/blob/v1.15.3/scipy/optimize/_numdiff.py), BSD 3-Clause as above.

Derived. Split the two or four signed controls at zero into unit boxes. Within each box measure derivatives on that side only, hold outward descent directions fixed and solve the remaining damped normal equations. Compare the resulting landmark error plus control effort across all boxes. The origin and each initial one-sided derivative are shared across boxes.

### Skin weights

SciPy 1.15.3, [NI_ZoomShift](https://github.com/scipy/scipy/blob/v1.15.3/scipy/ndimage/src/ni_interpolation.c#L725-L801), BSD 3-Clause as above, tabulates interpolation weights per axis before visiting the points using each coordinate. Each parallel tongue section has one longitudinal coordinate, so its section geometry, envelope and axial scores are shared across the ring. The scores at a landmark outside the sampled rings are evaluated at its own coordinate.

Each section's angular bins describe variation around its station mean. The section collapses to one point at the tip and another at the root. Distinct angular limits at either pole pull nearly coincident points apart when helpers move.

Derived. Interpolate the station mean linearly and multiply by one plus the angular deviation from that mean. The two adjacent phase bins carry deviations of their phase means divided by the joint's overall mean, less one. Interpolate these deviations periodically with the quintic. Reflection reverses the bins around the vertical axis. A symmetric turn then gives the same tangent on either side of the dorsum through the [four-slot projection](sparsemax.md).

ESTIMATE. Use the station mean alone at each pole because the measurements supply no direction there. Increase the angular contribution from zero to one with the quintic over the distance to the nearest interior bin centre. The donor's station axis can extend past the recipient's root, so only centres strictly inside the tongue bound these intervals. The product of marginal means approximates the unknown joint distribution.

## Posed surface

The polar limit makes each pole continuous. Between the poles, the four retained influences can still change sharply across a triangle. Under isolated articulation the resulting surface crossed itself even with a smooth angular interpolant.

Apply the [screened surface reconstruction](posed-surface-strain.md) to the helper motion before fitting the consonants. This uses the same edge differences as the local frames in libigl's ARAP solve, with the frames supplied by the skinning maps. The rigid jaw sample has zero differential residual. Subtracting the reconstructed articulated sample from the desired contact surface leaves the speech target to encode only the remaining correction.

ESTIMATE. Use half the rest distance from the tongue floor to its dorsum as the screening length. All helpers and the jaw act on the same muscular volume. Use the shared geometric stretch target of two. Neither value is a measured material property of the tongue. Check crossings on the resulting triangles independently of stretch.
