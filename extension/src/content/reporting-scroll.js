export function enableMousePan(root, scrollTarget, axis) {
  let gesture;
  let swallowClick = false;
  const horizontal = axis === 'x';
  const coordinate = (event) => horizontal ? event.clientX : event.clientY;
  const orthogonal = (event) => horizontal ? event.clientY : event.clientX;
  function down(event) {
    swallowClick = false;
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const scroller = scrollTarget(event);
    if (!scroller) return;
    const target = scroller.target || scroller;
    gesture = { target, virtual: scroller.virtual, id: event.pointerId, start: coordinate(event), last: coordinate(event), other: orthogonal(event),
      scroll: horizontal ? target.scrollLeft : target.scrollTop, moving: false };
  }
  function move(event) {
    if (!gesture || event.pointerId !== gesture.id || !event.buttons || !gesture.target.isConnected) return;
    const delta = coordinate(event) - gesture.start;
    if (!gesture.moving) {
      if (Math.abs(delta) < 7 || Math.abs(delta) <= Math.abs(orthogonal(event) - gesture.other)) return;
      gesture.moving = true;
      try { gesture.target.setPointerCapture(event.pointerId); } catch { /* A render can retire the pointer before capture. */ }
    }
    event.preventDefault();
    if (gesture.virtual) {
      // Meta synchronizes its virtual header, rows and thumb from horizontal wheel deltas.
      const position = coordinate(event);
      gesture.target.dispatchEvent(new WheelEvent('wheel', { deltaX: gesture.last - position, bubbles: true, cancelable: true }));
      gesture.last = position;
    } else if (horizontal) gesture.target.scrollLeft = gesture.scroll - delta;
    else gesture.target.scrollTop = gesture.scroll - delta;
  }
  function end(event) {
    if (!gesture || event.pointerId !== gesture.id) return;
    swallowClick = gesture.moving && event.type !== 'pointercancel';
    gesture = null;
  }
  function click(event) {
    if (!swallowClick || !event.detail) return;
    swallowClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  const handlers = { pointerdown: down, pointermove: move, pointerup: end, pointercancel: end, lostpointercapture: end, click };
  for (const [type, handler] of Object.entries(handlers)) root.addEventListener(type, handler, true);
  return () => { for (const [type, handler] of Object.entries(handlers)) root.removeEventListener(type, handler, true); };
}

export function reportingScroller(event) {
  if (!(event.target instanceof Element) || event.target.closest('a,button,input,select,textarea,[role="button"],[role="switch"],[contenteditable],[role="dialog"]')) return null;
  const table = event.target.closest('[role="table"],[role="grid"],table');
  if (!table || !table.closest('#ads_pe_container,main,[role="main"]') || !table.querySelector('[role="columnheader"],thead th')) return null;
  for (let node = event.target; node && node !== document.body; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth + 3 && /^(?:auto|scroll|overlay)$/.test(getComputedStyle(node).overflowX)) return node;
  }
  // FixedDataTable clips its row contents and drives a separate scrollbar instead of using scrollLeft.
  if (table.matches('[role="table"],[role="grid"]') && getComputedStyle(table).overflowX === 'hidden') {
    const viewports = [...table.querySelectorAll('[role="presentation"]')];
    if (viewports.some((row) => row.clientWidth > 0 && row.scrollWidth > row.clientWidth + 3 &&
        getComputedStyle(row).overflowX === 'hidden')) return { target: table, virtual: true };
  }
  return null;
}
