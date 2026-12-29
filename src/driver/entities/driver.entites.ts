import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Application } from '../../application/entities/application.entity.js';
import { Owner } from '../../owners/owner.entity.js';
import type { Relation } from 'typeorm';
@Entity('drivers')
@Index('IDX_driver_owner', ['ownerId'])
export class Driver {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer', nullable: true })
  ownerId: number | null;

  @ManyToOne(() => Owner, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'ownerId', foreignKeyConstraintName: 'FK_driver_owner' })
  owner: Relation<Owner> | null;

  @Column({ length: 50 })
  name: string;

  @Column({ length: 14 })
  phone: string;
  @Column({ type: 'date' })
  dateOfBirth: string;
  @Column({ length: 105 })
  address: string;

  @CreateDateColumn()
  createdAt: Date;
  @OneToMany(() => Application, (application) => application.driver)
  applications: Relation<Application>[];
}
