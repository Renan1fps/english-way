import { Controller, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../../common/auth';
import { SubscriptionWebhooksService } from './subscription-webhooks.service';

@ApiTags('webhooks')
@Public()
@Controller('webhooks/subscriptions')
export class SubscriptionWebhooksController {
  constructor(private readonly webhooks: SubscriptionWebhooksService) {}

  @Post(':gateway')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Accepted; applied asynchronously' })
  @ApiUnauthorizedResponse({ description: 'INVALID_SIGNATURE' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  receive(@Param('gateway') gateway: string, @Req() request: Request): Promise<void> {
    const headers = Object.fromEntries(
      Object.entries(request.headers).map(([name, value]) => [name, String(value)]),
    );
    // configureApp keeps the body of this route as the bytes that were signed.
    const rawBody = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
    return this.webhooks.receive({ gateway, headers, rawBody });
  }
}
