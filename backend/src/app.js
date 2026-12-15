const express = require("express");
const errorHandler = require("./middleware/errorHandler");

const app = express();
app.use(express.json());

app.use("/api/katalog", require("./modules/katalog/routes"));
//app.use("/api/pesanan", require("./modules/pesanan/routes"));
//app.use("/api/persediaan", require("./modules/persediaan/routes"));
//app.use("/api/operasional", require("./modules/operasional/routes"));

app.use(errorHandler); // harus paling bawah

module.exports = app;