// The votes of the five positions, fed one frame of model scores at a time.
import { NEW_VOTE, read, vote, type Allowed, type Reading, type Vote } from './decide';
import { POSITIONS, type Position } from './inputs';

export type Votes = Record<Position, Vote>;

export function newVotes(): Votes {
  return { tree: NEW_VOTE, top: NEW_VOTE, bottom: NEW_VOTE, left: NEW_VOTE, right: NEW_VOTE };
}

/** Scores of both models at every position, as plain arrays (they cross threads). */
export type FrameScores = Record<Position, { species: number[]; balls: number[] }>;

/** Adds one frame's scores to the votes. */
export function addFrame(votes: Votes, scores: FrameScores, allowed: Allowed): Votes {
  const next = { ...votes };
  for (const position of POSITIONS) {
    const s = scores[position];
    next[position] = vote(votes[position], read(allowed, position, s.species, s.balls));
  }
  return next;
}

/** The answer at each position so far: locked, else the most frequent one; none while analysing. */
export function currentReadings(votes: Votes): Partial<Record<Position, Reading>> {
  const out: Partial<Record<Position, Reading>> = {};
  for (const position of POSITIONS) {
    const state = votes[position].state;
    if (state.status === 'locked') out[position] = state.reading;
    else if (state.status === 'uncertain') out[position] = state.best;
  }
  return out;
}

export function allLocked(votes: Votes): boolean {
  return POSITIONS.every((p) => votes[p].state.status === 'locked');
}

/** Frames a capture reads before it stops: enough for a shaky hand or a glare on one frame to be outvoted. */
export const CAPTURE_FRAMES = 10;

/** A capture that cannot read enough frames (a slow phone) stops after this long with what it has. */
export const CAPTURE_TIMEOUT_MS = 4000;

/** A capture is over once it has read its frames, or earlier when every position has locked. */
export function captureDone(votes: Votes, frames: number): boolean {
  return frames >= CAPTURE_FRAMES || allLocked(votes);
}
