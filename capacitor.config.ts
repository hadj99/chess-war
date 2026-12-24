import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.battlechess.app",
  appName: "Battle Chess 3D",
  webDir: "dist",
  backgroundColor: "#0b0916",
  android: {
    backgroundColor: "#0b0916",
    allowMixedContent: false,
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
