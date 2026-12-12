# Offsetting the end of a recessed slit

Angus Johnson, Clipper2, [clipper.offset.cpp](https://github.com/AngusJohnson/Clipper2/blob/4be4655694d7e15e76ac6bfe9024fa534eed3428/CPP/Clipper2Lib/src/clipper.offset.cpp), copyright 2010–2025, [Boost Software License 1.0](https://www.boost.org/LICENSE_1_0.txt). Algorithm reference only.

Clipper2 forms a [unit normal for each incident edge](https://github.com/AngusJohnson/Clipper2/blob/4be4655694d7e15e76ac6bfe9024fa534eed3428/CPP/Clipper2Lib/src/clipper.offset.cpp#L70-L78). Its [miter join](https://github.com/AngusJohnson/Clipper2/blob/4be4655694d7e15e76ac6bfe9024fa534eed3428/CPP/Clipper2Lib/src/clipper.offset.cpp#L258-L271) follows their sum. For a convex tip this is the direction of the bisector pointing out from the two incident edges.

## Use in a port collar

The two sides of a slit share one column at either end. Analytic tangents there turn through nearly half a circle between the two adjacent samples. When the slit also bends along its length, the analytic normal can lie outside the narrow wedge covered by the two incident triangles. The first triangles then cross the opposite side of the collar.

The engine measures the adjacent unit rays in the plane perpendicular to the crease. Their exterior bisector sets the direction of the discrete strip. The point at the rim, its depth along the crease, and the outer host ring remain fixed. This retains the port's chord distances on the host. The intermediate skin lies on the recessed profile.

Let d be distance along the projected outer chord and L its length. Normalize the bisector to unit advance along this chord and subtract the chord's unit direction to get the transverse slope s. The unique cubic correction with that initial slope, zero endpoint displacements and zero terminal slope is s d (1 − d/L)². This interpolation is our adaptation. Clipper2 constructs planar offsets and does not define surface profiles. A convex host meeting the rim directly has no recessed profile to adjust.
