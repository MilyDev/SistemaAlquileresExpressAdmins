
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Rental = require("../models/Rental");
const Product = require("../models/Product");
const Holder = require("../models/Holder");
const sendNotification = require("../config/mailer");

// Consultar todos los alquileres
router.get("/", async (req, res) => {
  try {
    const rentals = await Rental.find().sort({ createdAt: -1 });

    res.status(200).json(rentals);
  } catch (error) {
    res.status(500).json({
      message: "Error al obtener los alquileres",
      error: error.message,
    });
  }
});

// Registrar un alquiler
router.post("/", async (req, res) => {
  try {
    const {
      holderId,
      customerName,
      phone,
      address,
      products,
      startDateTime,
      endDateTime,
      transportCost = 0,
    } = req.body;

    // Validar campos obligatorios
    if (
      !holderId ||
      !customerName ||
      !phone ||
      !address ||
      !Array.isArray(products) ||
      products.length === 0 ||
      !startDateTime ||
      !endDateTime
    ) {
      return res.status(400).json({
        message: "Todos los campos son obligatorios",
      });
    }

    // Validar costo de transporte
    const transport = Number(transportCost);

    if (!Number.isFinite(transport) || transport < 0) {
      return res.status(400).json({
        message: "El costo de transporte no es válido",
      });
    }

    // Validar titular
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

    // Validar fechas
    const start = new Date(startDateTime);
    const end = new Date(endDateTime);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return res.status(400).json({
        message: "La fecha y hora de retiro deben ser posteriores a la entrega",
      });
    }

    // Preparar productos y calcular total
    const rentalProducts = [];
    let total = 0;
    const usedProducts = new Set();

    for (const item of products) {
      if (
        !mongoose.isValidObjectId(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1
      ) {
        return res.status(400).json({
          message: "Producto o cantidad inválidos",
        });
      }

      if (usedProducts.has(item.productId)) {
        return res.status(400).json({
          message: "No puedes agregar el mismo producto dos veces",
        });
      }

      usedProducts.add(item.productId);

      const product = await Product.findOne({
        _id: item.productId,
        active: true,
      });

      if (!product) {
        return res.status(404).json({
          message: "Uno de los productos no existe o está inactivo",
        });
      }

      // Buscar alquileres que se cruzan con estas fechas
      const overlappingRentals = await Rental.find({
        status: { $in: ["Confirmado", "Entregado"] },
        startDateTime: { $lt: end },
        endDateTime: { $gt: start },
        "products.productId": product._id,
      });

      // Calcular unidades ya reservadas
      let reserved = 0;

      for (const rental of overlappingRentals) {
        for (const rentalItem of rental.products) {
          if (rentalItem.productId.toString() === product._id.toString()) {
            reserved += rentalItem.quantity;
          }
        }
      }

      const available = product.stock - reserved;

      if (item.quantity > available) {
        return res.status(400).json({
          message: `No hay suficientes unidades de ${product.name}. Disponibles: ${available}`,
        });
      }

      // Guardar una copia del nombre y precio
      rentalProducts.push({
        productId: product._id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
      });

      total += product.price * item.quantity;
    }

    // Crear alquiler
    const newRental = new Rental({
      holderId: holder._id,
      holderName: holder.name,
      customerName,
      phone,
      address,
      products: rentalProducts,
      startDateTime: start,
      endDateTime: end,
      status: "Confirmado",
      transportCost: transport,
      total: Math.round((total + transport + Number.EPSILON) * 100) / 100,
    });

    const savedRental = await newRental.save();

    // Enviar notificación por correo
    try {
      const productsMessage = savedRental.products
        .map(
          (item) =>
            `- ${item.productName}: ${item.quantity} unidad(es) x $${Number(item.unitPrice).toFixed(2)}`
        )
        .join("\n");

      const deliveryDate = new Date(savedRental.startDateTime).toLocaleString(
        "es-SV",
        { timeZone: "America/El_Salvador" }
      );

      const returnDate = new Date(savedRental.endDateTime).toLocaleString(
        "es-SV",
        { timeZone: "America/El_Salvador" }
      );

      const message = `
Se ha registrado un nuevo alquiler de productos.

TITULAR: ${savedRental.holderName}
CLIENTE: ${savedRental.customerName}
TELÉFONO: ${savedRental.phone}
DIRECCIÓN: ${savedRental.address}

PRODUCTOS:
${productsMessage}

ENTREGA: ${deliveryDate}
RETIRO: ${returnDate}

Subtotal de productos: $${Number(total).toFixed(2)}
Transporte: $${Number(savedRental.transportCost).toFixed(2)}
TOTAL: $${Number(savedRental.total).toFixed(2)}
      `;

      sendNotification(
        "Nuevo alquiler registrado - SisAlquileres",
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
      message: "Alquiler registrado correctamente",
      rental: savedRental,
    });
  } catch (error) {
    res.status(400).json({
      message: "Error al registrar el alquiler",
      error: error.message,
    });
  }
});

// Editar un alquiler
router.put("/:id", async (req, res) => {
  try {
    const {
      holderId,
      customerName,
      phone,
      address,
      products,
      startDateTime,
      endDateTime,
      status,
      transportCost,
    } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "ID de alquiler inválido",
      });
    }

    const rental = await Rental.findById(req.params.id);

    if (!rental) {
      return res.status(404).json({
        message: "Alquiler no encontrado",
      });
    }

    // Validar costo de transporte
    const transport =
      transportCost === undefined
        ? Number(rental.transportCost || 0)
        : Number(transportCost);

    if (!Number.isFinite(transport) || transport < 0) {
      return res.status(400).json({
        message: "El costo de transporte no es válido",
      });
    }

    if (!["Confirmado", "Entregado"].includes(status)) {
      return res.status(400).json({
        message: "Estado de alquiler inválido",
      });
    }

    if (rental.status === "Finalizado" && status !== "Finalizado") {
      return res.status(400).json({
        message: "No se puede reactivar un alquiler finalizado",
      });
    }

    if (rental.status === "Finalizado") {
      return res.status(400).json({
        message: "No se puede editar un alquiler finalizado",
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

    if (
      !customerName ||
      !phone ||
      !address ||
      !Array.isArray(products) ||
      products.length === 0
    ) {
      return res.status(400).json({
        message: "Faltan datos obligatorios",
      });
    }

    const rentalProducts = [];
    let total = 0;
    const usedProducts = new Set();

    for (const item of products) {
      if (
        !mongoose.isValidObjectId(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1
      ) {
        return res.status(400).json({
          message: "Producto o cantidad inválidos",
        });
      }

      if (usedProducts.has(item.productId)) {
        return res.status(400).json({
          message: "No puedes agregar el mismo producto dos veces",
        });
      }

      usedProducts.add(item.productId);

      const product = await Product.findOne({
        _id: item.productId,
        active: true,
      });

      if (!product) {
        return res.status(404).json({
          message: "Producto no encontrado o inactivo",
        });
      }

      const overlappingRentals = await Rental.find({
        _id: { $ne: rental._id },
        status: { $in: ["Confirmado", "Entregado"] },
        startDateTime: { $lt: end },
        endDateTime: { $gt: start },
        "products.productId": product._id,
      });

      let reserved = 0;

      for (const otherRental of overlappingRentals) {
        for (const rentalItem of otherRental.products) {
          if (
            rentalItem.productId.toString() === product._id.toString()
          ) {
            reserved += rentalItem.quantity;
          }
        }
      }

      const available = product.stock - reserved;

      if (item.quantity > available) {
        return res.status(400).json({
          message: `No hay suficientes unidades de ${product.name}. Disponibles: ${available}`,
        });
      }

      rentalProducts.push({
        productId: product._id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
      });

      total += product.price * item.quantity;
    }

    rental.holderId = holder._id;
    rental.holderName = holder.name;
    rental.customerName = customerName;
    rental.phone = phone;
    rental.address = address;
    rental.products = rentalProducts;
    rental.startDateTime = start;
    rental.endDateTime = end;
    rental.status = status;
    rental.transportCost = transport;
    rental.total = Math.round((total + transport + Number.EPSILON) * 100) / 100;

    const updatedRental = await rental.save();

    res.status(200).json({
      message: "Alquiler actualizado correctamente",
      rental: updatedRental,
    });
  } catch (error) {
    res.status(400).json({
      message: "Error al actualizar el alquiler",
      error: error.message,
    });
  }
});

// Eliminar un alquiler
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "ID de alquiler inválido",
      });
    }

    const rental = await Rental.findByIdAndDelete(req.params.id);

    if (!rental) {
      return res.status(404).json({
        message: "Alquiler no encontrado",
      });
    }

    res.status(200).json({
      message: "Alquiler eliminado correctamente",
    });
  } catch (error) {
    res.status(500).json({
      message: "Error al eliminar el alquiler",
      error: error.message,
    });
  }
});

module.exports = router;
