import { expect, test } from "vitest";
import { scenarios, serviceEvidence, workspaceScenarios } from "../src/analysis";

test("checkout scenario shows the evidence that supports the demo plan", () => {
  const checkout = workspaceScenarios().find(({ service }) => service === "checkout-service");
  expect(checkout?.errorRates).toEqual([0.34, 0.08, 0.01]);
  expect(serviceEvidence("checkout-service")).toEqual(expect.arrayContaining([
    expect.stringContaining("Timeout acquiring connection"),
    "Error rate reached 34% (previously 1%).",
    "Service status: degraded with 100 active connections.",
  ]));
  expect(scenarios["checkout-service"].action).toBe("increase_pool_size");
});
