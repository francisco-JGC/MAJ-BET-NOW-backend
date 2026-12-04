/**
 * Índice único que protege `tickets.folio` (creado en la migración
 * `1783785465404-AddTickets`). Se compara por nombre para distinguir este
 * choque del de `client_request_id`, que significa otra cosa.
 */
export const FOLIO_UNIQUE_INDEX = 'IDX_a7ecdf58d46238138f1f4b0b43';

/**
 * Intentos totales de guardado ante choque de folio. Un choque ya es
 * rarísimo (ver `TimestampFolioGenerator`); que fallen tres folios
 * independientes seguidos es inconcebible en la práctica.
 */
export const MAX_FOLIO_ATTEMPTS = 3;

/**
 * Reconoce la violación del UNIQUE sobre `folio`. A diferencia del choque
 * de `client_request_id` —que significa "esta venta ya existe"— un folio
 * repetido es pura mala suerte del generador: la venta es legítima y hay
 * que reintentarla con otro folio, no devolver el boleto ajeno.
 *
 * Vive acá, y no dentro de un caso de uso, porque hay más de un camino que
 * emite folios contra la misma tabla y el mismo índice.
 */
export function isDuplicateFolioError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const anyErr = err as { code?: string; constraint?: string; message?: string };
  // Postgres 23505 = unique_violation.
  if (anyErr.code !== '23505') return false;
  // El mensaje de Postgres cita el NOMBRE DEL ÍNDICE, no la columna
  // ("...violates unique constraint \"IDX_a7ec...\""), así que buscar
  // "folio" en el texto no alcanza — verificado contra Postgres real.
  // Se mantiene como último recurso por si algún driver no completa
  // `constraint` o el índice se renombra a algo que sí nombre la columna.
  const message = anyErr.message ?? '';
  return (
    anyErr.constraint === FOLIO_UNIQUE_INDEX ||
    message.includes(FOLIO_UNIQUE_INDEX) ||
    message.includes('folio')
  );
}
