const express = require("express");
const router = express.Router();

const Product = require("../models/Product");

// Obtener todos los productos
router.get("/", async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });

    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({
      message: "Error al obtener los productos",
      error: error.message,
    });
  }
});


// Registrar un producto
router.post("/", async (req, res) => {
  try {
    const { name, description, price, stock } = req.body;

    const newProduct = new Product({
      name,
      description,
      price,
      stock,
    });

    const savedProduct = await newProduct.save();

    res.status(201).json({
      message: "Producto registrado correctamente",
      product: savedProduct,
    });
  } catch (error) {
    res.status(400).json({
      message: "Error al registrar el producto",
      error: error.message,
    });
  }
});


const mongoose = require("mongoose");

// Editar un producto
router.put("/:id", async (req, res) => {
  try {
    const { name, description, price, stock } = req.body;

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { name, description, price, stock },
      { new: true, runValidators: true }
    );

    if (!product) {
      return res.status(404).json({
        message: "Producto no encontrado",
      });
    }

    res.status(200).json({
      message: "Producto actualizado correctamente",
      product,
    });
  } catch (error) {
    res.status(400).json({
      message: "Error al actualizar el producto",
      error: error.message,
    });
  }
});

// Eliminar o desactivar un producto
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "ID de producto inválido",
      });
    }

    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        message: "Producto no encontrado",
      });
    }

    const Rental = require("../models/Rental");

    const hasRentals = await Rental.exists({
      "products.productId": product._id,
    });

    if (hasRentals) {
      product.active = false;
      await product.save();

      return res.status(200).json({
        message: "Producto desactivado para conservar su historial",
      });
    }

    await Product.findByIdAndDelete(product._id);

    res.status(200).json({
      message: "Producto eliminado correctamente",
    });
  } catch (error) {
    res.status(500).json({
      message: "Error al eliminar el producto",
      error: error.message,
    });
  }
});


module.exports = router;
