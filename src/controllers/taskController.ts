
import type { RequestHandler } from "express";
import { eq, desc } from "drizzle-orm";

import { db } from "../db";
import { tasksTable } from "../db/schema";

// CREATE TASK
export const createTask: RequestHandler = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({
        message: "Task name is required",
      });
      return;
    }

    const [task] = await db
      .insert(tasksTable)
      .values({
        name: name.trim(),
        description: description ?? null,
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
      .select()
      .from(tasksTable)
      .orderBy(desc(tasksTable.id))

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


// UPDATE TASK
export const updateTask: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { name, description } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid task ID",
      });
      return;
    }

    if (name === undefined && description === undefined) {
      res.status(400).json({
        message: "At least one field is required to update",
      });
      return;
    }

    if (
      name !== undefined &&
      (typeof name !== "string" || !name.trim())
    ) {
      res.status(400).json({
        message: "Task name cannot be empty",
      });
      return;
    }

    const updateData: {
      name?: string;
      description?: string | null;
    } = {};

    if (name !== undefined) {
      updateData.name = name.trim();
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    const [updatedTask] = await db
      .update(tasksTable)
      .set(updateData)
      .where(eq(tasksTable.id, id))
      .returning();

    if (!updatedTask) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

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
