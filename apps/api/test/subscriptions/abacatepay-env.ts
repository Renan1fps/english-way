// Imported before the application, which reads the environment as soon as it is loaded. Jest gives
// each test file a `process.env` of its own, so nothing leaks to the others.
import { WEBHOOK_SECRET } from './abacatepay-payloads';

Object.assign(process.env, {
  SUBSCRIPTION_BILLING_PROVIDER: 'abacatepay',
  ABACATEPAY_API_KEY: 'abc_dev_integration',
  ABACATEPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
  ABACATEPAY_PRODUCT_INICIO: 'prod_i',
  ABACATEPAY_PRODUCT_PROFISSIONAL: 'prod_p',
  ABACATEPAY_PRODUCT_SEM_LIMITE: 'prod_s',
});
