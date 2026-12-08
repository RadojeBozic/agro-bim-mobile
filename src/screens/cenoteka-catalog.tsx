import React, { useState } from "react";
import { Text, TextInput } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "../runtime";
import { nurseryPriceSchema, page, productSchema } from "../api/contracts";
import {
  Body,
  Button,
  Card,
  ErrorState,
  Loading,
  Screen,
  Timestamp,
  styles,
} from "../components/ui";
import { ContentRow, ExternalLink, Field } from "../components/content";
import { dateLabel, label } from "../content";
import { t } from "../i18n";
import { CatalogPagination } from "./catalog-pagination";

type Group = "all" | "seme-povrca" | "sadnice-voca";
const groups: { value: Group; title: string }[] = [
  { value: "all", title: "Ceo katalog" },
  { value: "seme-povrca", title: "Seme povrća" },
  { value: "sadnice-voca", title: "Sadnice voća" },
];
function path(endpoint: string, offset: number, search: string, group?: Group) {
  let result = `${endpoint}?limit=20&offset=${offset}`;
  if (group && group !== "all") result += "&group=" + group;
  if (search) result += "&q=" + encodeURIComponent(search);
  return result;
}
export function CenotekaCatalog() {
  const [group, setGroup] = useState<Group>("all");
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  return (
    <>
      <CenotekaResults
        key={JSON.stringify([group, search])}
        group={group}
        search={search}
        controls={
          <Card>
            <Text style={styles.section}>Ponude dobavljača</Text>
            {groups.map((item) => (
              <Button
                key={item.value}
                label={item.title}
                disabled={group === item.value}
                onPress={() => setGroup(item.value)}
              />
            ))}
            <TextInput
              style={styles.input}
              accessibilityLabel="Pretraga kataloga"
              placeholder="Pretraga kataloga"
              value={draft}
              maxLength={120}
              onChangeText={setDraft}
              onSubmitEditing={() => setSearch(draft.trim())}
              returnKeyType="search"
            />
            <Button label="Pretraži" onPress={() => setSearch(draft.trim())} />
          </Card>
        }
      />
    </>
  );
}
function CenotekaResults({
  group,
  search,
  controls,
}: {
  group: Group;
  search: string;
  controls: React.ReactNode;
}) {
  // Remount this scope on group/search changes: both independent lists restart at zero.
  const [offset, setOffset] = useState(0);
  const products = useQuery({
    queryKey: ["public", "cenoteka", "products", group, search, offset],
    queryFn: ({ signal }) =>
      api.request(
        path("/cenoteka/products", offset, search, group),
        page(productSchema),
        { signal },
      ),
  });
  const showNurseries = group !== "seme-povrca";
  const [nurseryOffset, setNurseryOffset] = useState(0);
  const nurseries = useQuery({
    queryKey: [
      "public",
      "cenoteka",
      "nursery-prices",
      group,
      search,
      nurseryOffset,
    ],
    enabled: showNurseries,
    queryFn: ({ signal }) =>
      api.request(
        path("/cenoteka/nursery-prices", nurseryOffset, search),
        page(nurseryPriceSchema),
        { signal },
      ),
  });
  const refreshProducts = () => void products.refetch({ cancelRefetch: false });
  const refreshNurseries = () =>
    void nurseries.refetch({ cancelRefetch: false });
  const refresh = () => {
    refreshProducts();
    if (showNurseries) refreshNurseries();
  };
  const productData = products.error ? undefined : products.data?.data;
  const nurseryData = nurseries.error ? undefined : nurseries.data?.data;
  return (
    <Screen
      refreshing={
        products.isRefetching || (showNurseries && nurseries.isRefetching)
      }
      onRefresh={refresh}
    >
      <Text style={styles.title}>Cenoteka</Text>
      {controls}
      <Text style={styles.section}>Proizvodi — pojedinačne ponude</Text>
      {products.isPending && <Loading />}
      {products.error && (
        <ErrorState
          error={products.error}
          message={t("cenotekaUnavailable")}
          retry={refreshProducts}
          retryDisabled={products.isFetching}
        />
      )}
      {productData && (
        <>
          <Timestamp value={products.dataUpdatedAt} />
          {productData.items.map((item) => (
            <Card key={item.id}>
              <ContentRow item={item} />
              <Field title="Kategorija" value={item.category.label} />
              <Field title="Broj ponuda" value={item.offers.length} />
            </Card>
          ))}
          {productData.items.length === 0 && <Body>{t("cenotekaEmpty")}</Body>}
          <CatalogPagination
            pagination={productData.pagination}
            busy={products.isFetching}
            onChange={setOffset}
          />
        </>
      )}
      {showNurseries && (
        <>
          <Text style={styles.section}>Cenovnici rasadnika</Text>
          <Body>
            Cenovničke stavke rasadnika prikazane su odvojeno od pojedinačnih
            ponuda za sorte.
          </Body>
          {nurseries.isPending && <Loading />}
          {nurseries.error && (
            <ErrorState
              error={nurseries.error}
              message="Cenovnici rasadnika trenutno nisu dostupni. Katalog proizvoda možete i dalje koristiti."
              retry={refreshNurseries}
              retryDisabled={nurseries.isFetching}
            />
          )}
          {nurseryData && (
            <>
              <Timestamp value={nurseries.dataUpdatedAt} />
              {nurseryData.items.map((item) => (
                <NurseryPrice key={item.id} item={item} />
              ))}
              {nurseryData.items.length === 0 && (
                <Body>
                  Trenutno nema cenovničkih stavki za izabranu pretragu.
                </Body>
              )}
              <CatalogPagination
                pagination={nurseryData.pagination}
                busy={nurseries.isFetching}
                onChange={setNurseryOffset}
              />
            </>
          )}
        </>
      )}
    </Screen>
  );
}
function NurseryPrice({ item }: { item: z.output<typeof nurseryPriceSchema> }) {
  const price =
    item.price.amount === null
      ? "Cena nije navedena"
      : item.price.amount.toLocaleString("sr-Latn-RS") +
        (item.price.currency ? " " + item.price.currency : "");
  return (
    <Card>
      <Text style={styles.section}>{item.name}</Text>
      <Field title="Rasadnik" value={item.supplier} />
      <Field title="Cena" value={price} />
      <Field title="Jedinica" value={item.unit} />
      <Field title="Sezona" value={item.season} />
      <Field title="PDV" value={item.vat} />
      <Field title="Minimalna količina" value={item.minimumQuantity} />
      <Field title="Provereno" value={dateLabel(item.checkedAt)} />
      <Field title="Važi do" value={dateLabel(item.validUntil)} />
      <Field title="Aktuelnost" value={label(item.freshness)} />
      <ExternalLink title="Izvor cenovnika" url={item.sourceUrl} />
    </Card>
  );
}
