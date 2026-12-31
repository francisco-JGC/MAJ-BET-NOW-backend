import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';

import { Roles } from '../../../../auth/infrastructure/http/decorators/roles.decorator';
import { UserRole } from '../../../../users/domain/value-objects/user-role';
import type { DrawScheduleOutput } from '../../../application/dtos/draw-schedule.output';
import { CreateDrawSchedule } from '../../../application/use-cases/create-draw-schedule.use-case';
import { DeleteDrawSchedule } from '../../../application/use-cases/delete-draw-schedule.use-case';
import {
  RestoreGameScheduleDefaults,
  SaveGameScheduleDefaults,
  type GameScheduleDefaultsOutput,
} from '../../../application/use-cases/game-schedule-defaults.use-case';
import { ListDrawSchedules } from '../../../application/use-cases/list-draw-schedules.use-case';
import { UpdateDrawSchedule } from '../../../application/use-cases/update-draw-schedule.use-case';
import { CreateDrawScheduleHttpDto } from '../dtos/create-draw-schedule-http.dto';
import { UpdateDrawScheduleHttpDto } from '../dtos/update-draw-schedule-http.dto';

@Controller()
export class DrawSchedulesController {
  constructor(
    private readonly listDrawSchedules: ListDrawSchedules,
    private readonly createDrawSchedule: CreateDrawSchedule,
    private readonly updateDrawSchedule: UpdateDrawSchedule,
    private readonly deleteDrawSchedule: DeleteDrawSchedule,
    private readonly restoreDefaults: RestoreGameScheduleDefaults,
    private readonly saveDefaults: SaveGameScheduleDefaults,
  ) {}

  @Get('games/:gameId/schedules')
  list(
    @Param('gameId', new ParseUUIDPipe()) gameId: string,
  ): Promise<DrawScheduleOutput[]> {
    return this.listDrawSchedules.execute(gameId);
  }

  /// Vuelve los horarios del juego a su configuración por defecto.
  /// Solo admin: redefine los sorteos de TODOS los puestos a la vez.
  @Post('games/:gameId/schedules/restore-defaults')
  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  restore(
    @Param('gameId', new ParseUUIDPipe()) gameId: string,
  ): Promise<GameScheduleDefaultsOutput> {
    return this.restoreDefaults.execute({ gameId });
  }

  /// Fija los horarios actuales como el nuevo por defecto.
  @Post('games/:gameId/schedules/save-as-default')
  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  saveAsDefault(
    @Param('gameId', new ParseUUIDPipe()) gameId: string,
  ): Promise<GameScheduleDefaultsOutput> {
    return this.saveDefaults.execute({ gameId });
  }

  @Post('games/:gameId/schedules')
  @Roles(UserRole.ADMIN)
  create(
    @Param('gameId', new ParseUUIDPipe()) gameId: string,
    @Body() dto: CreateDrawScheduleHttpDto,
  ): Promise<DrawScheduleOutput> {
    return this.createDrawSchedule.execute({
      gameId,
      dayOfWeek: dto.dayOfWeek,
      drawTime: dto.drawTime,
      cutoffMinutes: dto.cutoffMinutes,
    });
  }

  @Patch('schedules/:id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateDrawScheduleHttpDto,
  ): Promise<DrawScheduleOutput> {
    return this.updateDrawSchedule.execute({
      id,
      dayOfWeek: dto.dayOfWeek,
      drawTime: dto.drawTime,
      cutoffMinutes: dto.cutoffMinutes,
      isActive: dto.isActive,
    });
  }

  @Delete('schedules/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(204)
  async remove(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.deleteDrawSchedule.execute(id);
  }
}
