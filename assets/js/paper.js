// The drawing at the top of a paper page changes scene as the reader scrolls past it.
for (const story of document.querySelectorAll(".story")) {
  const n = story.querySelectorAll("li").length, svg = story.querySelector("svg");
  const update = () => {
    const box = story.getBoundingClientRect(), run = box.height - innerHeight;
    const scene = Math.min(n, Math.max(1, Math.floor((-box.top / run) * n) + 1));
    if (svg.dataset.scene === String(scene) && story.dataset.on) return;
    story.dataset.on = svg.dataset.scene = scene;
    story.querySelectorAll("li").forEach((li, i) => li.classList.toggle("on", i + 1 === scene));
    story.querySelectorAll(".step i").forEach((d, i) => d.classList.toggle("on", i + 1 === scene));
  };
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();
}
document.querySelector("[data-copy]")?.addEventListener("click", async (e) => {
  await navigator.clipboard.writeText(document.getElementById("bib").textContent);
  e.target.textContent = "Copied";
});
