import mongoose from 'mongoose';

// The connection is kept on `global` so hot reloads and warm serverless calls reuse it.
const store = globalThis as typeof globalThis & { linkodDb?: Promise<typeof mongoose> };

export default async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  store.linkodDb ??= mongoose.connect(uri, { bufferCommands: false }).catch((error) => {
    store.linkodDb = undefined; // let the next request try again
    throw error;
  });
  return store.linkodDb;
}
