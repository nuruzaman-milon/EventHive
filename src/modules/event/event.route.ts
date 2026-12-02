import { Router } from "express";
import { eventController } from "./event.controller";
import auth from "../../middleware/auth";
import validateRequest from "../../middleware/validateRequest";
import { eventValidation } from "./event.validation";
import { USER_ROLE } from "../../types";

const router = Router();

router.post(
  "/",
  auth(USER_ROLE.organizer),
  validateRequest(eventValidation.createEventSchema),
  eventController.createEvent,
);
router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getSingleEvent);

router.patch(
  "/:id",
  auth(),
  validateRequest(eventValidation.updateEventSchema),
  eventController.updateEvent,
);
router.delete("/:id", auth(), eventController.deleteEvent);

export const eventRoute = router;
