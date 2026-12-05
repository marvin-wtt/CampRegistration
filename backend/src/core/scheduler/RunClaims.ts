/**
 * Decides which process runs a scheduled tick. Every instance schedules every
 * job; only the one whose claim succeeds runs it, so jobs stay single-run when
 * the app is scaled out.
 */
export abstract class RunClaims {
  /** `true` when this process may run job `name` for the tick at `tick`. */
  abstract claim(name: string, tick: Date): Promise<boolean>;
}
