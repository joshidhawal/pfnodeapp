import { Column, Entity, JoinColumn, ManyToOne, Unique } from "typeorm";

import { BaseEntity } from "./base.entity.js";
import { User } from "./user.entity.js";
import { RecordStatus } from "../enums/enum.js";

@Entity("account_group_info")
@Unique(["groupId"])
export class AccountGroupInfo extends BaseEntity {
  @Column({ name: "group_id", length: 100 })
  groupId!: string;

  @Column({ name: "group_name", length: 100 })
  groupName!: string;

  @Column({ name: "group_status", length: 1, default: RecordStatus.NEW })
  status!: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: "user_id", referencedColumnName: "userId" })
  user!: User;

  @Column({ name: "user_id" })
  userId!: string;
}
