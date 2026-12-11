const mongoose = require("mongoose");

const truckRentalSchema = new mongoose.Schema(
  {
    holderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Holder",
      required: true,
    },

    holderName: {
      type: String,
      required: true,
      trim: true,
    },

    customerName: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },

    startDateTime: {
      type: Date,
      required: true,
    },

    endDateTime: {
      type: Date,
      required: true,
      validate: {
        validator: function (value) {
          return value > this.startDateTime;
        },
        message: "La devolución debe ser posterior a la recogida.",
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("TruckRental", truckRentalSchema);

