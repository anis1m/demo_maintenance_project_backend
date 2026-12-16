
import type { RequestHandler } from "express";
import { eq, desc } from "drizzle-orm";

import { db } from "../db";
import {
  categoriesTable,
  subCategoriesTable,
} from "../db/schema";

// CREATE SUBCATEGORY
export const createSubCategory: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const { name, description, categoryId } = req.body;

    if (!name || !categoryId) {
      res.status(400).json({
        message: "Name and categoryId are required",
      });
      return;
    }

    // Check whether category exists
    const [category] = await db
      .select()
      .from(categoriesTable)
      .orderBy(desc(categoriesTable.id))
      .where(eq(categoriesTable.id, Number(categoryId)));

    if (!category) {
      res.status(404).json({
        message: "Category not found",
      });
      return;
    }

    const [subCategory] = await db
      .insert(subCategoriesTable)
      .values({
        name,
        description: description ?? null,
        categoryId: Number(categoryId),
      })
      .returning();

    res.status(201).json({
      message: "SubCategory created successfully",
      data: subCategory,
    });
  } catch (error) {
    next(error);
  }
};


// GET ALL SUBCATEGORIES
export const getAllSubCategories: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const subCategories = await db
      .select()
      .from(subCategoriesTable);

    res.status(200).json({
      data: subCategories,
    });
  } catch (error) {
    next(error);
  }
};


// GET SUBCATEGORY BY ID
export const getSubCategoryById: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid subcategory ID",
      });
      return;
    }

    const [subCategory] = await db
      .select()
      .from(subCategoriesTable)
      .where(eq(subCategoriesTable.id, id));

    if (!subCategory) {
      res.status(404).json({
        message: "SubCategory not found",
      });
      return;
    }

    res.status(200).json({
      data: subCategory,
    });
  } catch (error) {
    next(error);
  }
};


// GET SUBCATEGORIES BY CATEGORY ID
export const getSubCategoriesByCategoryId: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const categoryId = Number(req.params.categoryId);

    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      res.status(400).json({
        message: "Invalid category ID",
      });
      return;
    }

    const subCategories = await db
      .select()
      .from(subCategoriesTable)
      .where(eq(subCategoriesTable.categoryId, categoryId));

    res.status(200).json({
      data: subCategories,
    });
  } catch (error) {
    next(error);
  }
};


// UPDATE SUBCATEGORY
export const updateSubCategory: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const id = Number(req.params.id);
    const { name, description, categoryId } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid subcategory ID",
      });
      return;
    }

    if (
      name === undefined &&
      description === undefined &&
      categoryId === undefined
    ) {
      res.status(400).json({
        message: "At least one field is required to update",
      });
      return;
    }

    if (categoryId !== undefined) {
      const [category] = await db
        .select()
        .from(categoriesTable)
        .where(eq(categoriesTable.id, Number(categoryId)));

      if (!category) {
        res.status(404).json({
          message: "Category not found",
        });
        return;
      }
    }

    const updateData: {
      name?: string;
      description?: string | null;
      categoryId?: number;
    } = {};

    if (name !== undefined) updateData.name = name;
    if (description !== undefined) {
      updateData.description = description;
    }
    if (categoryId !== undefined) {
      updateData.categoryId = Number(categoryId);
    }

    const [updatedSubCategory] = await db
      .update(subCategoriesTable)
      .set(updateData)
      .where(eq(subCategoriesTable.id, id))
      .returning();

    if (!updatedSubCategory) {
      res.status(404).json({
        message: "SubCategory not found",
      });
      return;
    }

    res.status(200).json({
      message: "SubCategory updated successfully",
      data: updatedSubCategory,
    });
  } catch (error) {
    next(error);
  }
};


// DELETE SUBCATEGORY
export const deleteSubCategory: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        message: "Invalid subcategory ID",
      });
      return;
    }

    const [deletedSubCategory] = await db
      .delete(subCategoriesTable)
      .where(eq(subCategoriesTable.id, id))
      .returning();

    if (!deletedSubCategory) {
      res.status(404).json({
        message: "SubCategory not found",
      });
      return;
    }

    res.status(200).json({
      message: "SubCategory deleted successfully",
      data: deletedSubCategory,
    });
  } catch (error) {
    next(error);
  }
};
