import {
  Entity,
  Unique,
  Column,
  JoinColumn,
  OneToOne,
  ManyToOne,
} from "typeorm";

import { AccountGroupInfo } from "./account-groups-info.entity.js";
import { BaseEntity } from "./base.entity.js";
import { User } from "./user.entity.js";
import { ScopeStatus, WbHeaderStatus } from "../enums/enum.js";

@Entity("header")
@Unique(["wbId"])
export class Header extends BaseEntity {
  @Column({ name: "wb_id", length: 100 })
  wbId!: string;

  @Column({ name: "start_date", type: "timestamptz" })
  startDate!: Date;

  @Column({ name: "end_date", type: "timestamptz" })
  endDate!: Date;

  @Column({ name: "user_id" })
  userId!: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: "user_id", referencedColumnName: "userId" })
  user!: User;

  // @Column({ name: "account_id" })
  // accountId!: string;

  // @ManyToOne(() => Account, { nullable: false })
  // @JoinColumn({ name: "account_id", referencedColumnName: "accountId" })
  // account!: Account;

  @Column({ name: "group_id" })
  groupId!: string;

  @OneToOne(() => AccountGroupInfo, { nullable: false })
  @JoinColumn({ name: "group_id", referencedColumnName: "groupId" })
  group!: AccountGroupInfo;

  @Column({ name: "scope_status", length: 10, default: ScopeStatus.Saved })
  scopeStatus!: string;

  @Column({ name: "status", length: 10, default: WbHeaderStatus.New })
  status!: string;
}
