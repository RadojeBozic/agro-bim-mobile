import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AuthForm from "../src/screens/auth-form";
import { setLocale, t } from "../src/i18n";

const mock = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  dismissTo: vi.fn(),
  signUp: vi.fn(),
  signIn: vi.fn(),
  validate: vi.fn(),
}));
vi.mock("expo-router", () => ({
  router: { push: mock.push, replace: mock.replace, dismissTo: mock.dismissTo },
}));
vi.mock("react-native", () => ({
  Text: "span",
  TextInput: "input",
  Pressable: "a",
}));
vi.mock("../src/runtime", () => ({
  supabase: { auth: { signUp: mock.signUp, signInWithPassword: mock.signIn } },
}));
vi.mock("../src/config/environment", () => ({
  config: { callbackUrl: "https://example.test/callback" },
}));
vi.mock("../src/auth/provider", () => ({
  useAuth: () => ({ validate: mock.validate }),
}));
vi.mock("../src/components/ui", () => ({
  Screen: ({ children }: React.PropsWithChildren) => <main>{children}</main>,
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  Body: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
  styles: { text: {} },
}));
let root: ReactTestRenderer;
async function mount(mode: "login" | "register", returnToAd = false) {
  await act(async () => {
    root = create(<AuthForm mode={mode} returnToAd={returnToAd} />);
  });
}
async function fill(label: string, value: string) {
  await act(async () =>
    root.root
      .findByProps({ accessibilityLabel: label })
      .props.onChangeText(value),
  );
}
async function click(label: string) {
  await act(async () =>
    root.root
      .findAllByType("button")
      .find((node) => node.props.children === label)!
      .props.onClick(),
  );
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.clearAllMocks();
  mock.signUp.mockResolvedValue({ error: null });
  mock.signIn.mockResolvedValue({ error: null });
  setLocale("sr");
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  setLocale("sr");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it.each(["sr", "en"] as const)(
  "shows the sign-in link immediately in %s",
  async (locale) => {
    setLocale(locale);
    await mount("register");
    const link = root.root.findByProps({ accessibilityRole: "link" });
    expect(link.props.accessibilityLabel).toBe(t("alreadyHaveAccount"));
    await act(async () => link.props.onPress());
    expect(mock.replace).toHaveBeenCalledWith("/auth/login");
  },
);
it.each([false, true])(
  "keeps sign-in available after email confirmation, ad flow %s",
  async (returnToAd) => {
    await mount("register", returnToAd);
    await fill(t("email"), "test@example.test");
    await fill(t("password"), "test-password");
    await click(t("submit"));
    expect(mock.signUp).toHaveBeenCalledOnce();
    expect(
      root.root.findByProps({ accessibilityRole: "alert" }).props.children,
    ).toBe(t("verificationSent"));
    await act(async () =>
      root.root.findByProps({ accessibilityRole: "link" }).props.onPress(),
    );
    expect(mock.replace).toHaveBeenCalledWith(
      returnToAd
        ? { pathname: "/auth/login", params: { flow: "submit-ad" } }
        : "/auth/login",
    );
  },
);
it("preserves the ad flow when switching forms before registration", async () => {
  await mount("login", true);
  await click(t("register"));
  expect(mock.push).toHaveBeenCalledWith({
    pathname: "/auth/register",
    params: { flow: "submit-ad" },
  });
  await act(async () => root.update(<AuthForm mode="register" returnToAd />));
  await act(async () =>
    root.root.findByProps({ accessibilityRole: "link" }).props.onPress(),
  );
  expect(mock.replace).toHaveBeenCalledWith({
    pathname: "/auth/login",
    params: { flow: "submit-ad" },
  });
});
it.each([false, true])(
  "returns after a successful sign-in, ad flow %s",
  async (returnToAd) => {
    await mount("login", returnToAd);
    await fill(t("email"), "existing@example.test");
    await fill(t("password"), "test-password");
    await click(t("submit"));
    expect(mock.signIn).toHaveBeenCalledWith({
      email: "existing@example.test",
      password: "test-password",
    });
    expect(mock.validate).toHaveBeenCalledOnce();
    if (returnToAd)
      expect(mock.dismissTo).toHaveBeenCalledWith("/more/ads/new");
    else expect(mock.replace).toHaveBeenCalledWith("/home");
  },
);
