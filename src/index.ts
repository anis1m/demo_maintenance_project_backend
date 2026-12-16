import express from "express";
import cors from "cors";
import categoryRoutes from "./routes/categoryRoutes";
import subCategoryRoutes from "./routes/subcategoryRoutes";
import taskRoutes from "./routes/taskRoutes";
import machineRoutes from "./routes/machineRoutes";

const app = express();

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:3000",
    ],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

app.use("/api/categories", categoryRoutes);
app.use("/api/subcategories", subCategoryRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/machines", machineRoutes);

app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});