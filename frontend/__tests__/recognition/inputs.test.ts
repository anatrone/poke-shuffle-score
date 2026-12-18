import parity from '@/recognition/parity.json';
import {
  BALL_INPUT,
  FRAME,
  POSITIONS,
  SPECIES_INPUT,
  ballBox,
  ballInput,
  cropResize,
  guideIn,
  pyRound,
  speciesInput,
  type PixelImage,
} from '@/recognition/inputs';

/** The frame pipeline.export_models draws (formula_frame) to sample the Python cuts. */
function formulaFrame(): PixelImage {
  const { width, height } = FRAME;
  const data = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 3;
      data[p] = (x * 7 + y * 3) % 256;
      data[p + 1] = (x * x + y * 5) % 256;
      data[p + 2] = (Math.floor(x / 8) * 31 + Math.floor(y / 8) * 17) % 256;
    }
  }
  return { width, height, data };
}

const frame = formulaFrame();

function maxDifference(image: Uint8Array, size: number, samples: number[][]): number {
  let worst = 0;
  for (const [y, x, r, g, b] of samples) {
    const p = (y * size + x) * 3;
    worst = Math.max(worst, Math.abs(image[p] - r), Math.abs(image[p + 1] - g), Math.abs(image[p + 2] - b));
  }
  return worst;
}

describe('model inputs match the Python cuts of the training images', () => {
  // OpenCV rounds with fixed-point weights in some paths: a level or two apart at most
  it.each(POSITIONS)('species input, %s', (position) => {
    const image = speciesInput(frame, position);
    expect(image).toHaveLength(SPECIES_INPUT * SPECIES_INPUT * 3);
    expect(maxDifference(image, SPECIES_INPUT, parity.species[position])).toBeLessThanOrEqual(2);
  });

  it.each(POSITIONS)('Pokéball input, %s', (position) => {
    const image = ballInput(frame, position);
    expect(image).toHaveLength(BALL_INPUT * BALL_INPUT * 3);
    expect(maxDifference(image, BALL_INPUT, parity.balls[position])).toBeLessThanOrEqual(2);
  });
});

describe('geometry', () => {
  it('rounds halves to even like Python', () => {
    expect([0.5, 1.5, 2.5, -0.5, 322.5, 169.5, 2.4, 2.6].map(pyRound)).toEqual([0, 2, 2, -0, 322, 170, 2, 3]);
  });

  it('puts the ball patch on the top-right corner of each region', () => {
    expect(ballBox('tree')).toEqual([322, 170, 140]);
    expect(ballBox('left')).toEqual([42, 170, 140]);
  });

  it('repeats the edge pixels past the frame', () => {
    const tiny: PixelImage = { width: 2, height: 1, data: Uint8Array.from([10, 20, 30, 40, 50, 60]) };
    const out = cropResize(tiny, [-2, -2, 2, 2], 2);
    expect(Array.from(out)).toEqual([10, 20, 30, 10, 20, 30, 10, 20, 30, 10, 20, 30]);
  });

  it('averages areas when shrinking', () => {
    const image: PixelImage = { width: 4, height: 4, data: new Uint8Array(48) };
    for (let i = 0; i < 16; i++) image.data.fill(i * 10, i * 3, i * 3 + 3);
    const out = cropResize(image, [0, 0, 4, 4], 2);
    // top-left 2x2 block: 0, 10, 40, 50
    expect(out[0]).toBe(25);
  });
});

describe('camera frames', () => {
  it('finds the guide frame in the middle of a frame of another shape', () => {
    // a 720x1280 portrait frame is taller than the guide: same width, centred vertically
    const g = guideIn(720, 1280);
    expect(g.scale).toBeCloseTo(720 / FRAME.width);
    expect(g.x).toBeCloseTo(0);
    expect(g.y).toBeCloseTo((1280 - FRAME.height * g.scale) / 2);
    // a wider frame: same height, centred horizontally
    const wide = guideIn(1000, FRAME.height);
    expect(wide).toEqual({ x: (1000 - FRAME.width) / 2, y: 0, scale: 1 });
  });

  it('reads RGBA and BGRA frames with padded rows like RGB', () => {
    const { width, height, data } = frame;
    const stride = width * 4 + 16;
    const rgba = new Uint8Array(stride * height);
    const bgra = new Uint8Array(stride * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const s = (y * width + x) * 3;
        const d = y * stride + x * 4;
        rgba.set([data[s], data[s + 1], data[s + 2], 255], d);
        bgra.set([data[s + 2], data[s + 1], data[s], 255], d);
      }
    }
    const expected = speciesInput(frame, 'top');
    expect(speciesInput({ width, height, data: rgba, stride, channels: 4 }, 'top')).toEqual(expected);
    expect(speciesInput({ width, height, data: bgra, stride, channels: 4, order: 'bgr' }, 'top')).toEqual(expected);
  });

  it('cuts the same inputs from a larger camera frame showing the guide frame', () => {
    // the guide frame enlarged 2x, with 100 px of table on each side
    const k = 2;
    const pad = 100;
    const width = FRAME.width * k + 2 * pad;
    const height = FRAME.height * k;
    const data = new Uint8Array(width * height * 3);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const gx = Math.min(Math.max(Math.floor((x - pad) / k), 0), FRAME.width - 1);
        const gy = Math.floor(y / k);
        data.set(frame.data.subarray((gy * FRAME.width + gx) * 3, (gy * FRAME.width + gx) * 3 + 3), (y * width + x) * 3);
      }
    }
    const camera: PixelImage = { width, height, data };
    const guide = guideIn(width, height);
    expect(guide).toEqual({ x: pad, y: 0, scale: k });
    for (const position of POSITIONS) {
      const a = speciesInput(camera, position, guide);
      const b = speciesInput(frame, position);
      let worst = 0;
      for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
      expect(a).toHaveLength(b.length);
      // where both cuts shrink (the Gym), averaging 2x2 copies of a pixel gives that pixel
      if (position === 'tree') expect(worst).toBeLessThanOrEqual(1);
      // elsewhere the guide-sized cut is enlarged (linear) and the camera's shrunk (area): close
      expect(worst).toBeLessThan(140);
      const mean = a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
      expect(mean).toBeLessThan(25);
    }
  });

  it('reads YUV 4:2:0 frames with interleaved chroma (NV21) like RGB', () => {
    // colours constant over 2x2 blocks, so halving the chroma loses nothing
    const width = 64;
    const height = 48;
    const rgb = new Uint8Array(width * height * 3);
    const stride = width + 8;
    const y = new Uint8Array(stride * height);
    const vu = new Uint8Array(stride * (height / 2));
    for (let by = 0; by < height / 2; by++) {
      for (let bx = 0; bx < width / 2; bx++) {
        const [r, g, b] = [((bx * 9) % 200) + 20, ((by * 11) % 200) + 20, (((bx + by) * 7) % 200) + 20];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        vu[by * stride + bx * 2] = Math.round(0.5 * r - 0.418688 * g - 0.081312 * b + 128);
        vu[by * stride + bx * 2 + 1] = Math.round(-0.168736 * r - 0.331264 * g + 0.5 * b + 128);
        for (let k = 0; k < 4; k++) {
          const px = bx * 2 + (k & 1);
          const py = by * 2 + (k >> 1);
          y[py * stride + px] = Math.round(luma);
          rgb.set([r, g, b], (py * width + px) * 3);
        }
      }
    }
    const yuv: PixelImage = {
      width,
      height,
      data: y,
      stride,
      chroma: { v: vu, u: vu.subarray(1), stride, pixelStride: 2 },
    };
    const a = cropResize(yuv, [3, 5, 40, 30], 16);
    const b = cropResize({ width, height, data: rgb }, [3, 5, 40, 30], 16);
    for (let i = 0; i < a.length; i++) expect(Math.abs(a[i] - b[i])).toBeLessThanOrEqual(2);
  });
});
