import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const autoUpdate = /^(1|true)$/i.test(process.env.AUTO_UPDATE ?? "");
const gitAddress = process.env.GIT_ADDRESS?.trim();
const gitToken = process.env.GIT_TOKEN?.trim();
const branch = process.env.BRANCH?.trim() || "main";
const gitAuthorization = gitToken
  ? Buffer.from(`x-access-token:${gitToken}`).toString("base64")
  : null;

function redact(value) {
  let output = String(value ?? "");
  if (gitAddress) output = output.replaceAll(gitAddress, "[GIT_ADDRESS]");
  if (gitToken) output = output.replaceAll(gitToken, "[GIT_TOKEN]");
  if (gitAuthorization) output = output.replaceAll(gitAuthorization, "[GIT_AUTHORIZATION]");
  return output.replace(/https:\/\/[^\s/@]+:[^\s/@]+@github\.com/gi, "https://[credentials]@github.com");
}

function run(command, args, { allowFailure = false } = {}) {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    env: process.env,
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  if (result.error && !allowFailure) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    throw new Error(redact(result.stderr || result.stdout || `${command} exited with ${result.status}`));
  }
  return result;
}

function runGit(args, options) {
  const authenticatedArgs = gitAuthorization
    ? ["-c", `http.extraHeader=AUTHORIZATION: basic ${gitAuthorization}`, ...args]
    : args;
  return run("git", authenticatedArgs, options);
}

function fileHash(path) {
  if (!existsSync(path)) return null;
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function updateFromGit() {
  if (!autoUpdate) return;
  if (!gitAddress) {
    console.warn("[update] AUTO_UPDATE=true이지만 GIT_ADDRESS가 없어 업데이트를 건너뜁니다.");
    return;
  }

  try {
    if (!existsSync(resolve(projectRoot, ".git"))) runGit(["init"]);

    const remote = runGit(["remote", "get-url", "origin"], { allowFailure: true });
    if (remote.status === 0) runGit(["remote", "set-url", "origin", gitAddress]);
    else runGit(["remote", "add", "origin", gitAddress]);

    const lockPath = resolve(projectRoot, "package-lock.json");
    const lockHashBefore = fileHash(lockPath);
    runGit(["fetch", "--depth=1", "origin", branch]);
    runGit(["reset", "--hard", "FETCH_HEAD"]);

    if (fileHash(lockPath) !== lockHashBefore) {
      console.log("[update] 의존성 변경을 감지해 npm install을 실행합니다.");
      run("npm", ["install", "--omit=dev", "--no-audit", "--no-fund"]);
    }

    const revision = runGit(["rev-parse", "--short", "HEAD"]);
    console.log(`[update] ${branch} ${revision.stdout.trim()} 동기화 완료`);
  } catch (error) {
    console.error(`[update] Git 동기화 실패, 현재 파일로 시작합니다: ${redact(error.message)}`);
  }
}

updateFromGit();

const app = spawn(process.execPath, ["--env-file-if-exists=.env", "src/index.js"], {
  cwd: projectRoot,
  env: process.env,
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => app.kill(signal));
}

app.on("error", (error) => {
  console.error(`[start] 서버 시작 실패: ${error.message}`);
  process.exitCode = 1;
});

app.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
