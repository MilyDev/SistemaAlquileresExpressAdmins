require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const productRoutes = require("./routes/productRoutes");
const holderRoutes = require("./routes/holderRoutes");
const rentalRoutes = require("./routes/rentalRoutes");
const truckRentalRoutes = require("./routes/truckRentalRoutes");
const authRoutes = require("./routes/authRoutes");
const verifyToken = require("./middleware/authMiddleware");

const finishRentals = require("./tasks/finishRentals");

const app = express();

app.use(cors());
app.use(express.json());

// Ruta pública para iniciar sesión
app.use("/api/auth", authRoutes);

// Rutas protegidas
app.use("/api/products", verifyToken, productRoutes);
app.use("/api/holder", verifyToken, holderRoutes);
app.use("/api/rentals", verifyToken, rentalRoutes);
app.use("/api/truck-rentals", verifyToken, truckRentalRoutes);

app.get("/", (req, res) => {
  res.send("API SisAlquileres funcionando");
});

const startServer = async () => {
  await connectDB();

  finishRentals();

  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en puerto ${PORT}`);
  });
};

startServer();