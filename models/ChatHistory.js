const mongoose = require('mongoose');

const chatHistorySchema = new mongoose.Schema(
    {
        userMessage: {
            type: String,
            required: true,
            maxlength: 2000,
            trim: true,
        },
        aiReply: {
            type: String,
            required: true,
        },
        timestamp: {
            type: Date,
            default: Date.now,
            index: true,   // ← index for fast sort/pagination queries
        },
    },
    {
        // Adds createdAt + updatedAt automatically
        timestamps: { createdAt: 'timestamp', updatedAt: false },
    }
);

module.exports = mongoose.model('ChatHistory', chatHistorySchema);
