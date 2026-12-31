import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Horarios "por defecto" de cada juego, para poder volver atrás después de
 * tocarlos por una fecha especial (feriado, final de fútbol, etc.).
 *
 * El default NO se hardcodea: la migración copia lo que cada instalación
 * tenga HOY en `draw_schedules`. Es deliberado — el `DEFAULT_SCHEDULE` del
 * seed quedó desactualizado respecto a producción (cierres de Tica y
 * Tresmonazo, horas de Primera), así que sembrar desde ahí habría
 * "restaurado" horarios que nunca fueron los vigentes. Y como loteria y
 * majbetnow difieren de verdad, copiar el estado real es lo único que da
 * el default correcto en ambos sin mantener dos listas a mano.
 */
export class AddDrawScheduleDefaults1784240000000
  implements MigrationInterface
{
  name = 'AddDrawScheduleDefaults1784240000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "draw_schedule_defaults" (
        "id"             uuid PRIMARY KEY,
        "game_id"        uuid NOT NULL,
        "day_of_week"    smallint,
        "draw_time"      character varying(5) NOT NULL,
        "cutoff_minutes" integer NOT NULL DEFAULT 2,
        "is_active"      boolean NOT NULL DEFAULT true,
        "created_at"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "FK_draw_schedule_defaults_game"
          FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_draw_schedule_defaults_game" ON "draw_schedule_defaults" ("game_id")`,
    );

    // Semilla = estado actual. `gen_random_uuid()` y no el id original:
    // son filas distintas y compartir id confundiría cualquier join futuro.
    await queryRunner.query(`
      INSERT INTO "draw_schedule_defaults"
        ("id", "game_id", "day_of_week", "draw_time", "cutoff_minutes", "is_active")
      SELECT gen_random_uuid(), ds."game_id", ds."day_of_week",
             ds."draw_time", ds."cutoff_minutes", ds."is_active"
        FROM "draw_schedules" ds
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_draw_schedule_defaults_game"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "draw_schedule_defaults"`);
  }
}
