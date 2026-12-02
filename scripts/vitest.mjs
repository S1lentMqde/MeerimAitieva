// Запуск Vitest с нормализованной рабочей папкой.
//
// На Windows терминал (например, VS Code) может передать рабочую папку как «c:\…», а Vitest внутри
// приводит пути к «C:/…». Из-за разницы в регистре буквы диска тестовый файл загружает второй экземпляр
// модуля vitest и падает с «Vitest failed to find the runner». Vitest запоминает рабочую папку до чтения
// конфига, поэтому исправить это можно только до его запуска — здесь.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const require = createRequire(path.join(cwd, "package.json"));
const vitestBin = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");

const child = spawn(process.execPath, [vitestBin, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
