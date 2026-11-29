export const SW_UPDATE_MIN_INTERVAL_MS = 15 * 60 * 1000;
export const SW_UPDATE_POLL_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Throttle service-worker update checks to curb redundant /sw.js and
 * /push-handler.js CDN hits on rapid focus/visibility switches.
 */
export const createThrottledSwUpdateChecker = (
  registration,
  {
    minIntervalMs = SW_UPDATE_MIN_INTERVAL_MS,
    now = () => Date.now(),
    isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false,
    initialCheckAt = now(),
  } = {},
) => {
  let lastCheckAt = initialCheckAt;

  return () => {
    if (!registration || !isOnline()) {
      return false;
    }

    const currentTime = now();
    if (currentTime - lastCheckAt < minIntervalMs) {
      return false;
    }

    lastCheckAt = currentTime;
    Promise.resolve(registration.update()).catch(() => {});
    return true;
  };
};
