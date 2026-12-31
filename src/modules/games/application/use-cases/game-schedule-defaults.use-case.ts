import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import type { UseCase } from '../../../../shared/application/use-case';
import { NotFoundError } from '../../../../shared/domain/errors/domain.error';
import {
  GAMES_REPOSITORY,
  type GamesRepository,
} from '../../domain/repositories/games.repository';

export interface GameScheduleDefaultsInput {
  gameId: string;
}

export interface GameScheduleDefaultsOutput {
  /** Horarios que quedaron vigentes tras la operación. */
  count: number;
}

/**
 * Devuelve los horarios de un juego a su configuración por defecto.
 *
 * Caso de uso real: se corren los sorteos por un feriado y después hay que
 * volver a lo de siempre. Sin esto había que acordarse de memoria cuáles
 * eran las horas y los minutos de cierre de cada juego.
 *
 * Se hace en UNA transacción: un borrado sin su inserción dejaría al juego
 * sin sorteos, y eso bloquea la venta por completo.
 *
 * Importante: NO toca `draw_results` ni los boletos ya emitidos. Los
 * horarios solo definen los sorteos futuros; un boleto guarda su `draw_at`
 * resuelto, así que restaurar no reescribe el pasado.
 */
@Injectable()
export class RestoreGameScheduleDefaults
  implements UseCase<GameScheduleDefaultsInput, GameScheduleDefaultsOutput>
{
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(GAMES_REPOSITORY) private readonly games: GamesRepository,
  ) {}

  async execute(
    input: GameScheduleDefaultsInput,
  ): Promise<GameScheduleDefaultsOutput> {
    const game = await this.games.findById(input.gameId);
    if (!game) throw new NotFoundError('Game', input.gameId);

    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query<Array<{ count: string }>>(
        `SELECT COUNT(*)::text AS count
           FROM draw_schedule_defaults WHERE game_id = $1::uuid`,
        [input.gameId],
      );
      const available = Number(rows[0]?.count ?? 0);
      if (available === 0) {
        // Sin respaldo, borrar dejaría el juego sin sorteos y sin forma de
        // volver atrás. Mejor fallar y que el admin guarde un default.
        throw new NotFoundError(
          'DrawScheduleDefaults',
          `${input.gameId} (el juego no tiene configuración por defecto guardada)`,
        );
      }

      await manager.query(`DELETE FROM draw_schedules WHERE game_id = $1::uuid`, [
        input.gameId,
      ]);
      await manager.query(
        `INSERT INTO draw_schedules
           (id, game_id, day_of_week, draw_time, cutoff_minutes, is_active)
         SELECT gen_random_uuid(), d.game_id, d.day_of_week, d.draw_time,
                d.cutoff_minutes, d.is_active
           FROM draw_schedule_defaults d
          WHERE d.game_id = $1::uuid`,
        [input.gameId],
      );
      return { count: available };
    });
  }
}

/**
 * Fija los horarios actuales de un juego como su nueva configuración por
 * defecto. Para cuando un cambio deja de ser excepcional y pasa a ser el
 * horario normal.
 */
@Injectable()
export class SaveGameScheduleDefaults
  implements UseCase<GameScheduleDefaultsInput, GameScheduleDefaultsOutput>
{
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(GAMES_REPOSITORY) private readonly games: GamesRepository,
  ) {}

  async execute(
    input: GameScheduleDefaultsInput,
  ): Promise<GameScheduleDefaultsOutput> {
    const game = await this.games.findById(input.gameId);
    if (!game) throw new NotFoundError('Game', input.gameId);

    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query<Array<{ count: string }>>(
        `SELECT COUNT(*)::text AS count
           FROM draw_schedules WHERE game_id = $1::uuid`,
        [input.gameId],
      );
      const current = Number(rows[0]?.count ?? 0);
      if (current === 0) {
        // Guardar "sin horarios" como default convertiría el botón de
        // restaurar en una forma de dejar el juego sin sorteos.
        throw new NotFoundError(
          'DrawSchedules',
          `${input.gameId} (el juego no tiene horarios que guardar)`,
        );
      }

      await manager.query(
        `DELETE FROM draw_schedule_defaults WHERE game_id = $1::uuid`,
        [input.gameId],
      );
      await manager.query(
        `INSERT INTO draw_schedule_defaults
           (id, game_id, day_of_week, draw_time, cutoff_minutes, is_active)
         SELECT gen_random_uuid(), s.game_id, s.day_of_week, s.draw_time,
                s.cutoff_minutes, s.is_active
           FROM draw_schedules s
          WHERE s.game_id = $1::uuid`,
        [input.gameId],
      );
      return { count: current };
    });
  }
}
