import dotenv from "dotenv";
dotenv.config();
import "./db/index"
import express from "express";
import categoryRoutes from "./routes/categoryRoutes";
import subCategoryRoutes from "./routes/subcategoryRoutes";
import taskRoutes from "./routes/taskRoutes";
import machineRoutes from "./routes/machineRoutes";

const app = express();

app.use(express.json());

app.use("/api/categories", categoryRoutes);
app.use("/api/subcategories", subCategoryRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/machines", machineRoutes);

app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});