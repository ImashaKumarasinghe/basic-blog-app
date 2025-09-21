const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const ejs = require('ejs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();

// Set up EJS as the view engine
app.set('view engine', 'ejs');

// Parse incoming request bodies
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.urlencoded({ extended: true })); // For form data parsing

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Set Content Security Policy
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "connect-src 'self' http://localhost:3000; " +
    "script-src 'self' 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "img-src 'self' data: http://localhost:3000; " +
    "font-src https://fonts.gstatic.com;"
  );
  next();
});

// Set up storage for uploads
const uploadDir = path.join(__dirname, 'public'); // Save files directly to public
// Create the public directory if it doesn't exist
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Ensure directory exists (redundant but safe)
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir); // Save files to public
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName); // e.g., 1757342322972.webp
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    // Validate file type to ensure only images are uploaded
    const filetypes = /jpeg|jpg|png|gif|webp/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Only images are allowed (jpeg, jpg, png, gif, webp)'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 } // Limit file size to 5MB
});

// Connect to MongoDB
mongoose.connect('mongodb+srv://blog_user:Sandu%40123@cluster0.zejzpnl.mongodb.net/blogDB?retryWrites=true&w=majority&appName=Cluster0', {
  serverSelectionTimeoutMS: 5000
})
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Define the schema for blog posts
const postSchema = new mongoose.Schema({
  title: String,
  content: String,
  category: String,
  images: [String], // Store relative paths (e.g., /1757342322972.webp)
  date: { type: Date, default: Date.now },
  tags: [String],
  author: String
});

// Create the model
const Post = mongoose.model('Post', postSchema);

// Route to show the homepage with category filtering
app.get('/', async (req, res) => {
  try {
    const category = req.query.category;
    const query = category ? { category } : {};
    const posts = await Post.find(query).sort({ date: -1 });
    const categories = ['Technology', 'Programming', 'Writing', 'Other'];
    res.render('home', { posts, categories, selectedCategory: category });
  } catch (err) {
    console.error('Error fetching posts:', err);
    res.status(500).send('Error fetching posts. Check server logs.');
  }
});

// Route to show the compose form
app.get('/compose', (req, res) => {
  res.render('compose');
});

// Route to handle new post submission
app.post('/compose', upload.array('postImages', 5), async (req, res) => {
  try {
    // Check if files were uploaded
    if (!req.files || req.files.length === 0) {
      return res.status(400).send('At least one image is required.');
    }

    // Check required fields
    if (!req.body.postTitle || !req.body.postContent || !req.body.postCategory) {
      return res.status(400).send('Title, content, and category are required.');
    }

    // Map file paths to relative URLs (files are now in public)
    const imagePaths = req.files.map(file => `/${file.filename}`);

    // Create new post
    const newPost = new Post({
      title: req.body.postTitle,
      content: req.body.postContent,
      category: req.body.postCategory,
      images: imagePaths, // Store relative paths for frontend
      tags: req.body.postTags ? req.body.postTags.split(',').map(tag => tag.trim()) : [],
      author: 'John'
    });

    await newPost.save();
    res.redirect('/'); // Redirect to homepage
  } catch (err) {
    console.error('Error saving post:', err);
    res.status(500).send('Error saving post. Check server logs.');
  }
});

// Start the server
app.listen(3000, () => {
  console.log('Server started on port 3000');
});