// AppConfigModule is not re-exported: importing it validates the environment, which a unit test of
// anything that only needs AppConfig must not require.
export { AppConfig } from './app-config';
export type { AbacatePaySettings, StorageSettings } from './app-config';
