// Bruls, Huizing and van Wijk's squarified layout. Inputs are positive
// weights in ranked order. Rectangles share edges before visual gutters.
export function squarify(weights, width, height) {
  const total = weights.reduce((sum, value) => sum + value, 0);
  if (!total || width <= 0 || height <= 0) return [];
  let x = 0;
  let y = 0;
  let start = 0;
  const scale = width * height / total;
  const rectangles = [];

  while (start < weights.length) {
    const side = Math.min(width, height);
    const sideSquared = side * side;
    let sum = weights[start] * scale;
    const largest = sum;
    const worst = (area, smallest) => Math.max(sideSquared * largest / (area * area), area * area / (sideSquared * smallest));
    let score = worst(sum, sum);
    let end = start + 1;
    while (end < weights.length) {
      const next = weights[end] * scale;
      const nextScore = worst(sum + next, next);
      if (nextScore > score) break;
      sum += next;
      score = nextScore;
      end += 1;
    }

    const vertical = width >= height;
    const thickness = end === weights.length ? (vertical ? width : height) : sum / side;
    let offset = 0;
    for (let index = start; index < end; index += 1) {
      const span = index === end - 1 ? side - offset : weights[index] * scale / thickness;
      rectangles.push(vertical ? { x, y: y + offset, width: thickness, height: span } :
        { x: x + offset, y, width: span, height: thickness });
      offset += span;
    }
    if (vertical) { x += thickness; width -= thickness; }
    else { y += thickness; height -= thickness; }
    start = end;
  }
  return rectangles;
}
