import {
  DataSource,
  EntityManager,
  ObjectLiteral,
  InsertResult,
  QueryDeepPartialEntity,
} from "typeorm";

import config from "../config/env.js";

/**
 * Universally handles chunked insertion with built-in transaction safety.
 *
 * @param executor - Pass a DataSource to run in its own transaction, or an EntityManager to join an active one.
 * @param entityTarget - The TypeORM entity class (e.g., Workbench).
 * @param records - The full array of records you want to insert.
 * @param batchSize - The max number of rows per insert query (defaults to 1000).
 */
export async function safeChunkInsert<T extends ObjectLiteral>(
  executor: DataSource | EntityManager,
  entityTarget: new () => T,
  records: QueryDeepPartialEntity<T>[],
  batchSize: number = config.DB_BATCH_CHUNK_SIZE,
): Promise<InsertResult[]> {
  if (!records || records.length === 0) {
    return [];
  }

  const executeBatch = async (
    manager: EntityManager,
  ): Promise<InsertResult[]> => {
    const repository = manager.getRepository(entityTarget);
    const results: InsertResult[] = [];

    for (let i = 0; i < records.length; i += batchSize) {
      const chunk = records.slice(i, i + batchSize);
      if (chunk.length === 0) continue;

      const result = await repository.insert(chunk);
      results.push(result);
    }

    return results;
  };

  // Scenario 1: Join an already active transaction session
  if (executor instanceof EntityManager) {
    return await executeBatch(executor);
  }

  // Scenario 2: Wrap standalone chunks in a fresh transaction boundary
  return await executor.transaction(async (manager) => {
    return await executeBatch(manager);
  });
}
