import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './src/models/User.js'; // Adjust path if necessary

dotenv.config();

const seedSuperadmin = async () => {
  try {
    const email = process.env.SUPERADMIN_EMAIL;
    const password = process.env.SUPERADMIN_PASSWORD;

    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is required');
    }
    if (!email || !password) {
      throw new Error('SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD are required');
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    // Check if exists
    let superadmin = await User.findOne({ email });

    if (superadmin) {
      console.log('Superadmin already exists. Updating credentials...');
      superadmin.role = 'superadmin';
      superadmin.password = password;
      await superadmin.save();
    } else {
      console.log('Creating new superadmin...');
      superadmin = new User({
        name: 'Super Administrator',
        email,
        password,
        role: 'superadmin'
      });
      await superadmin.save();
    }

    console.log('Superadmin created/updated successfully!');
    console.log(`Email: ${email}`);
    
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

seedSuperadmin();
