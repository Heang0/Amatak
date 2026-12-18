import Product from '../models/Product.js';
import Store from '../models/Store.js';
import mongoose from 'mongoose';

const generateUniqueSlug = async (title, ProductModel) => {
  let baseSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  if (!baseSlug) baseSlug = 'product';

  // Count total products to generate a sequential number
  const totalCount = await ProductModel.countDocuments();
  const seqNumber = String(totalCount + 1).padStart(5, '0');
  let slug = `${baseSlug}-P${seqNumber}`;

  // If somehow that slug already exists, increment until we find a unique one
  let attempt = totalCount + 1;
  while (await ProductModel.findOne({ slug })) {
    attempt++;
    slug = `${baseSlug}-P${String(attempt).padStart(5, '0')}`;
  }

  return slug;
};

const learnVariants = async (store, variants) => {
  if (!variants || variants.length === 0) return;
  
  let storeUpdated = false;
  const predefined = store.predefinedVariants || [];
  
  variants.forEach(v => {
    const existing = predefined.find(p => p.name.toLowerCase() === v.name.toLowerCase());
    if (existing) {
      const newOptions = v.options.filter(o => !existing.options.includes(o));
      if (newOptions.length > 0) {
        existing.options.push(...newOptions);
        storeUpdated = true;
      }
    } else {
      predefined.push({ name: v.name, options: v.options });
      storeUpdated = true;
    }
  });

  if (storeUpdated) {
    store.predefinedVariants = predefined;
    await store.save();
  }
};


// @desc    Get all products for a specific store
// @route   GET /api/products/store/:storeId
// @access  Public
const getProductsByStore = async (req, res) => {
  try {
    const hasPage = Boolean(req.query.page);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const requestedLimit = parseInt(req.query.limit, 10);
    const limit = Math.min(Math.max(requestedLimit || (hasPage ? 10 : 1000), 1), 1000);
    const skip = (page - 1) * limit;
    const search = req.query.search || '';
    const categoryId = req.query.categoryId || '';

    const filter = { storeId: req.params.storeId };
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { titleKm: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { barcode: { $regex: search, $options: 'i' } }
      ];
    }
    if (categoryId) {
      filter.category = categoryId;
    }
    if (req.query.excludeId) {
      if (!mongoose.isValidObjectId(req.query.excludeId)) {
        return res.status(400).json({ message: 'Invalid excluded product ID' });
      }
      filter._id = { $ne: req.query.excludeId };
    }

    let productsQuery = Product.find(filter)
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });
    if (req.query.summary === '1') {
      productsQuery = productsQuery.select(
        'category title titleKm slug price discountPercentage imageUrl stock sku barcode variants isBestSeller createdAt'
      );
    }
    const products = await productsQuery.lean();
      
    const total = await Product.countDocuments(filter);

    res.json({
      products,
      page,
      totalPages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get product by ID or Slug
// @route   GET /api/products/:id
// @access  Public
const getProductByIdOrSlug = async (req, res) => {
  try {
    const { id } = req.params;
    let product;

    if (mongoose.isValidObjectId(id)) {
      product = await Product.findById(id);
    }
    
    // If not found by ID, try finding by slug
    if (!product) {
      product = await Product.findOne({ slug: id });
    }

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a product
// @route   POST /api/products
// @access  Private (Store Admin)
const createProduct = async (req, res) => {
  const { storeId, title, titleKm, description, descriptionKm, price, discountPercentage, imageUrl, images, stock, variants, categoryId } = req.body;

  try {
    const store = await Store.findById(storeId).populate('plan.planId');

    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    if (store.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to add products to this store' });
    }

    const normalizedDiscountPercentage = Number(discountPercentage ?? 0);
    if (!Number.isFinite(normalizedDiscountPercentage) || normalizedDiscountPercentage < 0 || normalizedDiscountPercentage > 100) {
      return res.status(400).json({ message: 'Discount percentage must be between 0 and 100' });
    }

    // Check plan limits
    const maxProducts = store.plan?.planId?.maxProducts || 0;
    const currentProductCount = await Product.countDocuments({ storeId });
    if (currentProductCount >= maxProducts) {
      return res.status(400).json({ message: `Product limit reached. Your plan allows up to ${maxProducts} products.` });
    }

    const slug = await generateUniqueSlug(title, Product);

    const normalizedStock = stock !== undefined ? Math.max(0, Math.floor(Number(stock) || 0)) : 0;
    const normalizedSku = req.body.sku?.trim() || undefined;
    const normalizedBarcode = req.body.barcode?.trim() || undefined;

    const product = new Product({
      storeId,
      title,
      titleKm,
      slug,
      description,
      descriptionKm,
      price,
      discountPercentage: normalizedDiscountPercentage,
      imageUrl: imageUrl || 'https://images.unsplash.com/photo-1559525839-b184a4d698c7?w=500&q=80', // Default mock image
      images: images || [],
      stock: normalizedStock,
      barcode: normalizedBarcode,
      sku: normalizedSku,
      variants: variants || [],
      category: categoryId || undefined,
    });

    const createdProduct = await product.save();

    await learnVariants(store, variants);

    res.status(201).json(createdProduct);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private (Store Admin)
const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const store = await Store.findById(product.storeId);
    if (store.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this product' });
    }

    if (req.body.title && req.body.title !== product.title) {
      req.body.slug = await generateUniqueSlug(req.body.title, Product);
    }

    const { categoryId, storeId, category, ...updates } = req.body;
    const unsetUpdates = {};

    if (Object.prototype.hasOwnProperty.call(updates, 'stock')) {
      const parsedStock = Number(updates.stock);
      if (!Number.isFinite(parsedStock) || parsedStock < 0) {
        return res.status(400).json({ message: 'Stock must be 0 or greater' });
      }
      updates.stock = Math.floor(parsedStock);
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'discountPercentage')) {
      const parsedDiscount = Number(updates.discountPercentage);
      if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100) {
        return res.status(400).json({ message: 'Discount percentage must be between 0 and 100' });
      }
      updates.discountPercentage = parsedDiscount;
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'sku')) {
      const trimmedSku = typeof updates.sku === 'string' ? updates.sku.trim() : '';
      if (trimmedSku) updates.sku = trimmedSku;
      else {
        delete updates.sku;
        unsetUpdates.sku = '';
      }
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'barcode')) {
      const trimmedBarcode = typeof updates.barcode === 'string' ? updates.barcode.trim() : '';
      if (trimmedBarcode) updates.barcode = trimmedBarcode;
      else {
        delete updates.barcode;
        unsetUpdates.barcode = '';
      }
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'categoryId')) {
      if (categoryId) {
        updates.category = categoryId;
      } else {
        unsetUpdates.category = '';
      }
    }

    const updateQuery = { $set: updates };
    if (Object.keys(unsetUpdates).length > 0) updateQuery.$unset = unsetUpdates;

    const updatedProduct = await Product.findByIdAndUpdate(req.params.id, updateQuery, {
      new: true,
      runValidators: true,
    });

    if (req.body.variants) {
      await learnVariants(store, req.body.variants);
    }

    res.json(updatedProduct);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private (Store Admin)
const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const store = await Store.findById(product.storeId);
    if (store.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this product' });
    }

    await product.deleteOne();
    res.json({ message: 'Product removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export { getProductsByStore, getProductByIdOrSlug, createProduct, updateProduct, deleteProduct };
