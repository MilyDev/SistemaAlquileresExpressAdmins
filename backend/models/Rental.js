const mongoose = require("mongoose");

const rentalSchema = new mongoose.Schema(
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
    phone: { type: String, required: true, match: /^\d{8}$/ },
    address: { type: String, required: true, trim: true, minlength: 5, maxlength: 150 },

    products: [
      {
        productId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },

        productName: {
          type: String,
          required: true,
        },

        quantity: {
          type: Number,
          required: true,
          min: 1,
        },

        unitPrice: {
          type: Number,
          required: true,
          min: 0,
        },
      },
    ],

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
        message: "La fecha de retiro debe ser posterior a la entrega.",
      },
    },

    status: {
      type: String,
      enum: ["Confirmado", "Entregado", "Finalizado"],
      default: "Confirmado",
      required: true,
    },

    transportCost: {
  type: Number,
  default: 0,
  min: 0,
},

total: {
  type: Number,
  required: true,
  min: 0,
},
  },

  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Rental", rentalSchema);
