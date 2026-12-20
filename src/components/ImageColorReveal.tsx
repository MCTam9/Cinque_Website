'use client';

import { useEffect } from 'react';

/**
 * Mobile colour reveal for `.img-bw` images (touch devices only). Since touch
 * has no hover, images start greyscale and colourise on contact:
 *
 *   • tap    — the tapped image stays in colour (`.tapped`), the way a desktop
 *     pointer resting on an image would. One at a time: tapping another image
 *     returns the previous one to grey, mirroring hover moving between images.
 *   • drag   — the image under a moving finger colourises as the finger passes
 *     (`.finger`), and reverts when it leaves.
 *
 * Crucially this never calls preventDefault, so a tap on an image inside a link
 * both reveals the colour and follows the link — colour is never a first tap
 * that costs the reader a second one.
 *
 * A scroll started on an image is not a tap: once the finger travels past
 * TAP_SLOP the gesture is treated as a drag, so scrolling the page doesn't
 * leave colour behind everywhere it began.
 *
 * Desktop keeps the CSS hover behaviour; reduced-motion falls back to
 * always-colour and this effect no-ops. Mounted once in the site layout.
 *
 * Also, on every device: the colour → black & white fade each photo opens
 * with (see globals.css). An image stays in colour until it has loaded, then
 * gets `.bw-in`, which plays the fade. It is keyed to the load rather than to
 * the element mounting because the two often differ: a lazy or slow image
 * loads long after its element exists, and switching Lookbook drops swaps the
 * photo inside elements React keeps. A new `src` drops the class, so the
 * incoming photo also starts in colour.
 */

/** Finger travel (px) past which a touch is a scroll/drag rather than a tap. */
const TAP_SLOP = 10;

/** Restart the fade on a just-loaded image (removing and re-adding the class). */
function fadeIn(img: HTMLImageElement) {
  img.classList.remove('bw-in', 'bw-done');
  void img.offsetWidth; // flush, so the re-added class starts the animation over
  img.classList.add('bw-in');
}

/**
 * End a running fade early, so a hover or touch shows colour at once: the
 * animation would otherwise outrank the reveal until it finished. `.bw-done`
 * rests in black & white like a finished fade, and the filter transition
 * eases from wherever the fade had got to.
 */
function settle(scope: Element | null | undefined) {
  if (!scope) return;
  const imgs = scope.matches('img.img-bw.bw-in')
    ? [scope]
    : Array.from(scope.querySelectorAll('img.img-bw.bw-in'));
  imgs.forEach((img) => {
    // Hold the fade's current grey inline while the animation comes off, so
    // the transition starts from there rather than jumping straight to colour.
    const el = img as HTMLElement;
    el.style.filter = getComputedStyle(el).filter;
    el.classList.replace('bw-in', 'bw-done');
    void el.offsetWidth;
    el.style.filter = '';
  });
}

const isBwImage = (n: unknown): n is HTMLImageElement =>
  n instanceof HTMLImageElement && n.classList.contains('img-bw');

const isLoaded = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

/**
 * Play the fade again on a photo coming into view, for images that loaded
 * (and faded) out of sight. One still loading is left alone: it shows in
 * colour and fades on its load, as usual.
 */
export function replayFade(img: HTMLImageElement) {
  if (isLoaded(img)) fadeIn(img);
}

export default function ImageColorReveal() {
  // The opening colour → black & white fade, on every device.
  useEffect(() => {
    // Already loaded before hydration: fade from now.
    document.querySelectorAll('img.img-bw').forEach((img) => {
      if (isBwImage(img) && isLoaded(img)) fadeIn(img);
    });

    // `load` doesn't bubble, so listen in the capture phase.
    const onLoad = (ev: Event) => {
      if (isBwImage(ev.target)) fadeIn(ev.target);
    };
    document.addEventListener('load', onLoad, true);

    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'attributes') {
          // A new photo in the same element: colour until it loads.
          if (isBwImage(r.target)) r.target.classList.remove('bw-in', 'bw-done');
          continue;
        }
        // Inserted already loaded (its load event fired while detached).
        r.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          const imgs = isBwImage(node) ? [node] : Array.from(node.querySelectorAll('img.img-bw'));
          imgs.forEach((img) => {
            if (isBwImage(img) && isLoaded(img)) fadeIn(img);
          });
        });
      }
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['src'],
    });

    // A pointer over a fading image, or over the card (.group) it reveals,
    // ends the fade so the hover colour shows at once.
    const onOver = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch' || !(ev.target instanceof Element)) return;
      settle(ev.target.closest('.group') ?? ev.target);
    };
    document.addEventListener('pointerover', onOver, { passive: true });

    return () => {
      document.removeEventListener('load', onLoad, true);
      document.removeEventListener('pointerover', onOver);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const isTouch = window.matchMedia('(hover: none)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isTouch || reduce) return;

    // Transient: follows the finger. Sticky: stays after a tap.
    let fingerEl: Element | null = null;
    let tappedEl: Element | null = null;

    let startEl: Element | null = null;
    let startX = 0;
    let startY = 0;
    let moved = false;

    let queued = false;
    let x = 0;
    let y = 0;

    const setFinger = (el: Element | null) => {
      if (el === fingerEl) return;
      fingerEl?.classList.remove('finger');
      settle(el);
      el?.classList.add('finger');
      fingerEl = el;
    };

    const update = () => {
      queued = false;
      setFinger(document.elementFromPoint(x, y)?.closest('.img-bw') ?? null);
    };

    const onStart = (ev: TouchEvent) => {
      const t = ev.touches[0];
      if (!t) return;
      startX = t.clientX;
      startY = t.clientY;
      moved = false;
      const target = ev.target;
      startEl = target instanceof Element ? target.closest('.img-bw') : null;
      // Colour from first contact, so the reveal is visible even on a tap that
      // immediately navigates away.
      setFinger(startEl);
    };

    const onMove = (ev: TouchEvent) => {
      const t = ev.touches[0];
      if (!t) return;
      if (
        Math.abs(t.clientX - startX) > TAP_SLOP ||
        Math.abs(t.clientY - startY) > TAP_SLOP
      ) {
        moved = true;
      }
      x = t.clientX;
      y = t.clientY;
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    };

    const onEnd = () => {
      if (!moved && startEl) {
        if (tappedEl !== startEl) tappedEl?.classList.remove('tapped');
        startEl.classList.add('tapped');
        tappedEl = startEl;
      }
      setFinger(null);
      startEl = null;
    };

    const onCancel = () => {
      setFinger(null);
      startEl = null;
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onCancel, { passive: true });

    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onCancel);
    };
  }, []);

  return null;
}
