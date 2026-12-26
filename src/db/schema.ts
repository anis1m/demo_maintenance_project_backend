import {
  integer,
  pgTable,
  varchar,
  timestamp,
  date,
  pgEnum,
  primaryKey,
  boolean,
} from "drizzle-orm/pg-core";

export const taskdatetypeEnum = pgEnum("task_date_type", [
  "Day",
  "Month",
  "Year",
]);

// Categories
export const categoriesTable = pgTable("categories", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 200 }).notNull(),
  description: varchar({ length: 500 }),
  isdeleted: boolean().notNull().default(false),
});

// Tasks
export const tasksTable = pgTable("tasks", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  machineId: integer()
    .notNull()
    .references(() => machinesTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 200 }).notNull(),
  description: varchar({ length: 500 }),
  taskdatetype: taskdatetypeEnum().notNull(),
  taskdatevalue: integer().notNull(),
  completed_date: date({ mode: "date" }).notNull(),
  isdeleted: boolean().notNull().default(false),
});

export const taskLog = pgTable("tasklog", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  taskId: integer()
    .notNull()
    .references(() => tasksTable.id, { onDelete: "cascade" }),
  duedate: date({ mode: "date" }),
  completed_date: date({ mode: "date" }),
  taskdatetype: taskdatetypeEnum(),
  taskdatevalue: integer(),
  markascompleted: boolean().notNull().default(false),
  isdeleted: boolean().notNull().default(false),
  remarks: varchar({ length: 500 }),
});

// Machines
export const machinesTable = pgTable("machines", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),

  categoryId: integer()
    .notNull()
    .references(() => categoriesTable.id, { onDelete: "restrict" }),

  name: varchar({ length: 200 }).notNull(),
  description: varchar({ length: 500 }),
  isdeleted: boolean().notNull().default(false),
});

// Machine-Tasks junction table

// ================================
// TYPESCRIPT TYPES
// ================================

export type Category = typeof categoriesTable.$inferSelect;
export type NewCategory = typeof categoriesTable.$inferInsert;

export type Task = typeof tasksTable.$inferSelect;
export type NewTask = typeof tasksTable.$inferInsert;

export type TaskLog = typeof taskLog.$inferSelect;
export type NewTaskLog = typeof taskLog.$inferInsert;

export type Machine = typeof machinesTable.$inferSelect;
export type NewMachine = typeof machinesTable.$inferInsert;
