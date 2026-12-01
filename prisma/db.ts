import 'dotenv/config';
import mongo from '@prisma/orm-mongo/runtime';
import { contractFromJson } from '@prisma/orm-mongo/static';
import type { Contract } from './contract.js';
import contractJson from './contract.json' with { type: 'json' };
import type { MongoClient } from 'mongodb';

export const contract = contractFromJson<Contract>(contractJson);

export const db = mongo({
  contract,
  url: process.env['DATABASE_URL']!,
});

export function bindPrisma(mongoClient: MongoClient, dbName: string) {
  return mongo({ contract, mongoClient, dbName });
}
