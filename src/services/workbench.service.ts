/***
 * === Entities ===
 * workbench table --> if published fetch data from transaction entity otherwise fetch from workbench entity
 * workbench header --> same table with only status changed as published or WIP
 * workbench summary view
 *
 *
 * === Scope Level ===
 * createScope; // creates a new scope with header and workbench records. --> done
 * deleteScope; // removes scope and workbench/transaction table entries. full scope cleanup
 * getScope; // Takes scope and sees if transactions is published or working and returns records accordingly.
 * getScopeSummary;
 *
 * === Header Level ===
 * createHeader; // creates header record --> done
 * updateHeader; // Only can be used for header status updates --> done
 * deleteHeader; // Delete header record --> done
 * getHeader; // Fetches header record --> done
 * getAllheader; // Fetches all Header records for a user --> done
 *
 * === Workbench Level ===
 * createWorkbench; // creates entries in workbench table. --> done
 * updateWorkbench; // updates only working workbench table. --> done
 * publishWorkbench; // publish transactions entities from workbench to transaction.
 * deleteWorkbench; // remove workbench entries - works only for unpublished. --> done
 * getWorkbench; // Takes scope and returns records accordingly from workbench entity.
 * getWorkbenchSummary; //shows workbench summary details for the short info bar in the workbench screen with aggregations. -- direct mview fetch
 *
 * === Generic Data Refresh Level ===
 * refreshWorkbench; // refreshes worbench view and summary views -- direct mview fetch
 *-- refreshworkbench - checks for any operation changes and generates missing transactions returns records from view
 * workbenchEngine; // actual calculation engine that calculates values to be inserted into workbench --> done
 */

import { Logger } from "pino";
import {
  DataSource,
  EntityManager,
  Equal,
  FindOptionsWhere,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  ObjectLiteral,
  QueryFailedError,
  Repository,
} from "typeorm";

import { AccountService } from "./account.service.js";
import { AppLogger } from "./logger.service.js";
import { TransactionService } from "./transaction.service.js";
import { HeaderWorkflow, validateTransition } from "../Workflow.js";
import config from "../config/env.js";
import {
  DataType,
  OperationType,
  ScopeStatus,
  WbHeaderStatus,
} from "../enums/enum.js";
import { Header } from "../model/header.entity.js";
import { Workbench } from "../model/workbench.entity.js";
import { accountService, transactionService } from "../serviceContainer.js";
import {
  AccountGroupsTypes,
  createHeaderTypes,
  createScopeTypes,
  createWorkbenchTypes,
  deleteHeaderTypes,
  deleteWorkbenchTypes,
  getAllHeaderTypes,
  getHeaderTypes,
  isScopeDirtyTypes,
  publishWorkbenchTypes,
  updateHeaderTypes,
  updateWorkbenchTypes,
  workbenchEngineTypes,
} from "../types/app/types.js";
import { AppError } from "../utils/error.util.js";
import { generateNewID } from "../utils/generateID.util.js";
import { round4 } from "../utils/math.util.js";
import { safeChunkInsert } from "../utils/safeChunkInsert.util.js";
import { Transaction } from "../model/transaction.entity.js";

export class WorkbenchService {
  private logger: Logger;
  transactionService: TransactionService;
  accountService: AccountService;
  constructor(
    private readonly headerRepository: Repository<Header>,
    private readonly workbenchRepository: Repository<Workbench>,
    private readonly appDataSource: DataSource,
  ) {
    this.logger = AppLogger.getChildLogger("WorkbenchService");
    this.transactionService = transactionService;
    this.accountService = accountService;
  }

  /**
   * This method creates a full new scope with header and workbench records.
   * @param data - Takes scope data needed to generate a new scope.
   * @returns string confirmation of scope created successfullly.
   */
  async createScope(data: createScopeTypes) {
    try {
      return await this.appDataSource.transaction(
        async (manager: EntityManager) => {
          this.logger.info(
            `Creating New Scope - ${data.groupId} for period ${data.startDate} till ${data.endDate}`,
          );

          const wbId = await this.createHeader(data, manager);
          if (!wbId) throw new AppError("Header Not Created");
          this.logger.debug(`Header created with WbId - ${wbId}`);

          const workbenchMessage = await this.createWorkbench(
            { wbId, ...data },
            manager,
          );
          this.logger.debug(`Workbench Data created for WbId - ${wbId}`);

          if (!workbenchMessage)
            throw new AppError("Workbench Data Not Created");

          return workbenchMessage;
        },
      );
    } catch (error: unknown) {
      if (error instanceof QueryFailedError) {
        const driverErrorCode = error.driverError.code as string;
        if (driverErrorCode === "23505")
          throw new AppError("Operation already exists", 409, error);
      }
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function creates record in the header table for the specified record.
   * @param data - takes header scope data.
   * @param manager - Entity manager for that session that was used to start transaction in above scope.
   * @returns string confirmation of header created successfully.
   */
  async createHeader(data: createHeaderTypes, manager: EntityManager) {
    try {
      const repo = manager.getRepository(Header);

      /**
       * Here we are checking if there's any date overlap or any WIP-Non published scope.
       * if such WIP scope exists, that needs to be resolved before new scope workbench can be generated.
       */
      const conflictingCount = await repo.countBy([
        {
          groupId: data.groupId,
          userId: data.userId,
          startDate: LessThanOrEqual(data.endDate),
          endDate: MoreThanOrEqual(data.startDate),
          status: Not(WbHeaderStatus.Deleted),
        },
        {
          groupId: data.groupId,
          userId: data.userId,
          status: Not(WbHeaderStatus.Deleted),
        },
      ]);

      if (conflictingCount > 0) {
        throw new AppError(
          "An overlapping scope or active scope already exists",
          409,
        );
      }

      const wbId = await generateNewID("WB");
      const createHeaderObj = {
        wbId: wbId,
        status: WbHeaderStatus.New,
        scopeStatus: ScopeStatus.Saved,
        ...data,
      };
      const newHeaderData = repo.create(createHeaderObj);

      await repo.save(newHeaderData);

      return wbId;
    } catch (error: unknown) {
      if (error instanceof QueryFailedError) {
        const driverErrorCode = error.driverError.code as string;
        if (driverErrorCode === "23505")
          throw new AppError("Header already exists", 409, error);
      }
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function plainly inserts records into the workbench entity for the specified scope
   * @param data - takes workbench scope data that's needed to generate a new scope records
   * @param manager - Entity manager for that session that was used to start transaction in above scope.
   * @returns string confirmation of workbench data created successfully.
   */
  async createWorkbench(data: createWorkbenchTypes, manager: EntityManager) {
    try {
      this.logger.info(
        `Creating Workbench for wbId - ${data.wbId} with scope : groupId - ${data.groupId}, startDate - ${data.startDate}, endDate - ${data.endDate}`,
      );
      const repo = manager.getRepository(Workbench);
      const conflictingCount = await repo.countBy({
        wbId: data.wbId,
      });

      if (conflictingCount > 0) {
        throw new AppError("An overlapping scope already exists", 409);
      }

      const accountGroup = await this.accountService.getAccountGroup({
        groupId: data.groupId,
      });

      const accountIds: AccountGroupsTypes["accountId"][] = [];
      for (const account of accountGroup) {
        accountIds.push(account.accountId);
      }
      this.logger.debug(`Fetched accountIds for Wb - ${accountIds}`);

      // const generatedTransactionData =
      //   await this.transactionService.generateTransactionData({
      //     startDate: data.startDate,
      //     endDate: data.endDate,
      //     userId: data.userId,
      //     accountId: accountIds,
      //   });
      // this.logger.debug(`Fetched Generate Transaction Data for Scope`);

      // const accBalanceData = await this.accountService.getAccountBalances({
      //   userId: data.userId,
      //   accountIds: accountIds,
      // });
      // this.logger.debug(`Fetched Account Balances for required Scope`);

      const [generatedTransactionData, accBalanceData] = await Promise.all([
        this.transactionService.generateTransactionData({
          startDate: data.startDate,
          endDate: data.endDate,
          userId: data.userId,
          accountId: accountIds,
        }),
        this.accountService.getAccountBalances({
          userId: data.userId,
          accountIds: accountIds,
        }),
      ]);

      this.logger.debug(
        `Fetched Transactions and Account Balances in parallel`,
      );

      const accBalanceMap = new Map<string, number>();

      for (const acc of accBalanceData) {
        accBalanceMap.set(acc.accountId, acc.balance);
      }

      const transactionData = generatedTransactionData.map((tx) => ({
        ...tx,
        wbId: data.wbId,
      }));

      this.logger.debug(`Starting Workbench Engine for Scope`);
      const wbGeneratedData = await this.workbenchEngine({
        transactionData,
        accBalanceMap,
      });
      this.logger.debug(`Workbench Engine as returned the data to insert`);

      await safeChunkInsert(
        manager,
        Workbench,
        wbGeneratedData,
        config.DB_BATCH_CHUNK_SIZE,
      );

      this.logger.info(`Create Workbench Finished for Scope`);
      return `Workbench Records Created Successfully for Scope : groupId - ${data.groupId}, startDate - ${data.startDate}, endDate - ${data.endDate}`;
    } catch (error: unknown) {
      if (error instanceof QueryFailedError) {
        const driverErrorCode = error.driverError.code as string;
        if (driverErrorCode === "23505")
          throw new AppError("Operation already exists", 409, error);
      }
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function is purely a data calculation engine function where it takes pre-wb records and performs calculations over it.
   * @param data - takes generated operation records and account balances to calculate upon to generate required output
   * @returns wb record array near ready to be inserted into the workbench directly with whatever add-ons are needed for entity.
   */
  async workbenchEngine(data: workbenchEngineTypes) {
    try {
      const sortedRecords = data.transactionData.toSorted(
        (a, b) => a.transactionDate.getTime() - b.transactionDate.getTime(),
      );

      const groupedRecordsMap = Map.groupBy(
        sortedRecords,
        (record) => record.accountId,
      );

      const wbRecords: Record<string, unknown>[] = [];

      for (const [accountId, txs] of groupedRecordsMap) {
        let startBalance = data.accBalanceMap.get(accountId)!;
        if (startBalance === undefined) {
          throw new AppError(
            `Initial balance not found for account ID: ${accountId}`,
          );
        }
        let endBalance = startBalance;
        let calculatedAmount = 0;
        for (const tx of txs) {
          if (tx.dataType === DataType.Absolute) {
            calculatedAmount = tx.operatingAmount;
          } else if (tx.dataType === DataType.Percentage) {
            calculatedAmount = round4(
              round4(endBalance / 100) * tx.operatingAmount,
            );
          } else {
            throw new AppError(`Invalid Data Type Found : ${tx.dataType}`);
          }

          if (tx.operationType === OperationType.Debit) {
            endBalance = round4(endBalance - calculatedAmount);
          } else if (tx.operationType === OperationType.Credit) {
            endBalance = round4(endBalance + calculatedAmount);
          } else {
            throw new AppError(`Invalid Operation Type : ${tx.operationType}`);
          }

          const wbTxRecord: Record<string, unknown> = {
            ...tx,
            initialAmount: startBalance,
            endAmount: endBalance,
            // wbId: data.wbId,
            // transactionDate: tx.transactionDate,
            // operationId: tx.operationId,
            // accountId: tx.accountId,
            // operatingAmount: tx.operatingAmount,
            // operationType: tx.operationType,
            // dataType: tx.dataType,
          };

          startBalance = endBalance;

          wbRecords.push(wbTxRecord);
        }
      }

      return wbRecords;
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function is used to update the header metadata although header is considered immutable but only status column as an exception is allowed to be changed along with basic columns like createdby, modifiedby etc.
   * @param data - takes the data required to be updated in header
   * @returns string confirmation of header successfully updated
   */
  async updateHeader(data: updateHeaderTypes) {
    try {
      this.logger.info(`Updating Header for Scope : ${data.wbId}`);

      const wbId = data.wbId;
      const scopeStatus = data.scopeStatus ? data.scopeStatus : null;
      const status = data.status ? data.status : null;

      const currentHeaderData = await this.headerRepository.findOne({
        where: {
          wbId: wbId,
          status: Not(WbHeaderStatus.Deleted),
        },
        select: { wbId: true, status: true, scopeStatus: true },
      });

      if (!currentHeaderData) {
        throw new AppError(`Workbook header "${data.wbId}" not found`);
      }

      if (
        status &&
        !validateTransition(HeaderWorkflow, currentHeaderData.status, status)
      ) {
        throw new AppError(
          `Invalid status transition from "${currentHeaderData.status}" to "${data.status}"`,
        );
      }

      const where: ObjectLiteral = { wbId };
      const values: ObjectLiteral = { modifiedBy: data.modifiedBy };

      if (status) {
        where["status"] = currentHeaderData.status;
        values["status"] = status;
      }

      if (scopeStatus) values["scopeStatus"] = scopeStatus;

      const result = await this.headerRepository.update(where, values);

      if (!result.affected) {
        throw new Error("Failed to update the Header");
      }

      this.logger.info(`Updated Header Successfully for Scope - ${data}`);
      return `Updated Header Successfully for Scope - ${data.wbId}`;
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function is used to fetch the header data
   * @param data - Takes WB Id to fetch the header data.
   * @returns Header data
   */
  async getHeader(data: getHeaderTypes) {
    try {
      const headerData = await this.headerRepository.findOneByOrFail({
        wbId: data.wbId,
        userId: data.userId,
        status: Not(WbHeaderStatus.Deleted),
      });
      return headerData;
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function is used to fetch the header data
   * @param data - Takes either a list of wbIds or a date range i.e startDate and endDate to fetch workbench headers in that range.
   * @returns Header data
   * @example
   * const data = {
   * userId: 'USR001';
   * startDate: '1997-04-29';
   * endDate: '1997-05-30' ;
   * }
   */
  async getAllHeader(data: getAllHeaderTypes) {
    try {
      const where: FindOptionsWhere<Header> = {
        status: Not(WbHeaderStatus.Deleted),
        userId: data.userId,
      };
      if (data.wbIds?.length) {
        where.wbId = In(data.wbIds);
      } else if (data.startDate && data.endDate) {
        where.startDate = MoreThanOrEqual(data.startDate);
        where.endDate = LessThanOrEqual(data.endDate);
      }

      const headerData = await this.headerRepository
        .createQueryBuilder()
        .select("*")
        .where(where)
        .getRawMany();

      // const cleanedHeaderData = removeAliases(headerData);
      return headerData;
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function deletes the header - it is a soft delete.
   * @param data - Takes wbId to be deleted as data.wbId
   * @returns string confirmation of deletion
   */
  async deleteHeader(data: deleteHeaderTypes) {
    try {
      return await this.updateHeader({
        wbId: data.wbId,
        status: WbHeaderStatus.Deleted,
        modifiedBy: data.modifiedBy,
      });
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function deletes the old WB records and inserts new records after updated processing.
   * @param data - Takes WB records directly and processes them for update
   * @returns string confirmation of deletion
   */
  async updateWorkbench(data: updateWorkbenchTypes) {
    try {
      return await this.appDataSource.transaction(
        async (manager: EntityManager) => {
          if (data.length < 1 || data[0] === undefined)
            throw new AppError("Empty Array");

          const wbId = data[0].wbId;
          const userId = data[0].userId;

          this.logger.info(`Updating Workbench for wbId - ${wbId}`);

          //Checking if Scope is unpublished and Exists.
          const header = await this.getHeader({ wbId, userId });
          const headerStatus = header.status;
          if (
            !(
              headerStatus === WbHeaderStatus.WorkInProgress ||
              headerStatus === WbHeaderStatus.New
            )
          ) {
            throw new AppError(
              `Update Operation Invalid for Header Status : ${headerStatus}`,
            );
          }

          const accountIds = [...new Set(data.map((item) => item.accountId))];

          this.logger.debug(
            `Fetching account balance data for scope : ${accountIds}`,
          );

          const accBalanceData = await this.accountService.getAccountBalances({
            userId,
            accountIds,
          });

          this.logger.debug(`Fetched account balance data successfully`);

          const accBalanceMap = new Map<string, number>();

          for (const acc of accBalanceData) {
            accBalanceMap.set(acc.accountId, acc.balance);
          }

          this.logger.debug(
            `Starting Workbench Engine for Scope wbId : ${wbId}`,
          );

          const newWBData = await this.workbenchEngine({
            transactionData: data,
            accBalanceMap: accBalanceMap,
          });

          this.logger.debug(`Workbench Engine returned the data to update`);

          this.logger.debug(`Deleting Old Records`);
          this.deleteWorkbench({ wbId, userId }, manager);
          this.logger.debug(`Deleted Old Records`);

          await safeChunkInsert(
            manager,
            Workbench,
            newWBData,
            config.DB_BATCH_CHUNK_SIZE,
          );

          this.logger.info(`Update Workbench Finished for Scope`);

          return `Workbench Records Updated Successfully for Scope wbId : ${wbId}`;
        },
      );
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function deletes records (hard delete) from the workbench table. It can be a part of a transaction or independent operation.
   * @param data takes in wbId and userId to delete the scope records from workbench table
   * @param manager pass it if its a part of larger transaction else leave undefined
   * @returns DeleteResult object which can be checked for affected row count
   */
  async deleteWorkbench(data: deleteWorkbenchTypes, manager?: EntityManager) {
    try {
      const workbenchRepo = manager
        ? manager.getRepository(Workbench)
        : this.workbenchRepository;
      return await workbenchRepo.delete({
        wbId: data.wbId,
        userId: data.userId,
      });
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * This function checks if a particular scope is dirty or not.
   * @param data - takes wbid and userid
   * @returns boolean
   */
  async isScopeDirty(data: isScopeDirtyTypes): Promise<boolean> {
    try {
      const dirtyCount = await this.headerRepository.countBy([
        {
          wbId: data.wbId,
          userId: data.userId,
          status: Not(WbHeaderStatus.Deleted),
          scopeStatus: Equal(ScopeStatus.Dirty),
        },
      ]);

      if (dirtyCount > 0) {
        this.logger.info(`The scope with wbId : ${data.wbId} is dirty`);
        return true;
      }

      this.logger.info(`The scope with wbId : ${data.wbId} is not dirty`);

      return false;
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }

  async publishWorkbench(data: publishWorkbenchTypes) {
    try {
      const isScopeDirty = this.isScopeDirty(data);

      if (!isScopeDirty)
        throw new AppError(
          `Dirty Scope : ${data.wbId} can't be published. Finish the work and save before proceeding.`,
        );

      this.appDataSource
        .createQueryBuilder()
        .insert()
        .into(Transaction, [
          "transactionId",
          "wbId",
          "transactionDate",
          "userId",
          "accountId",
          "initialAmount",
          "operationType",
          "endAmount",
          "transactionType",
          "createdBy",
          "modifiedBy",
        ]).valuesFromSelect;
    } catch (error: unknown) {
      throw new AppError(
        "Internal Server Error",
        500,
        error instanceof Error ? error : undefined,
      );
    }
  }
}
