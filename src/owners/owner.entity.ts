import { User } from '../users/entities/user.entity.js';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
  OneToOne,
  JoinColumn
} from 'typeorm';

import type { Relation } from 'typeorm';
import { Rickshaw } from '../rickshaws/rickshaw.entity.js';

@Entity('owners')
export class Owner {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  phone: string;

  @Column()
  address: string;

  @Column()
  identityDocumentReference: string;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => Rickshaw, (rickshaw) => rickshaw.owner)
  rickshaws: Relation<Rickshaw[]>;
  @Column({ type: 'uuid', nullable: true })
userId: string | null;

  @OneToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'userId' })
  user: Relation<User> | null;
}
