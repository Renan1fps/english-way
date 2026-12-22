import { applyDecorators } from '@nestjs/common';
import { IsUrl, MaxLength } from 'class-validator';

export const URL_MAX_LENGTH = 2048;

/** A link a browser can open, such as a video call. */
export const IsWebUrl = () =>
  applyDecorators(
    IsUrl({ protocols: ['http', 'https'], require_protocol: true }),
    MaxLength(URL_MAX_LENGTH),
  );
