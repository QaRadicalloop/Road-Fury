import { clamp } from "./config";

function ease(a: number, b: number, v: number) {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Speed is m/s. Positive simulation lean means left, opposite the mesh's roll.
export function turnLean(
  steer: number,
  bend: number,
  speed: number,
  classic: boolean,
) {
  const limit = classic ? 0.79 : 0.855;
  const bank = Math.atan((bend * speed * speed) / 9.81);
  const steerAngle = (0.27 + (limit - 0.27) * ease(4, 21, speed)) * steer;
  // At full lock the rider commits to the requested line even on a sweeping bend.
  const curveWeight = 1 - 0.68 * Math.abs(steer);
  return (
    clamp(bank * curveWeight - steerAngle, -limit, limit) * ease(0, 6, speed)
  );
}

// Distance the hub rises above its rolled position for a rounded tire profile.
export function tireLift(angle: number, halfWidth: number) {
  const vertical = 0.056 * Math.cos(angle);
  return Math.hypot(vertical, halfWidth * Math.sin(angle)) - vertical;
}
export const commitment = (angle: number) => ease(0.18, 0.8, Math.abs(angle));

// Coordinates in the bike frame. Keep the slider's wearing face parallel
// to the pavement at full extension, folding the leg in above the roll limit.
export function kneePose(angle: number, side: number, lift: number) {
  const roll = Math.max(0, side * angle);
  const open = commitment(roll);
  const height = 0.644 - 0.048 * open;
  const sin = Math.sin(roll),
    cos = Math.cos(roll);
  const clearance = 0.014;
  const offset = 0.088 * open;
  const limit =
    (height * cos + lift - clearance - 0.026 - offset) / Math.max(0.001, sin);
  const width = Math.min(0.264 + 0.254 * open, limit);
  return { open, height, width, offset };
}
