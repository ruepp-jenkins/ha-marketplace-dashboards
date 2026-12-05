/**
 * The position of a pointer on the picture, from 0 to 1. The picture keeps its
 * aspect ratio inside the box (`object-fit: contain`), so there can be bars around
 * it. A pointer on a bar has no position.
 */
export function pointOnPicture(
  box: { left: number; top: number; width: number; height: number },
  natural: { width: number; height: number },
  clientX: number,
  clientY: number,
): { x: number; y: number } | undefined {
  if (!box.width || !box.height) return undefined;
  let { left, top, width, height } = box;
  if (natural.width && natural.height) {
    const scale = Math.min(box.width / natural.width, box.height / natural.height);
    width = natural.width * scale;
    height = natural.height * scale;
    left += (box.width - width) / 2;
    top += (box.height - height) / 2;
  }
  const x = (clientX - left) / width;
  const y = (clientY - top) / height;
  // Tolerate rounding at the edges.
  if (x < -0.01 || x > 1.01 || y < -0.01 || y > 1.01) return undefined;
  const within = (value: number) => Math.min(1, Math.max(0, value));
  return { x: within(x), y: within(y) };
}
