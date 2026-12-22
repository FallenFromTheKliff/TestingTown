import type { Ink } from "../grid/joining.ts";

/** The longest side a picture is kept at, in pixels. Bigger ones cost an old tablet memory and drawing time. */
export const MAX_KEPT = 512;

/** Open a picture file. It fails when the file is damaged or is not a picture. */
export const openPicture = (file: Blob) => new Promise<HTMLImageElement>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = String(reader.result);
  };
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

/** The size of a picture. An SVG without a size of its own counts as one tile. */
export const sizeOf = ({ naturalWidth, naturalHeight }: HTMLImageElement) => ({ width: naturalWidth || 64, height: naturalHeight || 64 });

/** Draw part of a picture at a new size, as a PNG. "mirror" swaps left and right. */
export const redraw = (image: CanvasImageSource, part: Ink, width: number, height: number, mirror = false) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const brush = canvas.getContext("2d", { willReadFrequently: true })!;
  brush.imageSmoothingQuality = "high";
  if (mirror) {
    brush.translate(canvas.width, 0);
    brush.scale(-1, 1);
  }
  brush.drawImage(image, part.x, part.y, part.width, part.height, 0, 0, canvas.width, canvas.height);
  return canvas;
};

/** How much to shrink so that no side is longer than MAX_KEPT. */
const limit = (width: number, height: number) => Math.min(1, MAX_KEPT / Math.max(width, height));

/**
 * A picture small enough to keep: twice the size it is drawn at, so it stays
 * sharp when zoomed in, and never above MAX_KEPT. An SVG always becomes a PNG,
 * because a browser draws its shapes again at every zoom. A PNG that is already
 * small stays as it is.
 */
export const shrinkPicture = (image: HTMLImageElement, drawn: { width: number; height: number }) => {
  const { width, height } = sizeOf(image);
  const [wide, high] = [drawn.width * 2, drawn.height * 2];
  const isSvg = image.src.startsWith("data:image/svg");
  if (!isSvg && width <= wide && height <= high && limit(width, height) === 1) return image.src;
  const scale = limit(wide, high) * (isSvg ? 1 : Math.min(1, width / wide));
  return redraw(image, { x: 0, y: 0, width, height }, wide * scale, high * scale).toDataURL("image/png");
};

/**
 * Look at a picture that should join: where it is not empty, and whether its
 * right side is the lower one. The second is a guess the person can correct.
 * Returns null for a picture with nothing in it.
 */
export const inspectPicture = (image: HTMLImageElement): { ink: Ink; turned: boolean } | null => {
  const { width, height } = sizeOf(image);
  const scale = limit(width, height);
  const canvas = redraw(image, { x: 0, y: 0, width, height }, width * scale, height * scale);
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  /** For each column, its lowest and highest pixel that is not see-through. */
  const columns: { x: number; top: number; bottom: number }[] = [];
  for (let x = 0; x < canvas.width; x++) {
    const filled = Array.from({ length: canvas.height }, (_, y) => y).filter((y) => data[(y * canvas.width + x) * 4 + 3] > 8);
    if (filled.length) columns.push({ x, top: filled[0], bottom: filled.at(-1)! });
  }
  if (!columns.length) return null;
  const top = Math.min(...columns.map((column) => column.top));
  const bottom = Math.max(...columns.map((column) => column.bottom)) + 1;
  const [first, last] = [columns[0], columns.at(-1)!];
  const lowest = (part: typeof columns) => Math.max(...part.map((column) => column.bottom));
  const quarter = Math.ceil(columns.length / 4);
  return {
    ink: { x: first.x / scale, y: top / scale, width: (last.x + 1 - first.x) / scale, height: (bottom - top) / scale },
    turned: lowest(columns.slice(-quarter)) > lowest(columns.slice(0, quarter))
  };
};