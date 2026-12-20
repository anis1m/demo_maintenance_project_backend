import { Router } from "express";

import {
  createTaskLog,
  getAllTaskLogs,
  getTaskLogsByTaskId,
  getTaskLogById,
  updateTaskLog,
  deleteTaskLog,
  getTaskLogsByDateRange,
  getDueTaskLogs,
} from "../controllers/taskLogController";

const router = Router();

// Create a task log
router.post("/", createTaskLog);

// Get all task logs
router.get("/", getAllTaskLogs);

// Get all logs belonging to a particular task
router.get("/task/:taskId", getTaskLogsByTaskId);

// Get a single task log by ID
router.get("/:id", getTaskLogById);

// Update a task log
router.put("/:id", updateTaskLog);

// Delete a task log
router.delete("/:id", deleteTaskLog);

router.post("/daterange", getTaskLogsByDateRange);

router.post("/due", getDueTaskLogs);

export default router;
