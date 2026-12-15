
import { Router } from "express";

import {
  createMachine,
  getAllMachines,
  getMachineById,
  getMachineDetails,
  updateMachine,
  deleteMachine,
} from "../controllers/machineController";

const router = Router();

router.post("/", createMachine);

router.get("/", getAllMachines);

router.get("/:id/details", getMachineDetails);

router.get("/:id", getMachineById);

router.put("/:id", updateMachine);

router.delete("/:id", deleteMachine);

export default router;
