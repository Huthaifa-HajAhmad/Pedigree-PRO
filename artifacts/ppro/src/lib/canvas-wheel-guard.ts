/**
 * Stops the browser from zooming the whole page when a Ctrl+wheel event
 * (a trackpad pinch) starts on the pedigree canvas. The canvas zooms itself.
 * Everywhere else the page keeps its normal pinch zoom.
 *
 * Returns a function that removes the listener.
 */
export function installCanvasWheelGuard(): () => void {
  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey) return;
    if (event.target instanceof Element && event.target.closest(".canvas-spared")) {
      event.preventDefault();
    }
  };
  document.addEventListener("wheel", onWheel, { passive: false });
  return () => document.removeEventListener("wheel", onWheel);
}
