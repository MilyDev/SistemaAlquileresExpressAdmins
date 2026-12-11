const cron = require("node-cron");
const Rental = require("../models/Rental");

const finishRentals = () => {
  cron.schedule("* * * * *", async () => {
    try {
      const result = await Rental.updateMany(
        {
          status: "Entregado",
          endDateTime: { $lte: new Date() },
        },
        {
          $set: { status: "Finalizado" },
        }
      );

      if (result.modifiedCount > 0) {
        console.log(
          `${result.modifiedCount} alquiler(es) finalizado(s) automáticamente`
        );
      }
    } catch (error) {
      console.error(
        "Error al finalizar alquileres automáticamente:",
        error.message
      );
    }
  });

  console.log("Automatización de alquileres activada");
};

module.exports = finishRentals;
