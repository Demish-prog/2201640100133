require("dotenv").config();
const express = require("express");
const Logger = require("../LoggingMiddleware/logging");
const { v4: uuidv4 } = require("uuid");

const app = express();
const PORT = process.env.PORT || 3000;

const logger = new Logger();
const urlStore = {};

app.use(express.json());

// Generate unique shortcodes
function generateShortcode() {
  return uuidv4().slice(0, 6);
}

// Health Check
app.get("/", async (req, res) => {
  await logger.log("backend", "info", "route", "Health check route hit");
  res.json({ status: "URL Shortener Service is running 🚀" });
});

// Create Short URL
app.post("/shorturls", async (req, res) => {
  try {
    const { url, validity, shortcode } = req.body;

    if (!url) {
      await logger.log("backend", "error", "handler", "URL missing in request");
      return res.status(400).json({ error: "URL is required" });
    }

    let code = shortcode || generateShortcode();

    if (urlStore[code]) {
      await logger.log("backend", "warn", "handler", "Shortcode already exists");
      return res.status(409).json({ error: "Shortcode already exists" });
    }

    const minutes = validity && Number.isInteger(validity) ? validity : 30;
    const createdAt = new Date();
    const expiry = new Date(createdAt.getTime() + minutes * 60000);

    urlStore[code] = {
      originalUrl: url,
      createdAt: createdAt.toISOString(),
      expiry: expiry.toISOString(),
      clicks: []
    };

    await logger.log("backend", "info", "service", `Created short URL for ${url} with code ${code}`);

    res.status(201).json({
      shortLink: `http://localhost:${PORT}/${code}`,
      expiry: expiry.toISOString()
    });
  } catch (err) {
    await logger.log("backend", "fatal", "service", `Unexpected error: ${err.message}`);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Redirection & Click Logging
app.get("/:code", async (req, res) => {
  try {
    const code = req.params.code;
    const entry = urlStore[code];

    if (!entry) {
      await logger.log("backend", "error", "handler", `Shortcode not found: ${code}`);
      return res.status(404).json({ error: "Shortcode not found" });
    }

    if (new Date() > new Date(entry.expiry)) {
      await logger.log("backend", "warn", "handler", `Shortcode expired: ${code}`);
      return res.status(410).json({ error: "Shortcode expired" });
    }

    // Log click
    entry.clicks.push({
      timestamp: new Date().toISOString(),
      referrer: req.get("Referrer") || "direct",
      geo: "unknown" // Can integrate geolocation if desired
    });

    await logger.log("backend", "info", "service", `Redirecting ${code} to ${entry.originalUrl}`);

    res.redirect(entry.originalUrl);
  } catch (err) {
    await logger.log("backend", "fatal", "service", `Redirection error: ${err.message}`);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Get Short URL Statistics
app.get("/shorturls/:code", async (req, res) => {
  try {
    const code = req.params.code;
    const entry = urlStore[code];

    if (!entry) {
      await logger.log("backend", "error", "handler", `Stats requested for invalid code: ${code}`);
      return res.status(404).json({ error: "Shortcode not found" });
    }

    await logger.log("backend", "info", "service", `Stats retrieved for ${code}`);

    res.json({
      originalUrl: entry.originalUrl,
      createdAt: entry.createdAt,
      expiry: entry.expiry,
      totalClicks: entry.clicks.length,
      clicks: entry.clicks
    });
  } catch (err) {
    await logger.log("backend", "fatal", "service", `Stats retrieval error: ${err.message}`);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
