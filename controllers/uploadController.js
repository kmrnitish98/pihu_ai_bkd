const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");

// In-memory store for document context (can also be saved to JSON if needed)
let documentContext = "";

exports.uploadFile = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No file uploaded" });
        }

        const filePath = req.file.path;
        const ext = path.extname(req.file.originalname).toLowerCase();
        let extractedText = "";

        if (ext === '.pdf') {
            const dataBuffer = fs.readFileSync(filePath);
            const data = await pdfParse(dataBuffer);
            extractedText = data.text;
        } else if (ext === '.txt') {
            extractedText = fs.readFileSync(filePath, 'utf8');
        } else if (ext === '.docx' || ext === '.doc') {
            const data = await mammoth.extractRawText({ path: filePath });
            extractedText = data.value;
        } else {
            fs.unlinkSync(filePath);
            return res.status(400).json({ error: "Unsupported file type. Use PDF, TXT, or DOCX." });
        }

        // Clean up the uploaded file
        fs.unlinkSync(filePath);

        // Process with Langchain Text Splitter (optional, but requested to use Langchain)
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: 1000,
            chunkOverlap: 200,
        });

        const docs = await splitter.createDocuments([extractedText]);
        
        // Save to in-memory context (or JSON memory system)
        documentContext = docs.map(d => d.pageContent).join("\n\n");

        res.json({ message: "File processed successfully. I will now answer based on this document.", chunks: docs.length });
    } catch (error) {
        console.error("Error processing file:", error);
        res.status(500).json({ error: "Failed to process the uploaded file." });
    }
};

exports.getDocumentContext = () => {
    return documentContext;
};

exports.clearMemory = (req, res) => {
    documentContext = "";
    // Also clear ChatHistory
    const ChatHistory = require("../models/ChatHistory");
    ChatHistory.deleteMany({}).then(() => {
        res.json({ message: "Memory and chat history cleared successfully." });
    }).catch(err => {
        res.status(500).json({ error: "Failed to clear memory." });
    });
};
