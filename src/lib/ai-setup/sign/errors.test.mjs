import { test } from "node:test";
import assert from "node:assert/strict";
import { InsufficientFundsError, UserRejectedRequestError } from "viem";
import { classify, START_EXPIRED } from "./errors.ts";

const err = (message) => new Error(message);

test("Signing errors the Founder can act on get a fix", () => {
  assert.deepEqual(classify(err(START_EXPIRED), START_EXPIRED), { kind: "start", message: START_EXPIRED });
  const late = 'The contract function "createLiquidityAndDistribution" reverted with the following reason:\nstart timestamp in the past';
  assert.deepEqual(classify(err(late), "start timestamp in the past"), { kind: "start", message: "Your start time has passed. Pick a new one." });

  // balance or allowance: the step's token when it's known, otherwise the sign screen works it out
  const short = 'The contract function "createLiquidityAndDistribution" reverted with the following signature:\n0xe450d38c';
  assert.deepEqual(classify(err(short), short.split("\n")[0], "ROOT"), { kind: "funds", message: "", token: "ROOT" });
  assert.equal(classify(err("execution reverted: STF"), "execution reverted: STF").token, undefined);
  assert.equal(classify(new InsufficientFundsError({}), "insufficient funds").token, "Sepolia ETH");
});

test("Other signing errors get plain text", () => {
  assert.equal(classify(new UserRejectedRequestError(err("no")), "User rejected the request.").message, "You declined this in your wallet.");
  assert.equal(classify(err("createToken reverted"), "createToken reverted").message, "This transaction didn't go through. Try again.");
  assert.match(classify(err("NewDistributor event not found"), "NewDistributor event not found").message, /couldn't read the result/);
  assert.equal(classify(err("HTTP request failed"), "HTTP request failed").message, "Your wallet returned an error. Try again.");
});
