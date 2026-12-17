const fs = require("fs");

const key = process.env.WEATHER_API_KEY || "";

if (!key) {
  console.warn("WEATHER_API_KEY is not set. The deployed app will show a missing key error.");
}

fs.writeFileSync("config.js", `window.WEATHER_API_KEY = "${key}";\n`);
console.log("config.js generated.");
