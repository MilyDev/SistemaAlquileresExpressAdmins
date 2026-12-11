const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        message: "Ingresá tu usuario y contraseña",
      });
    }

    const validUsername = process.env.ADMIN_USERNAME;
    const passwordHash = process.env.ADMIN_PASSWORD_HASH;

    if (!validUsername || !passwordHash || !process.env.JWT_SECRET) {
      return res.status(500).json({
        message: "La configuración de autenticación está incompleta",
      });
    }

    if (username !== validUsername) {
      return res.status(401).json({
        message: "Usuario o contraseña incorrectos",
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      passwordHash
    );

    if (!validPassword) {
      return res.status(401).json({
        message: "Usuario o contraseña incorrectos",
      });
    }

    const token = jwt.sign(
      { username },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.status(200).json({
      message: "Inicio de sesión exitoso",
      token,
      user: {
        username,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: "Error al iniciar sesión",
      error: error.message,
    });
  }
};

module.exports = { login };
