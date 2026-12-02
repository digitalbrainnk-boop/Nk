// Démarrage du serveur : « npm start » ou « node server.js ».
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import dotenv from "dotenv";
import { createApp } from "./app.js";
import { ROOT_DIR, loadConfig } from "./config.js";
import { createLeader } from "./leader.js";
import { createLogger } from "./logger.js";
import { SessionManager } from "./whatsapp/SessionManager.js";

// .env est lu depuis le dossier du projet, quel que soit le dossier de lancement.
dotenv.config({ path: path.join(ROOT_DIR, ".env"), quiet: true });
// Tous les fichiers créés (clés WhatsApp, historique, médias) ne sont lisibles que par toi.
if (process.platform !== "win32") process.umask(0o077);

// Codes de sortie lus par le script de relance (scripts/termux-run.sh) :
// 0 = arrêt normal, 3 = déjà lancé ailleurs (inutile de relancer), autre = relancer.
const EXIT_ALREADY_RUNNING = 3;

const config = loadConfig();
const logger = createLogger(config.logLevel);

process.on("unhandledRejection", (err) => {
  logger.error({ err }, "Promesse rejetée non gérée");
});
// Une erreur imprévue isolée (ex. dans la bibliothèque WhatsApp) ne doit pas couper
// toutes les lignes : on la note et on continue. Seule une rafale d'erreurs relance.
const crashes = [];
process.on("uncaughtException", (err) => {
  logger.error({ err }, "Erreur imprévue (l'application continue)");
  const now = Date.now();
  crashes.push(now);
  while (crashes.length && now - crashes[0] > 5 * 60_000) crashes.shift();
  if (crashes.length >= 10) {
    logger.fatal("Trop d'erreurs graves en peu de temps : redémarrage.");
    try {
      shutdown(1);
    } catch {
      process.exit(1);
    }
  }
});

const manager = new SessionManager({ config, logger });
const leader = createLeader({ dataDir: config.dataDir, logger });
const { server, io, loginCodes, notifier, push } = createApp({ config, manager, logger, isLeader: leader.isLeader });

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  logger.info("Arrêt en cours : fermeture des lignes (les appareils restent reliés)…");
  try {
    manager.shutdown();
  } catch (err) {
    logger.error({ err }, "Erreur pendant l'arrêt des lignes");
  }
  leader.release();
  io.close();
  server.close(() => process.exit(code));
  setTimeout(() => process.exit(code), 3000).unref();
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

/** Adresses IPv4 du réseau local (peut échouer sur certains Android : on ignore). */
function lanAddresses() {
  try {
    return Object.values(os.networkInterfaces())
      .flat()
      .filter((i) => i && i.family === "IPv4" && !i.internal)
      .map((i) => i.address);
  } catch {
    return [];
  }
}

/** Ouvre une adresse dans le navigateur par défaut (Windows, Mac, Linux, Termux). */
function openInBrowser(url) {
  const termux = (process.env.PREFIX || "").includes("com.termux");
  let command;
  let args;
  let options = { stdio: "ignore", detached: true };
  if (termux) [command, args] = ["termux-open-url", [url]];
  else if (process.platform === "win32") {
    [command, args] = ["cmd", ["/c", `start "" "${url}"`]];
    options = { ...options, windowsVerbatimArguments: true };
  } else if (process.platform === "darwin") [command, args] = ["open", [url]];
  else [command, args] = ["xdg-open", [url]];
  try {
    const child = spawn(command, args, options);
    child.on("error", () => {});
    child.unref();
  } catch {
    // pas de navigateur disponible : le lien reste affiché dans le terminal
  }
}

/**
 * Au moment de devenir la copie active : relit sur le disque ce que la copie
 * précédente a pu changer (jeton, abonnements aux notifications, réglages).
 */
function refreshFromDisk() {
  if (!["env", "override"].includes(config.apiTokenSource)) {
    try {
      const token = fs.readFileSync(config.apiTokenFile, "utf8").trim();
      if (token) config.apiToken = token;
    } catch {
      // jeton absent : on garde celui en mémoire
    }
  }
  push.reload();
  notifier.reloadSettings();
}

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    logger.fatal(
      `Le port ${config.port} est déjà utilisé. L'application tourne peut-être déjà (tape « lignes » pour l'ouvrir) — sinon change PORT dans .env.`,
    );
    process.exit(EXIT_ALREADY_RUNNING);
  }
  logger.fatal({ err }, "Le serveur HTTP n'a pas pu démarrer");
  process.exit(1);
});

server.listen(config.port, config.host, () => {
  // Chez o2switch (Passenger), l'adresse d'écoute est un fichier, pas un port.
  const address = server.address();
  const port = address && typeof address === "object" ? address.port : config.port;
  // Les lignes ne sont chargées et reconnectées que par la copie active (voir leader.js).
  leader.whenLeader(async () => {
    refreshFromDisk();
    await manager.init({ resume: true });
  });
  // Dans Termux : vérifie tout de suite que les notifications Android fonctionnent.
  if (notifier.installed) {
    notifier.check({ force: true }).then((ok) => {
      if (!ok) {
        console.log(
          "\n  ⚠️  Notifications : l'application « Termux:API » ne répond pas.\n" +
            "     Installe-la depuis F-Droid (même source que Termux), ouvre-la une fois,\n" +
            "     puis autorise ses notifications (Paramètres Android → Applications → Termux:API).\n",
        );
      }
    });
  } else if (notifier.prefix) {
    console.log("\n  ⚠️  Notifications : tape  pkg install termux-api  puis relance (et installe l'appli Termux:API).\n");
  }

  // Lien à usage unique : le vrai jeton n'apparaît jamais dans une adresse.
  const code = loginCodes.issue();
  const publicUrl = (process.env.PUBLIC_URL || "").replace(/\/+$/, "");
  const link = (host) => (publicUrl && host === "localhost" ? `${publicUrl}/#login=${code}` : `http://${host}:${port}/#login=${code}`);
  const lines = [
    "",
    "  ✅ Multi-Lignes est prêt.",
    "",
    "  Ouvre ce lien pour connecter ton téléphone (valable 10 minutes, une seule fois) :",
    `     ${link("localhost")}`,
  ];
  const lan = ["0.0.0.0", "::"].includes(config.host) ? lanAddresses() : [];
  if (lan.length) {
    lines.push("", "  Depuis un autre appareil du même Wi-Fi (même lien, une seule fois) :");
    for (const ip of lan) lines.push(`     ${link(ip)}`);
  }
  lines.push(
    "",
    "  Besoin d'un nouveau lien ? Tape :  lignes lien   (ou « lignes » dans Termux)",
    ...(publicUrl ? [] : ["  Laisse cette fenêtre ouverte ; Ctrl + C pour arrêter."]),
    "",
  );
  console.log(lines.join("\n"));
  logger.info(publicUrl ? `Serveur prêt : ${publicUrl}` : `Serveur à l'écoute sur ${config.host}:${port}`);

  if (process.env.OPEN_BROWSER === "1") openInBrowser(link("localhost"));
});
