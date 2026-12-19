import type { RequestHandler } from "express";
import { eq, desc, sql } from "drizzle-orm";

import { db } from "../db";
import {
  machinesTable,
  tasksTable,
  taskLog,
  taskdatetypeEnum,
  categoriesTable,
} from "../db/schema";

// CREATE TASK
export const createTask: RequestHandler = async (req, res, next) => {
  try {
    const { machineId, name, description, taskdatetype, taskdatevalue } =
      req.body;

    if (
      machineId === undefined ||
      !name ||
      typeof name !== "string" ||
      !name.trim() ||
      !taskdatetype
    ) {
      res.status(400).json({
        message: "Machine, task name and date type are required",
      });
      return;
    }

    const parsedMachineId = Number(machineId);

    if (!Number.isInteger(parsedMachineId) || parsedMachineId <= 0) {
      res.status(400).json({
        message: "Invalid machine ID",
      });
      return;
    }

    if (!taskdatetypeEnum.enumValues.includes(taskdatetype)) {
      res.status(400).json({
        message: "Invalid task date type",
        allowedValues: taskdatetypeEnum.enumValues,
      });
      return;
    }

    const [machine] = await db
      .select()
      .from(machinesTable)
      .where(eq(machinesTable.id, parsedMachineId));

    if (!machine) {
      res.status(404).json({
        message: "Machine not found",
      });
      return;
    }

    const [task] = await db
      .insert(tasksTable)
      .values({
        machineId: parsedMachineId,
        name: name.trim(),
        description: description ?? null,
        taskdatetype,
        taskdatevalue,
      })
      .returning();

    res.status(201).json({
      message: "Task created successfully",
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

// GET ALL TASKS
export const getAllTasks: RequestHandler = async (req, res, next) => {
  try {
    const tasks = await db
      .select({
        id: tasksTable.id,
        name: tasksTable.name,
        description: tasksTable.description,
        machine: machinesTable.name,
        taskdatetype: tasksTable.taskdatetype,
        taskdatevalue: tasksTable.taskdatevalue,
        last_completion_date: sql<Date | null>`(
          SELECT completed_date
          FROM tasklog
          WHERE tasklog."taskId" = ${tasksTable.id}
          ORDER BY tasklog.id DESC
          OFFSET 1
          LIMIT 1
        )`,

        next_due_date: sql<Date | null>`(
          SELECT duedate
          FROM tasklog
          WHERE tasklog."taskId" = ${tasksTable.id}
          ORDER BY tasklog.id DESC
          LIMIT 1
        )`,
      })
      .from(tasksTable)
      .leftJoin(machinesTable, eq(tasksTable.machineId, machinesTable.id))
      .orderBy(desc(tasksTable.id));

    res.status(200).json({
      data: tasks,
    });
  } catch (error) {
    next(error);
  }
};

// GET TASK BY ID
export const getTaskById: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid task ID",
      });
      return;
    }

    const [task] = await db
      .select()
      .from(tasksTable)
      .leftJoin(machinesTable, eq(machinesTable.id, tasksTable.machineId))
      .leftJoin(
        categoriesTable,
        eq(machinesTable.categoryId, categoriesTable.id),
      )
      .where(eq(tasksTable.id, id));

    if (!task) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

    res.status(200).json({
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

// GET TASK DETAILS WITH MACHINE AND LOGS
export const getTaskDetails: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid task ID",
      });
      return;
    }

    const [task] = await db
      .select()
      .from(tasksTable)
      .leftJoin(machinesTable, eq(tasksTable.machineId, machinesTable.id))
      .where(eq(tasksTable.id, id));

    if (!task) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

    const logs = await db
      .select()
      .from(taskLog)
      .where(eq(taskLog.taskId, id))
      .orderBy(desc(taskLog.id));

    res.status(200).json({
      data: {
        ...task,
        logs,
      },
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE TASK
export const updateTask: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid task ID",
      });
      return;
    }

    const {
      machineId,
      name,
      description,
      taskdatetype,
      taskdatevalue,
      markascompleted,
    } = req.body;

    if (
      machineId === undefined &&
      name === undefined &&
      description === undefined &&
      taskdatetype === undefined
    ) {
      res.status(400).json({
        message: "At least one field is required to update",
      });
      return;
    }

    const [existingTask] = await db
      .select()
      .from(tasksTable)
      .where(eq(tasksTable.id, id));

    if (!existingTask) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

    const updateData: {
      machineId?: number;
      name?: string;
      description?: string | null;
      taskdatetype?: "Day" | "Month" | "Year";
      taskdatevalue?: number;
      markascompleted?: boolean;
    } = {};

    if (machineId !== undefined) {
      const parsedMachineId = Number(machineId);

      if (!Number.isInteger(parsedMachineId) || parsedMachineId <= 0) {
        res.status(400).json({
          message: "Invalid machine ID",
        });
        return;
      }

      const [machine] = await db
        .select()
        .from(machinesTable)
        .where(eq(machinesTable.id, parsedMachineId));

      if (!machine) {
        res.status(404).json({
          message: "Machine not found",
        });
        return;
      }

      updateData.machineId = parsedMachineId;
    }

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        res.status(400).json({
          message: "Task name cannot be empty",
        });
        return;
      }

      updateData.name = name.trim();
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    if (taskdatetype !== undefined) {
      if (!taskdatetypeEnum.enumValues.includes(taskdatetype)) {
        res.status(400).json({
          message: "Invalid task date type",
          allowedValues: taskdatetypeEnum.enumValues,
        });
        return;
      }

      updateData.taskdatetype = taskdatetype;
    }

    if (taskdatevalue) {
      updateData.taskdatevalue = taskdatevalue;
    }

    updateData.markascompleted = markascompleted ?? false;

    const [updatedTask] = await db
      .update(tasksTable)
      .set(updateData)
      .where(eq(tasksTable.id, id))
      .returning();

    res.status(200).json({
      message: "Task updated successfully",
      data: updatedTask,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE TASK
export const deleteTask: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid task ID",
      });
      return;
    }

    const [deletedTask] = await db
      .delete(tasksTable)
      .where(eq(tasksTable.id, id))
      .returning();

    if (!deletedTask) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

    res.status(200).json({
      message: "Task deleted successfully",
      data: deletedTask,
    });
  } catch (error) {
    next(error);
  }
};
