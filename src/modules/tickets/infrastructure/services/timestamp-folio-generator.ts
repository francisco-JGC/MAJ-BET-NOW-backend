import { randomBytes } from 'crypto';

import { Injectable } from '@nestjs/common';

import type { FolioGenerator } from '../../application/ports/folio-generator.port';

/**
 * Bytes aleatorios del sufijo. Con 3 bytes el sufijo tiene 16.777.216
 * valores (antes 2 bytes = 65.536, 256x menos).
 *
 * Por qué importa: el tramo de timestamp son los 6 últimos dígitos base36
 * de `Date.now()`, y eso CICLA cada 36^6 ms (~25,2 días). O sea que no
 * identifica un instante absoluto: dos boletos separados por un múltiplo
 * exacto de 25,2 días comparten ese tramo, y entonces lo único que los
 * distingue es el sufijo. Con 2 bytes, a 14M de boletos la probabilidad de
 * que alguna pareja chocara era ~69%; con 3 bytes baja a ~0,27%.
 *
 * El folio pasa de 10 a 12 caracteres. La columna es varchar(20), no hay
 * validaciones de largo y la búsqueda es por prefijo, así que los folios
 * viejos de 10 siguen funcionando sin migrar nada.
 */
const SUFFIX_BYTES = 3;

/** Dígitos base36 del timestamp. Ver nota de arriba: cicla cada ~25 días. */
const TIMESTAMP_CHARS = 6;

@Injectable()
export class TimestampFolioGenerator implements FolioGenerator {
  generate(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const suffix = randomBytes(SUFFIX_BYTES).toString('hex').toUpperCase();
    return `${timestamp.slice(-TIMESTAMP_CHARS)}${suffix}`;
  }
}
