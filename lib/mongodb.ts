import mongoose, { type Mongoose } from "mongoose";

// Define the shape of the cached Mongoose connection object
interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

// Extend the global Node.js namespace so TypeScript recognizes `global.mongoose`
declare global {
  // eslint-disable-next-line no-var
  var mongoose: MongooseCache | undefined;
}

// Read the MongoDB URI from environment variables
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error(
    "Please define the MONGODB_URI environment variable inside .env.local"
  );
}

// Reuse the cached object on `globalThis` across Next.js Hot Module Replacement (HMR)
// reloads in development, preventing an explosion of open database connections.
const cached: MongooseCache = global.mongoose ?? { conn: null, promise: null };

if (!global.mongoose) {
  global.mongoose = cached;
}

/**
 * Establishes and caches a connection to MongoDB using Mongoose.
 *
 * @returns A promise that resolves to the connected Mongoose instance.
 */
async function connectDB(): Promise<Mongoose> {
  // Return the existing connection immediately if already established
  if (cached.conn) {
    return cached.conn;
  }

  // If no connection promise is in flight, create one and cache it
  if (!cached.promise) {
    const opts: mongoose.ConnectOptions = {
      // Disable Mongoose's internal command buffering so queries fail fast
      // if the database connection is down rather than hanging indefinitely.
      bufferCommands: false,
    };

    // Pass the validated URI (non-null assertion is safe due to the check above)
    cached.promise = mongoose.connect(MONGODB_URI!, opts).then((instance) => {
      return instance;
    });
  }

  try {
    // Await the shared promise so concurrent requests share one connection attempt
    cached.conn = await cached.promise;
  } catch (error) {
    // Reset the cached promise on failure so subsequent requests can retry
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

export default connectDB;