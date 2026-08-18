import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema({
  productId: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  category: { type: String, default: 'Perfume' },
  image: { type: String, default: '' },
  stock: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

export default mongoose.models.Inventory || mongoose.model('Inventory', inventorySchema);
