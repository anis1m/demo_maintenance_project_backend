
import type { RequestHandler } from "express";
import { eq, desc } from "drizzle-orm";

import { db } from "../db";
import {
  categoriesTable,
  subCategoriesTable,
  machinesTable,
  tasksTable,
  machineTasksTable,
  machineStatusEnum,
} from "../db/schema";

// CREATE MACHINE
export const createMachine: RequestHandler = async (req, res, next) => {
  try {
    const {
      categoryId,
      subCategoryId,
      estimatedCompletionDate,
      taskIds = [],
    } = req.body;

    if (!categoryId || !subCategoryId) {
      res.status(400).json({
        message: "Category and SubCategory are required",
      });
      return;
    }

    if (!Array.isArray(taskIds)) {
      res.status(400).json({
        message: "taskIds must be an array",
      });
      return;
    }

    const parsedCategoryId = Number(categoryId);
    const parsedSubCategoryId = Number(subCategoryId);

    if (
      !Number.isInteger(parsedCategoryId) ||
      parsedCategoryId <= 0 ||
      !Number.isInteger(parsedSubCategoryId) ||
      parsedSubCategoryId <= 0
    ) {
      res.status(400).json({
        message: "Invalid categoryId or subCategoryId",
      });
      return;
    }

    // Verify category
    const [category] = await db
      .select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, parsedCategoryId));

    if (!category) {
      res.status(404).json({
        message: "Category not found",
      });
      return;
    }

    // Verify subcategory belongs to the selected category
    const [subCategory] = await db
      .select()
      .from(subCategoriesTable)
      .where(eq(subCategoriesTable.id, parsedSubCategoryId));

    if (!subCategory) {
      res.status(404).json({
        message: "SubCategory not found",
      });
      return;
    }

    if (subCategory.categoryId !== parsedCategoryId) {
      res.status(400).json({
        message: "SubCategory does not belong to the selected Category",
      });
      return;
    }

    // Validate task IDs
    const parsedTaskIds = taskIds.map(Number);

    if (
      parsedTaskIds.some(
        (id: number) => !Number.isInteger(id) || id <= 0
      ) ||
      new Set(parsedTaskIds).size !== parsedTaskIds.length
    ) {
      res.status(400).json({
        message: "Invalid or duplicate task IDs",
      });
      return;
    }

    if (parsedTaskIds.length > 0) {
      const existingTasks = await db
        .select({ id: tasksTable.id })
        .from(tasksTable)
        .where(
          // The complete task validation is performed below.
          eq(tasksTable.id, parsedTaskIds[0])
        );

      if (
        existingTasks.length === 0 &&
        parsedTaskIds.length === 1
      ) {
        res.status(404).json({
          message: "Task not found",
        });
        return;
      }

      const allTasks = await db
        .select({ id: tasksTable.id })
        .from(tasksTable);

      const existingIds = new Set(allTasks.map(task => task.id));

      if (parsedTaskIds.some((id: number) => !existingIds.has(id))) {
        res.status(404).json({
          message: "One or more tasks were not found",
        });
        return;
      }
    }

    // Insert machine and its task mappings atomically
    const result = await db.transaction(async (tx) => {
      const [machine] = await tx
        .insert(machinesTable)
        .values({
          categoryId: parsedCategoryId,
          subCategoryId: parsedSubCategoryId,
          estimatedCompletionDate: estimatedCompletionDate || null,
        })
        .returning();

      if (parsedTaskIds.length > 0) {
        await tx.insert(machineTasksTable).values(
          parsedTaskIds.map((taskId: number) => ({
            machineId: machine.id,
            taskId,
          }))
        );
      }

      return machine;
    });

    res.status(201).json({
      message: "Machine created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};


// GET ALL MACHINES
export const getAllMachines: RequestHandler = async (req, res, next) => {
  try {
    const machines = await db
      .select()
      .from(machinesTable)
      .orderBy(desc(machinesTable.id));

    res.status(200).json({
      data: machines,
    });
  } catch (error) {
    next(error);
  }
};


// GET MACHINE BY ID
export const getMachineById: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid machine ID",
      });
      return;
    }

    const [machine] = await db
      .select()
      .from(machinesTable)
      .where(eq(machinesTable.id, id));

    if (!machine) {
      res.status(404).json({
        message: "Machine not found",
      });
      return;
    }

    res.status(200).json({
      data: machine,
    });
  } catch (error) {
    next(error);
  }
};


// GET MACHINE WITH CATEGORY, SUBCATEGORY AND TASKS
export const getMachineDetails: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid machine ID",
      });
      return;
    }

    const [machine] = await db
      .select()
      .from(machinesTable)
      .where(eq(machinesTable.id, id));

    if (!machine) {
      res.status(404).json({
        message: "Machine not found",
      });
      return;
    }

    const [category] = await db
      .select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, machine.categoryId));

    const [subCategory] = await db
      .select()
      .from(subCategoriesTable)
      .where(eq(subCategoriesTable.id, machine.subCategoryId));

    const taskMappings = await db
      .select({
        id: tasksTable.id,
        name: tasksTable.name,
        description: tasksTable.description,
      })
      .from(machineTasksTable)
      .innerJoin(
        tasksTable,
        eq(machineTasksTable.taskId, tasksTable.id)
      )
      .where(eq(machineTasksTable.machineId, id));

    res.status(200).json({
      data: {
        ...machine,
        category,
        subCategory,
        tasks: taskMappings,
      },
    });
  } catch (error) {
    next(error);
  }
};


// UPDATE MACHINE
export const updateMachine: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid machine ID",
      });
      return;
    }

    const {
      categoryId,
      subCategoryId,
      estimatedCompletionDate,
      status,
      taskIds,
    } = req.body;

    const [existingMachine] = await db
      .select()
      .from(machinesTable)
      .where(eq(machinesTable.id, id));

    if (!existingMachine) {
      res.status(404).json({
        message: "Machine not found",
      });
      return;
    }

    const newCategoryId =
      categoryId !== undefined
        ? Number(categoryId)
        : existingMachine.categoryId;

    const newSubCategoryId =
      subCategoryId !== undefined
        ? Number(subCategoryId)
        : existingMachine.subCategoryId;

    if (
      !Number.isInteger(newCategoryId) ||
      newCategoryId <= 0 ||
      !Number.isInteger(newSubCategoryId) ||
      newSubCategoryId <= 0
    ) {
      res.status(400).json({
        message: "Invalid categoryId or subCategoryId",
      });
      return;
    }

    if (
      categoryId !== undefined ||
      subCategoryId !== undefined
    ) {
      const [subCategory] = await db
        .select()
        .from(subCategoriesTable)
        .where(eq(subCategoriesTable.id, newSubCategoryId));

      if (!subCategory) {
        res.status(404).json({
          message: "SubCategory not found",
        });
        return;
      }

      if (subCategory.categoryId !== newCategoryId) {
        res.status(400).json({
          message: "SubCategory does not belong to the selected Category",
        });
        return;
      }
    }

    if (
      status !== undefined &&
      !machineStatusEnum.enumValues.includes(status)
    ) {
      res.status(400).json({
        message: "Invalid machine status",
        allowedValues: machineStatusEnum.enumValues,
      });
      return;
    }

    if (
      taskIds !== undefined &&
      !Array.isArray(taskIds)
    ) {
      res.status(400).json({
        message: "taskIds must be an array",
      });
      return;
    }

    const parsedTaskIds =
      taskIds !== undefined ? taskIds.map(Number) : undefined;

    if (parsedTaskIds) {
      if (
        parsedTaskIds.some(
          (taskId: number) =>
            !Number.isInteger(taskId) || taskId <= 0
        ) ||
        new Set(parsedTaskIds).size !== parsedTaskIds.length
      ) {
        res.status(400).json({
          message: "Invalid or duplicate task IDs",
        });
        return;
      }

      const allTasks = await db
        .select({ id: tasksTable.id })
        .from(tasksTable);

      const existingIds = new Set(allTasks.map(task => task.id));

      if (parsedTaskIds.some((taskId: number) => !existingIds.has(taskId))) {
        res.status(404).json({
          message: "One or more tasks were not found",
        });
        return;
      }
    }

    const updateData: {
      categoryId?: number;
      subCategoryId?: number;
      estimatedCompletionDate?: string | null;
      status?: "Pending" | "Fulfilled" | "Overtime";
    } = {};

    if (categoryId !== undefined) {
      updateData.categoryId = newCategoryId;
    }

    if (subCategoryId !== undefined) {
      updateData.subCategoryId = newSubCategoryId;
    }

    if (estimatedCompletionDate !== undefined) {
      updateData.estimatedCompletionDate =
        estimatedCompletionDate || null;
    }

    if (status !== undefined) {
      updateData.status = status;
    }

    const updatedMachine = await db.transaction(async (tx) => {
      const [machine] = await tx
        .update(machinesTable)
        .set(updateData)
        .where(eq(machinesTable.id, id))
        .returning();

      if (parsedTaskIds !== undefined) {
        await tx
          .delete(machineTasksTable)
          .where(eq(machineTasksTable.machineId, id));

        if (parsedTaskIds.length > 0) {
          await tx.insert(machineTasksTable).values(
            parsedTaskIds.map((taskId: number) => ({
              machineId: id,
              taskId,
            }))
          );
        }
      }

      return machine;
    });

    res.status(200).json({
      message: "Machine updated successfully",
      data: updatedMachine,
    });
  } catch (error) {
    next(error);
  }
};


// DELETE MACHINE
export const deleteMachine: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid machine ID",
      });
      return;
    }

    const [deletedMachine] = await db
      .delete(machinesTable)
      .where(eq(machinesTable.id, id))
      .returning();

    if (!deletedMachine) {
      res.status(404).json({
        message: "Machine not found",
      });
      return;
    }

    res.status(200).json({
      message: "Machine deleted successfully",
      data: deletedMachine,
    });
  } catch (error) {
    next(error);
  }
};
