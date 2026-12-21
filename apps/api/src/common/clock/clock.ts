/** The only source of the current time. Inject it instead of calling `new Date()`. */
export abstract class Clock {
  abstract now(): Date;
}
