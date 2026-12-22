import { Controller, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiNoContentResponse, ApiNotFoundResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { API_PREFIX } from '../../app.setup';
import { Public } from '../../common/auth';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { ProblemException } from '../../common/errors';
import { FakePaymentGateway } from './gateways/fake.gateway';
import { PaymentGatewayRegistry } from './gateways/payment-gateway.registry';

/** Plays the payer in development: there is nothing to pay at the fake gateway. */
@ApiTags('dev')
@Public()
@Controller('dev/fake-gateway')
export class FakeGatewayController {
  constructor(
    private readonly fake: FakePaymentGateway,
    private readonly registry: PaymentGatewayRegistry,
    private readonly clock: Clock,
    private readonly config: AppConfig,
  ) {}

  @Post('charges/:externalChargeId/pay')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'A signed `paid` webhook was delivered' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND, always in production' })
  async pay(
    @Param('externalChargeId') externalChargeId: string,
    @Req() request: Request,
  ): Promise<void> {
    if (this.config.isProduction || this.registry.current.name !== this.fake.name) {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    const { headers, rawBody } = this.fake.signWebhook({
      // Fixed per charge, so paying twice is a redelivery.
      externalEventId: `fake_evt_paid_${externalChargeId}`,
      externalChargeId,
      type: 'paid',
      occurredAt: this.clock.now(),
    });
    // To this same server, so the delivery goes through the real webhook route.
    const origin = `http://127.0.0.1:${request.socket.localPort}`;
    const url = `${origin}/${API_PREFIX}/webhooks/payments/${this.fake.name}`;
    const response = await fetch(url, { method: 'POST', headers, body: new Uint8Array(rawBody) });
    if (!response.ok) throw new Error(`Webhook delivery failed with ${response.status}`);
  }
}
