/**
 * Lets the world and physics load in Node. The tests never look at a picture, so anything
 * drawn on a canvas is accepted and ignored.
 */
const ignoreDrawing = new Proxy(function () {}, {
  get: (target, name) => (name === Symbol.toPrimitive ? () => 0 : ignoreDrawing),
  set: () => true,
  apply: () => ignoreDrawing,
});

globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ignoreDrawing }),
};
globalThis.matchMedia = () => ({ matches: false });
globalThis.Path2D = class {};
