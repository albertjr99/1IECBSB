// Igual ao app.json; só a versão web (iPhone pela tela de início) mora em /app no site.
module.exports = ({ config }) =>
  process.env.IECB_WEB === "1" ? { ...config, experiments: { ...config.experiments, baseUrl: "/app" } } : config;
