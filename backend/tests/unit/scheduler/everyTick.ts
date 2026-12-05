import { RunClaims } from '#core/scheduler/RunClaims';

/** Claims for a lone instance: every tick is this process's to run. */
export class EveryTick extends RunClaims {
  claim(): Promise<boolean> {
    return Promise.resolve(true);
  }
}
