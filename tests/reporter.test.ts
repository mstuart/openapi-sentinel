import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { DriftReporter } from "../src/reporter.js";

it("rewrites the drift report with zero violations on a clean exit", () => {
  const dir = mkdtempSync(join(tmpdir(), "openapi-sentinel-"));
  const reportPath = join(dir, "drift-report.json");
  writeFileSync(
    reportPath,
    JSON.stringify({
      generatedAt: "2025-01-01T00:00:00.000Z",
      totalViolations: 1,
      violations: [{ issue: "stale" }],
    })
  );

  let exitHandler: ((code: number) => void) | undefined;
  const originalOn = process.on;
  Object.defineProperty(process, "on", {
    configurable: true,
    value(event: string, listener: (code: number) => void) {
      if (event === "exit") {
        exitHandler = listener;
      }
      return process;
    },
  });
  try {
    const reporter = new DriftReporter(reportPath);
    assert.equal(typeof reporter.add, "function");
    assert.ok(exitHandler);
    exitHandler(0);
  } finally {
    Object.defineProperty(process, "on", {
      configurable: true,
      value: originalOn,
    });
  }

  try {
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    assert.equal(report.totalViolations, 0);
    assert.deepEqual(report.violations, []);
    assert.notEqual(report.generatedAt, "2025-01-01T00:00:00.000Z");
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

it("records a large violation batch in order", () => {
  const reporter = new DriftReporter();
  const batch = Array.from({ length: 150_000 }, (_, index) => ({
    issue: `Violation ${index}`,
    method: "POST",
    path: "/items",
    timestamp: "2026-12-31T00:00:00.000Z",
    type: "request" as const,
  }));

  reporter.add(batch);

  const recorded = reporter.getViolations();
  assert.equal(recorded.length, batch.length);
  assert.equal(recorded[0], batch[0]);
  assert.equal(recorded.at(-1), batch.at(-1));
});
