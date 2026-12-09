import assert from "node:assert/strict";
import { parseAdIdsFromUrl, parseManualIds, shortPostId } from "../extension/src/lib/adIds.js";
import { convertCarousel, PLACEMENTS } from "../extension/src/features/carousel.js";
import { buildEnhancementChange } from "../extension/src/features/enhancements.js";
import { filterTrackingSpecs } from "../extension/src/features/duplicate.js";
import { csvCell, toCsv, PREVIEW_COLUMNS } from "../extension/src/lib/csv.js";
import { SYNC_DEFAULTS } from "../extension/src/config.js";

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.log(`FAIL ${name}\n     ${error.message}`);
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------------------
// Ad selection
// ---------------------------------------------------------------------------

test("reads comma-separated selected_ad_ids", () => {
  const parsed = parseAdIdsFromUrl("https://www.facebook.com/adsmanager/manage/ads?act=123&selected_ad_ids=111,222,333");
  assert.deepEqual(parsed.adIds, ["111", "222", "333"]);
  assert.equal(parsed.isHash, false);
});

test("reads $selected_ad_ids", () => {
  const url = "https://www.facebook.com/adsmanager/manage/ads?act=1&%24selected_ad_ids=444%2C555";
  assert.deepEqual(parseAdIdsFromUrl(url).adIds, ["444", "555"]);
});

test("detects a hashed selection", () => {
  const url = "https://www.facebook.com/adsmanager/manage/ads?selected_ad_ids=03c736e9f3b0e44aa4cf42017816cce1";
  const parsed = parseAdIdsFromUrl(url);
  assert.equal(parsed.isHash, true);
  assert.deepEqual(parsed.adIds, []);
});

test("dedupes and trims manual ids", () => {
  assert.deepEqual(parseManualIds("111222, 333444\n333444;555666  not-an-id 4"), [
    "111222",
    "333444",
    "555666",
  ]);
});

test("no selection yields an empty list", () => {
  assert.deepEqual(parseAdIdsFromUrl("https://www.facebook.com/adsmanager/manage/ads").adIds, []);
});

test("post ids drop the page prefix", () => {
  assert.equal(shortPostId("117464686790068_1538833348267056"), "1538833348267056");
  assert.equal(shortPostId("1538833348267056"), "1538833348267056");
  assert.equal(shortPostId(""), "");
});

// ---------------------------------------------------------------------------
// Carousel conversion
// ---------------------------------------------------------------------------

function carouselCreative(cardCount = 6, { sameTitles = false } = {}) {
  const cards = Array.from({ length: cardCount }, (_, index) => ({
    image_hash: `hash${index + 1}`,
    link: `https://example.com/${index + 1}`,
    name: sameTitles ? "One title" : `Title ${index + 1}`,
    description: `Description ${index + 1}`,
    call_to_action: { type: "SHOP_NOW" },
  }));
  return {
    id: "creative_1",
    account_id: "999",
    url_tags: "utm_source=meta",
    object_story_spec: {
      page_id: "page_1",
      instagram_actor_id: "ig_1",
      link_data: {
        link: "https://example.com",
        message: "Primary text",
        caption: "example.com",
        call_to_action: { type: "SHOP_NOW" },
        child_attachments: cards,
        multi_share_end_card: true,
        multi_share_optimized: false,
      },
    },
  };
}

test("builds one carousel per selected placement", () => {
  const creative = carouselCreative(6);
  const selected = PLACEMENTS.map((placement) => placement.id);
  const payload = convertCarousel(creative, selected);
  const feed = payload.asset_feed_spec;

  assert.equal(feed.carousels.length, selected.length);
  assert.equal(feed.asset_customization_rules.length, selected.length);
  assert.equal(feed.images.length, 6);
  assert.equal(feed.ad_formats[0], "CAROUSEL");
  assert.equal(feed.optimization_type, "PLACEMENT");

  const [feedCarousel, storyCarousel] = feed.carousels;
  assert.deepEqual(
    feedCarousel.child_attachments.map((card) => card.image_label.name),
    ["image1", "image2", "image3"],
  );
  assert.deepEqual(
    storyCarousel.child_attachments.map((card) => card.image_label.name),
    ["image4", "image5", "image6"],
  );
  assert.equal(feedCarousel.adlabels[0].name, "carousel_default");
  assert.equal(storyCarousel.adlabels[0].name, "carousel_instagram_story");
});

test("default rule has no platform, story rule targets Instagram story", () => {
  const feed = convertCarousel(carouselCreative(6), ["default", "instagram_story"]).asset_feed_spec;
  const [defaultRule, storyRule] = feed.asset_customization_rules;
  assert.equal(defaultRule.customization_spec.publisher_platforms, undefined);
  assert.deepEqual(storyRule.customization_spec.publisher_platforms, ["instagram"]);
  assert.deepEqual(storyRule.customization_spec.instagram_positions, ["story"]);
});

test("identical titles collapse to one title asset", () => {
  const feed = convertCarousel(carouselCreative(4, { sameTitles: true }), ["default"]).asset_feed_spec;
  assert.equal(feed.titles.length, 1);
  assert.equal(feed.titles[0].adlabels[0].name, "title1");
  assert.equal(feed.carousels[0].child_attachments[0].title_label.name, "title1");
});

test("rejects unsupported card counts", () => {
  assert.throws(() => convertCarousel(carouselCreative(5), ["default"]), /only 4, 6, 8 or 10/);
});

test("rejects an empty placement selection", () => {
  assert.throws(() => convertCarousel(carouselCreative(6), []), /at least one placement/);
});

test("video carousels use video labels", () => {
  const creative = carouselCreative(4);
  for (const [index, card] of creative.object_story_spec.link_data.child_attachments.entries()) {
    card.video_id = String(12345 + index);
    delete card.image_hash;
    card.picture = "https://cdn.example.com/thumb.jpg";
  }
  const feed = convertCarousel(creative, ["default"]).asset_feed_spec;
  assert.equal(feed.videos.length, 2);
  assert.equal(feed.images, undefined);
  assert.equal(feed.carousels[0].child_attachments[0].video_label.name, "video1");
});

test("validates every carousel card before preparing a placement", () => {
  const creative = carouselCreative(4);
  const cards = creative.object_story_spec.link_data.child_attachments;
  cards[3].video_id = '987654';
  assert.throws(() => convertCarousel(creative, ['default']), /mixes images and videos/);
  cards[3].video_id = 'invalid';
  assert.throws(() => convertCarousel(creative, ['default']), /Card 4 has an invalid video ID/);
  delete cards[3].video_id;
  delete cards[3].image_hash;
  assert.throws(() => convertCarousel(creative, ['default']), /Card 4 has no valid image hash or video ID/);
});

// ---------------------------------------------------------------------------
// Creative payload
// ---------------------------------------------------------------------------

function sourceCreative() {
  return {
    id: "creative_2",
    account_id: "999",
    product_set_id: "ps_1",
    object_story_spec: {
      page_id: "page_1",
      video_data: { image_hash: "img_1", image_url: "https://scontent.xx.fbcdn.net/auto.jpg" },
      link_data: { multi_share_end_card: true, multi_share_optimized: true },
    },
    asset_feed_spec: {
      videos: [{ video_id: "v1", thumbnail_url: "https://scontent.xx.fbcdn.net/thumb.jpg" }],
      call_ads_configuration: { phone_number: "123" },
    },
    degrees_of_freedom_spec: {
      creative_features_spec: {
        product_browsing: { enroll_status: "OPT_IN" },
        something_else: { enroll_status: "OPT_IN" },
      },
    },
    destination_spec: {
      website: { optimization: { status: "OPT_IN" } },
      native_commerce_experience: { product_browsing: { enroll_status: "OPT_IN" } },
    },
  };
}

const OFF = {
  pdOptimizeWebsiteDestination: false,
  pdProductBrowsing: false,
  pdBrowserAddons: false,
};

test("enhancement payload changes explicit supported opt-ins and preserves authored configuration", () => {
  const source = sourceCreative();
  source.object_story_spec = { page_id: '9001', link_data: { link: 'https://example.invalid', multi_share_optimized: true } };
  source.degrees_of_freedom_spec.creative_features_spec.text_optimizations = { enroll_status: 'OPT_IN', customizations: { keep: 1 } };
  const snapshot = structuredClone(source);
  const change = buildEnhancementChange(source, OFF);
  assert.deepEqual(source, snapshot);
  assert.deepEqual(change.changes.map(({ label }) => label), ['text_optimizations']);
  assert.deepEqual(change.payload.degrees_of_freedom_spec.creative_features_spec.text_optimizations,
    { enroll_status: 'OPT_OUT', customizations: { keep: 1 } });
  assert.deepEqual(change.payload.asset_feed_spec, source.asset_feed_spec);
  assert.deepEqual(change.payload.object_story_spec, source.object_story_spec);
  assert.deepEqual(change.payload.destination_spec, source.destination_spec);
  assert.ok(change.unchanged.includes('something_else'));
  assert.ok(change.unchanged.includes('Browser add-ons'));
  assert.equal(change.payload.account_id, undefined);
  assert.equal(change.payload.id, undefined);
});

test("destination opt-outs respect preferences and preserve sibling values", () => {
  const source = sourceCreative();
  source.object_story_spec = { page_id: '9001' };
  source.destination_spec.website.optimization.extra = 9;
  const { payload } = buildEnhancementChange(source, { pdOptimizeWebsiteDestination: true, pdProductBrowsing: true });
  assert.equal(payload.destination_spec.website.optimization.status, 'OPT_OUT');
  assert.equal(payload.destination_spec.website.optimization.extra, 9);
  assert.equal(payload.destination_spec.native_commerce_experience.product_browsing.enroll_status, 'OPT_OUT');
  assert.deepEqual(payload.asset_feed_spec, source.asset_feed_spec);
});

test("post reuse is exact and asset feeds use a new authored story", () => {
  const source = {
    id: '1', account_id: '2', effective_object_story_id: '9001_45',
    object_story_spec: { page_id: '9001' },
    degrees_of_freedom_spec: { creative_features_spec: { text_optimizations: { enroll_status: 'OPT_IN' } } },
    url_tags: 'source=kept', contextual_multi_ads: { enroll_status: 'OPT_IN' },
  };
  const options = { preserveSocialProof: true };
  const { payload, expected } = buildEnhancementChange(source, options);
  assert.equal(payload.object_story_id, '9001_45');
  assert.equal(payload.object_story_spec, undefined);
  assert.deepEqual(expected.object_story_spec, source.object_story_spec);
  assert.deepEqual(payload.contextual_multi_ads, source.contextual_multi_ads);
  const feed = { videos: [{ video_id: '123' }] };
  const replacement = buildEnhancementChange({ ...source, asset_feed_spec: feed }, options);
  assert.equal(replacement.newPost, true);
  assert.equal(replacement.payload.object_story_id, undefined);
  assert.deepEqual(replacement.payload.object_story_spec, source.object_story_spec);
  assert.deepEqual(replacement.payload.asset_feed_spec, feed);
  assert.throws(() => buildEnhancementChange({ ...source, future_configuration: {} }, options), /cannot safely reproduce/);
});

test("personalised destination switches default to on", () => {
  assert.equal(SYNC_DEFAULTS.pdOptimizeWebsiteDestination, true);
  assert.equal(SYNC_DEFAULTS.pdProductBrowsing, true);
  assert.equal(SYNC_DEFAULTS.pdBrowserAddons, true);
  assert.equal(SYNC_DEFAULTS.preserveSocialProof, true);
});

test("only conversion tracking specs survive duplication", () => {
  const specs = [
    { "action.type": ["offsite_conversion"], "fb_pixel": ["1"] },
    { "action.type": ["link_click"] },
    { "action.type": ["offline_conversion", "post_engagement"] },
  ];
  const kept = filterTrackingSpecs(specs);
  assert.equal(kept.length, 2);
  assert.deepEqual(kept[1]["action.type"], ["offline_conversion"]);
});

test("csv escapes commas and quotes", () => {
  const csv = toCsv(
    [{ adId: "1", name: 'Ad, "quoted"', adset: { name: "AS" }, campaign: { name: "C" } }],
    PREVIEW_COLUMNS,
  );
  const [header, row] = csv.split("\r\n");
  assert.match(header, /^Ad ID,Ad name/);
  assert.match(row, /"Ad, ""quoted"""/);
});

test("CSV protects text prefixes and retains numeric, Unicode and multiline values", () => {
  for (const input of ['=Fixture', '+Fixture', '-Fixture', '@Fixture', ' \t=Fixture',
    '\u0001\u200b\ufeff=Fixture', '\u2060\ufe0f＠Fixture', ' \u200b\tFixture']) {
    assert.ok(csvCell(input).includes("'" + input), JSON.stringify(input));
  }
  assert.equal(csvCell(-42.5), '-42.5');
  assert.equal(csvCell('00123'), '00123');
  assert.equal(csvCell('نیا'), 'نیا');
  assert.equal(csvCell('Line 1\n"Line 2"'), '"Line 1\n""Line 2"""');
});

console.log(`\n${passed} checks passed${process.exitCode ? " — with failures" : ""}`);
