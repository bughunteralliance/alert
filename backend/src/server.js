require("dotenv").config();
const app = require("./app");

app.listen(process.env.PORT || 3100, () => console.log("Server jalan"));