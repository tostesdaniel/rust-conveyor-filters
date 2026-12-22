export const GA_ID = "G-BGERZ3ES1R";
export const ANALYTICS_OPT_OUT_KEY = "disable-rybbit";

// EEA, UK and Switzerland.
export const CONSENT_REGIONS = [
  ..."AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK".split(
    " ",
  ),
  "GB",
  "CH",
];

const DENIED_ADS = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
};

/**
 * Inline script that has to run before Google Analytics, Rybbit and NitroPay.
 */
export const PRIVACY_BOOTSTRAP = `(function(w,d){
w.dataLayer=w.dataLayer||[];
function gtag(){w.dataLayer.push(arguments)}
gtag("consent","default",${JSON.stringify({ ...DENIED_ADS, analytics_storage: "denied", region: CONSENT_REGIONS })});
if(w.navigator.globalPrivacyControl){
gtag("consent","default",${JSON.stringify(DENIED_ADS)});
d.cookie="CCPAOPTOUT=1; path=/; max-age=31536000; samesite=lax";
}
try{
if(w.localStorage.getItem("${ANALYTICS_OPT_OUT_KEY}")!==null)w["ga-disable-${GA_ID}"]=true;
// Rybbit gives each browser a random ID unless this key is already set. Only feature flags use it.
else w.localStorage.setItem("rybbit-visitor-id","none");
}catch(e){}
})(window,document)`;
