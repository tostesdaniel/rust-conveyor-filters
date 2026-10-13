// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  useCurrentUser,
  type CurrentUserState,
} from "@/components/auth/session";

import { DonateButton } from "./donate-button";

const mocks = vi.hoisted(() => ({
  requestEmailChange: vi.fn(),
  changeEmail: vi.fn(),
  refreshSession: vi.fn(),
}));

vi.mock("@/components/auth/session", () => ({
  useCurrentUser: vi.fn(),
  useRefreshSession: () => mocks.refreshSession,
}));
vi.mock("@/auth/client", () => ({
  authClient: {
    emailOtp: {
      requestEmailChange: mocks.requestEmailChange,
      changeEmail: mocks.changeEmail,
    },
  },
}));
vi.mock("@/utils/rybbit", () => ({ trackEvent: vi.fn() }));

const KOFI = "https://ko-fi.com/example";

function signedInWith(email: string | null): CurrentUserState {
  return {
    isLoaded: true,
    isSignedIn: true,
    user: {
      id: "user_1",
      username: "oven-lord",
      displayName: "OvenLord",
      avatarUrl: null,
      email,
      hasDiscord: false,
      hasSteam: true,
      entitlements: {
        isSubscriber: false,
        isDonator: false,
        isLegacyDonator: false,
        isServerBooster: false,
        isAdFree: false,
        verifiedType: null,
      },
      seenTours: [],
    },
  };
}

function viewer(state: CurrentUserState) {
  vi.mocked(useCurrentUser).mockReturnValue(state);
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

function renderButton(platform: "kofi" | "patreon" = "kofi") {
  render(
    <DonateButton href={KOFI} platform={platform}>
      Support me
    </DonateButton>,
    { wrapper },
  );
  return screen.getByRole("link", { name: "Support me" });
}

/** Clicks the link and says whether the browser would still follow it. */
function click(link: HTMLElement) {
  return fireEvent.click(link);
}

const EMAIL_QUESTION = "Which email will you pay with?";

beforeEach(() => {
  mocks.requestEmailChange.mockResolvedValue({ data: {}, error: null });
  mocks.changeEmail.mockResolvedValue({ data: {}, error: null });
  mocks.refreshSession.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DonateButton", () => {
  it("sends a signed-out visitor straight to the donation page", () => {
    viewer({ isLoaded: true, isSignedIn: false, user: null });
    const link = renderButton();

    expect(click(link)).toBe(true);
    expect(link).toHaveProperty("target", "_blank");
    expect(screen.queryByText(EMAIL_QUESTION)).toBeNull();
  });

  it("asks a signed-in player without a verified email which email they will pay with, before opening the page", () => {
    viewer(signedInWith(null));
    const link = renderButton();

    expect(click(link)).toBe(false);
    expect(screen.getByText(EMAIL_QUESTION)).toBeTruthy();
    expect(
      screen.getByText("We use it to give you the Donator badge."),
    ).toBeTruthy();
  });

  it("offers the donation page once the code confirms the email", async () => {
    viewer(signedInWith(null));
    click(renderButton());

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "Donor@Example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
    fireEvent.change(await screen.findByLabelText("Code"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    const onward = await screen.findByRole("link", {
      name: "Continue to Ko-fi",
    });
    expect(mocks.requestEmailChange).toHaveBeenCalledWith({
      newEmail: "donor@example.com",
    });
    expect(mocks.changeEmail).toHaveBeenCalledWith({
      newEmail: "donor@example.com",
      otp: "123456",
    });
    expect(onward).toHaveProperty("href", KOFI);
    expect(onward).toHaveProperty("target", "_blank");
  });

  it("keeps the dialog on the code step when the code is wrong", async () => {
    mocks.changeEmail.mockResolvedValue({
      data: null,
      error: { code: "INVALID_OTP", message: "Invalid OTP" },
    });
    viewer(signedInWith(null));
    click(renderButton());

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "donor@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
    fireEvent.change(await screen.findByLabelText("Code"), {
      target: { value: "000000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() =>
      expect(screen.getByText(/that code is wrong/i)).toBeTruthy(),
    );
    expect(
      screen.queryByRole("link", { name: "Continue to Ko-fi" }),
    ).toBeNull();
  });

  it("doesn't ask a player whose email is already verified", () => {
    viewer(signedInWith("donor@example.com"));
    click(renderButton());

    expect(screen.queryByText(EMAIL_QUESTION)).toBeNull();
    expect(screen.getByText("donor@example.com")).toBeTruthy();
  });

  it("doesn't ask on Patreon, which isn't matched by email", () => {
    viewer(signedInWith(null));
    const link = renderButton("patreon");

    expect(click(link)).toBe(true);
    expect(screen.queryByText(EMAIL_QUESTION)).toBeNull();
  });
});
