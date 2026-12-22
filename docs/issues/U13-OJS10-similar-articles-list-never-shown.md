# With "Recommend Similar Articles" on, article pages never show "Similar Articles"

- **Severity** medium
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS
  - 3.5: none
  - 3.4: none (code)
  - 3.3: none (code)
- **Introduced** `pkp/pkp-lib#12196` for `pkp/pkp-lib#11557` · [32317b87cf](https://github.com/pkp/pkp-lib/commit/32317b87cffa2d4b17d8550c7b1ecb71aa94ee03) · 2026-01-13 · Antti-Jussi Nygård (ajnyga); and `pkp/ojs#5308` for `pkp/pkp-lib#12245` · [da7c68874e](https://github.com/pkp/ojs/commit/da7c68874ee68d46f4ed7a672ff390cc49aec35a) · 2026-02-17 · Alec Smecher (asmecher). Each change alone empties the list; the fix is in OJS only
- **Upstream** pkp/pkp-lib#13793 (open), covering the filter and its other caller, the COUNTER "Article Report 1", not the keywords; none found for the keywords (2026-12-08)
- **Tracked in** spec U13 [OJS10](https://github.com/pkp/e2e/blob/main/docs/specs/U13-article-landing-page-and-reading.md#ojs10) · [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `pkp/pkp-lib#13793`
- **Checked** 2026-12-08, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5, parts on claude-mythos-5-2

Update 2026-12-08: the fix now also takes in the COUNTER "Article
Report 1" call of the same filter, which `pkp/pkp-lib#13793` names, and
the Cause shows the filter's fault apart from the keywords'.

## Summary

With the "Recommend Similar Articles" plugin on (it is off on a new
journal), no article page shows "Similar Articles", even when another published
article in the journal carries exactly the same keywords. The page opens
normally, with no list and no message.

Readers lose the list that leads from an article to related ones in the
journal, and the journal has nothing to set that brings it back. It
happens on every article, whether it sits in a published issue or was
published without one.

## Impact

- **Lost.** The list of related articles under each article, and its
  link to "an advanced similarity search". Nobody is told.
- **Who.** Every visitor, signed in or not, on the article page, in a
  journal with the plugin on.
- **Way round.** None on screen. The plugin has no settings; a reader
  can only type the article's keywords into Search.

Medium: an optional list under the article is missing on every page it
should show on, silently, while the article itself is complete. It
would be high if the plugin were on by default.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`: journal `publicknowledge`,
  whose issue "Vol. 1 No. 2 (2014)" is published.
- Article 1 is published in that issue. Its page shows the title "The
  Signalling Theory Dividends: A Review Of The Literature And Empirical
  Evidence" ("Signalling Theory Dividends" in the submission lists). Its
  published version carries the keywords "Professional Development" and
  "Social Transformation" (its unpublished newer version carries the
  same). No other published article has keywords, so steps 2 to 4
  publish a second article with the same two.

Steps:

1. Sign in as `rvaca` (Journal manager). Settings › Website ›
   "Plugins": tick "Recommend Similar Articles". Sign out.
2. Sign in as `dbarnes`. Open submission 5, "Genetic transformation of
   forest trees" (Production).
3. Publication › "Metadata": under "Keywords" type "Professional
   Development" and press Enter, then "Social Transformation" and Enter;
   "Save".
4. "Schedule For Publication": Publication Stage "Version of Record",
   Revision Significance "Major Revision", "Assign To Current/Back
   Issue", Issue "Vol. 1 No. 2 (2014)", "Confirm", then "Publish". Sign
   out. [3.5: Publication › "Issue" › "Assign to Issue", pick "Vol. 1
   No. 2 (2014)", "Save"; then "Schedule For Publication" and
   "Publish".]
5. Signed out, open article 1's page
   (`/index.php/publicknowledge/article/view/1`).
6. Open article 5's page (`/index.php/publicknowledge/article/view/5`).

**Expected.** Under article 1, "Similar Articles" lists "Diaga Diouf,
Genetic transformation of forest trees, Journal of Public Knowledge:
Vol. 1 No. 2 (2014)", followed by "You may also start an advanced
similarity search for this article.". Under article 5, the same heading
lists "Alan Mwandenga, Amina Mansour, Nicolas Riouf, The Signalling
Theory Dividends: A Review Of The Literature And Empirical Evidence,
Journal of Public Knowledge: Vol. 1 No. 2 (2014)".

**Observed.** Both pages answer 200 and show the article in full, with
no "Similar Articles" anywhere on the page.

The same steps on 3.5 show both lists, as expected. Article 17, which
has no keywords, shows no list on main or on 3.5.

## Cause

`RecommendBySimilarityPlugin::buildTemplate()`
(`plugins/generic/recommendBySimilarity/RecommendBySimilarityPlugin.php`)
joins the article's keywords from `getSimilarityTerms()` into a search
phrase and asks the submission collector for the journal's published
articles that match it. Two later changes broke the two halves: the
keywords, read in `getSimilarityTerms()`, and the filter, in
`buildTemplate()`.

The keywords. `getSimilarityTerms()` reads them with
`Repo::controlledVocab()->getBySymbolic()` (line 81), and
`buildTemplate()` passes the result to `implode(' ', …)` (line 106).
Since pkp-lib
[32317b87cf](https://github.com/pkp/pkp-lib/commit/32317b87cffa2d4b17d8550c7b1ecb71aa94ee03)
("Use single format for keywords in publication object"),
`getBySymbolic()` returns each entry as entry data
(`['name' => …]` with its identifier and source) by default
(`$asEntryData = Repository::AS_ENTRY_DATA`), where it returned the
names before. That change moved its pkp-lib callers to the new shape,
but not this OJS plugin. So the phrase is "Array Array", and the
collector looks for articles containing the word "array".

Nothing reaches the server log: PHP's "Array to string conversion"
warning is dropped, because the hook runs while the article template
is rendered, and `PKPTemplateManager` sets Smarty's `error_reporting` to
`E_ALL & ~E_NOTICE & ~E_WARNING` (line 188).

The filter. The collector is limited with `filterByLatestPublished(true)`
(line 122). [da7c68874e](https://github.com/pkp/ojs/commit/da7c68874ee68d46f4ed7a672ff390cc49aec35a)
("Review and fix use of PKPSubmission::STATUS_...") put it in place of
`filterByStatus([Submission::STATUS_PUBLISHED])`. That OJS filter
(`APP\submission\Collector::getQueryBuilder()`) serves the home page's
latest publications. It keeps only a submission whose current
publication is published and has no issue or an issue not yet published
(`whereNull('publication_cp.issue_id')->orWhere('pi.published', false)`).
So an article in a published issue is never a candidate. The change
meant to read the publication's status instead of the submission's.
The collector's filter for that is `filterByCurrentPublicationStatus()`.

The two faults show apart on screen once a third article, submission
6, gets the same two keywords and is published with "Don't Assign To An
Issue" (the wider check of the Proposed fix). With no fix, article 6
passes the filter and is still not listed under article 1, because of
the keywords alone.

With the keywords line fixed alone, article 6 is the only article
listed anywhere. Articles 1 and 5, both in the published issue, each
list article 6 and not each other, and article 6's own page shows no
list.

Reach:

- Article pages with the plugin on: every article with keywords
  (on screen: articles 1 and 5, and an article outside any issue).
- The same swap in da7c68874e reached two other callers (code):
  - The COUNTER "Article Report 1", when it is asked for particular
    issues. `CounterReportAR1::getReportItems()`
    (`plugins/reports/counter/classes/reports/CounterReportAR1.php` line
    102) takes those issues' articles from the collector through the
    same filter, gets none, and returns an empty report with its
    no-data error set. No screen asks for that today: the year links of
    Statistics › Reports › "COUNTER Reports"
    (`CounterReportPlugin::display()`) pass dates only. Nothing in OJS
    itself passes `issueIds`, so only a plugin's or other outside
    code's call meets it. On
    the dataset, that query returns no article for the published "Vol.
    1 No. 2 (2014)", which holds articles 1 and 17 (query run,
    Evidence). The fix covers a call with `issueIds` alone: one with
    `submissionIds` too fails with or without it, since line 98's
    `isset(…) ?? []` hands line 108's `array_intersect()` a boolean
    (93f5ba4e59, 2021; code).
  - OJS's sitemap, which listed no article of a published issue. It
    was fixed on `main` by
    [af99b1d4c1](https://github.com/pkp/ojs/commit/af99b1d4c15199f9d4000892457cd5988a4b530c)
    (`pkp/pkp-lib#13789`), with the call this fix uses.
- The filter's two remaining callers use it as meant, for the home
  page's latest publications: `pages/index/IndexHandler.php` line 92 and
  `classes/view/HomepageBlocksRegistry.php` line 52 (code).
- No other caller of `getBySymbolic()` on `main` turns the result into
  text (code). `PKPMetadataForm` and the Native XML export read the
  entry data, as the change intended. OMP and OPS do not ship this
  plugin.
- Partial keyword matches stay unlisted after the fix. Since pkp-lib
  4155f5be39 (`pkp/pkp-lib#13106` for `pkp/pkp-lib#13080`,
  2026-07-30), the collector's search needs every
  word of the phrase to match. Before, any one word was enough
  (`pkp/pkp-lib#8710`, which moved this plugin onto the collector),
  and on 3.5 it still is (code). On screen, article 15, with only
  "Social Transformation", was not listed under article 1. This is
  tracked as the open question U13 [OJS13](https://github.com/pkp/e2e/blob/main/docs/specs/U13-article-landing-page-and-reading.md#ojs13); it has no report
  and no issue of its own, here or on pkp's trackers, and no fix for it
  is written.
- Keywords in more than one language: line 89
  (`$searchTerms += $localeSearchTerms;`) joins the languages' lists
  with the array union, so a second language's keywords are dropped
  wherever the first has one at the same position (en "A", "B" with
  fr_CA "X", "Y", "Z" gives "A B Z"). It dates from 975ef869b0
  (2025-07-30), so it is older than this regression, and it shows again
  once the fix is in. Not walked: every keyword in the walks is English
  only (code).
- `getSimilarityTerms()` line 75 still checks the submission's status
  (`Submission::STATUS_PUBLISHED`) before it reads the keywords. It
  gates only the article being read, and for an article published the
  ordinary way the two statuses agree, so the fix leaves it. An article
  published while its submission stays in review (the "publish
  manuscript under review" flow of `pkp/pkp-lib#12245`) has a page,
  since `ArticleHandler` checks the publication's status, but would get
  no list (code, not driven).
- Stored data: none.

## Proposed fix

With this fix, an article lists only the articles that hold every word
of all its keywords: in practice, articles with the same keywords, as
articles 1 and 5 in the Steps. An article with four or five keywords
shows a list only when another published article holds every word of
them. An empty list there is the every-word search (Cause, "Partial
keyword matches"), not a failed fix. It is tracked as the open question
U13 [OJS13](https://github.com/pkp/e2e/blob/main/docs/specs/U13-article-landing-page-and-reading.md#ojs13),
which has no report and no issue yet.

Ask `getBySymbolic()` for the names, as it still offers, and filter on
the current publication's status in both callers, the plugin and the
COUNTER report. OJS's sitemap does so since af99b1d4c1 (line 70), and
the pkp-lib side of `pkp/pkp-lib#12245` does in `PKPDoiController` and
`PKPStatsPublicationController`
([`fix.diff`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/recommend-similar-list-never-shown/fix.diff)):

```diff
--- a/plugins/generic/recommendBySimilarity/RecommendBySimilarityPlugin.php
+++ b/plugins/generic/recommendBySimilarity/RecommendBySimilarityPlugin.php
@@ -25,6 +25,7 @@
 use PKP\facades\Locale;
 use PKP\plugins\GenericPlugin;
 use PKP\plugins\Hook;
+use PKP\publication\PKPPublication;
 
 class RecommendBySimilarityPlugin extends GenericPlugin
 {
@@ -82,7 +83,8 @@
                 ControlledVocab::CONTROLLED_VOCAB_SUBMISSION_KEYWORD,
                 Application::ASSOC_TYPE_PUBLICATION,
                 $submission->getCurrentPublication()->getId(),
-                [Locale::getLocale(), $submission->getData('locale'), Locale::getPrimaryLocale()]
+                [Locale::getLocale(), $submission->getData('locale'), Locale::getPrimaryLocale()],
+                asEntryData: false
             )
         );
         foreach ($allSearchTerms as $localeSearchTerms) {
@@ -119,7 +121,7 @@
             ->getCollector()
             ->excludeIds([$submissionId])
             ->filterByContextIds([$context->getId()])
-            ->filterByLatestPublished(true)
+            ->filterByCurrentPublicationStatus([PKPPublication::STATUS_PUBLISHED])
             ->searchPhrase($searchPhrase, static::MAX_SEARCH_KEYWORDS);
 
         $offset = ($rangeInfo->getPage() - 1) * $rangeInfo->getCount();
--- a/plugins/reports/counter/classes/reports/CounterReportAR1.php
+++ b/plugins/reports/counter/classes/reports/CounterReportAR1.php
@@ -26,6 +26,7 @@
 use PKP\db\DAORegistry;
 use PKP\db\DBResultRange;
 use PKP\plugins\PluginRegistry;
+use PKP\publication\PKPPublication;
 
 class CounterReportAR1 extends CounterReport
 {
@@ -99,7 +100,7 @@
             $issueIdsSubmissionIds = Repo::submission()
                 ->getCollector()
                 ->filterByContextIds([Application::get()->getRequest()->getContext()->getId()])
-                ->filterByLatestPublished(true)
+                ->filterByCurrentPublicationStatus([PKPPublication::STATUS_PUBLISHED])
                 ->filterByIssueIds($validFilters['issueIds'])
                 ->getIds()
                 ->toArray();
```

Tried on `main`: with the fix, the Steps show the Expected lists on both
pages. A wider check ran with the fix in and out. It added the same two
keywords to submission 6, published with "Don't Assign To An Issue",
and to submission 9, scheduled into the unpublished "Vol. 2 No. 1
(2015)". It gave submission 15 "Social Transformation" alone and
published it in "Vol. 1 No. 2 (2014)". Submission 2, in review, already
holds both keywords. With the fix,
article 1 lists articles 6 (without an issue link) and 5, and never 9
or 2; article 17 still lists nothing. Without it, no page shows a list,
article 6's included.

The COUNTER line was checked through its query, run on the wider
check's data. With the fix's filter it returns articles 1,
5, 15 and 17 for "Vol. 1 No. 2 (2014)", as the filter da7c68874e
replaced does, and none for "Vol. 2 No. 1 (2015)", where article 9 is
only scheduled. With today's filter it returns none for either issue.

**Alternatives**

- Go back to `filterByStatus([Submission::STATUS_PUBLISHED])`. It works,
  but it reads the submission's status, which `pkp/pkp-lib#12245`
  replaces with the publication's.
- Take the names from the publication's `keywords`, as 3.5's
  `ArticleSearch::getSimilarityTerms()` does with `pluck('name')`. It
  also works, but it reads every language, where the plugin asks for
  the reader's, the submission's and the journal's primary one (and
  joins them as line 89 does, Cause).

**What goes with it**

- `pkp/pkp-lib#13793` also asks for a docblock or a clearer name for
  `filterByLatestPublished()`. Its docblock already says it keeps
  issueless and continuous publications; a rename is the team's call,
  and the fix leaves it.
- Left out: partial keyword matches (U13 OJS13). Listing them again
  would need an "any word" option on the collector's `searchPhrase()`
  in pkp-lib for this plugin; not written, not tried.
- Left out: line 89's join of the languages' keywords and
  `CounterReportAR1` line 98 (Cause), both older than this regression.
- Left out: line 75's status check (Cause). Moving it to
  `$submission->getCurrentPublication()->getData('status')` would cover
  the "publish manuscript under review" articles; not tried.
  `pkp/pkp-lib#13793` asks for this line to be reviewed too.
- Test: an e2e scenario in U13, an article page with the plugin on and
  published articles that share its keywords, one in an issue and one
  outside any issue, beside a scheduled one that must stay out. For
  the COUNTER call, a unit test of
  `CounterReportAR1::getReportItems()` with an `issueIds` filter alone.

A proposal. Small: three lines in two OJS files, following one pattern.

## Evidence

- Kept script, which takes the Steps through the screens on an install
  freshly loaded from PKP's default test dataset (pkp/datasets 4442b7e2,
  2026-12-08, the `main` and `stable-3_5_0` PostgreSQL dumps, no upgrade
  needed):
  [`shared/playwright/checks/issues/recommend-similar-list-never-shown/walk.js`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/recommend-similar-list-never-shown/walk.js),
  with its helpers in `lib.js` beside it, run with
  `PROBE_FEATURE=issues-lv1208e PROBE_AGENT=lv1208e node bin/probe.js ojs shared/playwright/checks/issues/recommend-similar-list-never-shown/walk.js`.
  `walk.js neighbour` runs after it, on the data it left: it adds the
  wider check of the Proposed fix and reads the pages of articles 1, 5,
  6, 15 and 17.
- The fix: `node bin/try-fix.js apply shared/playwright/checks/issues/recommend-similar-list-never-shown/fix.diff ojs`,
  then `walk.js` and `walk.js neighbour`; after the revert,
  `walk.js neighbour read` on the same data showed no list on any page.
- The filter apart from the keywords (Cause):
  [`control-keywords-only.diff`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/recommend-similar-list-never-shown/control-keywords-only.diff),
  the fix's keywords hunk alone, applied the same way, then
  `walk.js neighbour read` on the same data: articles 1, 5 and 15 each
  listed article 6 alone, and article 6 listed nothing.
- The COUNTER line:
  [`ar1-issue-filter.php`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/recommend-similar-list-never-shown/ar1-issue-filter.php),
  run from the OJS root with the install's config
  (`PKP_CONFIG_FILE=$PWD/config.test.ds4.inc.php php <the file>`). For
  each issue it prints the publications the issue holds and the
  submission IDs the collector returns with the chain of line 102 as
  written, as before da7c68874e and as the fix writes it. It was run on
  the fresh dataset and on the wider check's data. With the fix
  applied the file passes `php -l`.
- Tips: OJS `main` 67511606bb (2026-12-08) with pkp-lib fdc4d352a9;
  OJS `stable-3_5_0` de74352074 (2026-12-08) with pkp-lib ce61febf00;
  `stable-3_4_0` 792fe5d38b (2026-12-04); `stable-3_3_0` 51f4b53f37
  (2026-12-04). The walks ran on PostgreSQL.
- 3.5 (walked, and read): the same script on the `stable-3_5_0`
  install, with the publish step taken through 3.5's "Issue" page; both
  pages showed the list. There the plugin takes the keywords from
  `ArticleSearch::getSimilarityTerms()`, which plucks each entry's
  `name`, and filters with `filterByStatus([Submission::STATUS_PUBLISHED])`
  (line 81), as its `CounterReportAR1` does (line 102); 3.5's collector
  has no `filterByLatestPublished()`.
  Its collector ORs the words and orders by the number matched.
  3.5 carries the pkp-lib change to `getBySymbolic()` (51e256b560), but
  this plugin does not call it there.
- 3.4 and 3.3 (code): `upstream/stable-3_4_0`
  `plugins/generic/recommendBySimilarity/RecommendBySimilarityPlugin.php`
  takes the keywords from `ArticleSearch::getSimilarityTerms()`
  (`SubmissionKeywordDAO::getKeywords()`, names) and filters by
  `Submission::STATUS_PUBLISHED`, as its `CounterReportAR1.php` does
  (line 103); `upstream/stable-3_3_0`
  `RecommendBySimilarityPlugin.inc.php` builds its own query with
  `filterByStatus(STATUS_PUBLISHED)` over the search index, and its
  `CounterReportAR1.inc.php` passes the issue filter to the metrics
  query without the collector.
- Introduced: `git blame` on the plugin's lines 81 and 122, and on
  `CounterReportAR1.php` line 102, which also gives da7c68874e. Line 81
  dates from 975ef869b0 (2025-07-30), when
  `getBySymbolic()` still returned names by default (pkp-lib 90918476a2,
  `$asEntryData = !Repository::AS_ENTRY_DATA`). `git log -S` on the
  default gives pkp-lib 32317b87cf. `commits/<sha>/pulls` gives
  `pkp/pkp-lib#12196` (merged 2026-01-15) and `pkp/ojs#5308` (merged
  2026-02-19). Partial matches: `git log -L` on the collector's
  search block gives pkp-lib 4155f5be39 (`pkp/pkp-lib#13106` for
  `pkp/pkp-lib#13080`) over
  1d49d30e97 (`pkp/pkp-lib#8710`, "use a "OR" based search instead to
  bring more results").
- Upstream search (2026-12-08), issues and pull requests, open and
  closed, in pkp/pkp-lib, pkp/ojs and pkp/ui-library, for terms such
  as "similar articles", "Recommend Similar Articles", "recommendBySimilarity", "getSimilarityTerms",
  "getBySymbolic", "asEntryData", "CounterReportAR1" and
  "filterByLatestPublished". `pkp/pkp-lib#13793` is the filter's fault;
  no pull request names it. `pkp/pkp-lib#13789` (closed) and its
  `pkp/ojs#6077` are the sitemap's fix. Nearest otherwise:
  `pkp/pkp-lib#9897` (open, caching the list), `pkp/pkp-lib#13557`
  (open, the list's search run several times a page),
  `pkp/pkp-lib#12141` (open, pagination of the two recommendation
  plugins), `pkp/pkp-lib#8633` (closed 2023, articles sharing one
  keyword missing, before the collector was used) and
  `pkp/pkp-lib#13080` (closed, the editorial search's relevance, the
  change behind the partial matches); none is the keywords' fault.
- Not driven: OMP and OPS (no such plugin); MySQL (the fault does not
  depend on the database); the COUNTER report class itself, called
  with an issue filter; an article with keywords in two languages
  (line 89); the line 75 check; partial matches on 3.5, read in the
  code only.
