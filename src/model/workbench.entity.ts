import { Column, Entity, JoinColumn, ManyToOne, Unique } from "typeorm";

import { Account } from "./account.entity.js";
import { BaseEntity } from "./base.entity.js";
import { User } from "./user.entity.js";
import { RecordStatus } from "../enums/enum.js";
import { round4 } from "../utils/math.util.js";

@Entity("workbench")
@Unique(["wbId", "accountId", "operationId", "transactionDate"])
export class Workbench extends BaseEntity {
  @Column({ name: "wb_id", length: 100 })
  wbId!: string;

  @Column({ name: "transaction_date", type: "timestamptz" })
  transactionDate!: Date;

  @Column({ name: "operation_id", length: 100 })
  operationId!: string;

  @Column({ name: "user_id" })
  userId!: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: "user_id", referencedColumnName: "userId" })
  user!: User;

  @Column({ name: "account_id" })
  accountId!: string;

  @ManyToOne(() => Account, { nullable: false })
  @JoinColumn({ name: "account_id", referencedColumnName: "accountId" })
  account!: Account;

  //credit/debit
  @Column({ name: "operation_type", length: 10 })
  operationType!: string;

  @Column("decimal", {
    name: "initial_amt",
    precision: 20,
    scale: 4,
    transformer: {
      // What goes to the DB (keep as is or stringify)
      to: (value: number) => round4(value),
      // What comes out of the DB (automatically parse into a number)
      from: (value: string) => (value ? round4(parseFloat(value)) : 0),
    },
  })
  initialAmount!: number;

  // abs/perc
  @Column({ name: "data_type", length: 10 })
  dataType!: string;

  // to Unmark records that are not to be added in wb and not added upon refresh.
  @Column({ name: "status", length: 1, default: RecordStatus.NEW })
  status!: string;

  @Column("decimal", {
    name: "operating_amt",
    precision: 20,
    scale: 4,
    transformer: {
      // What goes to the DB (keep as is or stringify)
      to: (value: number) => round4(value),
      // What comes out of the DB (automatically parse into a number)
      from: (value: string) => (value ? round4(parseFloat(value)) : 0),
    },
  })
  operatingAmount!: number;

  @Column("decimal", {
    name: "end_amt",
    precision: 20,
    scale: 4,
    transformer: {
      // What goes to the DB (keep as is or stringify)
      to: (value: number) => round4(value),
      // What comes out of the DB (automatically parse into a number)
      from: (value: string) => (value ? round4(parseFloat(value)) : 0),
    },
  })
  endAmount!: number;
}
