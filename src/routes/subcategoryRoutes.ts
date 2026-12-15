
import { Router } from "express";

import {
  createSubCategory,
  getAllSubCategories,
  getSubCategoryById,
  getSubCategoriesByCategoryId,
  updateSubCategory,
  deleteSubCategory,
} from "../controllers/subcategoryController";

const router = Router();

router.post("/", createSubCategory);

router.get("/", getAllSubCategories);

router.get("/category/:categoryId", getSubCategoriesByCategoryId);

router.get("/:id", getSubCategoryById);

router.put("/:id", updateSubCategory);

router.delete("/:id", deleteSubCategory);

export default router;
