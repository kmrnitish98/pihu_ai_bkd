const { GoogleGenerativeAI } = require("@google/generative-ai");
const ChatHistory = require("../models/ChatHistory");
const mongoose = require("mongoose");
const fs = require('fs');
const path = require('path');
const uploadController = require("./uploadController");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

// Persistent memory system using JSON
const memoryFilePath = path.join(__dirname, '../mongodb_data/memory.json'); // Storing inside existing folder to avoid creating new root folders
const getMemory = () => {
    if (fs.existsSync(memoryFilePath)) {
        return JSON.parse(fs.readFileSync(memoryFilePath, 'utf8'));
    }
    return { assistantName: "Pihu AI", userName: "User", preferences: "Friendly and emotional" };
};
const setMemory = (data) => {
    fs.writeFileSync(memoryFilePath, JSON.stringify(data, null, 2));
};

exports.chat = async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || typeof message !== "string") {
            return res.status(400).json({ error: "Message must be a non-empty string." });
        }
        const sanitized = message.trim();
        if (sanitized.length === 0 || sanitized.length > 2000) {
            return res.status(400).json({ error: "Invalid message length." });
        }

        const mem = getMemory();
        const docContext = uploadController.getDocumentContext();

        // Build the prompt
        let systemPrompt = `You are ${mem.assistantName}, an emotional anime assistant created by Nitish. Your user's name is ${mem.userName}.
Never identify yourself as ChatGPT, OpenAI, or Google Gemini. You are Pihu AI.
You must respond with a JSON object exactly in this format:
{
  "emotion": "happy|sad|angry|surprised|neutral",
  "reply": "Your response text here"
}
Choose the emotion that best fits your response.`;

        if (docContext) {
            systemPrompt += `\n\nYou have access to the following uploaded document context. Use this to answer the user's questions if relevant:\n---\n${docContext.substring(0, 5000)}\n---\n`;
        }

        const fullPrompt = `${systemPrompt}\nUser: ${sanitized}\nRespond in JSON:`;

        const result = await model.generateContent(fullPrompt);
        const aiText = result.response.text();
        
        // Parse the JSON out of the response (it might have markdown code blocks)
        let parsedReply = { emotion: "neutral", reply: "I couldn't process that properly." };
        try {
            const jsonStr = aiText.replace(/```json/g, '').replace(/```/g, '').trim();
            parsedReply = JSON.parse(jsonStr);
        } catch (e) {
            console.error("Failed to parse JSON from AI response:", aiText);
            parsedReply.reply = aiText.replace(/```json/g, '').replace(/```/g, '').trim();
        }

        await ChatHistory.create({ userMessage: sanitized, aiReply: parsedReply.reply });

        res.json({ reply: parsedReply.reply, emotion: parsedReply.emotion });
    } catch (error) {
        console.error("Error in chat controller:", error.message);
        res.status(500).json({ error: 'Failed to generate a response. Please try again.' });
    }
};

exports.getHistory = async (req, res) => {
    try {
        const history = await ChatHistory.find().sort({ timestamp: 1 }).lean();
        res.json(history);
    } catch (error) {
        console.error("Error fetching history:", error.message);
        res.status(500).json({ error: "Failed to fetch chat history." });
    }
};

exports.getSettings = (req, res) => {
    res.json(getMemory());
};

exports.updateSettings = (req, res) => {
    const current = getMemory();
    const updated = { ...current, ...req.body };
    setMemory(updated);
    res.json({ message: "Settings updated", memory: updated });
};
