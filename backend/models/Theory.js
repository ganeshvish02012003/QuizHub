import mongoose from "mongoose";

function isSecureImageUrl(value) {
  if (value === "") return true;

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

const contentBlockSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, enum: ["text", "image", "video"] },
    text: { type: String, maxlength: 30000, default: "" },
    html: { type: String, maxlength: 150000, default: "" },
    imageUrl: {
      type: String,
      maxlength: 2048,
      default: "",
      validate: {
        validator: isSecureImageUrl,
        message: "Diagram URLs must use HTTPS.",
      },
    },
    alt: { type: String, trim: true, maxlength: 200, default: "" },
    videoId: {
      type: String,
      validate: {
        validator: (value) => value === undefined || /^[A-Za-z0-9_-]{11}$/.test(value),
        message: "Provide a valid YouTube video id.",
      },
    },
  },
  { _id: false }
);

const theorySchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subject: { type: String, required: true, trim: true, maxlength: 60 },
    topic: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    level: {
      type: String,
      required: true,
      enum: ["Beginner", "Intermediate", "Advanced"],
    },
    content: { type: String, required: true, trim: true, maxlength: 30000 },
    contentBlocks: {
      type: [contentBlockSchema],
      default: [],
      validate: {
        validator: (blocks) => blocks.length > 0 && blocks.length <= 40,
        message: "Theory content must contain between 1 and 40 blocks.",
      },
    },
    videoId: {
      type: String,
      validate: {
        validator: (value) => value === "" || /^[A-Za-z0-9_-]{11}$/.test(value),
        message: "Provide a valid YouTube video id.",
      },
      default: "",
    },
  },
  { timestamps: true }
);

export default mongoose.models.Theory || mongoose.model("Theory", theorySchema);
