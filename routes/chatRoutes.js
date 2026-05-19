const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ dest: 'uploads/' }); // Temporary folder for uploads

const chatController = require('../controllers/chatController');
const uploadController = require('../controllers/uploadController');

router.post('/chat', chatController.chat);
router.get('/history', chatController.getHistory);

router.post('/upload', upload.single('file'), uploadController.uploadFile);
router.post('/clear-memory', uploadController.clearMemory);
router.get('/settings', chatController.getSettings);
router.post('/settings', chatController.updateSettings);

module.exports = router;
