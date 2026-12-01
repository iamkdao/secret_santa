#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/217245267079504d7fd3beaa21c0340975447aa08ddb20473f3b0ef2f284d0c1/contract';
import startContract from '../../snapshots/217245267079504d7fd3beaa21c0340975447aa08ddb20473f3b0ef2f284d0c1/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/fac407136538385ae753e9fdff084a14eb6b317a987842bcc29c92e403c2de07/contract';
import endContract from '../../snapshots/fac407136538385ae753e9fdff084a14eb6b317a987842bcc29c92e403c2de07/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, dropCollection, dropIndex } from '@prisma/orm-mongo/migration';

class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      dropIndex('sessions', [{ direction: 1, field: 'tokenHash' }], {
        name: 'tokenHash_1',
        unique: true,
      }),
      dropIndex('sessions', [{ direction: 1, field: 'userId' }], { name: 'userId_1' }),
      dropCollection('sessions'),
    ];
  }
}

export default M;
MigrationCLI.run(import.meta.url, M);
