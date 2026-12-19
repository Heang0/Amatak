import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: { type: String, trim: true, lowercase: true },
    password: {
      type: String,
    },
    telegramId: {
      type: String,
      unique: true,
      sparse: true,
    },
    googleId: String,
    role: {
      type: String,
      enum: ['superadmin', 'store_admin', 'customer'],
      default: 'customer',
    },
    profilePic: {
      get: value => value?.includes('telegram.org/file/bot') ? '' : value,
      type: String,
      default: '',
    },
    phone: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    addresses: [{
      recipientName: String,
      phoneNumber: String,
      addressString: String, // The combined "Street, Commune, District, Province"
      isDefault: {
        type: Boolean,
        default: false
      }
    }],
    favorites: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    }],
  },
  {
    timestamps: true,
  }
);

// A shopper and a merchant can use the same identity with separate profiles.
for (const field of ['email', 'googleId']) {
  userSchema.index({ [field]: 1, role: 1 }, {
    unique: true,
    partialFilterExpression: { [field]: { $type: 'string' } },
  });
}

// Hash password before saving
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  return !!this.password && typeof enteredPassword === "string" && await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);

export default User;
