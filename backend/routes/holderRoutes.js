const express = require("express");
const router = express.Router();

const Holder = require("../models/Holder");

// Obtener todos los titulares
router.get("/", async (req, res) => {
  try {
    const holders = await Holder.find().sort({ createdAt: -1 });

    res.status(200).json(holders);
  } catch (error) {
    res.status(500).json({
      message: "Error al obtener los titulares",
      error: error.message,
    });
  }
});

// Registrar un titular
router.post("/", async (req, res) => {
  try {
    const { name } = req.body;

    const newHolder = new Holder({
      name,
    });

    const savedHolder = await newHolder.save();

    res.status(201).json({
      message: "Titular registrado correctamente",
      holder: savedHolder,
    });
  } catch (error) {
    res.status(400).json({
      message: "Error al registrar el titular",
      error: error.message,
    });
  }
});


// Eliminar o desactivar un titular
router.delete("/:id", async (req, res) => {
  try {
    const holder = await Holder.findById(req.params.id);

    if (!holder) {
      return res.status(404).json({
        message: "Titular no encontrado",
      });
    }

    const Rental = require("../models/Rental");
    const TruckRental = require("../models/TruckRental");

    const hasRentals = await Rental.exists({
      holderId: holder._id,
    });

    const hasTruckRentals = await TruckRental.exists({
      holderId: holder._id,
    });

    if (hasRentals || hasTruckRentals) {
      holder.active = false;
      await holder.save();

      return res.status(200).json({
        message: "Titular desactivado porque tiene alquileres registrados",
      });
    }

    await Holder.findByIdAndDelete(holder._id);

    res.status(200).json({
      message: "Titular eliminado correctamente",
    });
  } catch (error) {
    res.status(500).json({
      message: "Error al eliminar el titular",
      error: error.message,
    });
  }
});


module.exports = router;
