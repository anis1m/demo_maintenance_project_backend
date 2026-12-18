import { Router } from "express";

import {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
  getCategoriesDropdown,
} from "../controllers/categoryController";

const router = Router();

router.post("/", createCategory);
router.get("/", getAllCategories);
router.get("/dropdown", getCategoriesDropdown);
router.get("/:id", getCategoryById);
router.put("/:id", updateCategory);
router.delete("/:id", deleteCategory);

export default router;
