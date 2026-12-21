/** A policy value breaks an invariant. Services map it to an HTTP error. */
export class PolicyInvalidError extends Error {
  constructor(
    readonly field: string,
    requirement: string,
  ) {
    super(`Invalid policy: ${field} must be ${requirement}`);
    this.name = 'PolicyInvalidError';
  }
}
