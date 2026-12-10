type Point = [number, number];

export type FlyTrajectoryOptions = {
  compact: boolean;
  provinceFit: boolean;
  homeMap: boolean;
  retargeting: boolean;
};

export type FlySample = {
  center: Point;
  scale: number;
  // 0..1 normalized zoom-in pull intensity for subtle peripheral depth vignette.
  pullIntensity: number;
};

export type FlyTrajectory = {
  duration: number;
  sample: (t: number) => FlySample;
};

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function toMercator([lng, lat]: Point): Point {
  const clampedLat = Math.max(-85, Math.min(85, lat));
  return [lng * DEG, Math.log(Math.tan(Math.PI / 4 + (clampedLat * DEG) / 2))];
}

function fromMercator(mx: number, my: number): Point {
  return [mx * RAD, (2 * Math.atan(Math.exp(my)) - Math.PI / 2) * RAD];
}

// Exact cubic-bezier(x1, y1, x2, y2) solver (Newton-Raphson with bisection fallback).
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const sampleX = (u: number) => ((1 - 3 * x2 + 3 * x1) * u + (3 * x2 - 6 * x1)) * u * u + 3 * x1 * u;
  const sampleY = (u: number) => ((1 - 3 * y2 + 3 * y1) * u + (3 * y2 - 6 * y1)) * u * u + 3 * y1 * u;
  const slopeX = (u: number) => (3 * (1 - 3 * x2 + 3 * x1) * u + 2 * (3 * x2 - 6 * x1)) * u + 3 * x1;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 6; i++) {
      const dx = sampleX(u) - x;
      if (Math.abs(dx) < 1e-6) break;
      const d = slopeX(u);
      if (Math.abs(d) < 1e-6) break;
      u -= dx / d;
    }
    if (u < 0 || u > 1 || Math.abs(sampleX(u) - x) > 1e-4) {
      let lo = 0, hi = 1;
      u = x;
      for (let i = 0; i < 14; i++) {
        const cur = sampleX(u);
        if (Math.abs(cur - x) < 1e-6) break;
        if (cur < x) lo = u;
        else hi = u;
        u = (lo + hi) * 0.5;
      }
    }
    return sampleY(u);
  };
}

// 천천히 시선을 고정하며 출발해 점진적으로 부드럽게 가속하고 안정적으로 안착하는 곡선 (과격한 중간 급가속 없음).
export const easeProgressivePull = cubicBezier(0.60, 0.0, 0.38, 1.0);
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

/**
 * van Wijk & Nuij (2004) parabolic zoom-pan trajectory coupled with progressive pull-in easing.
 * Keeps pitch=0 (pure 2D Mercator center+scale) so all SVG pins, labels, and boundaries remain pixel-locked.
 */
export function createFlyTrajectory(
  from: Point,
  to: Point,
  startScale: number,
  targetScale: number,
  viewportWidth: number,
  viewportHeight: number,
  options: FlyTrajectoryOptions
): FlyTrajectory {
  const safeStart = Math.max(1e-3, startScale);
  const safeTarget = Math.max(1e-3, targetScale);
  const scaleRatio = safeTarget / safeStart;
  const zoomDelta = Math.abs(Math.log2(scaleRatio));
  const [mx0, my0] = toMercator(from);
  const [mx1, my1] = toMercator(to);
  const u1 = Math.hypot(mx1 - mx0, my1 - my0);
  const viewSpan = Math.max(120, Math.min(viewportWidth, viewportHeight));
  const w0 = viewSpan / safeStart;
  const w1 = viewSpan / safeTarget;
  const zoomingIn = scaleRatio > 1.12;

  const baseDuration = options.compact
    ? (options.homeMap || options.provinceFit
        ? Math.round(Math.min(1650, Math.max(1150, 1150 + zoomDelta * 180 + (u1 > 0.015 ? 180 : 0))))
        : 850)
    : (options.homeMap || options.provinceFit
        ? Math.round(Math.min(1450, Math.max(1100, 1100 + zoomDelta * 140 + (u1 > 0.015 ? 140 : 0))))
        : 720);
  const duration = options.retargeting
    ? Math.min(baseDuration, options.compact ? 920 : 820)
    : baseDuration;

  const ease = options.retargeting ? easeOutCubic : easeProgressivePull;

  // 완만한 포물선 아크로 빨려 들어가는 비행감을 주되 과도하게 튀지 않게 조절한다.
  const rho = options.retargeting ? 1.08 : 1.28;
  const rho2 = rho * rho;
  const useArc = u1 > 1e-5 && Number.isFinite(w0) && Number.isFinite(w1);

  let r0 = 0;
  let S = 0;
  let coshR0 = 1;
  let sinhR0 = 0;
  let validArc = false;

  if (useArc) {
    const b0 = (w1 * w1 - w0 * w0 + rho2 * rho2 * u1 * u1) / (2 * w0 * rho2 * u1);
    const b1 = (w1 * w1 - w0 * w0 - rho2 * rho2 * u1 * u1) / (2 * w1 * rho2 * u1);
    r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
    const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    S = (r1 - r0) / rho;
    if (Number.isFinite(S) && Math.abs(S) > 1e-5) {
      coshR0 = Math.cosh(r0);
      sinhR0 = Math.sinh(r0);
      validArc = true;
    }
  }

  const sample = (rawT: number): FlySample => {
    const t = Math.max(0, Math.min(1, rawT));
    if (t <= 0) return {center: from, scale: safeStart, pullIntensity: 0};
    if (t >= 1) return {center: to, scale: safeTarget, pullIntensity: 0};

    const s = ease(t);
    // Estimate instantaneous speed for subtle pull-in depth vignette during zoom-in.
    const eps = 0.01;
    const speed = (ease(Math.min(1, t + eps)) - ease(Math.max(0, t - eps))) / (2 * eps);
    const pullIntensity = zoomingIn ? Math.max(0, Math.min(1, (speed - 0.5) * 0.55)) * Math.sin(Math.PI * t) : 0;

    if (!validArc) {
      const scale = safeStart * Math.pow(scaleRatio, s);
      const center = fromMercator(mx0 + (mx1 - mx0) * s, my0 + (my1 - my0) * s);
      return {center, scale, pullIntensity};
    }

    const rs = r0 + rho * S * s;
    const w = (w0 * coshR0) / Math.cosh(rs);
    const u = (w0 / rho2) * (coshR0 * Math.tanh(rs) - sinhR0);
    const frac = Math.max(0, Math.min(1, u / u1));
    const scale = Math.max(1e-3, viewSpan / w);
    const center = fromMercator(mx0 + (mx1 - mx0) * frac, my0 + (my1 - my0) * frac);
    return {center, scale, pullIntensity};
  };

  return {duration, sample};
}
