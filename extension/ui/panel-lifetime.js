export const expectedExtensionShutdown = (error) =>
  /Extension context invalidated|Extension context was invalidated/i.test(error?.message || '');

export function panelLifetime(window, report = console.error) {
  const registrations = [];
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('pagehide', dispose);
    for (const [event, listener] of registrations.splice(0)) {
      try { event.removeListener(listener); }
      catch (error) { if (!expectedExtensionShutdown(error)) report(error); }
    }
  }
  window.addEventListener('pagehide', dispose, { once: true });
  return {
    get disposed() { return disposed; },
    listen(event, listener) {
      if (!event || disposed) return;
      try {
        event.addListener(listener);
        registrations.push([event, listener]);
      } catch (error) {
        if (expectedExtensionShutdown(error)) dispose();
        else report(error);
      }
    },
    dispose,
  };
}
