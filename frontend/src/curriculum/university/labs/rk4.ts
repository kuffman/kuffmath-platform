export function integrateRk4(
  f: (x: number, y: number) => number | null,
  x0: number,
  y0: number,
  h: number,
  steps: number
): Array<[number, number]> {
  const pts: Array<[number, number]> = [[x0, y0]];
  let x = x0;
  let y = y0;

  for (let i = 0; i < steps; i++) {
    const k1 = f(x, y);
    if (k1 === null || Math.abs(k1) > 18) break;
    const k2 = f(x + 0.5 * h, y + 0.5 * h * k1);
    if (k2 === null || Math.abs(k2) > 18) break;
    const k3 = f(x + 0.5 * h, y + 0.5 * h * k2);
    if (k3 === null || Math.abs(k3) > 18) break;
    const k4 = f(x + h, y + h * k3);
    if (k4 === null || Math.abs(k4) > 18) break;

    const nextX = x + h;
    const nextY = y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    if (!Number.isFinite(nextY) || Math.abs(nextY) > 5.5 || Math.abs(nextX) > 4.2) break;

    pts.push([nextX, nextY]);
    x = nextX;
    y = nextY;
  }
  return pts;
}
