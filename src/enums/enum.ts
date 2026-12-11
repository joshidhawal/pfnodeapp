export const TransactionFrequency = {
  Daily: 1,
  Week: 7,
  Month: 30,
  Quarter: 90,
  Year: 365,
} as const;
export type TransactionFrequency =
  (typeof TransactionFrequency)[keyof typeof TransactionFrequency];

export const UserAuthEnums = {
  IS_ADMIN: "Y",
  NOT_ADMIN: "N",
} as const;
export type UserAuthEnums = (typeof UserAuthEnums)[keyof typeof UserAuthEnums];

export const RecordStatus = {
  NEW: "N",
  MODIFIED: "M",
  DELETED: "D",
} as const;
export type RecordStatus = (typeof RecordStatus)[keyof typeof RecordStatus];

export const WbHeaderStatus = {
  New: "NEW",
  WorkInProgress: "WIP",
  PublishInProgress: "PIP",
  Published: "PUB",
  Deleted: "DEL",
  Audited: "AUD",
} as const satisfies Record<string, string>;
export type WbHeaderStatus =
  (typeof WbHeaderStatus)[keyof typeof WbHeaderStatus];

export const AccountGrpStatus = {
  ACTIVE: "A",
  DELETED: "D",
  INACTIVE: "I",
} as const;
export type AccountGrpStatus =
  (typeof AccountGrpStatus)[keyof typeof AccountGrpStatus];

export const DataType = {
  Absolute: "abs",
  Percentage: "perc",
} as const;
export type DataType = (typeof DataType)[keyof typeof DataType];

export const OperationType = {
  Credit: "CREDIT",
  Debit: "DEBIT",
} as const;
export type OperationType = (typeof OperationType)[keyof typeof OperationType];

export const ScopeStatus = {
  Dirty: "DIRTY",
  Saved: "SAVED",
} as const;
export type ScopeStatus = (typeof ScopeStatus)[keyof typeof ScopeStatus];
