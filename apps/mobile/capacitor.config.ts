import type { CapacitorConfig } from "@capacitor/cli";

// Another server for development, e.g. http://10.0.2.2:3000 from the emulator
const url = process.env.CAP_SERVER_URL || "https://www.monactivitevelo.fr";

const config: CapacitorConfig = {
  appId: "fr.monactivitevelo",
  appName: "Activité vélo",
  webDir: "www",
  // Read by the site: APP_USER_AGENT in apps/web/app/utils/native-app.ts
  appendUserAgent: "MonActiviteVeloApp",
  // Between the launch screen of Android and the one of the site: the same green
  backgroundColor: "#047857",
  server: { url, cleartext: url.startsWith("http:"), errorPath: "index.html" },
};

export default config;
