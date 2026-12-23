const MAX_KEPT = 512;
const MAP_SLOPE = 0.5;

export interface Art {
  x: number;
  y: number;
  width: number;
  height: number;
}
type Picture = HTMLImageElement | HTMLCanvasElement;

export const readPicture = async (file: File) => {
  const type = file.type || (/\.svg$/i.test(file.name) ? "image/svg+xml" : "image/png");
  return new File([await file.arrayBuffer()], file.name, { type, lastModified: file.lastModified });
};

export const openPicture = (file: Blob) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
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

export const sizeOf = (picture: Picture) =>
  picture instanceof HTMLCanvasElement
    ? { width: picture.width, height: picture.height }
    : { width: picture.naturalWidth || 64, height: picture.naturalHeight || 64 };

export const redraw = (image: Picture, part: Art, width: number, height: number, mirror = false) => {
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

export const inspectPicture = (image: Picture): { art: Art; turned: boolean; slope: number } | null => {
  const { width, height } = sizeOf(image);
  const scale = limit(width, height);
  const canvas = redraw(image, { x: 0, y: 0, width, height }, width * scale, height * scale);
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  const columns: { x: number; top: number; bottom: number }[] = [];
  for (let x = 0; x < canvas.width; x++) {
    let [top, bottom] = [-1, -1];
    for (let y = 0; y < canvas.height; y++) {
      if (data[(y * canvas.width + x) * 4 + 3] > 8) {
        if (top < 0) top = y;
        bottom = y;
      }
    }
    if (top >= 0) columns.push({ x, top, bottom });
  }
  if (!columns.length) return null;
  const top = Math.min(...columns.map((column) => column.top));
  const lowest = (part: typeof columns) => Math.max(...part.map(({ bottom }) => bottom));
  const quarter = Math.ceil(columns.length / 4);
  const inner = columns.slice(Math.floor(columns.length / 10), Math.ceil(columns.length * 0.9));
  const center = inner.reduce((sum, { x }) => sum + x, 0) / inner.length;
  const spread = inner.reduce((sum, { x }) => sum + (x - center) ** 2, 0);
  const slope = inner.reduce((sum, { x, top, bottom }) => sum + ((x - center) * (top + bottom)) / 2, 0) / spread;
  return {
    art: {
      x: columns[0].x / scale,
      y: top / scale,
      width: (columns.at(-1)!.x + 1 - columns[0].x) / scale,
      height: (lowest(columns) + 1 - top) / scale
    },
    turned: lowest(columns.slice(-quarter)) > lowest(columns.slice(0, quarter)),
    slope: spread ? slope : 0
  };
};

export const fitToMap = (image: Picture) => {
  const found = inspectPicture(image);
  if (!found) return null;
  const lean = Math.sign(found.slope) * MAP_SLOPE - found.slope;
  if (Math.abs(lean) < 0.005 || Math.abs(lean) > 0.15) return { image, ...found };
  const { width, height } = sizeOf(image);
  const scale = limit(width, height);
  const [wide, high] = [Math.round(width * scale), Math.round(height * scale)];
  const extra = Math.ceil(Math.abs(lean) * wide);
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high + extra;
  const brush = canvas.getContext("2d", { willReadFrequently: true })!;
  brush.imageSmoothingQuality = "high";
  brush.setTransform(1, lean, 0, 1, 0, lean < 0 ? extra : 0);
  brush.drawImage(image, 0, 0, wide, high);
  return { image: canvas, ...inspectPicture(canvas)! };
};