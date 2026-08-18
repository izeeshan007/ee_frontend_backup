// models/User.js
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, default: '' },
  email: { type: String, unique: true, required: true, lowercase: true, trim: true },
  phone: { type: String, default: '' },
  passwordHash: { type: String, default: '', select: true }, // keep accessible when explicitly requested
  isVerified: { type: Boolean, default: false },
  isAdmin: { type: Boolean, default: false }, // allow marking DB users as admin
  wishlist: { type: [mongoose.Schema.Types.Mixed], default: [] }, // product, selected size and selected image
  address: {
    name: String,
    phone: String,
    addressLine: String,
    city: String,
    pincode: String,
    state: String
  },
  addresses: [
    {
      label: { type: String, default: 'Home' },
      name: String,
      phone: String,
      addressLine: String,
      city: String,
      pincode: String,
      state: String,
      isDefault: { type: Boolean, default: false }
    }
  ],
  createdAt: { type: Date, default: Date.now }
});

// avoid duplicate model compile errors in dev hot-reload
export default mongoose.models.User || mongoose.model('User', userSchema);
