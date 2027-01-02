// Build script ProVia → APK Android, sans Android Studio ni Gradle.
// Usage : node android/build.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TC = path.join(__dirname, ".toolchain");
const JDK = path.join(TC, "jdk", "bin");
const JAVA = path.join(JDK, "java.exe");
const JAVAC = path.join(JDK, "javac.exe");
const JAR = path.join(JDK, "jar.exe");
const KEYTOOL = path.join(JDK, "keytool.exe");
const SDK = path.join(TC, "sdk");
const ANDROID_JAR = path.join(SDK, "platforms", "android-35", "android.jar");
const BUILD_TOOLS = path.join(SDK, "build-tools", "35.0.1");
const AAPT2 = path.join(BUILD_TOOLS, "aapt2.exe");
const ZIPALIGN = path.join(BUILD_TOOLS, "zipalign.exe");
const D8_JAR = path.join(BUILD_TOOLS, "lib", "d8.jar");
const APKSIGNER = path.join(BUILD_TOOLS, "lib", "apksigner.jar");

const VERSION_NAME = "1.12.0";
const VERSION_CODE = "23";
const MIN_SDK = "26";
const TARGET_SDK = "34";
const KS_DIR = path.join(__dirname, "keystore");
const KS_PATH = path.join(KS_DIR, "provia-release.jks");
const KS_ALIAS = "provia";
const KS_PASS = process.env.PROVIA_KS_PASS || "";
const KEY_PASS = process.env.PROVIA_KEY_PASS || "";
if (!KS_PASS || !KEY_PASS) {
  console.error("\n✖ Variables d'environnement requises : PROVIA_KS_PASS et PROVIA_KEY_PASS.");
  process.exit(1);
}

const MAIN = path.join(__dirname, "app", "src", "main");
const RES = path.join(MAIN, "res");
const JAVA_SRC = path.join(MAIN, "java");
const MANIFEST = path.join(MAIN, "AndroidManifest.xml");
const ASSETS = path.join(MAIN, "assets");
const WWW_SRC = path.join(ROOT, "www");
const BUILD = path.join(__dirname, "build");
const DIST = path.join(ROOT, "dist");

function fail(msg) {
  console.error("\n✖ " + msg);
  process.exit(1);
}
function safeArgs(args) {
  const secretFlags = new Set(["-storepass", "-keypass", "--ks-pass", "--key-pass"]);
  const out = [];
  for (let i = 0; i < args.length; i++) {
    out.push(args[i]);
    if (secretFlags.has(args[i]) && i + 1 < args.length) { out.push("***"); i++; }
  }
  return out;
}
function run(bin, args, opts = {}) {
  if (opts.cwd) process.chdir(opts.cwd);
  try {
    return execFileSync(bin, args, { stdio: opts.quiet ? "pipe" : "inherit", encoding: "utf8", cwd: opts.cwd || ROOT });
  } catch (e) {
    fail(`Échec de ${path.basename(bin)} ${safeArgs(args).slice(0, 8).join(" ")}\n${e.stdout || ""}\n${e.stderr || e.message}`);
  }
}
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
// Liste brute des noms d'entrées du répertoire central d'un APK (sans normaliser les séparateurs).
function zipEntryNames(apk) {
  const b = fs.readFileSync(apk);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) fail("Archive APK invalide : fin de répertoire central introuvable.");
  const total = b.readUInt16LE(eocd + 10);
  const cdOff = b.readUInt32LE(eocd + 16);
  const names = [];
  let p = cdOff;
  for (let k = 0; k < total; k++) {
    if (b.readUInt32LE(p) !== 0x02014b50) fail("Répertoire central APK invalide.");
    const nl = b.readUInt16LE(p + 28), el = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32);
    if (b.readUInt32LE(p + 42) === 0xffffffff || b.readUInt32LE(p + 20) === 0xffffffff) {
      fail("APK au format ZIP64 non pris en charge par la vérification.");
    }
    names.push(b.toString("utf8", p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
  }
  return names;
}

// Vérifie que l'APK contient bien tous les fichiers web avec des chemins Android valides (« / »).
function verifyApkContents(apk) {
  const names = zipEntryNames(apk);
  const bad = names.filter(n => n.includes("\\"));
  if (bad.length) {
    fail("Noms d'entrées APK invalides (antislash au lieu de « / ») : " + bad.slice(0, 5).join(", "));
  }
  const set = new Set(names);
  for (const req of ["AndroidManifest.xml", "resources.arsc", "classes.dex", "assets/www/index.html"]) {
    if (!set.has(req)) fail("Entrée manquante dans l'APK : " + req);
  }
  const expected = walk(WWW_SRC).map(f => "assets/www/" + path.relative(WWW_SRC, f).split(path.sep).join("/"));
  const missing = expected.filter(n => !set.has(n) || n.endsWith("/"));
  if (missing.length) fail("Assets web manquants dans l'APK : " + missing.join(", "));
  console.log(`• Contenu APK vérifié : ${expected.length} fichiers web présents, chemins avec « / »`);
}
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

// 0) Vérifie l'outillage
for (const [label, p] of [["JDK 17", JAVA], ["javac", JAVAC], ["Android build-tools", AAPT2], ["android.jar", ANDROID_JAR], ["d8.jar", D8_JAR], ["apksigner.jar", APKSIGNER]]) {
  if (!fs.existsSync(p)) fail(`Outillage manquant : ${label} (${p}).\nLance d'abord : powershell -ExecutionPolicy Bypass -File android/setup-toolchain.ps1`);
}
if (!fs.existsSync(path.join(WWW_SRC, "index.html"))) fail("www/index.html introuvable.");
if (!fs.existsSync(path.join(WWW_SRC, "icon.png"))) fail("www/icon.png introuvable (lance : python android/make-icons.py).");

// 1) Prépare le dossier de build et copie l'application web dans assets/www
fs.rmSync(BUILD, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });
fs.rmSync(ASSETS, { recursive: true, force: true });
copyDir(WWW_SRC, path.join(ASSETS, "www"));
const genDir = path.join(BUILD, "gen");
const classesDir = path.join(BUILD, "classes");
const dexDir = path.join(BUILD, "dex");
fs.mkdirSync(genDir, { recursive: true });
fs.mkdirSync(classesDir, { recursive: true });
fs.mkdirSync(dexDir, { recursive: true });

// 2) Compile les ressources (aapt2)
console.log("• Compilation des ressources…");
const resZip = path.join(BUILD, "res.zip");
run(AAPT2, ["compile", "--dir", RES, "-o", resZip]);

// 3) Lie le manifeste + ressources + R.java
// NB : les assets ne sont PAS ajoutés ici via `-A` : sur Windows, aapt2 écrit les noms
// d'entrées avec des antislashs (assets/www\index.html), ce qu'AssetManager.open("www/index.html")
// ne trouve pas → 404 → ERR_HTTP_RESPONSE_CODE_FAILURE dans la WebView.
// Ils sont ajoutés après coup avec `jar` (noms garantis en « / »).
console.log("• Liaison du manifeste et des ressources…");
const baseApk = path.join(BUILD, "base.apk");
run(AAPT2, [
  "link", "-o", baseApk,
  "-I", ANDROID_JAR,
  "--manifest", MANIFEST,
  "-R", resZip,
  "--java", genDir,
  "--min-sdk-version", MIN_SDK,
  "--target-sdk-version", TARGET_SDK,
  "--version-code", VERSION_CODE,
  "--version-name", VERSION_NAME,
  "--auto-add-overlay",
]);

// 4) Compile le Java
console.log("• Compilation Java…");
const sources = [...walk(JAVA_SRC).filter(f => f.endsWith(".java")), ...walk(genDir).filter(f => f.endsWith(".java"))];
const srcList = path.join(BUILD, "sources.txt");
fs.writeFileSync(srcList, sources.join("\n"));
const LAMBDA_STUBS = path.join(BUILD_TOOLS, "core-lambda-stubs.jar");
const bootCp = [ANDROID_JAR, LAMBDA_STUBS].filter(p => fs.existsSync(p)).join(path.delimiter);
run(JAVAC, [
  "-encoding", "UTF-8", "-source", "8", "-target", "8", "-Xlint:-options",
  "-bootclasspath", bootCp, "-classpath", ANDROID_JAR,
  "-d", classesDir, "@" + srcList,
]);

// 5) Dex (d8)
console.log("• Conversion en DEX…");
const classFiles = walk(classesDir).filter(f => f.endsWith(".class"));
run(JAVA, ["-Xmx1024m", "-cp", D8_JAR, "com.android.tools.r8.D8", "--release", "--lib", ANDROID_JAR, "--min-api", MIN_SDK, "--output", dexDir, ...classFiles]);

// 6) Ajoute classes.dex et les assets web (chemins avec « / ») dans l'APK
console.log("• Assemblage de l'APK…");
if (!fs.existsSync(ASSETS)) fail("Dossier assets introuvable : " + ASSETS);
run(JAR, ["--update", "--file", baseApk, "-C", dexDir, "classes.dex"]);
run(JAR, ["--update", "--file", baseApk, "-C", path.dirname(ASSETS), "assets"]);

// 7) Aligne
const alignedApk = path.join(BUILD, "aligned.apk");
run(ZIPALIGN, ["-f", "-p", "4", baseApk, alignedApk]);

// 8) Clé de signature (créée une seule fois, à conserver pour les mises à jour)
fs.mkdirSync(KS_DIR, { recursive: true });
if (!fs.existsSync(KS_PATH)) {
  console.log("• Génération de la clé de signature (première fois)…");
  run(KEYTOOL, [
    "-genkeypair", "-keystore", KS_PATH, "-storepass", KS_PASS, "-keypass", KEY_PASS,
    "-alias", KS_ALIAS, "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000",
    "-dname", "CN=ProVia, OU=Mobile, O=ProVia, L=Casablanca, C=MA",
  ], { quiet: true });
}

// 9) Signe (v2 + v3)
console.log("• Signature de l'APK…");
const finalApk = path.join(BUILD, "ProVia.apk");
run(JAVA, ["-jar", APKSIGNER, "sign",
  "--ks", KS_PATH, "--ks-key-alias", KS_ALIAS,
  "--ks-pass", "pass:" + KS_PASS, "--key-pass", "pass:" + KEY_PASS,
  "--out", finalApk, alignedApk], { quiet: true });

// 10) Vérifie (signature + contenu) + copie dans dist/
run(JAVA, ["-jar", APKSIGNER, "verify", "--verbose", finalApk], { quiet: true });
verifyApkContents(finalApk);
const versioned = path.join(DIST, `ProVia-${VERSION_NAME}.apk`);
fs.copyFileSync(finalApk, path.join(DIST, "ProVia.apk"));
fs.copyFileSync(finalApk, versioned);
const size = (fs.statSync(finalApk).size / 1024 / 1024).toFixed(2);
const badging = run(AAPT2, ["dump", "badging", finalApk], { quiet: true });
const pkgLine = badging.split(/\r?\n/).find(l => l.startsWith("package:")) || "";
console.log("\n✔ APK prêt : " + versioned + " (" + size + " Mo)");
console.log("  " + pkgLine.trim());
console.log("  Copie : " + path.join(DIST, "ProVia.apk"));

// 11) Installation optionnelle sur un téléphone connecté en USB (débogage USB activé)
if (process.argv.includes("--install")) {
  const adb = path.join(SDK, "platform-tools", "adb.exe");
  if (!fs.existsSync(adb)) {
    console.log("\n⚠ adb introuvable. Lance : powershell -ExecutionPolicy Bypass -File android/setup-toolchain.ps1");
    process.exit(0);
  }
  const dev = run(adb, ["devices"], { quiet: true });
  const online = dev.split(/\r?\n/).filter(l => /\tdevice$/.test(l.trim()));
  if (!online.length) {
    console.log("\n⚠ Aucun téléphone détecté. Branche ton téléphone en USB, active « Débogage USB » dans les options de développement, puis relance : node android/build.mjs --install");
    process.exit(0);
  }
  console.log("\n• Installation sur le téléphone…");
  run(adb, ["install", "-r", finalApk]);
  console.log("✔ ProVia installée sur le téléphone !");
}
