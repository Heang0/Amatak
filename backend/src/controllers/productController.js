import { createHash } from 'node:crypto';
import { productPage } from '../db/storePages.js';
import { storePlan } from '../services/storePlan.js';
import StoreCategory from '../models/Category.js';
import Product from '../models/Product.js';
import Store from '../models/Store.js';

const placeholder = '/product-placeholder.svg';
const legacyImage = 'https://images.unsplash.com/photo-1559525839-b184a4d698c7?w=500&q=80';

export function productPhotos(imageUrl, images) {
  const usable = url => typeof url === 'string' && url.trim() && url !== legacyImage && url !== placeholder;
  const gallery = Array.isArray(images) ? images.filter(usable) : [];
  const cover = usable(imageUrl) ? imageUrl : gallery.shift();
  return { imageUrl: cover || '', images: gallery.filter(url => url !== cover) };
}

function imageVersion(imageUrl) {
  return createHash('md5').update(imageUrl, 'utf8').digest('hex');
}

function displayPhotos(product) {
  const photos = productPhotos(product.imageUrl, product.images);
  product.imageUrl = photos.imageUrl || placeholder;
  product.images = photos.images;
  return product;
}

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
    const { search = '', categoryId = '', excludeId = '' } = req.query;
    if (![search, categoryId, excludeId].every(value => typeof value === 'string') ||
        !Number.isSafeInteger(page * limit)) {
      return res.status(400).json({ message: 'Invalid product filters' });
    }
    let ids;

    if (req.query.ids !== undefined) {
      if (
        typeof req.query.ids !== 'string' ||
        req.query.ids.length > 1249 ||
        !/^[a-f0-9]{24}(,[a-f0-9]{24})*$/i.test(req.query.ids)
      ) {
        return res.status(400).json({ message: 'Invalid product IDs' });
      }

      ids = [...new Set(req.query.ids.toLowerCase().split(','))];

      if (ids.length > 50) {
        return res.status(400).json({ message: 'Too many product IDs' });
      }
    }

    const { products, total } = await productPage(req.params.storeId, {
      ids,
      page, limit, search, categoryId, excludeId, summary: req.query.summary === '1', imageMode: req.query.imageMode, discounted: req.query.discounted === '1',
    });
    for (const product of products) {
      displayPhotos(product);
      if (req.query.summary === '1') {
        delete product.images;

        if (
          req.query.imageMode === 'url' &&
          /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(product.imageUrl)
        ) {
          product.imageUrl =
            '/api/products/image/' +
            encodeURIComponent(req.params.storeId) +
            '/' +
            encodeURIComponent(product._id) + '?v=' + imageVersion(product.imageUrl);
        }
      }
    }

    res.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json({
      products,
      page,
      totalPages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Get product by ID or Slug
// @route   GET /api/products/:id
// @access  Public
const getProductByIdOrSlug = async (req, res) => {
  try {
    const { id } = req.params;
    let product;

    if (id) {
      product = await Product.findById(id);
    }
    
    // If not found by ID, try finding by slug
    if (!product) {
      product = await Product.findOne({ slug: id });
    }

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const result = displayPhotos(product.toObject());

    if (req.query.imageMode === 'url') {
      if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(result.imageUrl)) {
        result.imageUrl =
          '/api/products/image/' +
          encodeURIComponent(result.storeId) +
          '/' +
          encodeURIComponent(result._id) + '?v=' + imageVersion(result.imageUrl);
      }
    }

    if (req.query.imageMode === 'url') {
      result.images = result.images.map((url, index) => {
        if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(url)) {
          return url;
        }

        return '/api/products/image/' +
          encodeURIComponent(result.storeId) + '/' +
          encodeURIComponent(result._id) +
          '?g=2&photo=' + (index + 1) +
          '&v=' + imageVersion(url);
      });
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Create a product
// @route   POST /api/products
// @access  Private (Store Admin)
const createProduct = async (req, res) => {
  const { storeId, title, titleKm, description, descriptionKm, price, discountPercentage, imageUrl, images, stock, variants, categoryId, isBestSeller = false } = req.body;

  try {
    const store = await Store.findById(storeId).populate('plan.planId');

    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    if (store.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to add products to this store' });
    }

    if (typeof isBestSeller !== 'boolean') {
      return res.status(400).json({ message: 'Best Seller must be true or false' });
    }
    const normalizedDiscountPercentage = Number(discountPercentage ?? 0);
    if (!Number.isFinite(normalizedDiscountPercentage) || normalizedDiscountPercentage < 0 || normalizedDiscountPercentage > 100) {
      return res.status(400).json({ message: 'Discount percentage must be between 0 and 100' });
    }

    // Check plan limits
    const maxProducts = (await storePlan(store)).plan.maxProducts;
    const currentProductCount = await Product.countDocuments({ storeId });
    if (currentProductCount >= maxProducts) {
      return res.status(400).json({ message: `Product limit reached. Your plan allows up to ${maxProducts} products.` });
    }

    const slug = await generateUniqueSlug(title, Product);

    const normalizedStock = stock !== undefined ? Math.max(0, Math.floor(Number(stock) || 0)) : 0;
    let normalizedSku;
    do {
      const counter = await Store.findByIdAndUpdate(storeId, { $inc: { skuSequence: 1 } }, { new: true }).select('+skuSequence');
      normalizedSku = 'SKU-' + String(counter.skuSequence).padStart(5, '0');
    } while (await Product.exists({ storeId, sku: normalizedSku }));
    const normalizedBarcode = req.body.barcode?.trim() || undefined;

    if (categoryId && !await StoreCategory.exists({_id:categoryId,storeId})) return res.status(400).json({message:'Invalid category'});
    const product = new Product({
      storeId,
      title,
      titleKm,
      slug,
      description,
      descriptionKm,
      price,
      discountPercentage: normalizedDiscountPercentage,
      isBestSeller,
      ...productPhotos(imageUrl, images),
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
    res.status(400).json({ message: 'Request could not be completed', requestId: req.requestId });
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

    const { categoryId, storeId, category, expectedStock, ...updates } = req.body;
    if ('isBestSeller' in updates && typeof updates.isBestSeller !== 'boolean') {
      return res.status(400).json({ message: 'Best Seller must be true or false' });
    }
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

    delete updates.sku;
    if ('imageUrl' in updates || 'images' in updates) {
      Object.assign(updates, productPhotos(updates.imageUrl ?? product.imageUrl, updates.images ?? product.images));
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
        if (!await StoreCategory.exists({_id:categoryId,storeId:product.storeId})) return res.status(400).json({message:'Invalid category'});
        updates.category = categoryId;
      } else {
        unsetUpdates.category = '';
      }
    }

    const updateQuery = { $set: updates };
    if (Object.keys(unsetUpdates).length > 0) updateQuery.$unset = unsetUpdates;

    const filter = { _id: req.params.id, storeId: product.storeId };
    if (expectedStock !== undefined) {
      if (!Number.isSafeInteger(expectedStock) || expectedStock < 0) return res.sendStatus(400);
      filter.stock = expectedStock;
    }
    const updatedProduct = await Product.findOneAndUpdate(filter, updateQuery, {
      new: true,
      runValidators: true,
    });

    if (!updatedProduct) return res.status(409).json({message:'Stock changed. Refresh products and check quantities before retrying.'});
    if (req.body.variants) {
      await learnVariants(store, req.body.variants);
    }

    res.json(updatedProduct);
  } catch (error) {
    res.status(400).json({ message: 'Request could not be completed', requestId: req.requestId });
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
    if (!store || store.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this product' });
    }

    await product.deleteOne();
    res.json({ message: 'Product removed' });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === '23001' || pgCode === '23503') {
      return res.status(409).json({
        code: 'PRODUCT_IN_ORDERS',
        message: 'This product cannot be deleted because it is used in existing orders.',
      });
    }
    console.error('Failed to delete product:', req.params.id, error);
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};


const getProductImage = async (req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    const { storeId, id } = req.params;

    if (![storeId, id].every(value => /^[a-f0-9]{24}$/i.test(value))) {
      return res.sendStatus(404);
    }

    const product = await Product.findOne({
      _id: id,
      storeId
    });

    if (!product) return res.sendStatus(404);

    const photos = productPhotos(product.imageUrl, product.images);

    const photo = req.query.photo;

    if (photo !== undefined &&
        (typeof photo !== 'string' ||
         !/^[1-9][0-9]*$/.test(photo) ||
         !Number.isSafeInteger(Number(photo)) ||
         Number(photo) > photos.images.length)) {
      return res.sendStatus(404);
    }

    const selectedImage = photo === undefined
      ? photos.imageUrl
      : photos.images[Number(photo) - 1];

    const match = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/]+=*)$/.exec(
      selectedImage
    );

    if (!match) return res.sendStatus(404);

    const version = req.query.v;

    if (photo !== undefined || version !== undefined) {
      if (
        typeof version !== 'string' ||
        !/^[a-f0-9]{32}$/.test(version) ||
        version !== imageVersion(selectedImage)
      ) {
        return res.sendStatus(404);
      }
    }

    if (photo !== undefined) {
      res.set('X-Amatak-Gallery', photo + ':' + version);
    }

    const image = Buffer.from(match[2], 'base64');

    res.set({
      'Content-Type': 'image/' + match[1],
      'Cache-Control': 'public, max-age=300, s-maxage=60, stale-while-revalidate=300',
      'X-Content-Type-Options': 'nosniff'
    });

    return res.send(image);
  } catch {
    return res.sendStatus(500);
  }
};
export { getProductImage, getProductsByStore, getProductByIdOrSlug, createProduct, updateProduct, deleteProduct };
