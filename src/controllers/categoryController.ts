import type { RequestHandler } from "express";
import { eq, desc } from "drizzle-orm";

import { db } from "../db/index";
import { categoriesTable } from "../db/schema";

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
    });
  }
};

// GET ALL CATEGORIES
export const getAllCategories: RequestHandler = async (req, res, next) => {
  try {
    const categories = await db
      .select()
      .from(categoriesTable)
      .orderBy(desc(categoriesTable.id));

    res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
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
      .from(categoriesTable);
    res.status(200).json({
      success: true,
      count: categoriesdropdown.length,
      data: categoriesdropdown,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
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
      .delete(categoriesTable)
      .where(eq(categoriesTable.id, id))
      .returning();

    if (!deletedCategory) {
      res.status(404).json({
        success: false,
        message: "Category not found",
      });
      return;
    }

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
