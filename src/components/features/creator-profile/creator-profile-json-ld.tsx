import type { CreatorProfile } from "@/services/users";

import { siteConfig } from "@/config/site";
import { JsonLd } from "@/components/shared/json-ld";

type CreatorProfileJsonLdProps = {
  user: CreatorProfile;
};

export function CreatorProfileJsonLd({ user }: CreatorProfileJsonLdProps) {
  const canonical = `${siteConfig.url}/users/${user.username}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: canonical,
    mainEntity: {
      "@type": "Person",
      name: user.displayName ?? user.username,
      url: canonical,
      image: user.imageUrl ?? undefined,
      identifier: `@${user.username}`,
    },
  };

  return <JsonLd data={jsonLd} />;
}
