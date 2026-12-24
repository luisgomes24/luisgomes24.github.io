// A whiteboard whose drawing is tied to code. Cross out a box or an arrow, or draw
// from one box to another, and the code panel changes to match.
// ponytail: strokes are read with a few geometric rules, not a model. That is enough for
// crossing out and connecting; reading handwriting would need the real prototype.

const PAD = 14;
const inside = (p, n, pad) =>
  p.x >= n.x - pad && p.x <= n.x + n.w + pad && p.y >= n.y - pad && p.y <= n.y + n.h + pad;
const mid = (n) => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });

function crosses(a, b, c, d) {
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

// points: [{x,y}], nodes: [{id,x,y,w,h}], edges: [[from,to]]
function readStroke(points, nodes, edges) {
  const first = points[0], last = points[points.length - 1];
  let length = 0;
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  const at = (p) => nodes.find((n) => inside(p, n, 0)) || nodes.find((n) => inside(p, n, PAD));
  const from = at(first), to = at(last);
  if (length < 10) return from ? { tap: from.id } : {};
  if (from && to && from !== to) return { link: [from.id, to.id] };

  let best = null, bestShare = 0.35;
  for (const n of nodes) {
    const hit = points.filter((p) => inside(p, n, 0));
    if (hit.length < 2) continue;
    const span = (k, size) => (Math.max(...hit.map((p) => p[k])) - Math.min(...hit.map((p) => p[k]))) / size;
    const share = Math.max(span("x", n.w), span("y", n.h));
    if (share > bestShare) [best, bestShare] = [n, share];
  }
  if (best) return { remove: best.id };

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  for (const [a, b] of edges)
    for (let i = 1; i < points.length; i++)
      if (crosses(points[i - 1], points[i], mid(byId[a]), mid(byId[b]))) return { cut: [a, b] };
  return {};
}

// Line diff. Returns [{text, node, op}] with op "same" | "add" | "del".
function diff(old, now) {
  const L = Array.from({ length: old.length + 1 }, () => new Array(now.length + 1).fill(0));
  for (let i = old.length - 1; i >= 0; i--)
    for (let j = now.length - 1; j >= 0; j--)
      L[i][j] = old[i].text === now[j].text ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < old.length || j < now.length) {
    if (i < old.length && j < now.length && old[i].text === now[j].text) out.push({ ...now[j++], op: "same" }), i++;
    else if (i < old.length && (j === now.length || L[i + 1][j] >= L[i][j + 1])) out.push({ ...old[i++], op: "del" });
    else out.push({ ...now[j++], op: "add" });
  }
  return out;
}

// Turns ["node", "code"] pairs into lines.
const toLines = (pairs) => pairs.map(([node, text]) => ({ node, text }));

function mountBoard(root, cfg) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = root.querySelector("svg"), code = root.querySelector("pre"), said = root.querySelector("[data-said]");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = matchMedia("(max-width: 700px)");
  const el = (name, attrs, parent) => {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return parent ? parent.appendChild(e) : e;
  };
  let state, history, lines, nodes, marks, timer, touched = false;

  const start = () => ({ gone: [], edges: cfg.edges.map((e) => [...e]), added: [] });
  const has = (s, a, b) => s.edges.some((e) => e[0] === a && e[1] === b);
  const view = (s) => ({ alive: (id) => !s.gone.includes(id), link: (a, b) => has(s, a, b) && !s.gone.includes(a) && !s.gone.includes(b) });

  // Hand-drawn look: the same wobble every time, so nothing jitters on redraw.
  const wob = (seed) => ((Math.sin(seed * 91.7) * 1e4) % 1) * 2.6;
  function box(n, k) {
    const { x, y, w, h } = n, j = (i) => wob(k * 13 + i);
    return `M${x + j(1)} ${y + j(2)} Q${x + w / 2} ${y + j(3) * 1.6} ${x + w + j(4)} ${y + j(5)} Q${x + w + j(6) * 1.6} ${y + h / 2} ${x + w + j(7)} ${y + h + j(8)} Q${x + w / 2} ${y + h + j(9) * 1.6} ${x + j(10)} ${y + h + j(11)} Q${x + j(12) * 1.6} ${y + h / 2} ${x + j(1)} ${y + j(2)}Z`;
  }
  function edgePoint(n, toward) {
    const c = mid(n), dx = toward.x - c.x, dy = toward.y - c.y;
    const t = Math.min((n.w / 2 + 5) / Math.abs(dx || 1e-6), (n.h / 2 + 5) / Math.abs(dy || 1e-6));
    return { x: c.x + dx * t, y: c.y + dy * t };
  }

  function draw() {
    const small = narrow.matches, [w, h] = small ? cfg.smallSize : cfg.size;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.replaceChildren();
    nodes = cfg.nodes.map((n) => ({ ...n, x: (small ? n.small : n.at)[0], y: (small ? n.small : n.at)[1], w: n.w || 150, h: n.h || 64 }));
    const by = Object.fromEntries(nodes.map((n) => [n.id, n])), v = view(state);
    for (const [a, b, label] of state.edges) {
      if (!v.link(a, b)) continue;
      const p = edgePoint(by[a], mid(by[b])), q = edgePoint(by[b], mid(by[a]));
      const ang = Math.atan2(q.y - p.y, q.x - p.x), added = state.added.some((e) => e[0] === a && e[1] === b);
      const g = el("g", { class: "edge" + (added ? " added" : "") }, svg);
      const bend = 6;
      el("path", { d: `M${p.x} ${p.y} Q${(p.x + q.x) / 2 - Math.sin(ang) * bend} ${(p.y + q.y) / 2 + Math.cos(ang) * bend} ${q.x} ${q.y}` }, g);
      const tip = (o) => `${q.x - 12 * Math.cos(ang + o)} ${q.y - 12 * Math.sin(ang + o)}`;
      el("path", { d: `M${tip(0.5)} L${q.x} ${q.y} L${tip(-0.5)}` }, g);
      if (label) el("text", { x: (p.x + q.x) / 2 + (Math.abs(Math.cos(ang)) < 0.4 ? 10 : 0), y: (p.y + q.y) / 2 - (Math.abs(Math.cos(ang)) < 0.4 ? -4 : 10), "text-anchor": Math.abs(Math.cos(ang)) < 0.4 ? "start" : "middle" }, g).textContent = label;
    }
    nodes.forEach((n, k) => {
      const dead = !v.alive(n.id);
      const g = el("g", { class: `node ${n.ink || ""}${dead ? " gone" : ""}`, "data-id": n.id }, svg);
      if (!dead) {
        g.setAttribute("tabindex", "0");
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", `${n.label}. Enter shows its code, Delete crosses it out.`);
        g.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") e.preventDefault(), point(n.id);
          if (e.key === "Delete" || e.key === "Backspace") e.preventDefault(), (touched = true), act({ remove: n.id });
        });
      }
      el("path", { d: box(n, k + 1) }, g);
      const c = mid(n);
      el("text", { x: c.x, y: c.y + (n.sub ? -2 : 6), class: "label" }, g).textContent = n.label;
      if (n.sub) el("text", { x: c.x, y: c.y + 18, class: "sub" }, g).textContent = n.sub;
      if (dead) el("path", { class: "cross", d: `M${n.x + 8} ${n.y + 6} L${n.x + n.w - 8} ${n.y + n.h - 6} M${n.x + n.w - 10} ${n.y + 4} L${n.x + 6} ${n.y + n.h - 4}` }, g);
    });
    marks = el("g", { class: "marks" }, svg);
  }

  function print(show) {
    code.replaceChildren(...show.map((l) => {
      const s = document.createElement("span");
      s.className = `line ${l.op || ""} ${(cfg.nodes.find((n) => n.id === l.node) || {}).ink || ""}`;
      s.dataset.node = l.node || "";
      s.textContent = l.text || " ";
      return s;
    }));
  }
  function refresh() {
    draw();
    const now = toLines(cfg.code(view(state)));
    clearTimeout(timer);
    print(diff(lines || now, now));
    lines = now;
    timer = setTimeout(() => print(now), calm ? 2500 : 1700);
    said.textContent = cfg.say(view(state), state);
    root.querySelector("[data-undo]").disabled = !history.length;
  }
  function point(id) {
    code.querySelectorAll(".line").forEach((l) => l.classList.toggle("lit", l.dataset.node === id));
    svg.querySelectorAll(".node").forEach((g) => g.classList.toggle("lit", g.dataset.id === id));
  }
  function act(a) {
    const next = { gone: [...state.gone], edges: state.edges.map((e) => [...e]), added: [...state.added] };
    if (a.tap) return point(a.tap);
    if (a.link && cfg.noLinks) return void (said.textContent = cfg.noLinks);
    if (a.link && has(state, ...a.link)) return void (said.textContent = "Those two are already connected.");
    if (a.remove) next.gone.push(a.remove);
    else if (a.link) next.edges.push([...a.link, "calls"]), next.added.push(a.link);
    else if (a.cut) next.edges = next.edges.filter((e) => !(e[0] === a.cut[0] && e[1] === a.cut[1]));
    else return void (said.textContent = "That stroke did not touch anything. Cross out a box" + (cfg.noLinks ? "." : ", or draw from one box to another."));
    history.push(state);
    state = next;
    refresh();
  }

  // Drawing
  let pts = null, ink = null, lastAct = 0;
  const pos = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };
  const path = (ps) => "M" + ps.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L");
  svg.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    touched = true;
    svg.setPointerCapture(e.pointerId);
    pts = [pos(e)];
    ink = el("path", { class: "ink" }, marks);
  });
  svg.addEventListener("pointermove", (e) => {
    if (!pts) return;
    pts.push(pos(e));
    ink.setAttribute("d", path(pts));
  });
  svg.addEventListener("pointercancel", () => { if (ink) ink.remove(); pts = null; });
  svg.addEventListener("pointerup", () => {
    if (!pts) return;
    const stroke = pts, v = view(state);
    pts = null;
    const found = readStroke(stroke, nodes.filter((n) => v.alive(n.id)), state.edges.filter(([a, b]) => v.link(a, b)));
    // The second stroke of an X lands on a box that is already gone: let it pass.
    if (!Object.keys(found).length && Date.now() - lastAct < 2000) return void ink.remove();
    if (!found.tap) lastAct = Date.now();
    act(found);
    ink.remove();
  });

  // Draws strokes by itself, then acts on them. Used by "show me" and the opening move.
  async function play(steps) {
    for (const s of steps) {
      if (!calm) {
        const by = Object.fromEntries(nodes.map((n) => [n.id, n]));
        const ps = [];
        if (s.remove) { const n = by[s.remove]; for (let i = 0; i <= 44; i++) ps.push({ x: n.x - 8 + ((n.w + 16) * i) / 44, y: n.y + n.h / 2 + Math.sin(i / 2.6) * n.h * 0.36 }); }
        else { const a = mid(by[s.link[0]]), b = edgePoint(by[s.link[1]], a); for (let i = 0; i <= 30; i++) ps.push({ x: a.x + ((b.x - a.x) * i) / 30, y: a.y + ((b.y - a.y) * i) / 30 }); }
        const line = el("path", { class: "ink" }, marks);
        for (let i = 2; i <= ps.length; i++) { line.setAttribute("d", path(ps.slice(0, i))); await new Promise((r) => setTimeout(r, 16)); }
        await new Promise((r) => setTimeout(r, 200));
      }
      act(s);
      await new Promise((r) => setTimeout(r, calm ? 0 : 1300));
    }
  }

  const reset = () => { state = start(); history = []; refresh(); };
  root.querySelector("[data-undo]").addEventListener("click", () => { touched = true; if (history.length) state = history.pop(), refresh(); });
  root.querySelector("[data-reset]").addEventListener("click", () => { touched = true; reset(); });
  const show = root.querySelector("[data-show]");
  if (show) show.addEventListener("click", async () => { touched = true; show.disabled = true; reset(); await play(cfg.example); show.disabled = false; });
  code.addEventListener("click", (e) => { const l = e.target.closest(".line"); if (l && l.dataset.node) point(l.dataset.node); });
  narrow.addEventListener("change", draw);
  reset();

  if (cfg.opening && !calm)
    new IntersectionObserver((seen, o) => {
      if (!seen[0].isIntersecting) return;
      o.disconnect();
      setTimeout(() => { if (!touched) play(cfg.opening); }, 1400);
    }, { threshold: 0.6 }).observe(svg);
}

if (typeof module !== "undefined") module.exports = { readStroke, diff };
