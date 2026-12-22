// AppConfigModule is not re-exported: importing it validates the environment, which a unit test of
// anything that only needs AppConfig must not require.
export { AppConfig } from './app-config';
export type { StorageSettings } from './app-config';
export { PLAN_INTERVALS } from './env.schema';
export type { SubscriptionPlan } from './env.schema';
