/** Minimal stand-in for `cloudflare:workers` under Vitest. */
export class DurableObject {
  readonly ctx: DurableObjectState;
  readonly env: unknown;
  constructor(ctx: DurableObjectState, env: unknown) {
    this.ctx = ctx;
    this.env = env;
  }
}
