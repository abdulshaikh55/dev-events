import {
    Schema,
    model,
    models,
    type Document,
    type Model,
    type Types,
  } from "mongoose";
  import Event from "./event.model";
  
  // Strongly typed document interface for a Booking
  export interface IBooking extends Document {
    eventId: Types.ObjectId;
    email: string;
    createdAt: Date;
    updatedAt: Date;
  }
  
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  
  const BookingSchema = new Schema<IBooking>(
    {
      eventId: {
        type: Schema.Types.ObjectId,
        ref: "Event",
        required: [true, "Event ID is required."],
      },
      email: {
        type: String,
        required: [true, "Email is required."],
        trim: true,
        lowercase: true,
        validate: {
          validator: (value: string): boolean => EMAIL_REGEX.test(value),
          message: "Please provide a valid email address.",
        },
      },
    },
    {
      timestamps: true,
    }
  );
  
  // Index eventId for efficient lookup of bookings by event
  BookingSchema.index({ eventId: 1 });
  
  // Pre-save hook: verify the referenced Event exists before saving the booking
  BookingSchema.pre<IBooking>("save", async function () {
    if (this.isNew || this.isModified("eventId")) {
      const eventExists = await Event.exists({ _id: this.eventId });
      if (!eventExists) {
        throw new Error(`Event with ID "${this.eventId.toString()}" does not exist.`);
      }
    }
  });
  
  // Reuse existing model during Next.js hot reloads
  const Booking: Model<IBooking> =
    models.Booking || model<IBooking>("Booking", BookingSchema);
  
  export default Booking;