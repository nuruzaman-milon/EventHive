import { z } from "zod";

const createBookingSchema = z.object({
  event_id: z
    .number({ error: "Event id is required" })
    .int("Event id must be an integer")
    .positive("Event id must be a positive integer"),
  tickets_booked: z
    .number({ error: "Tickets booked is required" })
    .int("Tickets booked must be an integer")
    .positive("Must be at least 1"),
});

export const bookingValidation = {
  createBookingSchema,
};
