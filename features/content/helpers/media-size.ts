/**
 * The size to draw a picture at inside a box, keeping its shape. A picture
 * whose size isn't known is taken for 4:3; one smaller than the box isn't
 * blown up; a very long or tall one is held to a strip the box can show.
 */
export const fitInBox = (
  size: { width: number | null; height: number | null },
  box: { maxWidth: number; maxHeight: number },
  options: { enlarge?: boolean } = {},
): { width: number; height: number } => {
  const known = size.width && size.height;
  const ratio = Math.min(
    4,
    Math.max(
      0.4,
      known ? (size.width as number) / (size.height as number) : 4 / 3,
    ),
  );
  let width = Math.min(box.maxWidth, box.maxHeight * ratio);
  if (known && !options.enlarge) width = Math.min(width, size.width as number);
  width = Math.max(width, Math.min(48, box.maxWidth));
  return { width: Math.round(width), height: Math.round(width / ratio) };
};
