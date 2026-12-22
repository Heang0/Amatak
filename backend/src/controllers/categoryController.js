import { storePlan } from '../services/storePlan.js';
import Category from '../models/Category.js';
import Store from '../models/Store.js';
import Product from '../models/Product.js';

export const getCategories = async (req, res) => {
  try {
    const store = await Store.findOne({ ownerId: req.user._id });
    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    const categories = await Category.find({ storeId: store._id }).sort({ position: 1, createdAt: -1 });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// Get all categories for a specific store (Public)
export const getCategoriesForStore = async (req, res) => {
  try {
    const categories = await Category.find({ storeId: req.params.storeId }).sort({ position: 1, createdAt: -1 });
    res.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// Create a category
export const createCategory = async (req, res) => {
  try {
    const { name, nameKm, parentCategory } = req.body;
    console.log("CREATE CATEGORY CALLED:", name, "BY USER:", req.user._id);
    
    const store = await Store.findOne({ ownerId: req.user._id }).populate('plan.planId');
    if (!store) {
      console.log("STORE NOT FOUND FOR USER");
      return res.status(404).json({ message: 'Store not found' });
    }

    let slug = name.trim().toLowerCase().replace(/\s+/g, '-');
    
    // If somehow empty, generate a random one
    if (!slug) {
      slug = 'category-' + Date.now();
    }
    console.log("SLUG GENERATED:", slug, "FOR STORE:", store._id);

    // Check if category already exists
    const existingCategory = await Category.findOne({ storeId: store._id, slug });
    if (existingCategory) {
      console.log("CATEGORY ALREADY EXISTS");
      return res.status(400).json({ message: 'Category with this name already exists' });
    }

    const maxCategories = (await storePlan(store)).plan.maxCategories;
    if (Number.isFinite(maxCategories)) {
      const currentCategoryCount = await Category.countDocuments({ storeId: store._id });
      if (currentCategoryCount >= maxCategories) {
        return res.status(403).json({ message: `Category limit reached. Your plan allows up to ${maxCategories} categories.` });
      }
    }

    if (parentCategory && !await Category.exists({_id:parentCategory,storeId:store._id})) return res.status(400).json({message:'Invalid parent category'});
    const category = new Category({
      name,
      nameKm,
      slug,
      storeId: store._id,
      parentCategory: parentCategory || null,
    });

    const createdCategory = await category.save();
    console.log("CATEGORY CREATED SUCCESSFULLY:", createdCategory._id);
    res.status(201).json(createdCategory);
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// Update a category
export const updateCategory = async (req, res) => {
  try {
    const { name, nameKm, parentCategory } = req.body;
    
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const store = await Store.findOne({ ownerId: req.user._id });
    if (!store || category.storeId.toString() !== store._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    let newSlug = name.trim().toLowerCase().replace(/\s+/g, '-');
    if (!newSlug) newSlug = 'category-' + Date.now();

    // Check if another category has this slug
    if (newSlug !== category.slug) {
      const existingCategory = await Category.findOne({ storeId: store._id, slug: newSlug });
      if (existingCategory) {
        return res.status(400).json({ message: 'Category with this name already exists' });
      }
    }

    category.name = name;
    if (nameKm !== undefined) category.nameKm = nameKm;
    if (parentCategory && (parentCategory === category._id || !await Category.exists({_id:parentCategory,storeId:store._id}))) return res.status(400).json({message:'Invalid parent category'});
    if (parentCategory !== undefined) category.parentCategory = parentCategory || null;
    category.slug = newSlug;
    const updatedCategory = await category.save();
    
    res.json(updatedCategory);
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// Delete a category
export const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const store = await Store.findOne({ ownerId: req.user._id });
    if (!store || category.storeId.toString() !== store._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    // Check if category contains any products
    const associatedProduct = await Product.findOne({ category: category._id });
    if (associatedProduct) {
      return res.status(400).json({
        message: 'Cannot delete category because it contains products. Please remove or reassign them first. / មិនអាចលុបប្រភេទនេះបានទេ ព្រោះវាមានផលិតផលនៅក្នុងនោះ។ សូមលុប ឬផ្លាស់ប្តូរប្រភេទផលិតផលទាំងនោះជាមុនសិន។'
      });
    }

    // Check if category has subcategories
    const associatedSubcategories = await Category.findOne({ parentCategory: category._id });
    if (associatedSubcategories) {
      return res.status(400).json({
        message: 'Cannot delete category because it has subcategories. Please delete or move them first. / មិនអាចលុបប្រភេទនេះបានទេ ព្រោះវាមានប្រភេទរងនៅក្នុងនោះ។'
      });
    }

    await category.deleteOne();
    res.json({ message: 'Category removed' });
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};
