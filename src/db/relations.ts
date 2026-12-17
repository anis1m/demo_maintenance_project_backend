import { relations } from "drizzle-orm";
import { categoriesTable, machinesTable, tasksTable, taskLog } from "./schema";

// Category relations
export const categoriesRelations = relations(categoriesTable, ({ many }) => ({
  machines: many(machinesTable),
}));

// Machine relations
export const machinesRelations = relations(machinesTable, ({ one, many }) => ({
  category: one(categoriesTable, {
    fields: [machinesTable.categoryId],
    references: [categoriesTable.id],
  }),

  tasks: many(tasksTable),
}));

// Task relations
export const tasksRelations = relations(tasksTable, ({ one, many }) => ({
  machine: one(machinesTable, {
    fields: [tasksTable.machineId],
    references: [machinesTable.id],
  }),

  logs: many(taskLog),
}));

// TaskLog relations
export const taskLogRelations = relations(taskLog, ({ one }) => ({
  task: one(tasksTable, {
    fields: [taskLog.taskId],
    references: [tasksTable.id],
  }),
}));
