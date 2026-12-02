// Une seule copie active à la fois.
// Chez un hébergeur (o2switch / Passenger), deux copies de l'application peuvent
// tourner en même temps quelques secondes (pendant un redémarrage, par exemple).
// Si les deux se connectaient à WhatsApp avec les mêmes clés, WhatsApp couperait
// l'une des connexions (« ouverte ailleurs »). Seule la copie qui tient le verrou
// se connecte ; l'autre attend, puis prend le relais dès que la première s'arrête.
import fs from "node:fs";
import path from "node:path";

const STALE_MS = 45_000; // verrou abandonné (copie plantée sans le libérer)
const HEARTBEAT_MS = 10_000;
const WAIT_CHECK_MS = 3_000;

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}

export function createLeader({ dataDir, logger, pid = process.pid }) {
  const lockFile = path.join(dataDir, "multi-lignes.lock");
  const log = logger.child({ module: "leader" });
  let leader = false;
  let timer = null;

  const read = () => {
    try {
      return JSON.parse(fs.readFileSync(lockFile, "utf8"));
    } catch {
      return null;
    }
  };
  const write = () => {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(lockFile, JSON.stringify({ pid, at: Date.now() }), { mode: 0o600 });
  };

  function tryAcquire() {
    const current = read();
    if (current && current.pid !== pid && Date.now() - current.at < STALE_MS && alive(current.pid)) return false;
    write();
    // Relecture : si deux copies écrivent en même temps, une seule garde le verrou.
    return read()?.pid === pid;
  }

  function release() {
    if (leader && read()?.pid === pid) fs.rmSync(lockFile, { force: true });
    leader = false;
    clearInterval(timer);
    timer = null;
  }

  return {
    isLeader: () => leader,
    release,
    /** Lance `start` dès que cette copie devient la copie active (tout de suite si personne ne l'est). */
    whenLeader(start) {
      const tick = async () => {
        if (leader) {
          // Battement de cœur : le verrou reste « frais » tant que la copie vit.
          if (read()?.pid === pid) write();
          else {
            // Le verrou a été repris (copie gelée trop longtemps) : on s'efface.
            log.error("Verrou perdu : une autre copie a pris le relais, celle-ci s'arrête.");
            process.exit(0);
          }
          return;
        }
        if (!tryAcquire()) return;
        leader = true;
        clearInterval(timer);
        timer = setInterval(tick, HEARTBEAT_MS);
        timer.unref?.();
        log.info("Cette copie gère les connexions WhatsApp.");
        try {
          await start();
        } catch (err) {
          log.error({ err }, "Démarrage des lignes impossible");
        }
      };
      timer = setInterval(tick, WAIT_CHECK_MS);
      timer.unref?.();
      process.once("exit", release);
      return tick();
    },
  };
}
