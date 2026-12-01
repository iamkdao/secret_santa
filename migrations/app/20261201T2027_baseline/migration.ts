#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/217245267079504d7fd3beaa21c0340975447aa08ddb20473f3b0ef2f284d0c1/contract';
import endContract from '../../snapshots/217245267079504d7fd3beaa21c0340975447aa08ddb20473f3b0ef2f284d0c1/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  createCollection,
  createIndex,
} from '@prisma/orm-mongo/migration';

class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      createCollection('drawResults', {
        validator: {
          $jsonSchema: {
            additionalProperties: false,
            bsonType: 'object',
            properties: {
              _id: { bsonType: 'objectId' },
              recipientId: { bsonType: 'objectId' },
              userId: { bsonType: 'objectId' },
            },
            required: ['_id', 'recipientId', 'userId'],
          },
        },
        validationLevel: 'strict',
        validationAction: 'error',
      }),
      createCollection('eventSettings', {
        validator: {
          $jsonSchema: {
            additionalProperties: false,
            bsonType: 'object',
            properties: {
              _id: { bsonType: 'string' },
              feedReleasesAt: { bsonType: ['null', 'date'] },
              rosterLocked: { bsonType: 'bool' },
              wheelOpensAt: { bsonType: ['null', 'date'] },
              writeVersion: { bsonType: 'int' },
            },
            required: ['_id', 'rosterLocked', 'writeVersion'],
          },
        },
        validationLevel: 'strict',
        validationAction: 'error',
      }),
      createCollection('posts', {
        validator: {
          $jsonSchema: {
            additionalProperties: false,
            bsonType: 'object',
            properties: {
              _id: { bsonType: 'objectId' },
              content: { bsonType: ['null', 'string'] },
              createdAt: { bsonType: 'date' },
              image: { bsonType: ['null', 'binData'] },
              imageKey: { bsonType: ['null', 'string'] },
              imageType: { bsonType: ['null', 'string'] },
              userId: { bsonType: 'objectId' },
            },
            required: ['_id', 'createdAt', 'userId'],
          },
        },
        validationLevel: 'strict',
        validationAction: 'error',
      }),
      createCollection('sessions', {
        validator: {
          $jsonSchema: {
            additionalProperties: false,
            bsonType: 'object',
            properties: {
              _id: { bsonType: 'objectId' },
              tokenHash: { bsonType: 'string' },
              userId: { bsonType: 'objectId' },
            },
            required: ['_id', 'tokenHash', 'userId'],
          },
        },
        validationLevel: 'strict',
        validationAction: 'error',
      }),
      createCollection('users', {
        validator: {
          $jsonSchema: {
            additionalProperties: false,
            bsonType: 'object',
            properties: {
              _id: { bsonType: 'objectId' },
              dob: { bsonType: 'date' },
              isAdmin: { bsonType: 'bool' },
              name: { bsonType: 'string' },
              passwordHash: { bsonType: 'string' },
              username: { bsonType: 'string' },
            },
            required: ['_id', 'dob', 'isAdmin', 'name', 'passwordHash', 'username'],
          },
        },
        validationLevel: 'strict',
        validationAction: 'error',
      }),
      createCollection('wishlistItems', {
        validator: {
          $jsonSchema: {
            additionalProperties: false,
            bsonType: 'object',
            properties: {
              _id: { bsonType: 'objectId' },
              image: { bsonType: ['null', 'binData'] },
              imageKey: { bsonType: ['null', 'string'] },
              imageType: { bsonType: ['null', 'string'] },
              link: { bsonType: ['null', 'string'] },
              name: { bsonType: 'string' },
              priceCents: { bsonType: 'int' },
              wishlistId: { bsonType: 'objectId' },
            },
            required: ['_id', 'name', 'priceCents', 'wishlistId'],
          },
        },
        validationLevel: 'strict',
        validationAction: 'error',
      }),
      createCollection('wishlists', {
        validator: {
          $jsonSchema: {
            additionalProperties: false,
            bsonType: 'object',
            properties: {
              _id: { bsonType: 'objectId' },
              budgetCents: { bsonType: 'int' },
              userId: { bsonType: 'objectId' },
            },
            required: ['_id', 'budgetCents', 'userId'],
          },
        },
        validationLevel: 'strict',
        validationAction: 'error',
      }),
      createIndex('drawResults', [{ direction: 1, field: 'userId' }], {
        name: 'userId_1',
        unique: true,
      }),
      createIndex('drawResults', [{ direction: 1, field: 'recipientId' }], {
        name: 'recipientId_1',
        unique: true,
      }),
      createIndex('posts', [{ direction: 1, field: 'createdAt' }], { name: 'createdAt_1' }),
      createIndex(
        'posts',
        [
          { direction: 1, field: 'userId' },
          { direction: 1, field: 'createdAt' },
        ],
        { name: 'userId_1_createdAt_1' },
      ),
      createIndex('sessions', [{ direction: 1, field: 'tokenHash' }], {
        name: 'tokenHash_1',
        unique: true,
      }),
      createIndex('sessions', [{ direction: 1, field: 'userId' }], { name: 'userId_1' }),
      createIndex('users', [{ direction: 1, field: 'username' }], {
        name: 'username_1',
        unique: true,
      }),
      createIndex('wishlistItems', [{ direction: 1, field: 'wishlistId' }], {
        name: 'wishlistId_1',
      }),
      createIndex('wishlists', [{ direction: 1, field: 'userId' }], {
        name: 'userId_1',
        unique: true,
      }),
    ];
  }
}

export default M;
MigrationCLI.run(import.meta.url, M);
