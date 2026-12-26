import type { RequestHandler } from "express";
import { eq, desc, sql, and } from "drizzle-orm";

import { db } from "../db";
import {
  machinesTable,
  tasksTable,
  taskLog,
  taskdatetypeEnum,
  categoriesTable,
} from "../db/schema";
import { isSameDate } from "../utils/datefunctions";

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
          WHERE tasklog."taskId" = ${tasksTable.id} AND tasklog."isdeleted" = false
          ORDER BY tasklog.id DESC
          OFFSET 1
          LIMIT 1
        )`,

        next_due_date: sql<Date | null>`(
          SELECT duedate
          FROM tasklog
          WHERE tasklog."taskId" = ${tasksTable.id} AND tasklog."isdeleted" = false
          ORDER BY tasklog.id DESC
          LIMIT 1
        )`,
      })
      .from(tasksTable)
      .where(eq(tasksTable.isdeleted, false))
      .leftJoin(machinesTable, eq(tasksTable.machineId, machinesTable.id))
      .orderBy(desc(tasksTable.id));

    res.status(200).json({
      data: tasks,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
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
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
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
      .where(and(eq(taskLog.taskId, id), eq(taskLog.isdeleted, false)))
      .orderBy(desc(taskLog.id));

    res.status(200).json({
      data: {
        ...task,
        logs,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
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
      name,
      description,
      completed_date,
      taskdatetype,
      taskdatevalue,
      markascompleted,
      remarks,
    } = req.body;

    const [fetchedTask] = await db
      .select()
      .from(tasksTable)
      .where(eq(tasksTable.id, id))
      .limit(1);

    const [updatedTask] = await db
      .update(tasksTable)
      .set({
        name: name ?? fetchedTask.name,
        description: description ?? fetchedTask.description,
        taskdatetype: taskdatetype ?? fetchedTask.taskdatetype,
        taskdatevalue: taskdatevalue ?? fetchedTask.taskdatevalue,
        completed_date: new Date(completed_date ?? fetchedTask.completed_date),
      })
      .where(eq(tasksTable.id, id))
      .returning();

    const last2ticketlogs = await db
      .select()
      .from(taskLog)
      .where(and(eq(taskLog.taskId, id), eq(taskLog.isdeleted, false)))
      .orderBy(desc(taskLog.id))
      .limit(2);

    const completedDate = new Date(updatedTask.completed_date);
    const dueDate = new Date(completedDate);

    if (updatedTask.taskdatetype === "Day") {
      dueDate.setDate(dueDate.getDate() + updatedTask.taskdatevalue);
    } else if (updatedTask.taskdatetype === "Month") {
      dueDate.setMonth(dueDate.getMonth() + updatedTask.taskdatevalue);
    } else {
      dueDate.setFullYear(dueDate.getFullYear() + updatedTask.taskdatevalue);
    }

    if (markascompleted) {
      await db
        .update(taskLog)
        .set({
          completed_date: completedDate,
          markascompleted: true,
          remarks,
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

    res.status(200).json({
      success: true,
      message: "Task updated successfully",
      data: updatedTask,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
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
      .update(tasksTable)
      .set({
        isdeleted: true,
      })
      .where(eq(tasksTable.id, id))
      .returning();

    if (!deletedTask) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

    await db
      .update(taskLog)
      .set({ isdeleted: true })
      .where(eq(taskLog.taskId, deletedTask.id));

    res.status(200).json({
      success: true,
      message: "Task deleted successfully",
      data: deletedTask,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};
