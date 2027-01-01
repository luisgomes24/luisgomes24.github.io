// node tests/board.test.js
const assert = require("assert");
const { readStroke, diff } = require("../assets/js/board.js");
const nodes = [{ id: "a", x: 0, y: 0, w: 100, h: 50 }, { id: "b", x: 200, y: 0, w: 100, h: 50 }];
const line = (x1, y1, x2, y2) => Array.from({ length: 21 }, (_, i) => ({ x: x1 + ((x2 - x1) * i) / 20, y: y1 + ((y2 - y1) * i) / 20 }));
const read = (p) => readStroke(p, nodes, [["a", "b"]]);
assert.deepEqual(read([{ x: 50, y: 25 }]), { tap: "a" });
assert.deepEqual(read(line(-30, -20, 80, 60)), { remove: "a" });
assert.deepEqual(read(line(5, 5, 95, 45)), { remove: "a" });
assert.deepEqual(read(line(50, 25, 250, 25)), { link: ["a", "b"] });
assert.deepEqual(read(line(150, 0, 150, 60)), { cut: ["a", "b"] });
assert.deepEqual(read(line(120, 100, 180, 140)), {});
const L = (s) => s.split("").map((text) => ({ text }));
assert.equal(diff(L("abcd"), L("acxd")).map((l) => l.op[0] + l.text).join(" "), "sa db sc ax sd");
assert.equal(diff(L(""), L("a"))[0].op, "add");
console.log("ok");
