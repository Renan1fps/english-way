import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiFoundResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPaymentRequiredResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, RequiresFeature, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { CalendarConnectionsService } from './calendar-connections.service';
import { CALENDAR_STATE_COOKIE, CalendarOauthService } from './calendar-oauth.service';
import { CalendarDto, UpdateCalendarDto } from './dto/calendar.dto';

// Google appends parameters of its own to the callback, so it takes no DTO.
function text(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@ApiPaymentRequiredResponse({ description: 'PLAN_FEATURE_REQUIRED, SUBSCRIPTION_REQUIRED' })
@UseGuards(TeacherGuard)
@Controller('teacher/calendar')
export class CalendarController {
  constructor(
    private readonly connections: CalendarConnectionsService,
    private readonly oauth: CalendarOauthService,
  ) {}

  @Get('connect')
  @RequiresFeature('calendar')
  @ApiFoundResponse({ description: 'To Google, or to /app/configuracoes?calendar=erro' })
  connect(@CurrentTeacher() { teacherId }: TeacherContext, @Res() response: Response): void {
    response.redirect(this.oauth.start(teacherId, response));
  }

  @Get('callback')
  @RequiresFeature('calendar')
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiFoundResponse({ description: 'To /app/configuracoes?calendar=ok, or calendar=erro' })
  async callback(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const { code, state } = request.query;
    const cookie = text(request.cookies?.[CALENDAR_STATE_COOKIE]);
    const callback = { code: text(code), state: text(state), cookie };
    response.redirect(await this.oauth.finish(teacherId, callback, response));
  }

  @Get()
  @ApiOkResponse({ type: CalendarDto })
  read(@CurrentTeacher() { teacherId }: TeacherContext): Promise<CalendarDto> {
    return this.connections.describe(teacherId);
  }

  @Patch()
  @RequiresFeature('calendar')
  @ApiOkResponse({ type: CalendarDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND: not connected' })
  update(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() { createMeetLinks }: UpdateCalendarDto,
  ): Promise<CalendarDto> {
    return this.connections.setMeetLinks(teacherId, createMeetLinks);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Events already created stay in the calendar' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND: not connected' })
  async disconnect(@CurrentTeacher() { teacherId }: TeacherContext): Promise<void> {
    await this.connections.disconnect(teacherId);
  }
}
