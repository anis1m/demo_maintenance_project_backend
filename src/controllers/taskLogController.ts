import type { RequestHandler } from "express";
import {
  and,
  eq,
  gte,
  lte,
  desc,
  sql,
  isNull,
  getTableColumns,
  or,
} from "drizzle-orm";

import { db } from "../db";
import {
  categoriesTable,
  machinesTable,
  taskLog,
  tasksTable,
} from "../db/schema";

// CREATE TASK LOG
export const createTaskLog: RequestHandler = async (req, res, next) => {
  try {
    const { taskId, duedate, completed_date } = req.body;

    if (taskId === undefined || !completed_date) {
      res.status(400).json({
        message: "Task ID and completed date are required",
      });
      return;
    }

    const parsedTaskId = Number(taskId);

    if (!Number.isInteger(parsedTaskId) || parsedTaskId <= 0) {
      res.status(400).json({
        message: "Invalid task ID",
      });
      return;
    }

    // Validate dates
    const isValidDate = (value: unknown): value is string => {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    };

    if (!isValidDate(completed_date)) {
      res.status(400).json({
        message: "Invalid completed date. Use YYYY-MM-DD format",
      });
      return;
    }

    if (duedate !== undefined && duedate !== null && !isValidDate(duedate)) {
      res.status(400).json({
        message: "Invalid due date. Use YYYY-MM-DD format",
      });
      return;
    }

    // Verify task
    const [task] = await db
      .select()
      .from(tasksTable)
      .where(eq(tasksTable.id, parsedTaskId));

    if (!task) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

    const [log] = await db
      .insert(taskLog)
      .values({
        taskId: parsedTaskId,
        duedate: duedate ? new Date(duedate) : null,
        completed_date: new Date(completed_date),
      })
      .returning();

    res.status(201).json({
      message: "Task log created successfully",
      data: log,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// GET ALL TASK LOGS
export const getAllTaskLogs: RequestHandler = async (req, res, next) => {
  try {
    const logs = await db
      .select({
        id: taskLog.id,
        taskId: taskLog.taskId,
        taskName: tasksTable.name,
        duedate: taskLog.duedate,
        completed_date: taskLog.completed_date,
        machineName: machinesTable.name,
      })
      .from(taskLog)
      .where(eq(taskLog.isdeleted, false))
      .leftJoin(tasksTable, eq(taskLog.taskId, tasksTable.id))
      .leftJoin(machinesTable, eq(tasksTable.machineId, machinesTable.id))
      .orderBy(desc(taskLog.id));

    res.status(200).json({
      data: logs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// GET TASK LOGS BY TASK ID
export const getTaskLogsByTaskId: RequestHandler = async (req, res, next) => {
  try {
    const taskId = Number(req.params.taskId);

    if (!Number.isInteger(taskId) || taskId <= 0) {
      res.status(400).json({
        message: "Invalid task ID",
      });
      return;
    }

    const logs = await db
      .select({
        id: taskLog.id,
        taskId: taskLog.taskId,
        taskName: tasksTable.name,
        duedate: taskLog.duedate,
        completed_date: taskLog.completed_date,
        machineName: machinesTable.name,
      })
      .from(taskLog)
      .leftJoin(tasksTable, eq(taskLog.taskId, tasksTable.id))
      .leftJoin(machinesTable, eq(tasksTable.machineId, machinesTable.id))
      .where(and(eq(taskLog.taskId, taskId), eq(taskLog.isdeleted, false)))
      .orderBy(desc(taskLog.id));

    res.status(200).json({
      data: logs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

export const getTaskLogsByDateRange: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { taskId, startDate, endDate } = req.body;

    const conditions = [
      or(isNull(taskLog.completed_date), eq(taskLog.markascompleted, true)),
      eq(taskLog.isdeleted, false),
    ];

    if (taskId) {
      conditions.push(eq(taskLog.taskId, taskId));
    }

    if (startDate) {
      conditions.push(gte(taskLog.duedate, new Date(startDate)));
    }

    if (endDate) {
      conditions.push(lte(taskLog.duedate, new Date(endDate)));
    }

    const logs = await db
      .select()
      .from(taskLog)
      .where(and(...conditions))
      .orderBy(desc(taskLog.id));

    res.status(200).json({
      data: logs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

export const getDueTaskLogs: RequestHandler = async (req, res, next) => {
  try {
    const { taskId, startDate, endDate } = req.body;

    const conditions = [
      or(isNull(taskLog.completed_date), eq(taskLog.markascompleted, true)),
      eq(taskLog.isdeleted, false),
    ];

    if (taskId) {
      conditions.push(eq(taskLog.taskId, taskId));
    }

    if (startDate) {
      conditions.push(gte(taskLog.duedate, new Date(startDate)));
    }

    if (endDate) {
      conditions.push(lte(taskLog.duedate, new Date(endDate)));
    }

    const rankedLogs = db
      .select({
        id: taskLog.id,
        taskId: taskLog.taskId,
        duedate: taskLog.duedate,
        completed_date: taskLog.completed_date,

        row_num: sql<number>`ROW_NUMBER() OVER (
          PARTITION BY ${taskLog.taskId}
          ORDER BY ${taskLog.id} DESC
        )`.as("row_num"),
      })
      .from(taskLog)
      .where(and(...conditions))
      .as("ranked_logs");

    const logs = await db
      .select()
      .from(rankedLogs)
      .innerJoin(tasksTable, eq(rankedLogs.taskId, tasksTable.id))
      .innerJoin(machinesTable, eq(tasksTable.machineId, machinesTable.id))
      .innerJoin(
        categoriesTable,
        eq(machinesTable.categoryId, categoriesTable.id),
      )
      .where(and(eq(rankedLogs.row_num, 1), isNull(rankedLogs.completed_date)));

    res.status(200).json({
      data: logs,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error,
    });
  }
};

// GET TASK LOG BY ID
export const getTaskLogById: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid task log ID",
      });
      return;
    }

    const [log] = await db.select().from(taskLog).where(eq(taskLog.id, id));

    if (!log) {
      res.status(404).json({
        message: "Task log not found",
      });
      return;
    }

    res.status(200).json({
      data: log,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// UPDATE TASK LOG
export const updateTaskLog: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid task log ID",
      });
      return;
    }

    const { taskId, duedate, completed_date } = req.body;

    if (
      taskId === undefined &&
      duedate === undefined &&
      completed_date === undefined
    ) {
      res.status(400).json({
        message: "At least one field is required to update",
      });
      return;
    }

    const [existingLog] = await db
      .select()
      .from(taskLog)
      .where(eq(taskLog.id, id));

    if (!existingLog) {
      res.status(404).json({
        message: "Task log not found",
      });
      return;
    }

    const isValidDate = (value: unknown): value is string => {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    };

    const updateData: {
      taskId?: number;
      duedate?: Date | null;
      completed_date?: Date;
    } = {};

    if (taskId !== undefined) {
      const parsedTaskId = Number(taskId);

      if (!Number.isInteger(parsedTaskId) || parsedTaskId <= 0) {
        res.status(400).json({
          message: "Invalid task ID",
        });
        return;
      }

      const [task] = await db
        .select()
        .from(tasksTable)
        .where(eq(tasksTable.id, parsedTaskId));

      if (!task) {
        res.status(404).json({
          message: "Task not found",
        });
        return;
      }

      updateData.taskId = parsedTaskId;
    }

    if (duedate !== undefined) {
      if (duedate !== null && !isValidDate(duedate)) {
        res.status(400).json({
          message: "Invalid due date. Use YYYY-MM-DD format",
        });
        return;
      }

      updateData.duedate = duedate;
    }

    if (completed_date !== undefined) {
      if (!isValidDate(completed_date)) {
        res.status(400).json({
          message: "Invalid completed date. Use YYYY-MM-DD format",
        });
        return;
      }

      updateData.completed_date = new Date(completed_date);
    }

    const [updatedLog] = await db
      .update(taskLog)
      .set(updateData)
      .where(eq(taskLog.id, id))
      .returning();

    res.status(200).json({
      message: "Task log updated successfully",
      data: updatedLog,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// DELETE TASK LOG
export const deleteTaskLog: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid task log ID",
      });
      return;
    }

    const [deletedLog] = await db
      .update(taskLog)
      .set({ isdeleted: true })
      .where(eq(taskLog.id, id))
      .returning();

    if (!deletedLog) {
      res.status(404).json({
        message: "Task log not found",
      });
      return;
    }

    res.status(200).json({
      message: "Task log deleted successfully",
      data: deletedLog,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};
