export const nativeShopifyIds = {
  snapchat: '7224a3ae-d885-4dbb-97f5-49ab04fa992b',
  meta: '583645616123545',
  tiktok: 'D2VT0J3C77UEPCPINF90',
  ga4: 'G-G24SGLSPR9',
  google: 'AW-18553660855',
  googleTag: 'GT-PBN5JVJF',
  merchantCenter: 'MC-TPF7K69NGD',
};

export function shopifyPixelApp(apiClientId, configuration, runtimeContext = 'STRICT') {
  return { type: 'APP', apiClientId, runtimeContext, configuration: JSON.stringify(configuration) };
}

// Reduction of the public Nutrifactor bootstrap. Retains only the provider
// records and destination fields needed for the detector.
export const nativeShopifyApps = [
  shopifyPixelApp(1780363, { config: JSON.stringify({
    google_tag_ids: [nativeShopifyIds.ga4, nativeShopifyIds.google, nativeShopifyIds.googleTag],
    gtag_events: [
      { type: 'page_view', action_label: [nativeShopifyIds.ga4, nativeShopifyIds.google] },
      { type: 'add_to_cart', action_label: [nativeShopifyIds.google + '/fixture-not-exported', nativeShopifyIds.merchantCenter] },
    ],
  }) }, 'OPEN'),
  shopifyPixelApp(4383523, { pixelCode: nativeShopifyIds.tiktok }),
  shopifyPixelApp(2329312, { pixel_type: 'facebook_pixel', pixel_id: nativeShopifyIds.meta }, 'OPEN'),
  shopifyPixelApp(2556259, { pixelId: nativeShopifyIds.snapchat }),
];

export function shopifyPixelMarkup(records = nativeShopifyApps, { consent = true, quoted = false } = {}) {
  return `<!doctype html><title>Shopify pixel fixture</title>
<script ${consent ? 'type="text/plain" data-cookieconsent="marketing"' : ''}>
  (function() {
    var wpmLoader = function(config) { if (window.webPixelsManager) window.webPixelsManager.init(config); };
    /* web-pixels-manager */
    wpmLoader({${quoted ? '"webPixelsConfigList"' : 'webPixelsConfigList'}: ${JSON.stringify(records)}});
  })();
</script>`;
}
