const mongoose = require("mongoose");

const holderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true, minlength: 3, maxlength: 60 },

    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Holder", holderSchema);
