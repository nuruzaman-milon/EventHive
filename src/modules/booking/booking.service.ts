import { pool } from "../../db";
import AppError from "../../utils/AppError";
import type { IBooking } from "./booking.interface";

const hasEventPassed = (date: Date) => new Date(date).getTime() < Date.now();

const createBookingIntoDB = async (payload: IBooking, attendeeId: number) => {
  const { event_id, tickets_booked } = payload;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const event = await client.query(
      `SELECT * FROM events WHERE id=$1 FOR UPDATE`,
      [event_id],
    );

    if (event.rowCount === 0) {
      throw new AppError(404, "Event not found");
    }

    if (event.rows[0].organizer_id === attendeeId) {
      throw new AppError(403, "Organizers cannot book tickets for their own events");
    }

    if (hasEventPassed(event.rows[0].date)) {
      throw new AppError(400, "This event has already passed");
    }

    if (event.rows[0].available_seats < tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    await client.query(
      `
      UPDATE events
      SET available_seats = available_seats - $1, updated_at = NOW()
      WHERE id=$2
        `,
      [tickets_booked, event_id],
    );

    const result = await client.query(
      `
      INSERT INTO bookings (event_id,attendee_id,tickets_booked,total_price)
      VALUES ($1,$2,$3,$4::numeric * $5::numeric) RETURNING *
        `,
      [event_id, attendeeId, tickets_booked, event.rows[0].price, tickets_booked],
    );

    await client.query("COMMIT");

    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const getMyBookingsFromDB = async (attendeeId: number) => {
  const result = await pool.query(
    `
    SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
           e.id AS event_id, e.title AS event_title,
           e.date AS event_date, e.location AS event_location
    FROM bookings b
    JOIN events e ON e.id = b.event_id
    WHERE b.attendee_id=$1
    ORDER BY b.created_at DESC
      `,
    [attendeeId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

const cancelBookingIntoDB = async (id: number, attendeeId: number) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const booking = await client.query(
      `
      SELECT b.*, e.date AS event_date
      FROM bookings b
      JOIN events e ON e.id = b.event_id
      WHERE b.id=$1
      FOR UPDATE OF b
        `,
      [id],
    );

    if (booking.rowCount === 0) {
      throw new AppError(404, "Booking not found");
    }

    if (booking.rows[0].attendee_id !== attendeeId) {
      throw new AppError(403, "You can only cancel your own bookings");
    }

    if (booking.rows[0].status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }

    if (hasEventPassed(booking.rows[0].event_date)) {
      throw new AppError(
        400,
        "A booking cannot be cancelled after the event has started",
      );
    }

    const result = await client.query(
      `
      UPDATE bookings
      SET status='cancelled', updated_at = NOW()
      WHERE id=$1 RETURNING *
        `,
      [id],
    );

    await client.query(
      `
      UPDATE events
      SET available_seats = available_seats + $1, updated_at = NOW()
      WHERE id=$2
        `,
      [booking.rows[0].tickets_booked, booking.rows[0].event_id],
    );

    await client.query("COMMIT");

    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const bookingService = {
  createBookingIntoDB,
  getMyBookingsFromDB,
  cancelBookingIntoDB,
};
