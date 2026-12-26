import type { RequestHandler } from "express";
import { eq, desc, inArray } from "drizzle-orm";

import { db } from "../db/index";
import {
  categoriesTable,
  machinesTable,
  taskLog,
  tasksTable,
} from "../db/schema";

// CREATE CATEGORY
export const createCategory: RequestHandler = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({
        success: false,
        message: "Category name is required",
      });
      return;
    }

    if (
      description !== undefined &&
      description !== null &&
      typeof description !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
      return;
    }

    // Check duplicate category
    const existingCategory = await db
      .select()
      .from(categoriesTable)
      .where(eq(categoriesTable.name, name.trim()))
      .limit(1);

    if (existingCategory.length > 0) {
      res.status(409).json({
        success: false,
        message: "Category already exists",
      });
      return;
    }

    const [newCategory] = await db
      .insert(categoriesTable)
      .values({
        name: name.trim(),
        description: description?.trim() || null,
      })
      .returning();

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: newCategory,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// GET ALL CATEGORIES
export const getAllCategories: RequestHandler = async (req, res, next) => {
  try {
    const categories = await db
      .select()
      .from(categoriesTable)
      .where(eq(categoriesTable.isdeleted, false))
      .orderBy(desc(categoriesTable.id));

    res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

export const getCategoriesDropdown: RequestHandler = async (req, res, next) => {
  try {
    const categoriesdropdown = await db
      .select({
        id: categoriesTable.id,
        name: categoriesTable.name,
      })
      .from(categoriesTable)
      .where(eq(categoriesTable.isdeleted, false));

    res.status(200).json({
      success: true,
      count: categoriesdropdown.length,
      data: categoriesdropdown,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// GET CATEGORY BY ID
export const getCategoryById: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
      return;
    }

    const [category] = await db
      .select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, id))
      .limit(1);

    if (!category) {
      res.status(404).json({
        success: false,
        message: "Category not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// UPDATE CATEGORY
export const updateCategory: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { name, description } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
      return;
    }

    const updateData: {
      name?: string;
      description?: string | null;
    } = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        res.status(400).json({
          success: false,
          message: "Category name cannot be empty",
        });
        return;
      }

      updateData.name = name.trim();
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        res.status(400).json({
          success: false,
          message: "Description must be a string or null",
        });
        return;
      }

      updateData.description =
        typeof description === "string" ? description.trim() : null;
    }

    if (Object.keys(updateData).length === 0) {
      res.status(400).json({
        success: false,
        message: "Provide at least one field to update",
      });
      return;
    }

    // Check whether category exists
    const [existingCategory] = await db
      .select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, id))
      .limit(1);

    if (!existingCategory) {
      res.status(404).json({
        success: false,
        message: "Category not found",
      });
      return;
    }

    // Check duplicate name if name is being updated
    if (updateData.name !== undefined) {
      const [duplicate] = await db
        .select()
        .from(categoriesTable)
        .where(eq(categoriesTable.name, updateData.name))
        .limit(1);

      if (duplicate && duplicate.id !== id) {
        res.status(409).json({
          success: false,
          message: "Another category already uses this name",
        });
        return;
      }
    }

    const [updatedCategory] = await db
      .update(categoriesTable)
      .set(updateData)
      .where(eq(categoriesTable.id, id))
      .returning();

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: updatedCategory,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
};

// DELETE CATEGORY
export const deleteCategory: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
      return;
    }

    const [deletedCategory] = await db
      .update(categoriesTable)
      .set({
        isdeleted: true,
      })
      .where(eq(categoriesTable.id, id))
      .returning();

    if (!deletedCategory) {
      res.status(404).json({
        success: false,
        message: "Category not found",
      });
      return;
    }

    const deletedMachines = await db
      .update(machinesTable)
      .set({
        isdeleted: true,
      })
      .where(eq(machinesTable.categoryId, deletedCategory.id))
      .returning();

    const deletedTasks = await db
      .update(tasksTable)
      .set({
        isdeleted: true,
      })
      .where(
        inArray(
          tasksTable.machineId,
          deletedMachines.map((x) => x.id),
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

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
      data: deletedCategory,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error,
    });
  }
};
