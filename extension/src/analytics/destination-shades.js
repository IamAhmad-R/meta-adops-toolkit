// Destination hues are local to the treemap. All use the same count fraction.
const palette = {
  product: ['b7e3d3', '176b50'],
  collection: ['dcd0f2', '65429c'],
  homepage: ['e6f3b4', '739a23'],
  landing: ['f6e5ae', 'a47a17'],
  article: ['c4e0f4', '28689d'],
  marketplace: ['f0ceb7', 'a85e30'],
  unknown: ['dedfdb', '626862'],
};
const rgb = (hex) => hex.match(/../g).map((pair) => Number.parseInt(pair, 16));
const ramps = Object.fromEntries(Object.entries(palette).map(([type, endpoints]) => [type, endpoints.map(rgb)]));

export function destinationShadeScale(groups) {
  let minimum = Infinity;
  let maximum = 0;
  for (const { entries } of groups) {
    minimum = Math.min(minimum, entries.length);
    maximum = Math.max(maximum, entries.length);
  }
  if (!groups.length) minimum = 0;
  return {
    minimum, maximum,
    intensity(count) {
      return maximum === minimum ? 0.5 : (count - minimum) / (maximum - minimum);
    },
  };
}

export function destinationShade(type, intensity) {
  const [light, dark] = ramps[type] || ramps.unknown;
  const rgb = light.map((value, index) => Math.round(value + intensity * (dark[index] - value)));
  const weight = [0.2126, 0.7152, 0.0722];
  const luminance = rgb.reduce((total, value, index) => {
    const channel = value / 255;
    return total + weight[index] * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
  // Select the stronger of black and white using WCAG relative luminance.
  const color = (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? '#000' : '#fff';
  return { background: `rgb(${rgb.join(', ')})`, color };
}
