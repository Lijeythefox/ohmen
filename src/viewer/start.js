export const canDraw = () => {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
};

const SIGNS = ["pointerdown", "touchstart", "scroll", "keydown"];

const firstSign = () => new Promise((done) => {
  const go = () => {
    for (const name of SIGNS) removeEventListener(name, go);
    done();
  };
  for (const name of SIGNS) addEventListener(name, go, { passive: true });
});

export function whenNear(element, job) {
  const begin = async () => {
    if (matchMedia("(max-width: 760px)").matches) await firstSign();
    if (!canDraw()) return fail(element);
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      (window.requestIdleCallback ?? ((run) => setTimeout(run, 200)))(() => job().catch((fault) => fail(element, fault)), { timeout: 1500 });
    }, { rootMargin: "300px" });
    watcher.observe(element);
  };
  if (document.readyState === "complete") begin();
  else addEventListener("load", begin, { once: true });
}

function fail(element, fault) {
  if (fault) console.error(fault);
  element.dataset.failed = "true";
  element.dispatchEvent(new CustomEvent("no3d", { bubbles: true }));
}
