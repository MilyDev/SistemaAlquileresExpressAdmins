
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const TruckRental = require("../models/TruckRental");
const Holder = require("../models/Holder");
const sendNotification = require("../config/mailer");

// Consultar todas las reservas del camioncito
router.get("/", async (req, res) => {
  try {
    const rentals = await TruckRental.find().sort({ startDateTime: 1 });

    res.status(200).json(rentals);
  } catch (error) {
    res.status(500).json({
      message: "Error al obtener las reservas del camioncito",
      error: error.message,
    });
  }
});

// Registrar una reserva del camioncito
router.post("/", async (req, res) => {
  try {
    const {
      holderId,
      customerName,
      startDateTime,
      endDateTime,
    } = req.body;

    if (!holderId || !customerName || !startDateTime || !endDateTime) {
      return res.status(400).json({
        message: "Todos los campos son obligatorios",
      });
    }

    if (!mongoose.isValidObjectId(holderId)) {
      return res.status(400).json({
        message: "ID de titular inválido",
      });
    }

    const holder = await Holder.findOne({
      _id: holderId,
      active: true,
    });

    if (!holder) {
      return res.status(404).json({
        message: "Titular no encontrado o inactivo",
      });
    }

    const start = new Date(startDateTime);
    const end = new Date(endDateTime);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return res.status(400).json({
        message: "Las fechas y horas no son válidas",
      });
    }

    const overlappingRental = await TruckRental.findOne({
      startDateTime: { $lt: end },
      endDateTime: { $gt: start },
    });

    if (overlappingRental) {
      return res.status(400).json({
        message: "El camioncito ya está reservado en ese horario",
      });
    }

    const newRental = new TruckRental({
      holderId: holder._id,
      holderName: holder.name,
      customerName,
      startDateTime: start,
      endDateTime: end,
    });

    const savedRental = await newRental.save();

    // Enviar notificación por correo
    try {
      const deliveryDate = new Date(
        savedRental.startDateTime
      ).toLocaleString("es-SV", {
        timeZone: "America/El_Salvador",
      });

      const returnDate = new Date(
        savedRental.endDateTime
      ).toLocaleString("es-SV", {
        timeZone: "America/El_Salvador",
      });

      const message = `
Se ha registrado una nueva reserva del camioncito.

TITULAR: ${savedRental.holderName}
CLIENTE: ${savedRental.customerName}

ENTREGA: ${deliveryDate}
DEVOLUCIÓN: ${returnDate}

La reserva del camioncito ha sido registrada correctamente en SisAlquileres.
      `;

      sendNotification(
        "Nueva reserva del camioncito - SisAlquileres",
        message
      ).catch((emailError) => {
        console.error(
          "Error al enviar notificación por correo:",
          emailError.message
        );
      });
    } catch (emailError) {
      console.error(
        "Error al enviar notificación por correo:",
        emailError.message
      );
    }

    res.status(201).json({
      message: "Reserva del camioncito registrada correctamente",
      rental: savedRental,
    });
  } catch (error) {
    res.status(400).json({
      message: "Error al registrar la reserva",
      error: error.message,
    });
  }
});

// Editar una reserva del camioncito
router.put("/:id", async (req, res) => {
  try {
    const {
      holderId,
      customerName,
      startDateTime,
      endDateTime,
    } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "ID de reserva inválido",
      });
    }

    const rental = await TruckRental.findById(req.params.id);

    if (!rental) {
      return res.status(404).json({
        message: "Reserva no encontrada",
      });
    }

    if (!holderId || !customerName || !startDateTime || !endDateTime) {
      return res.status(400).json({
        message: "Todos los campos son obligatorios",
      });
    }

    if (!mongoose.isValidObjectId(holderId)) {
      return res.status(400).json({
        message: "ID de titular inválido",
      });
    }

    const holder = await Holder.findOne({
      _id: holderId,
      active: true,
    });

    if (!holder) {
      return res.status(404).json({
        message: "Titular no encontrado o inactivo",
      });
    }

    const start = new Date(startDateTime);
    const end = new Date(endDateTime);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return res.status(400).json({
        message: "Las fechas y horas no son válidas",
      });
    }

    const overlappingRental = await TruckRental.findOne({
      _id: { $ne: rental._id },
      startDateTime: { $lt: end },
      endDateTime: { $gt: start },
    });

    if (overlappingRental) {
      return res.status(400).json({
        message: "El camioncito ya está reservado en ese horario",
      });
    }

    rental.holderId = holder._id;
    rental.holderName = holder.name;
    rental.customerName = customerName;
    rental.startDateTime = start;
    rental.endDateTime = end;

    const updatedRental = await rental.save();

    res.status(200).json({
      message: "Reserva actualizada correctamente",
      rental: updatedRental,
    });
  } catch (error) {
    res.status(400).json({
      message: "Error al actualizar la reserva",
      error: error.message,
    });
  }
});

// Eliminar una reserva del camioncito
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "ID de reserva inválido",
      });
    }

    const rental = await TruckRental.findByIdAndDelete(req.params.id);

    if (!rental) {
      return res.status(404).json({
        message: "Reserva no encontrada",
      });
    }

    res.status(200).json({
      message: "Reserva eliminada correctamente",
    });
  } catch (error) {
    res.status(500).json({
      message: "Error al eliminar la reserva",
      error: error.message,
    });
  }
});

module.exports = router;
