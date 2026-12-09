import { Router } from "express";
import mongoose from "mongoose";
import sanitizeHtml from "sanitize-html";
import Theory from "../models/Theory.js";
import { getAuthUser, requireAuth } from "../middleware/auth.js";

const router = Router();
const richTextOptions = {
  allowedTags: [
    "p",
    "br",
    "div",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "ul",
    "ol",
    "li",
    "span",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
  ],
  allowedAttributes: {
    div: ["style"],
    li: ["style"],
    p: ["style"],
    span: ["style"],
  },
  allowedStyles: {
    "*": {
      color: [
        /^#[0-9a-f]{3,8}$/i,
        /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i,
      ],
      "background-color": [
        /^#[0-9a-f]{3,8}$/i,
        /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i,
      ],
      "font-weight": [/^(?:bold|bolder|[1-9]00)$/i],
      "font-style": [/^(?:italic|oblique|normal)$/i],
      "text-decoration": [
        /^(?:underline|none)(?:\s+(?:underline|none))*$/i,
      ],
      "text-decoration-line": [/^(?:underline|none)$/i],
    },
  },
  transformTags: {
    font: (tagName, attributes) => {
      const color = attributes.color || "";
      const safeColor =
        /^#[0-9a-f]{3,8}$/i.test(color) ||
        /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i.test(color);
      return {
        tagName: "span",
        attribs: safeColor ? { style: `color: ${color}` } : {},
      };
    },
  },
};

function isValidTheoryImageUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return false;

  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443")
    );
  } catch {
    return false;
  }
}

function getYoutubeVideoId(value) {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string" || value.length > 2048) return null;

  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443")
  ) {
    return null;
  }

  const hostname = url.hostname.toLowerCase();
  let videoId = "";
  if (
    ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(hostname)
  ) {
    if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v") || "";
    } else {
      videoId =
        url.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})\/?$/)?.[1] ||
        "";
    }
  } else if (hostname === "youtu.be") {
    videoId = url.pathname.match(/^\/([A-Za-z0-9_-]{11})\/?$/)?.[1] || "";
  }

  return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null;
}

function isValidTheory(data) {
  if (!data || typeof data !== "object") return false;

  const { title, subject, topic, description, level } = data;
  const contentBlocks =
    data.contentBlocks === undefined
      ? [{ type: "text", text: data.content }]
      : data.contentBlocks;
  if (
    !Array.isArray(contentBlocks) ||
    contentBlocks.length === 0 ||
    contentBlocks.length > 40
  ) {
    return false;
  }

  let textLength = 0;
  let imageCount = 0;
  const validContentBlocks = contentBlocks.every((block) => {
    if (!block || typeof block !== "object") return false;
    if (
      block.type === "text" &&
      typeof block.text === "string" &&
      block.text.length <= 30000 &&
      (block.html === undefined ||
        (typeof block.html === "string" && block.html.length <= 150000))
    ) {
      textLength += block.text.length;
      return true;
    }
    if (
      block.type === "image" &&
      isValidTheoryImageUrl(block.imageUrl) &&
      block.image === undefined &&
      typeof block.alt === "string" &&
      block.alt.trim().length > 0 &&
      block.alt.length <= 200
    ) {
      imageCount += 1;
      return true;
    }
    if (
      block.type === "video" &&
      typeof block.videoUrl === "string" &&
      block.videoUrl.trim() !== "" &&
      getYoutubeVideoId(block.videoUrl) !== null
    ) {
      return true;
    }
    return false;
  });

  return (
    typeof title === "string" &&
    title.trim().length > 0 &&
    title.length <= 120 &&
    typeof subject === "string" &&
    subject.trim().length > 0 &&
    subject.length <= 60 &&
    typeof topic === "string" &&
    topic.trim().length > 0 &&
    topic.length <= 80 &&
    typeof description === "string" &&
    description.trim().length > 0 &&
    description.length <= 500 &&
    ["Beginner", "Intermediate", "Advanced"].includes(level) &&
    validContentBlocks &&
    textLength > 0 &&
    textLength <= 30000 &&
    getTheoryContent(contentBlocks).length <= 30000 &&
    contentBlocks.some((block) => block.type === "text" && block.text.trim()) &&
    imageCount <= 8 &&
    getYoutubeVideoId(data.videoUrl) !== null
  );
}

function getTheoryContent(contentBlocks) {
  return contentBlocks
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n\n")
    .trim();
}

function getTheoryContentBlocks(data) {
  return data.contentBlocks === undefined
    ? [{ type: "text", text: data.content }]
    : data.contentBlocks;
}

function sanitizeTheoryContentBlocks(contentBlocks) {
  return contentBlocks.map((block) => {
    if (block.type === "text") {
      return {
        type: "text",
        text: block.text,
        html:
          typeof block.html === "string"
            ? sanitizeTheoryHtml(block.html)
            : "",
      };
    }
    if (block.type === "image") {
      return {
        type: "image",
        imageUrl: block.imageUrl,
        alt: block.alt,
      };
    }
    return {
      type: "video",
      videoId: getYoutubeVideoId(block.videoUrl),
    };
  });
}

function storedHtmlFits(contentBlocks) {
  return contentBlocks.every(
    (block) => block.type !== "text" || block.html.length <= 150000
  );
}

export function sanitizeTheoryHtml(html) {
  return sanitizeHtml(html, richTextOptions);
}

function toSummary(theory, authUser) {
  return {
    _id: theory._id,
    title: theory.title,
    subject: theory.subject,
    topic: theory.topic,
    description: theory.description,
    level: theory.level,
    createdBy: theory.createdBy,
    createdAt: theory.createdAt,
    isOwner: Boolean(
      authUser &&
        theory.createdBy &&
        String(theory.createdBy) === authUser.userId
    ),
  };
}

router.get("/", async (req, res) => {
  const authUser = getAuthUser(req);
  const theories = await Theory.find()
    .select("title subject topic description level createdBy createdAt")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ theories: theories.map((theory) => toSummary(theory, authUser)) });
});

router.get("/:id/edit", requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid theory id." });
  }

  const theory = await Theory.findById(req.params.id).lean();
  if (!theory) return res.status(404).json({ message: "Theory not found." });
  if (String(theory.createdBy) !== req.user.userId) {
    return res.status(403).json({ message: "You can only edit theory you created." });
  }

  res.json({ theory });
});

router.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid theory id." });
  }

  const theory = await Theory.findById(req.params.id).lean();
  if (!theory) return res.status(404).json({ message: "Theory not found." });

  res.json({ theory });
});

router.post("/", requireAuth, async (req, res) => {
  if (!isValidTheory(req.body)) {
    return res.status(400).json({
      message:
        "Provide a title, subject, topic, description, valid level, and theory content (up to 30,000 characters).",
    });
  }

  const contentBlocks = sanitizeTheoryContentBlocks(
    getTheoryContentBlocks(req.body)
  );
  if (!storedHtmlFits(contentBlocks)) {
    return res.status(400).json({
      message: "Formatted theory content exceeds the 150,000-character limit.",
    });
  }

  const theory = await Theory.create({
    createdBy: req.user.userId,
    title: req.body.title.trim(),
    subject: req.body.subject.trim(),
    topic: req.body.topic.trim(),
    description: req.body.description.trim(),
    level: req.body.level,
    content: getTheoryContent(contentBlocks),
    contentBlocks,
    videoId: getYoutubeVideoId(req.body.videoUrl),
  });

  res.status(201).json({ theory: toSummary(theory, req.user) });
});

router.put("/:id", requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid theory id." });
  }

  const theory = await Theory.findById(req.params.id);
  if (!theory) return res.status(404).json({ message: "Theory not found." });
  if (String(theory.createdBy) !== req.user.userId) {
    return res.status(403).json({ message: "You can only edit theory you created." });
  }
  if (!isValidTheory(req.body)) {
    return res.status(400).json({
      message:
        "Provide a title, subject, topic, description, valid level, and theory content (up to 30,000 characters).",
    });
  }

  const contentBlocks = sanitizeTheoryContentBlocks(
    getTheoryContentBlocks(req.body)
  );
  if (!storedHtmlFits(contentBlocks)) {
    return res.status(400).json({
      message: "Formatted theory content exceeds the 150,000-character limit.",
    });
  }

  Object.assign(theory, {
    title: req.body.title.trim(),
    subject: req.body.subject.trim(),
    topic: req.body.topic.trim(),
    description: req.body.description.trim(),
    level: req.body.level,
    content: getTheoryContent(contentBlocks),
    contentBlocks,
    videoId: getYoutubeVideoId(req.body.videoUrl),
  });
  await theory.save();

  res.json({ theory: toSummary(theory, req.user) });
});

router.delete("/:id", requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid theory id." });
  }

  const theory = await Theory.findById(req.params.id);
  if (!theory) return res.status(404).json({ message: "Theory not found." });
  if (String(theory.createdBy) !== req.user.userId) {
    return res.status(403).json({ message: "You can only delete theory you created." });
  }

  await theory.deleteOne();
  res.json({ success: true });
});

export default router;
