// ─── Smooth Scroll ───────────────────────────────────────────────────
// Eased wheel scrolling for the page. Lerps the window toward a target
// scroll position so the globe/story scroll feels fluid. Skips inner
// scrollable areas (legend list, region overlay) and touch devices, and
// disables itself under prefers-reduced-motion.

let target = 0;
let current = 0;
let ticking = false;

const maxY = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

// Does the wheel event belong to an inner scrollable element that still has
// room to scroll in the wheel's direction? If so, let the browser handle it.
function inInnerScrollable(node, dy) {
  while (node && node !== document.body && node.nodeType === 1) {
    const s = getComputedStyle(node);
    if (/(auto|scroll)/.test(s.overflowY) && node.scrollHeight > node.clientHeight + 1) {
      const atTop = node.scrollTop <= 0;
      const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
      if (!((dy < 0 && atTop) || (dy > 0 && atBottom))) return true;
    }
    node = node.parentNode;
  }
  return false;
}

function tick() {
  current += (target - current) * 0.16;
  if (Math.abs(target - current) < 0.4) {
    current = target;
    ticking = false;
  }
  window.scrollTo(0, current);
  if (ticking) requestAnimationFrame(tick);
}

function onWheel(e) {
  if (e.ctrlKey) return;                       // pinch-zoom — leave alone
  if (e.deltaMode !== 0) return;               // line/page mode — let native handle

  // While the region overlay is open, let its content scroll natively
  const overlay = document.getElementById('region-overlay');
  if (overlay && overlay.classList.contains('visible')) return;

  if (inInnerScrollable(e.target, e.deltaY)) return;

  e.preventDefault();
  target = Math.min(maxY(), Math.max(0, target + e.deltaY));
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(tick);
  }
}

export function initSmoothScroll() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  target = current = window.scrollY;

  window.addEventListener('wheel', onWheel, { passive: false });

  // Keep the target synced when the page is scrolled by other means
  // (keyboard, scrollbar drag, scrollIntoView from the eco-chips).
  window.addEventListener('scroll', () => {
    if (!ticking) target = current = window.scrollY;
  }, { passive: true });
}
