import {
  createBrowser,
  createTestAuth,
  TEST_BASE_URL,
  type ApproveOptions,
} from "@/auth/testing";
import { describe, expect, it } from "vitest";

const STEAM_ID = "76561198000000001";
const CLAIMED_ID = `https://steamcommunity.com/openid/id/${STEAM_ID}`;

function errorOf(response: Response) {
  const location = response.headers.get("location") ?? "";
  return new URL(location, TEST_BASE_URL).searchParams.get("error");
}

async function expectRejected(
  t: ReturnType<typeof createTestAuth>,
  response: Response,
  error: string,
) {
  expect(response.status).toBe(302);
  expect(errorOf(response)).toBe(error);
  expect(t.db.user).toHaveLength(0);
  expect(t.db.account).toHaveLength(0);
  expect(t.db.session).toHaveLength(0);
}

async function callbackWith(options: ApproveOptions) {
  const t = createTestAuth();
  const browser = createBrowser(t.auth);
  const loginUrl = await t.startSteamSignIn(browser);
  const response = await browser.get(
    t.steam.approve(loginUrl, STEAM_ID, options),
  );
  return { t, browser, response };
}

function stateOf(loginUrl: string) {
  const returnTo = new URL(
    new URL(loginUrl).searchParams.get("openid.return_to")!,
  );
  return returnTo.searchParams.get("state")!;
}

describe("Steam callback rejects", () => {
  it("a callback with no state", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    const loginUrl = await t.startSteamSignIn(browser);
    const callback = new URL(t.steam.approve(loginUrl, STEAM_ID));
    callback.searchParams.delete("state");

    await expectRejected(
      t,
      await browser.get(callback.toString()),
      "state_not_found",
    );
  });

  it("an unknown state", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    const loginUrl = await t.startSteamSignIn(browser);
    const callback = new URL(t.steam.approve(loginUrl, STEAM_ID));
    callback.searchParams.set("state", "made-up-state");

    await expectRejected(
      t,
      await browser.get(callback.toString()),
      "state_mismatch",
    );
  });

  it("a state that was already used", async () => {
    const t = createTestAuth();
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);
    const browser = createBrowser(t.auth);
    const loginUrl = await t.startSteamSignIn(browser);
    const callback = t.steam.approve(loginUrl, STEAM_ID);
    await browser.get(callback);
    expect(t.db.session).toHaveLength(2);

    const replay = await browser.get(callback);

    expect(errorOf(replay)).toBe("state_mismatch");
    expect(t.db.session).toHaveLength(2);
  });

  it("a state cookie from another browser", async () => {
    const t = createTestAuth();
    const victim = createBrowser(t.auth);
    const attacker = createBrowser(t.auth);
    const loginUrl = await t.startSteamSignIn(attacker);

    await expectRejected(
      t,
      await victim.get(t.steam.approve(loginUrl, STEAM_ID)),
      "state_mismatch",
    );
  });

  it("a duplicated openid parameter", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    const loginUrl = await t.startSteamSignIn(browser);
    const callback = new URL(t.steam.approve(loginUrl, STEAM_ID));
    callback.searchParams.append(
      "openid.claimed_id",
      "https://steamcommunity.com/openid/id/76561198999999999",
    );

    await expectRejected(
      t,
      await browser.get(callback.toString()),
      "duplicate_parameter",
    );
  });

  it.each([
    ["ns", "openid.ns", "http://specs.openid.net/auth/1.1"],
    ["mode", "openid.mode", "cancel"],
    [
      "op_endpoint",
      "openid.op_endpoint",
      "https://steamcommunity.example/openid/login",
    ],
  ])("a wrong %s", async (_, field, value) => {
    const { t, response } = await callbackWith({ fields: { [field]: value } });
    await expectRejected(t, response, "invalid_assertion");
  });

  it("a return_to for another host", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    const loginUrl = await t.startSteamSignIn(browser);
    const state = stateOf(loginUrl);
    const callback = t.steam.approve(loginUrl, STEAM_ID, {
      fields: {
        "openid.return_to": `https://elsewhere.example/api/auth/steam/callback?state=${state}`,
      },
    });

    await expectRejected(t, await browser.get(callback), "return_to_mismatch");
  });

  it("a return_to for another state", async () => {
    const { t, response } = await callbackWith({
      fields: {
        "openid.return_to": `${TEST_BASE_URL}/api/auth/steam/callback?state=another-state`,
      },
    });
    await expectRejected(t, response, "return_to_mismatch");
  });

  it("an identity that differs from claimed_id", async () => {
    const { t, response } = await callbackWith({
      fields: {
        "openid.identity":
          "https://steamcommunity.com/openid/id/76561198999999999",
      },
    });
    await expectRejected(t, response, "invalid_claimed_id");
  });

  it.each([
    ["unanchored", `${CLAIMED_ID}/extra`],
    ["prefixed", `https://elsewhere.example/?${CLAIMED_ID}`],
    ["short", "https://steamcommunity.com/openid/id/7656119800000"],
    ["long", `${CLAIMED_ID}0`],
    ["another host", `https://steamcommunity.example/openid/id/${STEAM_ID}`],
    ["plain http", `http://steamcommunity.com/openid/id/${STEAM_ID}`],
  ])("a claimed_id that is %s", async (_, claimedId) => {
    const { t, response } = await callbackWith({
      fields: { "openid.claimed_id": claimedId, "openid.identity": claimedId },
    });
    await expectRejected(t, response, "invalid_claimed_id");
  });

  it.each([
    "op_endpoint",
    "claimed_id",
    "identity",
    "return_to",
    "response_nonce",
    "assoc_handle",
  ])("a signed list without %s", async (missing) => {
    const signed = [
      "signed",
      "op_endpoint",
      "claimed_id",
      "identity",
      "return_to",
      "response_nonce",
      "assoc_handle",
    ].filter((name) => name !== missing);
    const { t, response } = await callbackWith({
      fields: { "openid.signed": signed.join(",") },
    });
    await expectRejected(t, response, "missing_signed_field");
  });

  it("a nonce older than 5 minutes", async () => {
    const { t, response } = await callbackWith({
      nonceTime: new Date(Date.now() - 6 * 60 * 1000),
    });
    await expectRejected(t, response, "stale_nonce");
  });

  it("a nonce that was already used", async () => {
    const t = createTestAuth();
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);
    const first = createBrowser(t.auth);
    const firstCallback = t.steam.approve(
      await t.startSteamSignIn(first),
      STEAM_ID,
    );
    const nonce = new URL(firstCallback).searchParams.get(
      "openid.response_nonce",
    )!;
    await first.get(firstCallback);
    expect(t.db.session).toHaveLength(2);

    const second = createBrowser(t.auth);
    const loginUrl = await t.startSteamSignIn(second);
    const replay = await second.get(
      t.steam.approve(loginUrl, STEAM_ID, {
        fields: { "openid.response_nonce": nonce },
      }),
    );

    expect(errorOf(replay)).toBe("replayed_nonce");
    expect(t.db.session).toHaveLength(2);
    expect(await second.session()).toBeNull();
  });

  it.each([
    ["Steam says is_valid:false", "invalid", "steam_rejected_assertion"],
    ["check_authentication times out", "hang", "steam_unavailable"],
    ["check_authentication redirects", "redirect", "steam_unavailable"],
  ] as const)("an assertion when %s", async (_, reply, error) => {
    const t = createTestAuth();
    t.steam.checkAuthentication = reply;
    const browser = createBrowser(t.auth);
    const loginUrl = await t.startSteamSignIn(browser);

    await expectRejected(
      t,
      await browser.get(t.steam.approve(loginUrl, STEAM_ID)),
      error,
    );
  });
});
