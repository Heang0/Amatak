import 'dotenv/config';
import connectDB from '../src/config/db.js';

await connectDB();
console.log('PostgreSQL auth indexes are managed by Drizzle migrations.');
