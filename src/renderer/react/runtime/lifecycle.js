export function createLifecycle() {
  const cleanups = [],
    timers = new Set(),
    intervals = new Set();
  let disposed = false;
  return {
    listen(target, type, callback, options) {
      target.addEventListener(type, callback, options);
      cleanups.push(() => target.removeEventListener(type, callback, options));
    },
    interval(callback, delay) {
      const timer = setInterval(() => {
        if (!disposed) callback();
      }, delay);
      intervals.add(timer);
      return timer;
    },
    timeout(callback, delay) {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (!disposed) callback();
      }, delay);
      timers.add(timer);
      return timer;
    },
    own(cleanup) {
      if (typeof cleanup === "function") cleanups.push(cleanup);
    },
    dispose() {
      disposed = true;
      cleanups
        .splice(0)
        .reverse()
        .forEach((cleanup) => cleanup());
      timers.forEach(clearTimeout);
      intervals.forEach(clearInterval);
      timers.clear();
      intervals.clear();
    },
  };
}
