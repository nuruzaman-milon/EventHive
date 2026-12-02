import { Router } from "express";
import { bookingController } from "./booking.controller";
import auth from "../../middleware/auth";
import validateRequest from "../../middleware/validateRequest";
import { bookingValidation } from "./booking.validation";

const router = Router();

router.post(
  "/",
  auth(),
  validateRequest(bookingValidation.createBookingSchema),
  bookingController.createBooking,
);
router.get("/", auth(), bookingController.getMyBookings);
router.patch("/:id/cancel", auth(), bookingController.cancelBooking);

export const bookingRoute = router;
