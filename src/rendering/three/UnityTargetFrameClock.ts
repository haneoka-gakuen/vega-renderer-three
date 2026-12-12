const MAX_REQUEST_ANIMATION_FRAME_DELTA_SECONDS = 0.1;
const FRAME_INTERVAL_EPSILON_SECONDS = 0.0001;

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Browser requestAnimationFrame adapter for Unity's Application.targetFrameRate.
 *
 * The scheduling remainder and elapsed scene time are deliberately independent:
 * the former decides whether this browser callback renders, while the latter is
 * consumed exactly once by the resulting Unity-equivalent update.
 */
export class UnityTargetFrameClock {
  private scheduleRemainderSeconds = 0;
  private updateElapsedSeconds = 0;

  reset(): void {
    this.scheduleRemainderSeconds = 0;
    this.updateElapsedSeconds = 0;
  }

  advance(elapsedSeconds: number, targetFrameRate: number): number | null {
    const elapsed = Math.max(0, Math.min(MAX_REQUEST_ANIMATION_FRAME_DELTA_SECONDS, finite(elapsedSeconds, 0)));
    if (elapsed <= 0) return null;
    if (targetFrameRate === 0) {
      this.scheduleRemainderSeconds = 0;
      const updateDelta = this.updateElapsedSeconds + elapsed;
      this.updateElapsedSeconds = 0;
      return updateDelta;
    }
    const interval = 1 / Math.max(1, finite(targetFrameRate, 45));
    this.scheduleRemainderSeconds += elapsed;
    this.updateElapsedSeconds += elapsed;
    if (this.scheduleRemainderSeconds + FRAME_INTERVAL_EPSILON_SECONDS < interval) return null;

    // Keep a bounded scheduling credit after a late display callback. Never replay
    // simulation time or submit multiple images on the same refresh.
    this.scheduleRemainderSeconds = Math.min(
      MAX_REQUEST_ANIMATION_FRAME_DELTA_SECONDS,
      this.scheduleRemainderSeconds - interval,
    );
    const updateDelta = this.updateElapsedSeconds;
    this.updateElapsedSeconds = 0;
    return updateDelta;
  }
}
