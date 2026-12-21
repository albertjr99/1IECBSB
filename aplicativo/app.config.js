// Igual ao app.json, com três ajustes por ambiente:
// - versão web (iPhone pela tela de início) mora em /app no site (IECB_WEB=1);
// - canal "play" (IECB_CANAL=play): versão da Google Play, que se atualiza só pela loja;
// - google-services.json (Firebase, notificações no Android): usado quando o arquivo existe.
const fs = require("fs");
const path = require("path");

module.exports = ({ config }) => {
  const canal = process.env.IECB_CANAL === "play" ? "play" : "apk";
  const out = { ...config, extra: { ...config.extra, canal } };
  if (process.env.IECB_WEB === "1") out.experiments = { ...config.experiments, baseUrl: "/app" };
  if (fs.existsSync(path.join(__dirname, "google-services.json"))) {
    out.android = { ...config.android, googleServicesFile: "./google-services.json" };
  }
  return out;
};
