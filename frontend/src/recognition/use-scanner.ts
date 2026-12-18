// The scanner: while a capture runs, camera frames → guide frame → both models at the five positions → votes.
// Native parts (VisionCamera, its GPU resizer, TFLite) live here; tests mock this module.
import { Asset } from 'expo-asset';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadTensorflowModel, type TfliteModel } from 'react-native-fast-tflite';
import { useFrameOutput, type CameraFrameOutput } from 'react-native-vision-camera';
import { createSynchronizable, scheduleOnRN } from 'react-native-worklets';

import type { CatalogIndex, Expansion } from '@/catalog';

import { allowedClasses } from './decide';
import { POSITIONS, ballInput, guideIn, speciesInput, type PixelImage } from './inputs';
import { addFrame, newVotes, type FrameScores, type Votes } from './votes';

export type ScannerStatus = 'loading' | 'ready' | 'error';

export interface Scanner {
  status: ScannerStatus;
  error?: string;
  frameOutput: CameraFrameOutput;
  votes: Votes;
  /** Frames analysed since the last reset. */
  frames: number;
  reset: () => void;
}

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles assets through require() */
const SPECIES_MODEL = require('../../assets/ml/species.tflite');
const BALLS_MODEL = require('../../assets/ml/balls.tflite');
/* eslint-enable @typescript-eslint/no-require-imports */
// Enough pixels for a Gym region of about 360 px; larger frames only cost copying time.
const CAMERA_RESOLUTION = { width: 1280, height: 720 };

type ModelState = { state: 'loading' } | { state: 'loaded'; model: TfliteModel } | { state: 'error'; error: Error };

/**
 * Loads a bundled .tflite model. In release builds a required asset is an Android resource, which
 * the TFLite library cannot open by name; expo-asset copies it to a file first.
 */
function useBundledModel(module: number): ModelState {
  const [state, setState] = useState<ModelState>({ state: 'loading' });
  useEffect(() => {
    let canceled = false;
    (async () => {
      try {
        const asset = await Asset.fromModule(module).downloadAsync();
        const model = await loadTensorflowModel({ url: asset.localUri ?? asset.uri }, []);
        if (!canceled) setState({ state: 'loaded', model });
      } catch (error) {
        if (!canceled) setState({ state: 'error', error: error as Error });
      }
    })();
    return () => {
      canceled = true;
    };
  }, [module]);
  return state;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  'worklet';
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** `active`: the models run on the camera frames only while it is on (a capture), not while the player aims. */
export function useScanner(index: CatalogIndex, expansions: readonly Expansion[] | undefined, active: boolean): Scanner {
  const species = useBundledModel(SPECIES_MODEL);
  const balls = useBundledModel(BALLS_MODEL);
  const allowed = useMemo(() => allowedClasses(index, expansions), [index, expansions]);
  const [votes, setVotes] = useState<Votes>(newVotes);
  const [frames, setFrames] = useState(0);
  const activeRef = useRef(active);
  // read by the frame worklet on the camera thread: no model runs between captures
  const running = useMemo(() => createSynchronizable(false), []);
  useEffect(() => {
    activeRef.current = active;
    running.setBlocking(active);
  }, [running, active]);

  const onScores = useCallback(
    (scores: FrameScores) => {
      if (!activeRef.current) return;
      setVotes((v) => addFrame(v, scores, allowed));
      setFrames((n) => n + 1);
    },
    [allowed],
  );

  const speciesModel = species.state === 'loaded' ? species.model : undefined;
  const ballsModel = balls.state === 'loaded' ? balls.model : undefined;

  const frameOutput = useFrameOutput({
    // YUV planes are plain byte buffers on every device; RGB frames come in hardware buffers
    // that some (the emulator) cannot lock for reading.
    pixelFormat: 'yuv',
    targetResolution: CAMERA_RESOLUTION,
    enablePhysicalBufferRotation: true,
    dropFramesWhileBusy: true,
    onFrame(frame) {
      'worklet';
      try {
        if (!running.getDirty() || speciesModel == null || ballsModel == null || !frame.isPlanar) return;
        const planes = frame.getPlanes();
        if (planes.length < 3) return;
        const [luma, u, v] = planes;
        const image: PixelImage = {
          width: frame.width,
          height: frame.height,
          data: new Uint8Array(luma.getPixelBuffer()),
          stride: luma.bytesPerRow,
          chroma: {
            u: new Uint8Array(u.getPixelBuffer()),
            v: new Uint8Array(v.getPixelBuffer()),
            stride: u.bytesPerRow,
            pixelStride: Math.round(u.bytesPerRow / u.width),
          },
        };
        const guide = guideIn(frame.width, frame.height);
        const scores = {} as FrameScores;
        for (const position of POSITIONS) {
          const s = speciesModel.runSync([toArrayBuffer(speciesInput(image, position, guide))]);
          const b = ballsModel.runSync([toArrayBuffer(ballInput(image, position, guide))]);
          scores[position] = { species: Array.from(new Float32Array(s[0])), balls: Array.from(new Float32Array(b[0])) };
        }
        scheduleOnRN(onScores, scores);
      } finally {
        frame.dispose();
      }
    },
  });

  const reset = useCallback(() => {
    setVotes(newVotes());
    setFrames(0);
  }, []);

  const failed = species.state === 'error' || balls.state === 'error';
  const status: ScannerStatus = failed ? 'error' : speciesModel && ballsModel ? 'ready' : 'loading';
  // the first line only: native errors carry a whole stack trace
  const error = failed
    ? String((species.state === 'error' && species.error) || (balls.state === 'error' && balls.error)).split('\n')[0]
    : undefined;
  return { status, error, frameOutput, votes, frames, reset };
}
