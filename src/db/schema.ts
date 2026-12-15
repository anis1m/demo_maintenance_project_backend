
import {
  integer,
  pgTable,
  varchar,
  timestamp,
  date,
  pgEnum,
  primaryKey,
} from "drizzle-orm/pg-core";



// Machine status enum
export const machineStatusEnum = pgEnum("machine_status", [
  "Pending",
  "Fulfilled",
  "Overtime",
]);

// Categories
export const categoriesTable = pgTable("categories", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 200 }).notNull(),
  description: varchar({ length: 500 }),
});

// Subcategories
export const subCategoriesTable = pgTable("subcategories", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  categoryId: integer()
    .notNull()
    .references(() => categoriesTable.id, { onDelete: "restrict" }),
  name: varchar({ length: 200 }).notNull(),
  description: varchar({ length: 500 }),
});

// Tasks
export const tasksTable = pgTable("tasks", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 200 }).notNull(),
  description: varchar({ length: 500 }),
});

// Machines
export const machinesTable = pgTable("machines", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),

  categoryId: integer()
    .notNull()
    .references(() => categoriesTable.id, { onDelete: "restrict" }),

  subCategoryId: integer()
    .notNull()
    .references(() => subCategoriesTable.id, { onDelete: "restrict" }),

  estimatedCompletionDate: date(),

  addedOn: timestamp()
    .notNull()
    .defaultNow(),

  status: machineStatusEnum()
    .notNull()
    .default("Pending"),
});

// Machine-Tasks junction table
export const machineTasksTable = pgTable(
  "machine_tasks",
  {
    machineId: integer()
      .notNull()
      .references(() => machinesTable.id, { onDelete: "cascade" }),

    taskId: integer()
      .notNull()
      .references(() => tasksTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.machineId, table.taskId] }),
  ]
);

// ================================
// TYPESCRIPT TYPES
// ================================

export type Category = typeof categoriesTable.$inferSelect;
export type NewCategory = typeof categoriesTable.$inferInsert;

export type SubCategory = typeof subCategoriesTable.$inferSelect;
export type NewSubCategory = typeof subCategoriesTable.$inferInsert;

export type Task = typeof tasksTable.$inferSelect;
export type NewTask = typeof tasksTable.$inferInsert;

export type Machine = typeof machinesTable.$inferSelect;
export type NewMachine = typeof machinesTable.$inferInsert;