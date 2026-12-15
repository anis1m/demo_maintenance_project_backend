import { categoriesTable, subCategoriesTable, machinesTable, tasksTable, machineTasksTable } from "./schema";
import { relations } from "drizzle-orm";


// Category relations
export const categoriesRelations = relations(
  categoriesTable,
  ({ many }) => ({
    subCategories: many(subCategoriesTable),
    machines: many(machinesTable),
  })
);

// SubCategory relations
export const subCategoriesRelations = relations(
  subCategoriesTable,
  ({ one, many }) => ({
    category: one(categoriesTable, {
      fields: [subCategoriesTable.categoryId],
      references: [categoriesTable.id],
    }),
    machines: many(machinesTable),
  })
);

// Machine relations
export const machinesRelations = relations(
  machinesTable,
  ({ one, many }) => ({
    category: one(categoriesTable, {
      fields: [machinesTable.categoryId],
      references: [categoriesTable.id],
    }),

    subCategory: one(subCategoriesTable, {
      fields: [machinesTable.subCategoryId],
      references: [subCategoriesTable.id],
    }),

    machineTasks: many(machineTasksTable),
  })
);

// Task relations
export const tasksRelations = relations(
  tasksTable,
  ({ many }) => ({
    machineTasks: many(machineTasksTable),
  })
);

// MachineTasks relations
export const machineTasksRelations = relations(
  machineTasksTable,
  ({ one }) => ({
    machine: one(machinesTable, {
      fields: [machineTasksTable.machineId],
      references: [machinesTable.id],
    }),

    task: one(tasksTable, {
      fields: [machineTasksTable.taskId],
      references: [tasksTable.id],
    }),
  })
);
