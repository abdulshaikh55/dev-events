import { Schema, model, models, type Document, type Model } from "mongoose";

// Strongly typed document interface for an Event
export interface IEvent extends Document {
  title: string;
  slug: string;
  description: string;
  overview: string;
  image: string;
  venue: string;
  location: string;
  date: string;
  time: string;
  mode: string;
  audience: string;
  agenda: string[];
  organizer: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Generates a URL-friendly slug from an event title.
 */
function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "") // Remove non-alphanumeric characters
    .replace(/\s+/g, "-") // Replace whitespace with hyphens
    .replace(/-+/g, "-") // Collapse consecutive hyphens
    .replace(/^-|-$/g, ""); // Trim leading/trailing hyphens
}

/**
 * Validates and normalizes a date string to ISO format (YYYY-MM-DD).
 */
function normalizeDate(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date format: "${dateStr}". Expected a valid date string.`);
  }
  return parsed.toISOString().split("T")[0];
}

/**
 * Validates and normalizes a time string to consistent 24-hour HH:MM format.
 */
function normalizeTime(timeStr: string): string {
  const trimmed = timeStr.trim();

  // Handle 12-hour format (e.g., "2:30 PM", "09:00 AM")
  const match12h = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed);
  if (match12h) {
    let hours = parseInt(match12h[1], 10);
    const minutes = parseInt(match12h[2], 10);
    const period = match12h[3].toUpperCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      throw new Error(`Invalid time value: "${timeStr}".`);
    }

    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }

  // Handle 24-hour format (e.g., "09:00", "14:30")
  const match24h = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24h) {
    const hours = parseInt(match24h[1], 10);
    const minutes = parseInt(match24h[2], 10);

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      throw new Error(`Invalid time value: "${timeStr}".`);
    }

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }

  throw new Error(
    `Invalid time format: "${timeStr}". Use HH:MM (24-hour) or HH:MM AM/PM.`
  );
}

const nonEmptyArrayValidator = {
  validator: (arr: string[]): boolean =>
    Array.isArray(arr) && arr.length > 0 && arr.every((item) => item.trim().length > 0),
  message: "Field must contain at least one non-empty string.",
};

const EventSchema = new Schema<IEvent>(
  {
    title: {
      type: String,
      required: [true, "Title is required."],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters."],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Description is required."],
      trim: true,
    },
    overview: {
      type: String,
      required: [true, "Overview is required."],
      trim: true,
    },
    image: {
      type: String,
      required: [true, "Image URL is required."],
      trim: true,
    },
    venue: {
      type: String,
      required: [true, "Venue is required."],
      trim: true,
    },
    location: {
      type: String,
      required: [true, "Location is required."],
      trim: true,
    },
    date: {
      type: String,
      required: [true, "Date is required."],
      trim: true,
    },
    time: {
      type: String,
      required: [true, "Time is required."],
      trim: true,
    },
    mode: {
      type: String,
      required: [true, "Mode is required."],
      enum: {
        values: ["online", "offline", "hybrid"],
        message: "Mode must be either online, offline, or hybrid.",
      },
      lowercase: true,
      trim: true,
    },
    audience: {
      type: String,
      required: [true, "Audience is required."],
      trim: true,
    },
    agenda: {
      type: [String],
      required: [true, "Agenda is required."],
      validate: nonEmptyArrayValidator,
    },
    organizer: {
      type: String,
      required: [true, "Organizer is required."],
      trim: true,
    },
    tags: {
      type: [String],
      required: [true, "Tags are required."],
      validate: nonEmptyArrayValidator,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure a unique index on slug for fast lookups and collision prevention
EventSchema.index({ slug: 1 }, { unique: true });

// Pre-save hook: generate slug on title change and normalize date/time
EventSchema.pre<IEvent>("save", function () {
  if (this.isModified("title") || !this.slug) {
    this.slug = generateSlug(this.title);
  }

  if (this.isModified("date")) {
    this.date = normalizeDate(this.date);
  }

  if (this.isModified("time")) {
    this.time = normalizeTime(this.time);
  }
});

// Reuse existing model during Next.js hot reloads
const Event: Model<IEvent> =
  models.Event || model<IEvent>("Event", EventSchema);

export default Event;