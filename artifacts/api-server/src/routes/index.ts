import { Router, type IRouter } from "express";
import healthRouter from "./health";
import groceriesRouter from "./groceries";
import authRouter from "./auth";
import meRouter from "./me";
import behaviorRouter from "./behavior";
import nutritionRouter from "./nutrition";
import shoppingRouter from "./shopping";
import feedbackRouter from "./feedback";

const router: IRouter = Router();

router.use(healthRouter);
router.use(groceriesRouter);
router.use(authRouter);
router.use(meRouter);
router.use(behaviorRouter);
router.use(nutritionRouter);
router.use(shoppingRouter);
router.use(feedbackRouter);

export default router;
