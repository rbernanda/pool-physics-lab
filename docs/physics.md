# Physics note · planar-1

All distances are estimates. The engine is a planar rigid-sphere teaching model. No measurements from a particular table were fitted.

## Coordinates and launch

The near-left corner is the origin. Right, away from the shooter and up are positive x, y and z. The playing area is 1.27 × 2.54 m. The renderer flips y. Each sphere has radius R = 0.028575 m, mass m = 0.17 kg and inertia I = 2mR²/5. These dimensions and mass are consistent with the [WPA equipment specifications](https://www.wpapool.com/wp-content/uploads/2024/01/RECOMMENDED-EQUIPMENT-SPECIFICATIONS.pdf).

Let P(x,y) = (−y,x). Aim θ is clockwise from +y. A level cue supplies selected center speed V along d = (sin θ, cos θ). Front-view tip coordinates (h,k) are in radii, positive right and above center. Clamp their norm to 0.5. The impulse through this offset gives

- v = Vd
- (ωx,ωy) = 5Vk P(d)/(2R)
- ωz = 5Vh/(2R)

A right hit thus has positive ωz (counterclockwise viewed from above). This simplified launch uses the commanded post-impact speed. It omits cue deflection, tip compliance, miscues, swerve, massé and jumps.

## Cloth and contacts

The slip at the bottom of a sphere is u = v + R P(ωx,ωy). Sliding decelerates the center opposite u at μs g. A velocity change Δv adds −5 P(Δv)/(2R) to horizontal rotation. Slip vanishes after 2|u|/(7μs g). The remaining fraction of a step rolls with ωxy = P(v)/R and speed loss μr g per second. Vertical-axis spin loses a constant magnitude per second down to zero. A ball with zero center speed still evolves under residual draw or follow.

All impulses below are divided by mass. The tangential impulse is the one that would cancel contact slip, clipped to the Coulomb bound ±μ jn. Only closing contacts receive an impulse.

- **Rail.** Let n be the inward normal and t = P(n). With incoming normal component vn, jn = −(1+e)vn. Tangential slip is v·t − Rωz. Set jt to the clipped negative slip divided by 3.5. Add jn n + jt t to velocity and −5jt/(2R) to ωz. Surviving horizontal spin can curve the rebound under cloth friction.
- **Two balls.** Let n point from cue A to object B, t = P(n), and q = vA − vB. Then jn = (1+e)(q·n)/2. Slip is q·t + R(ωAz+ωBz). Divide its negative by 7 and clip to obtain jt. Add −jn n + jt t to A and subtract it from B. Both vertical spins gain 5jt/(2R). Horizontal rotations survive. This produces cut- and spin-induced throw, with no vertical contact impulse.
- **Reference.** Inside means sidespin toward the cut. Outside means away. Running and reverse are local. With the chosen tangent, (v·t)ωz positive is running, negative is reverse. Use neutral below 0.01 m/s for either tangential speed or rim spin speed. Rebound angle is atan2(|v′·t|,v′·n). Compare equal entries with and without spin. A friction cap can saturate, so labels alone do not quantify the difference.

## Solver and calibration

The named defaults live in `src/physics/model.ts`. Values for ball restitution, ball friction, rail restitution and cloth coefficients are within [Dr. Dave's typical ranges](https://drdavepoolinfo.com/faq/physics/physical-properties/).

| Parameter | Value | Interpretation |
| --- | ---: | --- |
| Gravity | 9.81 m/s² | Constant |
| Sliding / rolling | 0.20 / 0.014 | Effective dimensionless cloth coefficients. Free sliding range 0.10–0.35 allows exploratory values |
| Vertical spin loss | 7 rad/s² | Teaching assumption, independent of cloth speed |
| Ball restitution / grip | 0.95 / 0.05 | Free shots |
| Rail restitution / grip | 0.82 / 0.18 | Constant effective restitution and chosen grip |
| Corner / side | 0.072 / 0.057 m | Capture distance along rail from nearest corner or side center |
| Step / sample | 1/480 s / ≥1/90 s | Maximum drift and target spacing for ordinary animation samples |
| Time bound | 36 s | Includes pure residual spin |

Each drift uses exact constant-velocity ray intersections with the center planes at R and the relative two-sphere quadratic at 2R. Resolve the earliest hit, apply cloth to the elapsed interval, then handle capture before a solid cushion impulse. At equal times the fixed iteration order chooses the first contact and rechecks the others. Snapshots at both sides of every event preserve discontinuities. The common numerical threshold is 10⁻⁹ in solver units. More than eight successive negligible steps or reaching the time bound flags an unresolved result. Total kinetic energy is m|v|²/2 + I|ω|²/2. Tests allow 10⁻¹² J absolute roundoff per unpowered contact.

This drift/kick approximation has first-order position error under acceleration. Very slow grazes and simultaneous contacts can be sensitive to step size and contact order. Mouth tests use center coordinates at a rail plane. Detailed jaws, pocket shelves, rattles, cushion height, deformation, vertical forces and coupled cloth friction during the impact are omitted. The model uses instantaneous planar impulses. The more detailed numerical approaches in Mathavan et al. on [cushion impacts](https://doi.org/10.1243/09544062JMES1964) and [frictional collisions](https://doi.org/10.1007/s12283-014-0158-y) provide context for these simplifications. Their full differential equations and fitted parameters are outside this implementation. See also Dr. Dave on [throw](https://drdavepoolinfo.com/tutorial/throw/) and [rail effects](https://drdavepoolinfo.com/faq/bank-kick/effects/).

## What the exercises isolate

The original six (a,f) pairs in `src/domain/scenarios.ts` are unchanged. Cue start is (fW,L−0.857W). Contact center is (fW,L−fW/a). Place the object 2R along normalized (−a,1) from contact. Mirrors map x to W−x and swap spin. Second-rail and far-first shots start at that contact with 3.3 m/s along +y, zero horizontal rotation and ±55 rad/s side. The short approach is illustrative. Perfectly elastic, frictionless ball contact isolates the [90° stun rule](https://drdavepoolinfo.com/faq/stun/90-degree-rule/). Cloth and rail effects remain active. These speed and spin values were chosen by checking pot, rail order and separation between the two spin paths. All five prediction pairs, mirrors and both spin signs, plus the far-first example, are regression tested. Invalid solutions cannot be submitted.

The second-rail display holds the cue at its second distinct cushion contact after the ball hit and lets the object finish its pot. The solver checks the entire shot for scratches. Only cue cushion events count. The far coordinate is 4x/W diamonds. Signed error is coordinate minus guess. The application formats only at display time. The lossless first-pair oracle (1.241425, 2.092656) m and 2.49177 diamonds belongs exclusively to the geometry test.

Free play starts from the tip strike with ball friction enabled. For straight drills the initial low tip compensates for spin lost on approach and the small residual velocity from restitution. The stop preset approximately cancels that residual after contact. Changing cloth, speed or distance can break the stop. Free play simulates through rest, pocketing or the stated bound. A comparison changes only the horizontal tip coordinate. Its collision sequence can differ from the reference.

## Third-rail predictions

The third-rail layouts use the same position formulas, ideal stun collision, cloth model and cushion solver. Their five (a,f) pairs are (0.93, 0.629), (1, 0.610), (1.4, 0.829), (1.55, 0.846) and (1.7, 0.910). Speed at contact is 4.5 m/s with ±100 rad/s of vertical spin. The higher speed lets the cue reach the opposite long rail for both spins. The three steeper cuts expand coverage across the side pocket. These are separate teaching inputs, not a change in the underlying coefficients.

The route for a left cut is right → far → left. The mirrored order is left → far → right. Before shooting, only the first two legs after ball contact are visible. The sampled path preserves curvature from cloth friction after the first rebound. The third leg stays hidden until playback. The default inspector selects the far rail, where the rebound angle is atan2(|v′x|, |v′y|). Spin is classified from the local entry state at that rail.

For the third distinct cue cushion after object contact, use d = 8(L − y)/L. The same 0.3175 m spacing applies on both long rails. Positive d minus guess points toward the player. A horizontal mirror with reversed sidespin preserves d. Tests check all 20 variants, including the target pot, absence of scratches, order, final rest and symmetry. A missing third contact or unexpected rail order never earns a score.

## Position play

The optional position exercise reads the final frame of a completed free shot. With cue center p, target center c and radius r in meters, the distance is ‖p − c‖. A valid pot without a scratch succeeds when this distance is at most r, allowing machine roundoff at the boundary. Distance in diamonds is 4‖p − c‖/W. A target is a visual guide with no collision response. The circle stays inside the cue-center rail planes, including when enlarged.

The fixed centers in `src/domain/zone.ts` were chosen to be reachable with the current presets. The test cases in `tests/domain/zone.test.ts` vary only speed to establish a successful shot for each target. This verifies playability within the model. Physical accuracy still requires independent measurements on a real table.

## Debug frames and CSV

Debug and CSV reuse the full saved trajectory of the current shot. The dotted comparison paths and player guesses belong to the lesson and are excluded. Normal replay interpolates positions. Debug playback shows the latest recorded frame at or before the playhead. Pausing and stepping select a saved index, so both sides of an instantaneous impulse remain accessible. Ordinary samples are spaced by at least the target sample period under the bounded-step algorithm. Events and the terminal state add extra frames, sometimes at identical times. Stepping visits these saved frames. Intermediate integration steps between samples are omitted.

- **Order.** Each zero-based `frame_index` has two rows, `cue` then `object`. Keep the original order when timestamps tie. Each contact has a one-based `event_order`, an `event_kind`, and a `before` and `after` frame. Both frames include both balls. `event_ball` identifies the participant or `both`. `rail` names the cushion or pocket plane.
- **Time.** Free `strike` is the immediate post-strike state at zero. Guided `illustration` is a synthetic approach marker with no solver time. Its displayed spin and velocity illustrate the intended entry. `prescribed` is the actual initial state at stun contact. For guided rows, subtract the illustrative lead from `playback_time_s` to get `solver_time_s`. Playback rate changes neither clock value in the file. Use solver time for physical comparisons.
- **Motion.** Positions are ball centers in meters. Velocity components and scalar speed are in m/s. Angular velocities are in rad/s and signed RPM, with RPM = 60ω/(2π). X, Y and Z use fixed world axes even as the ball changes direction. `gone=1` retains the last pocket-plane center and zeroed motion. Subsequent rows for that ball are no longer on-table observations.
- **Angles.** For a moving participant, `angle_deg` is atan2(|v·P(n)|, |v·n|) in degrees, from 0° along the normal line to 90° tangent. This is the angle of each ball's own velocity. The normal points from cue to object for a ball collision and inward from a cushion or pocket mouth. A pocket has an entry angle only. A stationary or uninvolved ball has no contact angle.
- **Reproduction.** Every row includes the model version, mode, initial centers, inputs and effective coefficients. Aim uses radians, tip offsets use radii and zone dimensions use meters. For guided shots the initial centers and speed describe the prescribed state. No tip or aim is inferred. The last phase and `status` distinguish `rest`, `timeout` and `interrupted`. Only rest supports a final-position comparison.
- **Format.** UTF-8, comma-separated, decimal point and round-trippable numeric values. Blank fields mean unavailable or inapplicable. Library names and personal progress are excluded. Numeric precision preserves the simulation for comparison. It does not quantify physical measurement accuracy.

## First contact geometry

The optional free-practice overlay uses the first ball event in the solver's ordered event list. Enabling it computes the free trajectory for the current inputs. Editing a physical input refreshes that result. Moving a target leaves the trajectory unchanged. The next strike reuses the same result. Before the shot the table shows only the approach up to that contact and geometric reference lines. Later paths come from the ordinary playback.

The ghost is the incoming cue center A. The 1 ball center B is approximately 2R away. With n = (B − A)/‖B − A‖ and t = P(n), the unsigned cut angle in degrees is atan2(|v·t|, v·n) × 180/π. The longer end of the cyan reference points along the incoming tangent component. On a head-on hit |v·t| ≤ 10⁻⁹‖v‖, so the overlay draws the tangent symmetrically. A grazing hit uses the same contact calculation. If a cushion comes first, all quantities use the state after that rebound. There is no imaginary extension through a missed ball or pocket.

With an ideal elastic, frictionless collision against a stationary object ball, the cue retains only its tangential velocity. Free practice includes restitution, spin transfer and friction. Its exit direction can differ from the tangent. The component ωxy·P(v/‖v‖) describes forward rotation at contact. Magnitudes below 0.05 rad/s are labeled stun. Residual draw or follow can change the path through cloth friction. A stop shot may retain a little draw to offset residual forward speed. The label describes rotation on entry. Final position also depends on the subsequent motion.

The signed throw angle uses the 1 ball's velocity change Δv and equals atan2(Δv·t, Δv·n) × 180/π. Positive is left of the line of centers viewed along n. The guide reports throw after playback when the magnitude rounds to at least 0.01°. Mirroring horizontal positions, aim and sidespin reverses signed throw and preserves the cut magnitude. These tests check internal consistency. Real-table accuracy still needs measurements.

## Real-table comparisons

Use the [field guide](guides/validation.md) to collect observations. The six protocols exercise the existing `planar-1` solver. All automated test measurements are synthetic. No real-table data or coefficient fit ships with the app.

- Match a contact by its one-based order across both balls, kind, participating ball and rail where applicable. Unrecorded orders are unknown. Once an observed key disagrees or its model event is missing, later contacts have no numeric errors. Compare final outcomes independently only when the solver reaches rest. Pocketed vs on-table is categorical.
- Simulated centers, entry speed, incidence and vertical spin come from the exact pre-impact state. For a ball collision, use the cue center and velocity. For a cushion, measure the outgoing angle from the post-impact velocity. Angles to the normal use atan2(|v·t|, |v·n|) in degrees and are undefined at zero speed. Throw uses the signed impulse angle above.
- For a measured center m and predicted center p in meters, Δ = 100(m − p) in cm. The distance d = ‖Δ‖ is within the estimated radius u when d ≤ u, allowing floating-point roundoff. Report mean(d), √mean(d²) and mean(Δ) per axis. For a scalar, report mean(measured − predicted) and mean(|measured − predicted|). Compute before rounding. Each quantity has its own paired sample count.
- The selected marker defines the summary across identical protocol, starting positions, aim, speed, speed measurement method, tip, sliding friction, equipment, cloth, dataset and model version. Each trial contributes at most once. The position radius may vary by trial. It is a measurement bound, without any statistical confidence level or allowance for strike variation.
- A new engine version must have a new model identifier. Historical observations stay exportable. The app skips replay for other model versions to keep their predictions and errors unknown.

## Video measurements

The [video lab](guides/video.md) runs the existing `planar-1` practice simulation once per review. The plots and distance export use that result. No coefficients are fitted. In the bundled example the model also generated the video, so agreement only checks the measurement workflow.

- **Geometry.** A homography maps the normalized image (origin at top left, y down) to the 1.27 × 2.54 m cloth plane. Use the intersections of the extended cushion lines, starting near left and moving through near right, far right and far left. Reversed, crossed, concave and nearly degenerate selections are rejected. Correct ordering and a stationary camera are still assumptions. Check known distances at several locations. Lens distortion, camera motion and projecting a ball center 28.575 mm above the cloth onto that plane can bias positions.
- **Timing.** For frame index `i` and strike index `i0`, elapsed time is `(i − i0) / fps`. Nominal frame zero starts at clip time zero. The browser seeks 0.2 frame into each interval to tolerate timestamp rounding. Fractional presets use the corresponding 1000/1001 rates. A paused frame is an estimate for constant-rate video. Variable timestamps, dropped frames, slow-motion encoding and a misidentified strike can shift the comparison. At 2 m/s, a one-frame shift at 30 fps means roughly 6.7 cm of travel.
- **Pairing.** Sample the cue center at elapsed time using the playback interpolation and the post-contact state at a tie. A resting center remains available. A pocketed center and times past an unfinished simulation have no model pair. For a drawing, project the observation onto each finite segment, clamp the segment parameter to [0, 1] and select the nearest point. Timing and order along the drawing are unknown. Occluded or missing centers break the trace. A camera cut excludes every subsequent pair including the cut itself.
- **Error.** Each signed component in cm is `100 × (observed − comparison)`, with both positions in meters. The Euclidean distance in cm contributes to mean distance and RMSE over that comparison's paired frames. A distance on or inside the selected marking radius counts as in bounds. This radius excludes timing, calibration and launch uncertainty. Frames from one shot are correlated and should count as a single trial for independent validation.

## Launch speed from video

[Launch speed](guides/speed.md) is optional. For the marked strike and end centers in meters, take their straight-line distance `d` and the difference `k` in frame indices. At constant frame rate `f`, duration `T = k/f` and observed average speed `d/T` assume a straight path without reversal. Require at least two frame intervals so that even the shortest timing bound stays positive. The 0.25 s maximum is a review heuristic to limit the unobserved path and the influence of model assumptions.

For a marking radius `r` in meters, display two separate sensitivity ranges for the **average**, in m/s.

- Holding timing fixed gives `[max(0, d − 2r)/T, (d + 2r)/T]`. Each endpoint may move by one radius.
- Holding distance fixed gives `[df/(k + 1), df/(k − 1)]`. Half a frame at each endpoint can shift the elapsed time by one frame.

Neither range covers both errors together, a systematic clock offset, camera geometry or uncertainty in the cloth and tip settings. They are not confidence intervals for the launch. When the endpoint regions overlap or touch, withhold the launch estimate.

**Conditional estimate.** Method `cloth-1` inverts the distance traveled under the `planar-1` launch and cloth laws. Before contact those laws are rotationally symmetric. Advance along +y with the selected tip and sliding coefficient, drifting at the current speed before each cloth impulse at 1/480 s and truncating the last step at T. For constant acceleration a and an integer number of steps of size h = 1/480 s, the discrete average is `v₀ + a(T − h)/2`. Sliding, rolling resistance and the transition between them use the shared engine code. Strong topspin can accelerate the center, so the launch may be lower than the average. At fixed tip the initial slip scales with launch speed and traveled distance increases with speed over the allowed interval. Use 44 bisections on [0.2, 5] m/s. An out-of-range observation keeps its measured average and receives no fitted input. Solver precision does not imply measurement precision.

**Contact and direction checks.** Reject flagged gaps and any known first contact through the end frame. Check the observed chord and segments between intermediate marks against the object center at 2R and the rail boundaries at R, adding one marking radius. Also check the configured forward path over distance d against the same geometry without the marking margin. Require the observed start to match the setup and the endpoint displacement to match the forward ray within 2r. Lateral spread and backwards travel must each stay within 2r. These checks can reject a legitimate close pass. They can miss contacts between observations, extra balls and unmarked gaps. Inspect the whole interval before applying.

**Independence.** The model summary excludes the fitted interval including both endpoints. The frame log keeps all available residuals and the drawing retains all its eligible pairs because it was locked first. Journal rest marks must follow the fit, and a supplied first contact must be no later than the first rest mark. Separate manual and fitted inputs in repeated-trial statistics. A holdout with estimated launch still depends on the assumed cloth and tip. Prefer independently measured speed to test those assumptions.

## Rail angles from video

The [rail workflow](guides/rail.md) measures one rebound per clip. Choose the nearest contact frame H, with two cue centers A, B before and C, D after it in strict time order. Each must be within 0.35 s of H. This bound limits extrapolation and path curvature. It is a review heuristic. Contact location and velocity need not be visible on a single frame.

**Geometry.** Let n be the inward rail normal. The tangent t points along +y for the long rails and +x for the short rails. For displacements `v = B − A` and `D − C` in calibrated meters, use `atan2(|v·t|, |v·n|)` in degrees. The normal component must be negative on entry and positive on exit. If either center may be misplaced by a radius r, the displacement can move by up to 2r. Tangents to that error disk give a half-angle `asin(2r/‖v‖)`. Fold the range at 0° and limit it to 90°. Reject lengths or normal components of magnitude at most 2r. A tangential component of magnitude at most 2r leaves the direction along the rail unresolved. The diagram orients the cushion horizontally with increasing tangent coordinate to the right.

**Review.** Intersect each chord with the center contact plane one ball radius inside the rail. Screen both intersections for a pocket opening with one marking radius of margin. Reject gaps or another reported contact in A through D, cuts before D, direction reversals, incompatible extrapolated contacts and possible other rail hits. Before any reported ball collision, screen both extended segments against the stationary object at distance 2R plus the marking radius. After such a collision the object's motion is unknown. The player must check the entire clip for unmarked collisions, hidden movement or an incorrectly chosen contact frame.

To check consistency at H, continue each chord from its nearer endpoint by time u, with chord duration T. The allowance includes the endpoint marking errors amplified by extrapolation, half a frame of timing at the measured speed, and an acceleration allowance `a·q·(q+T)/2` where `q = u + 0.5/fps` and `a = 0.35g` uses the largest supported sliding coefficient. For an intermediate mark at time s the acceleration term is `a·|(s−s₁)(s−s₂)|/2` relative to the two chord times. These checks assume smooth cloth motion except at the chosen rail. A short baseline, parallax, hidden spin or wrong FPS can still give misleading results. The angle ranges display only position sensitivity.

**Comparison.** Use the full sequence of cue ball collisions through H, including earlier ball hits and rails. Ignore events involving only the 1 ball. A missing event or a mismatch ends pairing at that point. For a match at solver time τ, sample each model center at `τ + (frame − H)/fps` with the same interpolator as video playback. Withhold paired angles and differences if another cue contact occurs in the model window, motion is unavailable, the approach or departure reverses, or a resolved tangent direction disagrees. The signed error is observed minus simulated chord angle. The instantaneous model angles and spin effect come separately from the contact snapshots. The clip supplies no direct spin reading.

**Contact timing sensitivity (±½ frame).** For a matched nominal rebound (`δ = 0`), also sample the same solver trajectory at `τ + (frame − H − δ)/fps` for `δ = −0.5` and `+0.5` frames while keeping the four observed centers, setup, rail and contact order fixed. Each shifted window applies the same contact, availability and direction checks independently and leaves unavailable angles blank. The nominal `δ = 0` comparison remains the reported result; shifted rows never rescue an unmatched contact, select the smallest residual or count as extra trials.

**Example.** In the [encoded rail sample](../e2e/fixtures/README.md#right-cushion-with-left-sidespin), contact occurs about 0.45 frame after H. Cloth friction turns the path after a 36.08° instantaneous rebound. The exact projected centers at F38 and F43 give 56.11°, while offsets of two and seven frames from the exact model event give 58.02°. Shifting the assumed contact time by `+0.5` frame moves the sampled rebound near 55.9°, bracketing the observed angle, whereas `−0.5` frame widens it near 60.0°. Testing real cushions requires independent footage.

## Video-assisted validation

The [journal workflow](guides/video-validation.md) uses a player's confirmation of rest. For the final three visible cue centers `p1, p2, p3` at increasing indices `f1, f2, f3`, require both of the following.

- `(f3 − f1) / fps ≥ 0.20 s`. All three marks follow the strike and precede the first camera cut. A missing or occluded mark resets the count. A cut ends the usable view.
- `100 × max(distance(pi, pj)) ≤ uncertainty_cm` over all three pairs, with coordinates in meters. Compare before rounding and include the boundary.

The duration is a review heuristic. It gives six frame intervals at 30 fps. Slow drift, a brief pause before draw takes effect or a later collision may pass both checks. Inspect the whole finish and keep the uncertainty estimate independent of the result. Three nearby points do not establish zero velocity or reduce systematic measurement error.

The journal uses `p3` as the observed cue ball finish. It leaves instantaneous contacts and the object outcome unmeasured. An optional locked rail reading uses four earlier centers after any speed fit. The journal stores those centers, frame numbers and observed cue contact order and rebuilds the angles on load. They remain separate from manually measured instantaneous contact statistics. It compares that finish with the solver's resting center even if time alignment differs. A predicted scratch produces a categorical mismatch and an unfinished model leaves the finish unpaired. Frame-by-frame distance to the model remains a separate video metric. A journal series counts one observation per strike. An exact preset match selects that protocol, otherwise the setup is custom.

Select the dataset before marking. An independent check requires fresh recordings that have never been used to tune or preview model errors. Local duplicate detection cannot identify a strike across different edits or devices. Neither workflow changes the solver or estimates new coefficients.

## Squirt and swerve lab

`deflection-1` in `src/physics/deflection.ts` follows one cue ball on uninterrupted cloth. The origin is its starting center. Aim is +y, right is +x. The main practice table, scored drills and validation journal continue to use `planar-1`.

**Squirt** is the change in heading at launch. Let h be the signed horizontal contact offset in ball radii (±0.5 maximum), positive on the right. The contact offset is b = hR. The shaft's [natural pivot length](https://drdavepoolinfo.com/faq/cue/natural-pivot-length/) p is the tip-to-pivot distance at which a cue pivot cancels squirt with a level cue. Assume a fixed p of 0.20–0.60 m and a dime-profile tip with curvature radius r = 0.0089535 m. Inverting [Alciatore, TP B.1, equation 2](https://drdavepoolinfo.com/technical_proofs/new/TP_B-1.pdf) gives the signed launch angle θ = −asin(h(R + r)/(p + R)). A right hit launches left. The published examples use pivots derived from measured angles. Reproducing those angles checks the geometry and units.

**Swerve** develops as cloth friction acts on a tilted spin axis. The lab holds the squirt estimate fixed as cue elevation α varies from 0° to 12°. Convert angles to radians for calculation. With horizontal launch speed V (0.5–4 m/s), set q = tan θ, F = V cos θ and c = √(1 − h²). For zero vertical tip adjustment relative to the cue, use the contact vector R(h, −c cos α, c sin α) and impulse mF(q, 1, −tan α). Their cross product divided by inertia gives ωz = 5F(h + cq cos α)/(2R), ωy = ωz tan α and ωx = 0 in rad/s.

Vertical motion is constrained. The model omits [immediate swerve from impact friction](https://drdavepoolinfo.com/faq/squirt/cue-elevation/), jumps, shaft flex and miscues. The shared cloth law gives constant acceleration during sliding for 2‖u‖/(7μs g) seconds. [Rolling follows a straight path](https://drdavepoolinfo.com/faq/sidespin/aim/effects/#list). Integrate each phase with its average velocity. At forward distance d, the launch ray contributes dq meters and swerve contributes x(d) − dq. This difference can keep growing after curvature ends. Distances beyond rest have no result.

**Experimental check.** Use a repeatable stroke rig and calibrated overhead video. Estimate p from short, fast level shots. Fix the shaft, cloth and contact offset. Repeat mirrored strikes at several elevations and measured launch speeds, varying one control at a time. Compare initial headings and center offsets at common forward distances. Report repeatability and camera uncertainty. [Published robot tests](https://drdavepoolinfo.com/faq/squirt/published-data/#platinum) report effective pivots specific to their conditions. Independent measurements are still needed for this model.

## Multi-ball kernel (`planar-2`) and table presets

`planar-2` in `src/physics/multi-simulate.ts` extends the planar solver to an arbitrary ordered set of balls (`MultiBall[]`) and configurable table dimensions (`tableWidth`, `tableLength` on `Model`), while keeping `planar-1` (`src/physics/simulate.ts`) frozen for existing two-ball drills, validation journals, and `#shot=1` links.

- **Shared laws.** Single-ball cloth evolution, cushion rebound, and two-ball frictional throw call the same `cloth`, `hitRail`, and `hitBall` functions in `src/physics/forces.ts`. On a two-ball 9-foot layout (`['cue', 'object']` with `defaults`), `planar-2` scans rails and the pair in the same order and reproduces `planar-1` events and trajectories.
- **Pairwise contacts and clusters.** Each substep checks every active ball against all four cushion planes and every active pair `(i, j)` (`i < j`) with the same exact quadratic intersection at separation `2R`. For layouts with three or more balls, the zero-dt stall limit scales to `max(stallLimit, 8 * balls.length)` when not explicitly overridden so frozen chains and tight clusters resolve cleanly without false interruption, while pathological overlap still terminates with `status = 'interrupted'`.
- **Pocket capture.** Pocket capture uses `tableWidth`, `tableLength`, `cornerMouth`, and `sideMouth`. Once captured, a ball is marked `gone` with zeroed velocity and spin and no longer collides with rails or other balls.
- **Table presets.** `src/physics/presets.ts` provides four standard 1:2 playing-surface teaching presets with uniform pocket mouth capture widths (`cornerMouth = 0.072 m`, `sideMouth = 0.057 m`). These are non-fitted teaching presets within published typical ranges, not calibrated measurements of specific tables.

| Preset | Playing surface | Dimensions (m) | Slide / roll | Rail bounce / grip |
| --- | --- | --- | ---: | ---: |
| `9ft-tournament` | 9 ft (50" × 100") | 1.2700 × 2.5400 | 0.16 / 0.011 | 0.84 / 0.16 |
| `9ft-club` | 9 ft (50" × 100") | 1.2700 × 2.5400 | 0.20 / 0.014 | 0.82 / 0.18 |
| `8ft-club` | 8 ft (44" × 88") | 1.1176 × 2.2352 | 0.20 / 0.014 | 0.82 / 0.18 |
| `7ft-bar` | 7 ft (39" × 78") | 0.9906 × 1.9812 | 0.25 / 0.018 | 0.78 / 0.20 |

- **Multi-shot state and shape evaluation.** `src/domain/multi-shot.ts` chains consecutive shots from the surviving balls' resting centers (`nextSetup`), stopping on scratch or non-rest status. `src/domain/shape.ts` evaluates next-ball position relative to a target ball and pocket using the ghost center `G = target - 2R * unit(pocket - target)`, signed cut angle and side of the shot line (`left`, `right`, or `straight`), swept `2R` blocker clearance along both `cue -> G` and `target -> pocket`, optional cue-to-target distance bounds, and minimum cushion clearance. Real-table setup helpers in `src/domain/multi-setup.ts` map `0.25 R` to 1 pool-hall tip (`0.5 R` = 2 tips max) and map launch speed into four qualitative speed bands (`soft`, `pocket`, `medium`, `firm`).
