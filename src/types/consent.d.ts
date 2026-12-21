interface TcfEventData {
  eventStatus?: "tcloaded" | "cmpuishown" | "useractioncomplete";
  purpose?: { consents?: Record<number, boolean> };
}

interface TcfApi {
  (
    command: "addEventListener",
    version: 2,
    callback: (data: TcfEventData, success: boolean) => void,
  ): void;
  (
    command: "hasCustomConsent",
    version: 2,
    callback: (granted: boolean) => void,
    consentId: string,
  ): void;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    __tcfapi?: TcfApi;
    __uspapi?: (command: "addLink", version: 1) => void;
    __cmp?: (command: "showModal") => void;
  }

  interface Navigator {
    globalPrivacyControl?: boolean;
  }
}

export {};
