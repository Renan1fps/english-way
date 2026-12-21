/** Data of a job started by its cron schedule. */
export type CronPayload = {
  /** ISO instant of the occurrence, so that a retry or a re-run computes the same thing. */
  scheduledFor: string;
};

/**
 * Every job name and the data it carries. A module adds its own by declaration merging:
 *
 *     declare module '../../common/jobs' {
 *       interface JobPayloads { 'billing.create-charge': { chargeId: string } }
 *     }
 */
export interface JobPayloads {
  'system.heartbeat': CronPayload;
}

/** Queue names follow `<module>.<action>`. */
export type JobName = keyof JobPayloads;
