# Decision record: retire experimental unpublished ad-set tools

**Decision.** Remove native draft duplication, capture source posts, attach to the current ad, and attach to selected ads. The supported creative duplication action remains available for intentionally creating paused API ads.

| Evidence level | Finding |
| --- | --- |
| Public API | The Ad Set `copies` edge supports `deep_copy` for child ads within documented limits. The documented copy status options are active, paused, or inherited. Ad creation supports active and paused. The documented request options offer no native unpublished Ads Manager draft mode. |
| Creative identity | Graph can reference a creative ID and expose Facebook `object_story_id` / `effective_object_story_id` and Instagram media identifiers. Those fields describe post or media identity. An unpublished Page post used by a creative is a different object from an unpublished Ads Manager ad or ad-set draft. The copy request does not provide a verified guarantee for both networks’ post identity across every child and placement. |
| Authorization | Marketing API writes depend on the app’s access level, token scope such as `ads_management`, and the acting identity’s account permissions. Public endpoint documentation does not establish what the token available to this extension can perform. No scope probe or mutation was attempted with a live token. |
| Native interaction | Prior tests exercised synthetic dialogs, child mapping, stop, and worker recovery. They did not independently establish Meta’s live accessibility contract, native unpublished save semantics, or end-to-end social proof preservation. |
| Production evidence | No authenticated production account was used for this decision. No ad, ad set, draft, or creative was created, changed, or deleted during the investigation. |

The four actions and their dedicated listeners, message routes, state, and fixtures have been removed. The column tool retains its scoped control checks. Remaining creative API writes retain their exclusive lease. Only the legacy draft feature preference and retired session values are removed locally.

[Ad Set copy reference](https://developers.facebook.com/docs/graph-api/reference/ad-campaign/) · [Ad copy and creation reference](https://developers.facebook.com/docs/marketing-api/reference/ad-group/) · [Ad Creative reference](https://developers.facebook.com/docs/marketing-api/reference/adcreative/) · [Meta Business SDK Ad Set implementation](https://github.com/meta/facebook-python-business-sdk/blob/main/facebook_business/adobjects/adset.py)
