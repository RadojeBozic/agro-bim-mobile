import React from "react";
import { Body, Button } from "../components/ui";

export type CatalogPage = {
  offset: number;
  limit: number;
  nextOffset: number | null;
  total?: number;
};
export function CatalogPagination({
  pagination,
  busy = false,
  onChange,
}: {
  pagination: CatalogPage;
  busy?: boolean;
  onChange: (offset: number) => void;
}) {
  const { offset, limit, nextOffset, total } = pagination;
  const current = Math.floor(offset / limit) + 1;
  const pages =
    total === undefined ? undefined : Math.max(1, Math.ceil(total / limit));
  return (
    <>
      <Body>
        {pages === undefined
          ? `Strana ${current}`
          : `Strana ${current} od ${pages}`}
      </Body>
      <Button
        label="Prethodna strana"
        disabled={busy || offset === 0}
        onPress={() => onChange(Math.max(0, offset - limit))}
      />
      <Button
        label="Sledeća strana"
        disabled={busy || nextOffset === null}
        onPress={() => {
          if (nextOffset !== null) onChange(nextOffset);
        }}
      />
    </>
  );
}
