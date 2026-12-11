import { AppDataSource } from "./data-source.js";
import { AccountGroupInfo } from "./model/account-groups-info.entity.js";
import { AccountGroups } from "./model/account-groups.entity.js";
import { Account } from "./model/account.entity.js";
import { UserAuth } from "./model/auth.entity.js";
import { BudgetPlanning } from "./model/budget-planning.js";
import { GenerateTransactionsView } from "./model/generate-transactions.view.js";
import { Header } from "./model/header.entity.js";
import { OneTimeOperation } from "./model/one-time-operation.entity.js";
import { Operations } from "./model/operations.entity.js";
import { Transaction } from "./model/transaction.entity.js";
import { User } from "./model/user.entity.js";
import { Workbench } from "./model/workbench.entity.js";
import { AccountService } from "./services/account.service.js";
import { AuthService } from "./services/auth.service.js";
import { BudgetPlanningService } from "./services/budgetplanning.service.js";
import { TransactionService } from "./services/transaction.service.js";
import { UserService } from "./services/user.service.js";
import { WorkbenchService } from "./services/workbench.service.js";

/***
 * Initalising all Repos here so they can be injected into services.
 */
const userRepository = AppDataSource.getRepository(User);
const userAuthRepository = AppDataSource.getRepository(UserAuth);
const accountRepository = AppDataSource.getRepository(Account);
const accountGroupRepository = AppDataSource.getRepository(AccountGroups);
const accGrpInfoRepository = AppDataSource.getRepository(AccountGroupInfo);
const budgetPlanningRepository = AppDataSource.getRepository(BudgetPlanning);
const operationRepository = AppDataSource.getRepository(Operations);
const otoperationRepository = AppDataSource.getRepository(OneTimeOperation);
const transactionRepository = AppDataSource.getRepository(Transaction);
const generateTxVwRepository = AppDataSource.getRepository(
  GenerateTransactionsView,
);
const headerRepository = AppDataSource.getRepository(Header);
const workbenchRepository = AppDataSource.getRepository(Workbench);

/**
 * Initialising all Services here as a main service container and all services created here can be imported and used directly.
 * no need to pass repos from controllers or services to create new service instances. Everyone will use a single service instance.
 */
export const userService = new UserService(userRepository);
export const authService = new AuthService(userAuthRepository);
export const accountService = new AccountService(
  accountRepository,
  accountGroupRepository,
  accGrpInfoRepository,
);
export const budgetPlanningService = new BudgetPlanningService(
  budgetPlanningRepository,
);
export const transactionService = new TransactionService(
  operationRepository,
  otoperationRepository,
  transactionRepository,
  generateTxVwRepository,
);
export const workbenchService = new WorkbenchService(
  headerRepository,
  workbenchRepository,
  AppDataSource,
);
