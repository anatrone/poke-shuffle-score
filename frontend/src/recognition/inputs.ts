// Cuts the models' inputs from a camera frame, as backend/pipeline/synth_dataset.py did for the
// training images (cv2.resize with INTER_AREA on the guide frame). The guide frame is the centre
// of the camera frame with its aspect ratio, as the preview shows it ("cover"). Every function is a
// worklet: it runs on the camera's frame thread, and in Jest as plain JavaScript.
import info from './model-info.json';

export type Position = 'tree' | 'top' | 'bottom' | 'left' | 'right';
export const POSITIONS: Position[] = ['tree', 'top', 'bottom', 'left', 'right'];

/**
 * Colour of a YUV 4:2:0 image (Android's YUV_420_888): U and V at half resolution, both
 * planes sharing the row and pixel strides. The planes may interleave (NV21/NV12, pixelStride 2).
 */
export interface Chroma {
  u: Uint8Array;
  v: Uint8Array;
  stride: number;
  pixelStride: number;
}

/** 8-bit pixels, row after row: RGB(A), or the luma plane of a YUV image when chroma is given. */
export interface PixelImage {
  width: number;
  height: number;
  data: Uint8Array;
  /** U and V planes: data is then Y, one byte per pixel. */
  chroma?: Chroma;
  /** Bytes per row (rows may be padded). Default width * channels. */
  stride?: number;
  /** Bytes per pixel: 3 (RGB) or 4 (RGBA/BGRA). Default 3. */
  channels?: number;
  /** Byte order of the colours. Default 'rgb'. */
  order?: 'rgb' | 'bgr';
}

export const FRAME = info.frame;
export const REGIONS = info.regions as Record<Position, [number, number, number, number]>;
export const SPECIES_INPUT = info.species.input;
export const BALL_INPUT = info.balls.input;
const BALL_CENTER = info.ball.center as [number, number];
const BALL_PATCH = info.ball.patch;

/** Python's round(): halves go to the even neighbour. */
export function pyRound(x: number): number {
  'worklet';
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

/** Source pixels and weights behind each output pixel along one axis. */
interface Taps {
  index: Int32Array; // per output: first tap's offset into the flat lists
  count: Int32Array;
  src: Int32Array;
  weight: Float64Array;
}

/**
 * OpenCV's INTER_AREA when shrinking (computeResizeAreaTab), over the source span
 * [start, start + length): each output pixel averages its share of the span.
 */
function areaTaps(start: number, length: number, dstSize: number): Taps {
  'worklet';
  const scale = length / dstSize;
  const end = start + length;
  const src: number[] = [];
  const weight: number[] = [];
  const index = new Int32Array(dstSize);
  const count = new Int32Array(dstSize);
  for (let d = 0; d < dstSize; d++) {
    index[d] = src.length;
    const f1 = start + d * scale;
    const f2 = f1 + scale;
    const cell = Math.min(scale, end - f1);
    const s1 = Math.ceil(f1);
    const s2 = Math.floor(f2);
    if (s1 - f1 > 1e-3) {
      src.push(s1 - 1);
      weight.push((s1 - f1) / cell);
    }
    for (let s = s1; s < s2; s++) {
      src.push(s);
      weight.push(1 / cell);
    }
    if (f2 - s2 > 1e-3) {
      src.push(s2);
      weight.push(Math.min(Math.min(f2 - s2, 1), cell) / cell);
    }
    count[d] = src.length - index[d];
  }
  return { index, count, src: Int32Array.from(src), weight: Float64Array.from(weight) };
}

/** OpenCV's INTER_AREA when either axis grows: linear with area-style coefficients. */
function linearAreaTaps(start: number, length: number, dstSize: number): Taps {
  'worklet';
  const offset = Math.round(start);
  const size = Math.max(1, Math.round(length));
  const scale = size / dstSize;
  const inv = dstSize / size;
  const index = new Int32Array(dstSize);
  const count = new Int32Array(dstSize).fill(2);
  const src = new Int32Array(dstSize * 2);
  const weight = new Float64Array(dstSize * 2);
  for (let d = 0; d < dstSize; d++) {
    let s = Math.floor(d * scale);
    let f = d + 1 - (s + 1) * inv;
    f = f <= 0 ? 0 : f - Math.floor(f);
    if (s >= size - 1) {
      s = size - 1;
      f = 0;
    }
    index[d] = d * 2;
    src[d * 2] = offset + s;
    src[d * 2 + 1] = offset + Math.min(s + 1, size - 1);
    weight[d * 2] = 1 - f;
    weight[d * 2 + 1] = f;
  }
  return { index, count, src, weight };
}

/** A window of the image: x, y, width, height (fractional allowed). */
export type Window = [number, number, number, number];

/**
 * Resizes a window of an image to size x size RGB, like cv2.resize(INTER_AREA) on that crop.
 * Pixels outside the image repeat the nearest edge pixel (cv2.BORDER_REPLICATE).
 */
export function cropResize(image: PixelImage, window: Window, size: number): Uint8Array {
  'worklet';
  const [x, y, w, h] = window;
  const shrink = w >= size && h >= size;
  const tx = shrink ? areaTaps(x, w, size) : linearAreaTaps(x, w, size);
  const ty = shrink ? areaTaps(y, h, size) : linearAreaTaps(y, h, size);
  const { width, height, data } = image;
  const channels = image.channels ?? 3;
  const stride = image.stride ?? width * channels;
  const chroma = image.chroma;
  const red = image.order === 'bgr' ? 2 : 0;
  const blue = 2 - red;
  // horizontal pass over the rows the vertical taps use
  let firstRow = Infinity;
  let lastRow = -Infinity;
  for (let t = 0; t < ty.src.length; t++) {
    firstRow = Math.min(firstRow, ty.src[t]);
    lastRow = Math.max(lastRow, ty.src[t]);
  }
  const rowCount = lastRow - firstRow + 1;
  const rows = new Float64Array(rowCount * size * 3);
  for (let r = 0; r < rowCount; r++) {
    const sy = Math.min(Math.max(firstRow + r, 0), height - 1);
    for (let c = 0; c < size; c++) {
      let cr = 0;
      let cg = 0;
      let cb = 0;
      const start = tx.index[c];
      for (let t = start; t < start + tx.count[c]; t++) {
        const sx = Math.min(Math.max(tx.src[t], 0), width - 1);
        const wgt = tx.weight[t];
        if (chroma) {
          // BT.601 full range, as CameraX delivers YUV_420_888
          const luma = data[sy * (image.stride ?? width) + sx];
          const q = (sy >> 1) * chroma.stride + (sx >> 1) * chroma.pixelStride;
          const u = chroma.u[q] - 128;
          const v = chroma.v[q] - 128;
          cr += Math.min(255, Math.max(0, luma + 1.402 * v)) * wgt;
          cg += Math.min(255, Math.max(0, luma - 0.344136 * u - 0.714136 * v)) * wgt;
          cb += Math.min(255, Math.max(0, luma + 1.772 * u)) * wgt;
          continue;
        }
        const p = sy * stride + sx * channels;
        cr += data[p + red] * wgt;
        cg += data[p + 1] * wgt;
        cb += data[p + blue] * wgt;
      }
      const o = (r * size + c) * 3;
      rows[o] = cr;
      rows[o + 1] = cg;
      rows[o + 2] = cb;
    }
  }
  // vertical pass
  const out = new Uint8Array(size * size * 3);
  for (let r = 0; r < size; r++) {
    const start = ty.index[r];
    for (let c = 0; c < size; c++) {
      let cr = 0;
      let cg = 0;
      let cb = 0;
      for (let t = start; t < start + ty.count[r]; t++) {
        const p = ((ty.src[t] - firstRow) * size + c) * 3;
        const wgt = ty.weight[t];
        cr += rows[p] * wgt;
        cg += rows[p + 1] * wgt;
        cb += rows[p + 2] * wgt;
      }
      const o = (r * size + c) * 3;
      out[o] = Math.min(255, Math.max(0, Math.round(cr)));
      out[o + 1] = Math.min(255, Math.max(0, Math.round(cg)));
      out[o + 2] = Math.min(255, Math.max(0, Math.round(cb)));
    }
  }
  return out;
}

/** Where the guide frame lies in a camera frame: its top-left corner and pixels per guide pixel. */
export interface Guide {
  x: number;
  y: number;
  scale: number;
}

/** The guide frame as the centre of a camera frame, cropped to its aspect ratio ("cover"). */
export function guideIn(width: number, height: number): Guide {
  'worklet';
  const scale = Math.min(width / FRAME.width, height / FRAME.height);
  return { x: (width - FRAME.width * scale) / 2, y: (height - FRAME.height * scale) / 2, scale };
}

function toFrame(guide: Guide, [x, y, w, h]: Window): Window {
  'worklet';
  return [guide.x + x * guide.scale, guide.y + y * guide.scale, w * guide.scale, h * guide.scale];
}

/** (x, y, side) of a region's Pokéball patch in the guide frame (crop_halves.ball_box). */
export function ballBox(position: Position): [number, number, number] {
  'worklet';
  const [x, y, w] = REGIONS[position];
  const card = FRAME.cardWidth;
  const side = pyRound(card * BALL_PATCH);
  const cx = x + w - card * BALL_CENTER[0];
  const cy = y + card * BALL_CENTER[1];
  return [pyRound(cx - side / 2), pyRound(cy - side / 2), side];
}

/** The species model's input for a position: the whole region. */
export function speciesInput(image: PixelImage, position: Position, guide: Guide = { x: 0, y: 0, scale: 1 }): Uint8Array {
  'worklet';
  return cropResize(image, toFrame(guide, REGIONS[position]), SPECIES_INPUT);
}

/** The Pokéball model's input for a position: a square around the ball icon. */
export function ballInput(image: PixelImage, position: Position, guide: Guide = { x: 0, y: 0, scale: 1 }): Uint8Array {
  'worklet';
  const [x, y, side] = ballBox(position);
  return cropResize(image, toFrame(guide, [x, y, side, side]), BALL_INPUT);
}
