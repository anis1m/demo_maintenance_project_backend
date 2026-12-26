import type { RequestHandler } from "express";
import { eq, desc, inArray, and } from "drizzle-orm";

import { db } from "../db";
import {
  categoriesTable,
  machinesTable,
  tasksTable,
  taskLog,
} from "../db/schema";
import { isSameDate } from "../utils/datefunctions";

// CREATE MACHINE
export const createMachine: RequestHandler = async (req, res, next) => {
  try {
    const { categoryId, name, description, tasks } = req.body;

    if (
      categoryId === undefined ||
      !name ||
      typeof name !== "string" ||
      !name.trim()
    ) {
      res.status(400).json({
        success: false,
        message: "Category and machine name are required",
      });
      return;
    }

    const parsedCategoryId = Number(categoryId);

    if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
      res.status(400).json({
        message: "Invalid category ID",
      });
      return;
    }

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

    const [machine] = await db
      .insert(machinesTable)
      .values({
        categoryId: parsedCategoryId,
        name: name.trim(),
        description: description ?? null,
      })
      .returning();

    if (Array.isArray(tasks)) {
      if (tasks.length > 0) {
        tasks.forEach(async (x) => {
          const [insertedTask] = await db
            .insert(tasksTable)
            .values({
              machineId: machine.id,
              name: x.name,
              description: x.description,
              taskdatetype: x.taskdatetype,
              taskdatevalue: x.taskdatevalue,
              completed_date: new Date(x.completed_date),
            })
            .returning();

          const completedDate = new Date(insertedTask.completed_date);

          const dueDate = new Date(completedDate);

          if (insertedTask.taskdatetype === "Day") {
            dueDate.setDate(dueDate.getDate() + insertedTask.taskdatevalue);
          } else if (insertedTask.taskdatetype === "Month") {
            dueDate.setMonth(dueDate.getMonth() + insertedTask.taskdatevalue);
          } else {
            dueDate.setFullYear(
              dueDate.getFullYear() + insertedTask.taskdatevalue,
            );
          }

          await db.insert(taskLog).values({
            taskId: insertedTask.id,
            duedate: null,
            completed_date: completedDate,
          });

          await db.insert(taskLog).values({
            taskId: insertedTask.id,
            duedate: dueDate,
            completed_date: null,
            taskdatetype: insertedTask.taskdatetype,
            taskdatevalue: insertedTask.taskdatevalue,
          });
        });
      }
    }

    res.status(200).json({
      success: true,
      message: "Machine created successfully",
      data: machine,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// GET ALL MACHINES
export const getAllMachines: RequestHandler = async (req, res, next) => {
  try {
    const machines = await db
      .select({
        id: machinesTable.id,
        name: machinesTable.name,
        description: machinesTable.description,
        categoryId: machinesTable.categoryId,
        categoryName: categoriesTable.name,
      })
      .from(machinesTable)
      .where(eq(machinesTable.isdeleted, false))
      .leftJoin(
        categoriesTable,
        eq(machinesTable.categoryId, categoriesTable.id),
      )
      .orderBy(desc(machinesTable.id));

    res.status(200).json({
      data: machines,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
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

    const machine = await db.query.machinesTable.findFirst({
      where: eq(machinesTable.id, id),

      with: {
        tasks: {
          where: (tasks, { eq }) => eq(tasks.isdeleted, false),
        },
      },
    });

    if (!machine) {
      res.status(404).json({
        success: false,
        message: "Machine not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: machine,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// GET MACHINE DETAILS WITH CATEGORY AND TASKS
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
      .select({
        id: machinesTable.id,
        name: machinesTable.name,
        description: machinesTable.description,
        categoryId: machinesTable.categoryId,
        categoryName: categoriesTable.name,
        categoryDescription: categoriesTable.description,
      })
      .from(machinesTable)
      .leftJoin(
        categoriesTable,
        eq(machinesTable.categoryId, categoriesTable.id),
      )
      .where(eq(machinesTable.id, id));

    if (!machine) {
      res.status(404).json({
        message: "Machine not found",
      });
      return;
    }

    const tasks = await db
      .select()
      .from(tasksTable)
      .where(and(eq(tasksTable.machineId, id), eq(tasksTable.isdeleted, false)))
      .orderBy(desc(tasksTable.id));

    res.status(200).json({
      success: true,
      data: {
        ...machine,
        tasks,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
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

    const { categoryId, name, description, tasks } = req.body;

    if (
      categoryId === undefined &&
      name === undefined &&
      description === undefined
    ) {
      res.status(400).json({
        message: "At least one field is required to update",
      });
      return;
    }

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

    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      res.status(400).json({
        success: false,
        message: "Machine name cannot be empty",
      });
      return;
    }

    const updateData: {
      categoryId?: number;
      name?: string;
      description?: string | null;
    } = {};

    if (categoryId !== undefined) {
      const parsedCategoryId = Number(categoryId);

      if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
        res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
        return;
      }

      const [category] = await db
        .select()
        .from(categoriesTable)
        .where(eq(categoriesTable.id, parsedCategoryId));

      if (!category) {
        res.status(404).json({
          success: false,
          message: "Category not found",
        });
        return;
      }

      updateData.categoryId = parsedCategoryId;
    }

    if (name !== undefined) {
      updateData.name = name.trim();
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    const [updatedMachine] = await db
      .update(machinesTable)
      .set(updateData)
      .where(eq(machinesTable.id, id))
      .returning();

    if (Array.isArray(tasks)) {
      const taskstoupdate = tasks.filter((x) => {
        if (x.id) return true;
        return false;
      });

      const allmachinetasks = await db
        .select()
        .from(tasksTable)
        .where(
          and(eq(tasksTable.machineId, id), eq(tasksTable.isdeleted, false)),
        );

      const taskstodelete = allmachinetasks.filter(
        (x) => !taskstoupdate.some((y) => y.id == x.id),
      );

      if (taskstodelete.length > 0) {
        const deletedTasks = await db
          .update(tasksTable)
          .set({ isdeleted: true })
          .where(
            inArray(
              tasksTable.id,
              taskstodelete.map((x) => x.id),
            ),
          )
          .returning();

        await db
          .update(taskLog)
          .set({ isdeleted: true })
          .where(
            inArray(
              taskLog.taskId,
              deletedTasks.map((x) => x.id),
            ),
          );
      }

      taskstoupdate.forEach(async (x) => {
        const [fetchedTask] = await db
          .select()
          .from(tasksTable)
          .where(eq(tasksTable.id, x.id))
          .limit(1);

        const [updatedTask] = await db
          .update(tasksTable)
          .set({
            name: x.name ?? fetchedTask.name,
            description: x.description ?? fetchedTask.description,
            taskdatetype: x.taskdatetype ?? fetchedTask.taskdatetype,
            taskdatevalue: x.taskdatevalue ?? fetchedTask.taskdatevalue,
            completed_date: new Date(
              x.completed_date ?? fetchedTask.completed_date,
            ),
          })
          .where(eq(tasksTable.id, x.id))
          .returning();

        const last2ticketlogs = await db
          .select()
          .from(taskLog)
          .where(and(eq(taskLog.taskId, x.id), eq(taskLog.isdeleted, false)))
          .orderBy(desc(taskLog.id))
          .limit(2);

        const completedDate = new Date(updatedTask.completed_date);
        const dueDate = new Date(completedDate);

        if (updatedTask.taskdatetype === "Day") {
          dueDate.setDate(dueDate.getDate() + updatedTask.taskdatevalue);
        } else if (updatedTask.taskdatetype === "Month") {
          dueDate.setMonth(dueDate.getMonth() + updatedTask.taskdatevalue);
        } else {
          dueDate.setFullYear(
            dueDate.getFullYear() + updatedTask.taskdatevalue,
          );
        }

        if (x.markascompleted) {
          await db
            .update(taskLog)
            .set({
              completed_date: completedDate,
              markascompleted: true,
            })
            .where(eq(taskLog.id, last2ticketlogs[0].id));

          await db.insert(taskLog).values({
            taskId: last2ticketlogs[0].taskId,
            duedate: dueDate,
            completed_date: null,
            taskdatetype: updatedTask.taskdatetype,
            taskdatevalue: updatedTask.taskdatevalue,
          });
        } else if (
          !isSameDate(fetchedTask.completed_date, updatedTask.completed_date) &&
          last2ticketlogs[1].markascompleted
        ) {
          await db
            .update(taskLog)
            .set({
              completed_date: completedDate,
            })
            .where(eq(taskLog.id, last2ticketlogs[0].id));

          await db.insert(taskLog).values({
            taskId: last2ticketlogs[0].taskId,
            duedate: dueDate,
            completed_date: null,
            taskdatetype: updatedTask.taskdatetype,
            taskdatevalue: updatedTask.taskdatevalue,
          });
        } else {
          await db
            .update(taskLog)
            .set({
              completed_date: completedDate,
            })
            .where(eq(taskLog.id, last2ticketlogs[1].id));

          await db
            .update(taskLog)
            .set({
              duedate: dueDate,
              taskdatetype: updatedTask.taskdatetype,
              taskdatevalue: updatedTask.taskdatevalue,
            })
            .where(eq(taskLog.id, last2ticketlogs[0].id));
        }
      });

      const taskstoinsert = tasks.filter((x) => {
        if (x.id) return false;
        return true;
      });

      taskstoinsert.forEach(async (x) => {
        const [insertedTask] = await db
          .insert(tasksTable)
          .values({
            machineId: updatedMachine.id,
            name: x.name,
            description: x.description,
            taskdatetype: x.taskdatetype,
            taskdatevalue: x.taskdatevalue,
            completed_date: new Date(x.completed_date),
          })
          .returning();

        const completedDate = new Date(insertedTask.completed_date);

        const dueDate = new Date(completedDate);

        if (insertedTask.taskdatetype === "Day") {
          dueDate.setDate(dueDate.getDate() + insertedTask.taskdatevalue);
        } else if (insertedTask.taskdatetype === "Month") {
          dueDate.setMonth(dueDate.getMonth() + insertedTask.taskdatevalue);
        } else {
          dueDate.setFullYear(
            dueDate.getFullYear() + insertedTask.taskdatevalue,
          );
        }

        await db.insert(taskLog).values({
          taskId: insertedTask.id,
          duedate: null,
          completed_date: completedDate,
        });

        await db.insert(taskLog).values({
          taskId: insertedTask.id,
          duedate: dueDate,
          completed_date: null,
          taskdatetype: insertedTask.taskdatetype,
          taskdatevalue: insertedTask.taskdatevalue,
        });
      });
    }

    res.status(200).json({
      success: true,
      message: "Machine updated successfully",
      data: updatedMachine,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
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
      .update(machinesTable)
      .set({ isdeleted: true })
      .where(eq(machinesTable.id, id))
      .returning();

    if (!deletedMachine) {
      res.status(404).json({
        success: false,
        message: "Machine not found",
      });
      return;
    }

    const deletedTasks = await db
      .update(tasksTable)
      .set({ isdeleted: true })
      .where(eq(tasksTable.machineId, deletedMachine.id))
      .returning();

    await db
      .update(taskLog)
      .set({ isdeleted: true })
      .where(
        inArray(
          taskLog.taskId,
          deletedTasks.map((x) => x.id),
        ),
      );

    res.status(200).json({
      success: true,
      message: "Machine deleted successfully",
      data: deletedMachine,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};
