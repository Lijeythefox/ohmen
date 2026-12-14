const OPEN = "scale(1, 1)", SHUT = "scale(1.12, 0)";
const LENGTH = 380;
const SHORTEST = 20000, LONGEST = 45000;

const blink = (pupil) => pupil.animate([
  { transform: OPEN, easing: "cubic-bezier(.5, 0, .9, .6)" },
  { transform: SHUT, offset: 0.3 },
  { transform: SHUT, offset: 0.45, easing: "cubic-bezier(.2, .6, .3, 1)" },
  { transform: OPEN },
], { duration: LENGTH });

export function startBlinking(pupil) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const wait = () => setTimeout(() => {
    if (!still.matches && !document.hidden) blink(pupil);
    wait();
  }, SHORTEST + Math.random() * (LONGEST - SHORTEST));
  wait();
}
