// A path remains a list of samples, so old projects and the player use the
// same coordinates. Editing handles refer to samples, never to screen pixels.
let routeIndex = 1;
function pathTrack(o) {
  return tracks(o).find((t) => t.name === "Path");
}
function routeStops(o) {
  const last = o.path.length - 1,
    saved = pathTrack(o)?.stops;
  if (
    Array.isArray(saved) &&
    saved.length >= 2 &&
    saved.length <= 33 &&
    saved[0] === 0 &&
    saved.at(-1) === last &&
    saved.every((n, i) => Number.isInteger(n) && (!i || n > saved[i - 1]))
  )
    return saved.slice();
  const count = Math.min(6, last);
  return Array.from({ length: count + 1 }, (_, i) =>
    Math.round((i * last) / count),
  );
}
function routePanel(o) {
  const stops = routeStops(o),
    end = stops.length - 1;
  routeIndex = clamp(routeIndex, 1, end);
  return (
    '<div class="routeTools"><div class="spread"><h3>Edit path</h3>' +
    btn("editRoute", "Check", "Done", "primary") +
    '</div><p>Drag a point or nudge it with the arrow keys. The green ring marks the start.</p><div class="spread">' +
    btn(
      "route:prev",
      "ChevronLeft",
      "",
      "outline",
      "Previous point",
      routeIndex === 1,
    ) +
    "<strong>Point " +
    routeIndex +
    " of " +
    end +
    (routeIndex === end ? " · End" : "") +
    "</strong>" +
    btn(
      "route:next",
      "ChevronRight",
      "",
      "outline",
      "Next point",
      routeIndex === end,
    ) +
    '</div><div class="routePair">' +
    btn(
      "route:add",
      "Plus",
      "Add point",
      "outline",
      "Insert before this point",
      end >= 32,
    ) +
    btn(
      "route:remove",
      "Trash2",
      "Remove",
      "outline",
      "Remove this point",
      end === 1,
    ) +
    '</div><div class="routePair">' +
    btn("route:smooth", null, "Smooth curve", "outline") +
    btn("route:straight", null, "Straight lines", "outline") +
    "</div><small>Curve and line tools reshape the path through all the points.</small></div>"
  );
}
// Rebuild only on explicit reshape. Catmull–Rom passes through each handle.
// Sample curved segments at equal distance for steady playback.
function shapeRoute(o, stops, style) {
  const nodes = stops.map((i) => o.path[i]),
    samples = [nodes[0]],
    indices = [0];
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 2] || nodes[0],
      b = nodes[i - 1],
      c = nodes[i],
      d = nodes[i + 1] || c;
    const steps = style === "smooth" ? 40 : 1,
      curve = [b],
      dist = [0];
    for (let j = 1; j <= steps; j++) {
      const t = j / steps;
      const p =
        j === steps
          ? c
          : b.map(
              (v, k) =>
                v +
                0.5 *
                  t *
                  (c[k] -
                    a[k] +
                    t *
                      (2 * a[k] -
                        5 * v +
                        4 * c[k] -
                        d[k] +
                        t * (3 * (v - c[k]) + d[k] - a[k]))),
            );
      curve.push(p);
      dist.push(
        dist.at(-1) +
          Math.hypot(p[0] - curve[j - 1][0], p[1] - curve[j - 1][1]),
      );
    }
    const n = clamp(Math.ceil(dist.at(-1) / 4), 1, 160);
    for (let j = 1, k = 1; j < n; j++) {
      const u = (dist.at(-1) * j) / n;
      while (k < steps && dist[k] < u) k++;
      const ratio = (u - dist[k - 1]) / (dist[k] - dist[k - 1] || 1);
      samples.push(curve[k - 1].map((v, m) => v + ratio * (curve[k][m] - v)));
    }
    samples.push(c);
    indices.push(samples.length - 1);
  }
  o.path = samples;
  Object.assign(pathTrack(o), { stops: indices, style });
}
function editRoute(o, action) {
  if (!editingPath || !o?.path?.length) return;
  const stops = routeStops(o),
    at = routeIndex;
  if (action === "prev" || action === "next") {
    routeIndex += action === "prev" ? -1 : 1;
    render();
    return;
  }
  if (
    (action === "add" && stops.length >= 33) ||
    (action === "remove" && stops.length <= 2)
  )
    return;
  commit(() => {
    writeTracks(o, tracks(o));
    const track = pathTrack(o);
    if (action === "add") {
      const start = stops[at - 1],
        end = stops[at];
      if (end === start + 1) {
        o.path.splice(
          end,
          0,
          o.path[start].map((v, j) => (v + o.path[end][j]) / 2),
        );
        for (let i = at; i < stops.length; i++) stops[i]++;
      }
      stops.splice(at, 0, Math.floor((start + stops[at]) / 2));
      track.stops = stops;
    } else if (action === "remove") {
      const prev = stops[at - 1],
        next = stops[at + 1];
      if (next === undefined) {
        o.path.length = prev + 1;
        stops.pop();
        routeIndex--;
      } else {
        for (let i = prev + 1; i < next; i++)
          o.path[i] = o.path[prev].map(
            (v, k) => v + ((o.path[next][k] - v) * (i - prev)) / (next - prev),
          );
        stops.splice(at, 1);
      }
      track.stops = stops;
      if (track.style === "smooth") shapeRoute(o, stops, "smooth");
    } else shapeRoute(o, stops, action);
  });
}
function routeCoordinates(o, dx, dy) {
  // Motion is nested inside the picture's rotation and reflection.
  const r = ((o.angle || 0) * Math.PI) / 180,
    co = Math.cos(r),
    si = Math.sin(r);
  return [
    o.x + o.w / 2 + (o.flip ? -dx : dx) * co - dy * si,
    o.y + o.h / 2 + (o.flip ? -dx : dx) * si + dy * co,
  ];
}
function drawRouteOverlay() {
  const o = selected(),
    a = $(".area article");
  if (
    !a ||
    playing ||
    !editingPath ||
    right !== "Animate" ||
    !(o?.path?.length > 1) ||
    picking
  )
    return;
  const points = o.path.map((p) => routeCoordinates(o, ...p)),
    stops = routeStops(o);
  const line = points.map((p) => p.join(",")).join(" ");
  a.querySelector(".routeOverlay")?.remove();
  const handles = stops.map((n, i) => {
    const [x, y] = points[n];
    return i === 0
      ? '<circle class="routeStart" cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          8 / scale +
          '"/>'
      : '<g data-point="' +
          i +
          '" role="button" aria-label="Path point ' +
          i +
          '" aria-pressed="' +
          (i === routeIndex) +
          '" tabindex="0" transform="translate(' +
          x +
          " " +
          y +
          ')"><circle class="hitRing" r="' +
          17 / scale +
          '"/><circle class="knot" r="' +
          (i === routeIndex ? 8 : 6) / scale +
          '"/></g>';
  });
  // Keep the selected handle reachable on overlapping or returning paths.
  handles.push(...handles.splice(routeIndex, 1));
  a.insertAdjacentHTML(
    "beforeend",
    '<svg class="routeOverlay"><polyline fill="none" stroke="white" stroke-width="5" vector-effect="non-scaling-stroke" points="' +
      line +
      '"/><polyline fill="none" stroke="#7034da" stroke-dasharray="7 5" stroke-width="2.5" vector-effect="non-scaling-stroke" points="' +
      line +
      '"/>' +
      handles.join("") +
      "</svg>",
  );
}
function routeDelta(o, dx, dy) {
  const r = ((o.angle || 0) * Math.PI) / 180;
  return [
    (o.flip ? -1 : 1) * (Math.cos(r) * dx + Math.sin(r) * dy),
    Math.cos(r) * dy - Math.sin(r) * dx,
  ];
}
function moveRoutePoint(o, before, stops, at, dx, dy) {
  const [x, y] = routeDelta(o, dx, dy);
  const left = stops[at - 1],
    center = stops[at],
    right = stops[at + 1] ?? center;
  o.path = before.map(([a, b], i) => {
    const weight =
      i <= left || i > right
        ? 0
        : i <= center
          ? (i - left) / (center - left)
          : (right - i) / (right - center);
    return [a + x * weight, b + y * weight];
  });
  if (pathTrack(o)?.style === "smooth") shapeRoute(o, stops, "smooth");
}
function finishRouteDrag(h, save) {
  if (!h.moved) return;
  const next = h.o.path,
    t = pathTrack(h.o),
    indices = t?.stops;
  h.o.path = h.before;
  if (t?.style === "smooth") t.stops = h.stops;
  if (save) {
    remember();
    h.o.path = next;
    if (t?.style === "smooth") t.stops = indices;
    persist();
  }
}
function shiftRoute(e) {
  const [x, y] = point(e),
    h = hold;
  if (!h.moved) {
    if (Math.hypot(x - h.x, y - h.y) * scale < 2) return;
    h.moved = true;
  }
  moveRoutePoint(h.o, h.before, h.stops, h.anchor, x - h.x, y - h.y);
  drawRouteOverlay();
}
function routeKeys(e) {
  if (
    !editingPath ||
    right !== "Animate" ||
    !selected()?.path?.length ||
    editing(e)
  )
    return false;
  const el = e.target.closest("[data-point]");
  if (el) routeIndex = +el.dataset.point;
  const step = e.shiftKey ? 10 : 1;
  const delta = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }[e.key];
  const o = selected();
  if (e.key === "Escape") act("editRoute");
  else if (el && ["Enter", " "].includes(e.key)) render();
  else if (delta && !e.metaKey && !e.ctrlKey)
    commit(() =>
      moveRoutePoint(o, o.path, routeStops(o), routeIndex, ...delta),
    );
  else if (el && ["Backspace", "Delete"].includes(e.key))
    editRoute(o, "remove");
  else return false;
  e.preventDefault();
  if (editingPath && el)
    document
      .querySelector('[data-point="' + routeIndex + '"]')
      ?.focus({ preventScroll: true });
  return true;
}
