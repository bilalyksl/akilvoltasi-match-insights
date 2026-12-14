import confetti from 'canvas-confetti';

const SIDE_CANNON_COLORS = [
  '#a786ff',
  '#fd8bbc',
  '#eca184',
  '#f8deb1',
  '#26ccff',
  '#88ff5a',
  '#fcff42',
];

const DURATION_MS = 3000;

/**
 * Magic UI "Side Cannons" — sol ve sağ alt köşelerden 3 sn konfeti.
 * Oyun bitti ekranında bir kez çağrılır.
 */
export function triggerConfetti() {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }

  const end = Date.now() + DURATION_MS;
  if (document.documentElement.dataset.growthAnimation === 'growth-spark') confetti({particleCount:70,spread:85,origin:{x:.5,y:.4},colors:['#67fff1','#ffdd6d'],shapes:['star'],disableForReducedMotion:true});

  const frame = () => {
    if (Date.now() > end) return;

    confetti({
      particleCount: 2,
      angle: 60,
      spread: 55,
      startVelocity: 60,
      origin: { x: 0, y: 1 },
      colors: SIDE_CANNON_COLORS,
      zIndex: 9999,
    });

    confetti({
      particleCount: 2,
      angle: 120,
      spread: 55,
      startVelocity: 60,
      origin: { x: 1, y: 1 },
      colors: SIDE_CANNON_COLORS,
      zIndex: 9999,
    });

    requestAnimationFrame(frame);
  };

  frame();
}
