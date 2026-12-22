const MAX_KEPT = 512;

export interface Art { x: number; y: number; width: number; height: number };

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

export const sizeOf = ({ naturalWidth, naturalHeight }: HTMLImageElement) => ({ width: naturalWidth || 64, height: naturalHeight || 64 });

export const redraw = (image: HTMLImageElement, part: Art, width: number, height: number, mirror = false) => {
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

const limit = (width: number, height: number) => Math.min(1, MAX_KEPT / Math.max(width, height));

export const shrinkPicture = (image: HTMLImageElement, drawn: { width: number; height: number }) => {
  const { width, height } = sizeOf(image);
  const [wide, high] = [drawn.width * 2, drawn.height * 2];
  const isSvg = image.src.startsWith("data:image/svg");
  if (!isSvg && width <= wide && height <= high && limit(width, height) === 1) return image.src;
  const scale = limit(wide, high) * (isSvg ? 1 : Math.min(1, width / wide));
  return redraw(image, { x: 0, y: 0, width, height }, wide * scale, high * scale).toDataURL("image/png");
};

export const inspectPicture = (image: HTMLImageElement): { art: Art; turned: boolean } | null => {
  const { width, height } = sizeOf(image);
  const scale = limit(width, height);
  const canvas = redraw(image, { x: 0, y: 0, width, height }, width * scale, height * scale);
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  const columns: { x: number; top: number; bottom: number }[] = [];
  for (let x = 0; x < canvas.width; x++) {
    let [top, bottom] = [-1, -1];
    for (let y = 0; y < canvas.height; y++) if (data[(y * canvas.width + x) * 4 + 3] > 8) {
      if (top < 0) top = y;
      bottom = y;
    }
    if (top >= 0) columns.push({ x, top, bottom });
  }
  if (!columns.length) return null;
  const top = Math.min(...columns.map((column) => column.top));
  const lowest = (part: typeof columns) => Math.max(...part.map(({ bottom }) => bottom));
  const quarter = Math.ceil(columns.length / 4);
  return {
    art: { x: columns[0].x / scale, y: top / scale, width: (columns.at(-1)!.x + 1 - columns[0].x) / scale, height: (lowest(columns) + 1 - top) / scale },
    turned: lowest(columns.slice(-quarter)) > lowest(columns.slice(0, quarter))
  };
};