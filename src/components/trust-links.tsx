import React from "react";
import { Alert, Linking, Text } from "react-native";
import {
  availableTrustLinks,
  trustDestinations,
  TrustDestinations,
  TrustKey,
} from "../config/trust";
import identity from "../config/identity.json";
import { t, TranslationKey } from "../i18n";
import { ExternalLink } from "./content";
import { Card, styles } from "./ui";
import { theme } from "../theme";
const titles: Record<TrustKey, TranslationKey> = {
  privacy: "privacy",
  deletion: "accountDeletion",
  terms: "terms",
  support: "support",
};
export function TrustLinks({
  destinations = trustDestinations,
  showAppInfo = false,
}: {
  destinations?: TrustDestinations;
  showAppInfo?: boolean;
}) {
  const links = availableTrustLinks(destinations);
  if (!links.length && !showAppInfo) return null;
  return (
    <Card>
      {(links.length > 0 || showAppInfo) && (
        <>
          <Text accessibilityRole="header" style={styles.section}>
            {t("trust")}
          </Text>
          {showAppInfo && (
            <>
              <ExternalLink
                title="AgroBIM — web platforma"
                url="https://agrobim.digital"
              />
              <Text style={styles.muted}>
                Kompletan skup AgroBIM alata dostupan je na web platformi.
              </Text>
            </>
          )}
          {links.map((link) => (
            <ExternalLink
              key={link.key}
              title={t(titles[link.key])}
              url={link.url}
            />
          ))}
        </>
      )}
      {showAppInfo && (
        <>
          <Text style={styles.muted}>
            {identity.name} · {t("version")} {identity.version}
          </Text>
          <Text style={styles.muted}>
            Aplikaciju Agro BiM razvija{" "}
            <Text
              accessibilityRole="link"
              accessibilityHint="Otvara sajt u sistemskom pregledaču"
              style={{
                color: theme.color.primary,
                textDecorationLine: "underline",
              }}
              onPress={() => {
                void Linking.openURL("https://www.express-web.express").catch(
                  () => {
                    Alert.alert(
                      "Link nije moguće otvoriti",
                      "Pokušajte ponovo.",
                    );
                  },
                );
              }}
            >
              Express-Web
            </Text>
            , studio specijalizovan za razvoj savremenih softverskih rešenja.
          </Text>
        </>
      )}
    </Card>
  );
}
