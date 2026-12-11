import { DataSource, EntityTarget, ObjectLiteral } from "typeorm";
import { DriverUtils } from "typeorm/driver/DriverUtils.js";

import { EntityColumn } from "../types/app/types.js";

/**
 * This function removes the aliases that are returned when using createQueryBuilder's getRawMany/getRawOne outputs.
 * Where aliases specified in the createQueryBuilder Method like `'u'` are removed from column names recieved like
 * `'u_user_id' => 'user_id'`
 * @param rows - takes data you get from getRawMany or getRaw to remove alias
 * @returns array of data objects without aliases added by createQueryBuilder
 */
export function removeAliases(rows: Record<string, unknown>[]) {
  return rows.map((row) => {
    const result: Record<string, unknown> = {};

    for (const key in row) {
      result[key.substring(key.indexOf("_") + 1)] = row[key];
    }

    return result;
  });
}

/**
 * Builds a simple lookup map from raw SQL column keys (plain `snake_case` or
 * alias-prefixed) to their corresponding TypeORM `ColumnMetadata`.
 *
 * @param dataSource - Active TypeORM `DataSource`.
 * @param entity - Target entity class or schema.
 * @param alias - Optional `SelectQueryBuilder` table alias (e.g. `"wb"`). Omit for unaliased `SELECT *` queries.
 * @returns Map keyed by raw SQL column name (`Map<rawSqlKey, EntityColumn>`).
 */
export function getEntityColumnMap<T extends ObjectLiteral>(
  dataSource: DataSource,
  entity: EntityTarget<T>,
  alias?: string | undefined,
): Map<string, EntityColumn> {
  const metadata = dataSource.getMetadata(entity);
  const driver = dataSource.driver;
  const columnMap = new Map<string, EntityColumn>();

  for (const col of metadata.columns) {
    const rawKey = alias
      ? DriverUtils.buildAlias(driver, {}, alias, col.databaseName)
      : col.databaseName;

    columnMap.set(rawKey, col);
  }

  return columnMap;
}

/**
 * Hydrates raw rows from `getRawMany()` into plain JavaScript objects by mapping
 * database column names to entity property names and applying driver type parsing
 * plus entity `@Column` `ValueTransformer`s—bypassing entity class instantiation
 * and relation/event overhead.
 *
 * Extra computed or joined columns not present on the entity metadata are preserved
 * with their original raw keys.
 *
 * @template T - Expected hydrated row shape.
 * @param dataSource - Active TypeORM `DataSource`.
 * @param entityOrMap - Entity class/schema, or a pre-built column map from {@link getEntityColumnMap}.
 * @param rawRows - Raw result rows returned by `getRawMany()`.
 * @param alias - Optional `SelectQueryBuilder` table alias (e.g. `"wb"`). Only used when passing an `EntityTarget`; ignored when passing a pre-built `Map`.
 * @returns Array of plain objects with entity property names and JS-typed values.
 *
 * @example
 * // 1. Unaliased QueryBuilder: createQueryBuilder("").select("*").getRawMany()
 * const rows = hydrateRawRows<Workbench>(dataSource, Workbench, rawRows);
 *
 * @example
 * // 2. Aliased QueryBuilder: createQueryBuilder("wb").getRawMany()
 * const rows = hydrateRawRows<Workbench>(dataSource, Workbench, rawRows, "wb");
 *
 * @example
 * // 3. Pre-built map reused across a batch loop
 * const txMap = getEntityColumnMap(dataSource, Transaction, "tx");
 * const rows = hydrateRawRows<Transaction>(dataSource, txMap, rawRows);
 */
export function hydrateRawRows<T extends ObjectLiteral>(
  dataSource: DataSource,
  entity: EntityTarget<T>,
  rawRows: Record<string, unknown>[],
  alias?: string | undefined,
): T[];
export function hydrateRawRows<T extends ObjectLiteral>(
  dataSource: DataSource,
  columnMap: Map<string, EntityColumn>,
  rawRows: Record<string, unknown>[],
): T[];
export function hydrateRawRows<T extends ObjectLiteral>(
  dataSource: DataSource,
  entityOrMap: EntityTarget<T> | Map<string, EntityColumn>,
  rawRows: Record<string, unknown>[],
  alias?: string | undefined,
): T[] {
  const driver = dataSource.driver;
  const columnMap =
    entityOrMap instanceof Map
      ? entityOrMap
      : getEntityColumnMap(dataSource, entityOrMap, alias);

  const hydratedRows: T[] = [];

  for (const raw of rawRows) {
    const row: Record<string, unknown> = {};

    for (const rawKey in raw) {
      const col = columnMap.get(rawKey);
      if (col) {
        row[col.propertyName] = driver.prepareHydratedValue(raw[rawKey], col);
      } else {
        row[rawKey] = raw[rawKey];
      }
    }

    hydratedRows.push(row as T);
  }

  return hydratedRows;
}
