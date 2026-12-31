// Synchronizes `steam.config.json` into SteamPipe VDF manifests (`desktop/steam/*.vdf`).
// Update `steam.config.json` once you receive your real Steamworks App ID & Depot IDs,
// then run `npm run steam:sync-config`.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function loadSteamConfig(root = resolve('.')) {
  const raw = JSON.parse(readFileSync(join(root, 'steam.config.json'), 'utf8'));
  const appId = Number(process.env.STEAM_APP_ID || raw.appId || 480);
  const demoAppId = Number(process.env.STEAM_DEMO_APP_ID || raw.demoAppId || appId);
  const storeUrl = appId !== 480
    ? `https://store.steampowered.com/app/${appId}/`
    : (raw.storeUrl || 'https://store.steampowered.com/');
  return {
    name: raw.name || 'Crypt Skirmish',
    appId,
    demoAppId,
    storeUrl,
    depots: {
      win: Number(raw.depots?.win || appId + 1),
      mac: Number(raw.depots?.mac || appId + 2),
      linux: Number(raw.depots?.linux || appId + 3),
    },
    cloudSubdir: raw.cloudSubdir || 'steam-cloud',
  };
}

export function syncSteamVdfs(root = resolve('.')) {
  const cfg = loadSteamConfig(root);
  const dir = join(root, 'desktop', 'steam');
  mkdirSync(dir, { recursive: true });

  writeFileSync(
    join(dir, 'app_build.vdf'),
    `"AppBuild"\n{\n  "AppID" "${cfg.appId}"\n  "Desc" "${cfg.name} SteamPipe Build"\n  "BuildOutput" "../../release/steam-output"\n  "ContentRoot" "../../release"\n  "SetLive" "beta"\n  "Depots"\n  {\n    "${cfg.depots.win}" "depot_win.vdf"\n    "${cfg.depots.mac}" "depot_mac.vdf"\n    "${cfg.depots.linux}" "depot_linux.vdf"\n  }\n}\n`,
    'utf8',
  );

  const depots = [
    ['depot_win.vdf', cfg.depots.win, 'win-unpacked/*'],
    ['depot_mac.vdf', cfg.depots.mac, 'mac*/*'],
    ['depot_linux.vdf', cfg.depots.linux, 'linux-unpacked/*'],
  ];
  for (const [file, id, localPath] of depots) {
    writeFileSync(
      join(dir, file),
      `"DepotBuild"\n{\n  "DepotID" "${id}"\n  "FileMapping"\n  {\n    "LocalPath" "${localPath}"\n    "DepotPath" "."\n    "recursive" "1"\n  }\n  "FileExclusion" "*.pdb"\n  "FileExclusion" "*.map"\n}\n`,
      'utf8',
    );
  }
  return cfg;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cfg = syncSteamVdfs();
  console.log(`steam-sync-config: synced AppID ${cfg.appId} (depots ${cfg.depots.win}/${cfg.depots.mac}/${cfg.depots.linux}) into desktop/steam/*.vdf`);
}
