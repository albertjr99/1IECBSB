// Igual ao app.json; só a versão web (iPhone pela tela de início) mora em /app no site.
// O google-services.json (Firebase, notificações no Android) vem dos segredos do
// GitHub na hora do build e nunca fica no repositório.
const fs = require("fs");
const path = require("path");

module.exports = ({ config }) => {
  if (process.env.IECB_WEB === "1") return { ...config, experiments: { ...config.experiments, baseUrl: "/app" } };
  if (fs.existsSync(path.join(__dirname, "google-services.json"))) {
    return { ...config, android: { ...config.android, googleServicesFile: "./google-services.json" } };
  }
  return config;
};
