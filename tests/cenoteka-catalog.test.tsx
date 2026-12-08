import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { nurseryPriceSchema, page, productSchema } from "../src/api/contracts";
import { ApiError } from "../src/core/errors";
const m = vi.hoisted(() => ({
  request: vi.fn(),
  push: vi.fn(),
  openURL: vi.fn(),
  options: [] as any[],
  legacy: false,
  empty: false,
  nurseryError: false,
  productError: false,
  limit: 20,
  productTotal: 79,
}));
vi.mock("react-native", () => ({
  Text: "span",
  TextInput: "input",
  Pressable: "button",
  Linking: { openURL: m.openURL },
}));
vi.mock("expo-router", () => ({
  router: { push: m.push },
  useLocalSearchParams: () => ({}),
}));
vi.mock("../src/runtime", () => ({ api: { request: m.request } }));
vi.mock("../src/components/ui", () => ({
  styles: {},
  Screen: ({ children }: any) => <main>{children}</main>,
  Card: ({ children }: any) => <section>{children}</section>,
  Body: ({ children }: any) => <span>{children}</span>,
  Button: ({ label, onPress, disabled }: any) =>
    React.createElement("button", { onPress, disabled } as any, label),
  ErrorState: ({ message }: any) => <span>{message}</span>,
  Empty: () => <span>Prazno</span>,
  Loading: () => <span>Učitavanje</span>,
  Timestamp: () => null,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: any) => {
    m.options.push(options);
    const [, , list, group, search, offset] = options.queryKey;
    const nursery = list === "nursery-prices";
    const error = nursery ? m.nurseryError : m.productError;
    const total =
      m.empty || search === "nema" || (!nursery && group === "sadnice-voca")
        ? 0
        : nursery
          ? 150
          : m.productTotal;
    const limit = nursery ? 20 : m.limit;
    const pagination = {
      offset,
      limit,
      nextOffset: offset + limit < total ? offset + limit : null,
      ...(m.legacy ? {} : { total }),
    };
    return {
      data: {
        data: {
          items: total === 0 ? [] : nursery ? [nurseryItem] : [productItem],
          pagination,
        },
      },
      error: error ? new ApiError("not_found", 404) : null,
      isPending: false,
      isFetching: false,
      isRefetching: false,
      dataUpdatedAt: 0,
      refetch: vi.fn(),
    };
  },
}));
import Suppliers from "../src/app/(tabs)/cenoteka/suppliers";
const id = "11111111-1111-4111-8111-111111111111";
const productItem = {
  id,
  name: "Paprika — seme",
  category: { code: "seme.povrce", label: "Povrće" },
  offers: [],
  target: { type: "cenoteka_product", id },
  canonicalPath: "/cenoteka/proizvod/" + id,
};
const nurseryItem = {
  id,
  name: "Aronija — STABLASICA",
  supplier: "MAVM Rasadnik",
  price: { amount: 2000, currency: "RSD" },
  unit: null,
  season: "2026/2027",
  vat: null,
  minimumQuantity: null,
  sourceUrl: "https://mavmrasadnik.com/cenovnik/",
  checkedAt: "2026-12-05T17:46:33.107Z",
  validUntil: null,
  freshness: "fresh",
};
let root: ReactTestRenderer;
const text = () => JSON.stringify(root.toJSON());
const buttons = (title: string) =>
  root.root
    .findAllByType("button")
    .filter((b) => b.children.join("") === title);
async function press(title: string, index = 0) {
  await act(async () => buttons(title)[index].props.onPress());
}
async function render() {
  await act(async () => {
    root = create(<Suppliers />);
  });
}
const options = (list: string) =>
  m.options.filter((o) => o.queryKey[2] === list).at(-1);
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(m, {
    options: [],
    legacy: false,
    empty: false,
    nurseryError: false,
    productError: false,
    limit: 20,
    productTotal: 79,
  });
  m.request.mockReset();
  m.push.mockReset();
  m.openURL.mockResolvedValue(undefined);
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
});
it("accepts the confirmed nursery DTO and preserves optional total in both contracts", () => {
  expect(
    page(nurseryPriceSchema).parse({
      items: [nurseryItem],
      pagination: { limit: 20, offset: 0, nextOffset: 20, total: 150 },
    }).pagination.total,
  ).toBe(150);
  expect(
    page(productSchema).parse({
      items: [productItem],
      pagination: { limit: 20, offset: 0, nextOffset: null },
    }).pagination.total,
  ).toBeUndefined();
  expect(
    nurseryPriceSchema.safeParse({ ...nurseryItem, price: "2000" }).success,
  ).toBe(false);
});
it("shows all catalog groups, separate nursery source details, and product navigation", async () => {
  await render();
  expect(text()).toContain("Ceo katalog");
  expect(text()).toContain("Seme povrća");
  expect(text()).toContain("Sadnice voća");
  expect(text()).toContain("MAVM Rasadnik");
  expect(text()).toContain("2.000 RSD");
  expect(text()).toContain("2026/2027");
  await options("products").queryFn({ signal: undefined });
  expect(m.request.mock.calls.at(-1)![0]).toBe(
    "/cenoteka/products?limit=20&offset=0",
  );
  await options("nursery-prices").queryFn({ signal: undefined });
  expect(m.request.mock.calls.at(-1)![0]).toBe(
    "/cenoteka/nursery-prices?limit=20&offset=0",
  );
  const source = root.root
    .findAllByType("button")
    .find((b) => b.props.accessibilityLabel === "Izvor cenovnika")!;
  await act(async () => source.props.onPress());
  expect(m.openURL).toHaveBeenCalledWith(nurseryItem.sourceUrl);
  const product = root.root
    .findAllByType("button")
    .find((b) => b.props.accessibilityLabel === productItem.name)!;
  await act(async () => product.props.onPress());
  expect(m.push).toHaveBeenCalledWith({
    pathname: "/cenoteka/[id]",
    params: { id },
  });
});
it("uses returned offsets and limits for first, middle and last product pages", async () => {
  m.limit = 10;
  m.productTotal = 25;
  await render();
  expect(text()).toContain("Strana 1 od 3");
  expect(buttons("Prethodna strana")[0].props.disabled).toBe(true);
  await press("Sledeća strana");
  expect(text()).toContain("Strana 2 od 3");
  expect(options("products").queryKey.at(-1)).toBe(10);
  await press("Sledeća strana");
  expect(text()).toContain("Strana 3 od 3");
  expect(buttons("Sledeća strana")[0].props.disabled).toBe(true);
  await press("Prethodna strana");
  expect(options("products").queryKey.at(-1)).toBe(10);
});
it("paginates all 150 nursery items independently and resets both lists on group changes", async () => {
  await render();
  expect(text()).toContain("Strana 1 od 8");
  await press("Sledeća strana", 1);
  expect(text()).toContain("Strana 2 od 8");
  expect(options("products").queryKey.at(-1)).toBe(0);
  for (let i = 0; i < 6; i++) await press("Sledeća strana", 1);
  expect(text()).toContain("Strana 8 od 8");
  expect(options("nursery-prices").queryKey.at(-1)).toBe(140);
  expect(buttons("Sledeća strana")[1].props.disabled).toBe(true);
  await press("Sledeća strana", 0);
  await press("Sadnice voća");
  expect(options("products").queryKey.at(-1)).toBe(0);
  expect(options("nursery-prices").queryKey.at(-1)).toBe(0);
  expect(text()).toContain("Aronija");
  expect(text()).not.toContain(productItem.name);
  await options("products").queryFn({ signal: undefined });
  expect(m.request.mock.calls.at(-1)![0]).toContain("group=sadnice-voca");
  await press("Seme povrća");
  expect(options("nursery-prices").enabled).toBe(false);
  expect(text()).not.toContain("MAVM Rasadnik");
  await options("products").queryFn({ signal: undefined });
  expect(m.request.mock.calls.at(-1)![0]).toContain("group=seme-povrca");
  await press("Ceo katalog");
  expect(text()).toContain("MAVM Rasadnik");
});
it("resets submitted searches to page one for both lists and URL-encodes q", async () => {
  await render();
  await press("Sledeća strana", 0);
  await press("Sledeća strana", 1);
  await act(async () =>
    root.root.findByType("input").props.onChangeText("  višnja & kruška  "),
  );
  await press("Pretraži");
  expect(options("products").queryKey.at(-1)).toBe(0);
  expect(options("nursery-prices").queryKey.at(-1)).toBe(0);
  await options("products").queryFn({ signal: undefined });
  expect(m.request.mock.calls.at(-1)![0]).toContain(
    "q=" + encodeURIComponent("višnja & kruška"),
  );
});
it("shows honest empty results and legacy pages without total", async () => {
  m.empty = true;
  await render();
  expect(text()).toContain("Strana 1 od 1");
  expect(text()).toContain("Trenutno nema cenovničkih stavki");
  expect(buttons("Sledeća strana").every((b) => b.props.disabled)).toBe(true);
  await act(async () => root.unmount());
  m.empty = false;
  m.legacy = true;
  await render();
  expect(text()).toContain("Strana 1");
  expect(text()).not.toContain("Strana 1 od");
  await press("Sledeća strana");
  expect(text()).toContain("Strana 2");
});
it("keeps products usable when the nursery endpoint is missing, and vice versa", async () => {
  m.nurseryError = true;
  await render();
  expect(text()).toContain("Cenovnici rasadnika trenutno nisu dostupni");
  expect(text()).toContain(productItem.name);
  expect(text()).not.toContain("MAVM Rasadnik");
  m.nurseryError = false;
  m.productError = true;
  await act(async () => root.update(<Suppliers />));
  expect(text()).toContain("Cenoteka trenutno nije dostupna");
  expect(text()).toContain("MAVM Rasadnik");
});
