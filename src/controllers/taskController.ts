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
    res.status(500).json({
      success: false,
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
      .where(eq(taskLog.taskId, id))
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
    } = req.body;

    const [updatedTask] = await db
      .update(tasksTable)
      .set({
        name: name,
        description: description,
        taskdatetype: taskdatetype,
        taskdatevalue: taskdatevalue,
      })
      .where(eq(tasksTable.id, id))
      .returning();

    if (completed_date) {
      const [lastTaskLog] = await db
        .select()
        .from(taskLog)
        .where(eq(taskLog.taskId, id))
        .orderBy(desc(taskLog.taskId))
        .limit(1);

      const completedDate = new Date(completed_date);

      const dueDate = new Date(completedDate);

      if (updatedTask.taskdatetype === "Day") {
        dueDate.setDate(dueDate.getDate() + updatedTask.taskdatevalue);
      } else if (updatedTask.taskdatetype === "Month") {
        dueDate.setMonth(dueDate.getMonth() + updatedTask.taskdatevalue);
      } else {
        dueDate.setFullYear(dueDate.getFullYear() + updatedTask.taskdatevalue);
      }

      await db
        .update(taskLog)
        .set({
          taskId: lastTaskLog.taskId,
          duedate: lastTaskLog.duedate,
          completed_date: completedDate,
        })
        .where(eq(taskLog.id, lastTaskLog.id));

      await db.insert(taskLog).values({
        taskId: lastTaskLog.taskId,
        duedate: dueDate,
        completed_date: null,
      });
    }

    res.status(200).json({
      success: true,
      message: "Task updated successfully",
      data: updatedTask,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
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
      success: true,
      message: "Task deleted successfully",
      data: deletedTask,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
    });
  }
};
