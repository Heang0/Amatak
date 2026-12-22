import express from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { validatedImage } from '../utils/imageUpload.js';
import dotenv from 'dotenv';
import { protect } from '../middlewares/authMiddleware.js';
dotenv.config();

const router = express.Router();

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5*1024*1024, files:1, fields:5, parts:7 },
  fileFilter: (req,file,done) => done(null,['image/jpeg','image/png','image/webp'].includes(file.mimetype)),
});

// @desc    Upload image to Cloudinary
// @route   POST /api/upload
// @access  Private
router.post('/', protect, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    let bytes;
    try {
      bytes = await validatedImage(req.file.buffer,req.file.mimetype,req.query.type);
    } catch {
      return res.status(400).json({message:'Use a valid JPEG, PNG or WebP image up to 25 megapixels'});
    }
    const result = await new Promise((resolve,reject) => {
      cloudinary.uploader.upload_stream({
        folder:'amatak/'+req.user._id,resource_type:'image',format:'webp',overwrite:false
      },(err,data)=>err ? reject(err) : resolve(data)).end(bytes);
    });
    res.json({
      url: result.secure_url,
      message: 'Image uploaded successfully',
    });
  } catch (error) {
    const status = Number(error?.http_code);
    const code = status === 403 ? 'UPLOAD_PERMISSION' :
      status === 401 ? 'UPLOAD_CREDENTIALS' : 'UPLOAD_PROVIDER';
    console.error('Image upload failed', { code, status: status || undefined, requestId: req.requestId });
    res.status(502).json({ code, message: 'Image storage unavailable', requestId: req.requestId });
  }
});

export default router;
