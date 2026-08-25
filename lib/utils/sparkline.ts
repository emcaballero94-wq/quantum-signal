/**
 * Normaliza una serie de valores a un string "x,y x,y ..." listo para un
 * <polyline points="..."> SVG de 220×44 — el mismo viewBox que usa
 * wireframes/Main.dc.html (.spark). Mantenerlo puro (sin JSX) permite
 * reusarlo tanto en StrategyCard como en cualquier mini-gráfico futuro.
 */
export function buildSparklinePoints(
  values: number[],
  width = 220,
  height = 44,
  padY = 4
): string {
  if (values.length === 0) {
    return `0,${height / 2} ${width},${height / 2}`;
  }
  if (values.length === 1) {
    return `0,${height / 2} ${width},${height / 2}`;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const usableHeight = height - padY * 2;

  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = padY + usableHeight - ((v - min) / range) * usableHeight;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}
