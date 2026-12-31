import { t } from '../core/lang';
import * as ar from './dialogue.ar';
import * as en from './dialogue.en';
export type { Cue, Neighbour, Speaker } from './dialogue.ar';
export const DIALOGUE: Record<ar.Cue, readonly string[]> = t<Record<ar.Cue, readonly string[]>>(ar.DIALOGUE, en.DIALOGUE);
export const SPEAKERS: Record<ar.Speaker, string> = t<Record<ar.Speaker, string>>(ar.SPEAKERS, en.SPEAKERS);
