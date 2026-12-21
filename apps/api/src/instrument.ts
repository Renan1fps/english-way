// Must be the first import of every entrypoint, so that Sentry can instrument later imports.
import './common/config/load-env';
import { initSentry } from './common/observability/sentry';

initSentry(process.env);
