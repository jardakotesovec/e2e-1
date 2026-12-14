# Under the Eidos theme, a reader pressing an issue's full-issue "PDF" gets a download instead of the PDF viewer

- **Severity** low
- **Effort** small
- **Kind** defect
- **Crash** server
- **Affects**
  - main: OJS
  - 3.5: none (no Eidos theme)
  - 3.4: none (code; no Eidos theme)
  - 3.3: none (code; no Eidos theme)
- **Introduced** `pkp/ojs#5784` for `pkp/pkp-lib#13242` · [7e31b4ebe5](https://github.com/pkp/ojs/commit/7e31b4ebe52e90f37e6f1eef1cb4c6d9a1dc5295) · 2026-12-01 · Nate Wright (NateWr)
- **Upstream** none found (2026-12-14)
- **Tracked in** spec U76 [A22](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a22)
- **Checked** 2026-12-14, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

On a journal that uses the Eidos theme, a reader who presses the "PDF"
button of a full-issue galley on the issue's page gets the file as a
download. Under the Default Theme the same press opens the PDF viewer.

The app fails on the server: drawing the Eidos viewer page throws an
error. The app logs the error and sends the PDF file instead of the
page. The reader gets the whole issue and can open it on their own
computer, but cannot read it in the browser.

Eidos is new on `main` and in no release yet; a journal uses it only
after choosing it under "Theme". Articles' PDF galleys open in the
viewer under Eidos as usual.

## Impact

- **Lost.** No data. Nothing tells the reader or the journal that the
  viewer failed; each press writes the error and its stack trace to the
  server's log.
- **Who.** Every visitor, signed in or not, on a journal that publishes
  full issues as PDF galleys; every such galley, every time.
- **Way round.** For the journal, only going back to the Default Theme,
  which brings the viewer back.

Low: nothing but the in-browser view is lost. It would be medium if the
press gave no file at all.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main` (`publicknowledge`, "Journal of
  Public Knowledge"). Its current issue, "Vol. 1 No. 2 (2014)", has no
  full-issue galley; "PDF.JS PDF Viewer" is on.
- Any PDF file to upload as the full issue.

Steps:

1. Sign in as `rvaca` (Journal manager).
2. Settings › Website › "Plugins": under "Theme Plugins" tick "Eidos".
3. Settings › Website › "Appearance" › "Theme": choose "Eidos" in
   "Theme" and press "Save".
4. Issues › "Back Issues": the arrow of "Vol. 1 No. 2 (2014)" › "Edit" ›
   "Issue Galleys" › "Create Issue Galley": "Label" `PDF`, upload the
   PDF, "Save".
5. Sign out.
6. On the journal's home page press "Current" in the menu. The page of
   "Vol. 1 No. 2 (2014)" shows a "PDF" button under the heading.
7. Press "PDF".

**Expected:** the PDF viewer page opens at
`/index.php/publicknowledge/en/issue/view/1/1`, as it does under the
Default Theme: a bar with the arrow back to the issue, "Vol. 1 No. 2
(2014)" and "Download", and the PDF in the viewer below it.

**Observed:** the browser downloads the file and stays on the issue's
page. The press answers a redirect to the download address:

```
GET /index.php/publicknowledge/en/issue/view/1/1        302  Location: …/issue/download/1/1
GET /index.php/publicknowledge/en/issue/download/1/1    200  Content-Disposition: attachment; filename="….pdf"
```

The server's log (PHP 8.3):

```
PHP Warning: Undefined variable $publication in …/cache/t_compile/….php on line 3
Plugin APP\plugins\generic\pdfJsViewer\PdfJsViewerPlugin failed to handle the hook IssueHandler::view::galley
Error: Call to a member function getLocalizedFullTitle() on null in …/cache/t_compile/….php:3
Next Illuminate\View\ViewException: Call to a member function getLocalizedFullTitle() on null (View: …/plugins/themes/eidos/templates/plugins/generic/pdfJsViewer/templates/display.blade)
```

Control: with "Default Theme" chosen again in step 3, the same press
opens "View of Vol. 1 No. 2 (2014)", the viewer page with "Return to
Issue Details", "Vol. 1 No. 2 (2014)" and "Download".

## Cause

Eidos replaces the PDF.js viewer's page with its own template,
`plugins/themes/eidos/templates/plugins/generic/pdfJsViewer/templates/display.blade`.
Its line 3 passes `$publication->getLocalizedFullTitle()` as the
layout's `submissionTitle`, which `components/layout/galley.blade`
shows as the bar's heading and as the back link's screen-reader text.
(The page's `<title>` comes from line 2, `$galleyTitle`.)

The plugin draws that template from two callbacks, and only one of them
has a publication:

- `PdfJsViewerPlugin::submissionCallback()`, an article's galley, runs
  inside `ArticleHandler::view()`, which has already assigned
  `publication`. The callback assigns `galleyPublication`, `submission`
  and `issue` (the article's issue).
- `PdfJsViewerPlugin::issueCallback()`, a full-issue galley hooked on
  `IssueHandler::view::galley`, assigns `issue`, `title`,
  `galleyTitle`, `parentUrl`, `pdfUrl` and `isLatestPublication`
  (always true). It assigns no `publication`, `galleyPublication` or
  `submission`.

So for a full issue, line 3 calls a method on null and the template
throws. Because both callbacks assign `$issue`, its presence cannot tell
the two kinds of galley apart; only the publication variables can.

Line 11 fails the same way. It reads
`$galleyPublication->getData('datePublished')` to build the "outdated
version" notice. The notice's condition on line 8 is the wrong way
round: the notice is built when `$isLatestPublication` is true (a
separate fault, the spec's
[A23](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a23)).
Since the issue callback always sets `$isLatestPublication` to true, a
full-issue galley reaches line 11 too. Fixing line 3 alone would still
fail there.

`Hook::run()` catches an exception thrown in a plugin's hook callback,
logs it and carries on as if the plugin had not handled the hook. So
`IssueHandler::view()` takes its fallback, the redirect to
`issue/download`.

The same mistake was made in the Default Theme's template and fixed in
2020 (`pkp/pkp-lib#5762`, "Error when viewing a PDF issue galley").

Reach:

- Articles' PDF galleys under Eidos: not affected, since `publication`
  and `galleyPublication` are assigned there (walked).
- Eidos's other galley template, for `htmlArticleGalley`, reads
  `$publication` too, but that plugin hooks only
  `ArticleHandler::view::galley` (code).
- A full-issue XML galley under "eLife Lens Article Viewer" also
  downloads, through a different fault in that plugin
  ([its report](https://github.com/pkp/e2e/blob/main/docs/issues/U13-OJS15-issue-xml-galley-downloads-not-lens.md)).
  Eidos does not replace the Lens template.

## Proposed fix

In Eidos's `pdfJsViewer/templates/display.blade`, tell a full-issue
galley from an article's by the publication the plugin assigns, head the
bar with the issue's name, and build no notice for a full issue
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/full-issue-pdf-downloads-under-eidos/fix.diff)):

```diff
+@php
+    /**
+     * The plugin's issue callback (a full-issue galley) assigns no
+     * submission or publication: the bar names the issue instead.
+     */
+    $isIssueGalley = !isset($galleyPublication);
+@endphp
+
 <x-layout.galley
     title="{{ $galleyTitle }}"
-    submissionTitle="{{ $publication->getLocalizedFullTitle() }}"
+    submissionTitle="{{ $isIssueGalley ? $issue->getIssueIdentification() : $publication->getLocalizedFullTitle() }}"
     class="page-galley page-galley-pdf"
     backUrl="{{ $parentUrl }}"
     downloadUrl="{{ $pdfUrl }}"
     notice="{!!
-        !$isLatestPublication
+        $isIssueGalley || !$isLatestPublication
         ? ''
```

The fix adds a `@php` block that sets `$isIssueGalley` when no
`$galleyPublication` is assigned, and changes two lines to use it: the
bar's heading becomes `$issue->getIssueIdentification()` for a full
issue, and no notice is built for one. The test is on
`$galleyPublication`, not `$issue`, because the article callback
assigns `$issue` too; a test on `$issue` would break every article's
page. `getIssueIdentification()` is what the plugin's own `$title`
holds for an issue, and what the issue page's "PDF" link names in its
`aria-label` ("PDF of Vol. 1 No. 2 (2014)").

An article's page is unchanged, its wrong notice included, so this fix
and the notice's can go in separate pull requests.

It was tried on `main`. With the fix in, step 7 opens the Eidos viewer
page "PDF of Vol. 1 No. 2 (2014)": "Back to Vol. 1 No. 2 (2014)", the
heading "Vol. 1 No. 2 (2014)", "Download" and the viewer, with no
notice and no error in the log. The viewer page of submission 17's PDF
galley under Eidos reads the same with the fix in and out: title, bar
and notice.

**Alternatives:**

- Assign `publication` (or a null `galleyPublication`) in
  `PdfJsViewerPlugin::issueCallback()`: an issue has no publication, and
  any other theme overriding the template would still have to cope.
- Use the plugin's `$title` for both: on an article it is the
  publication's HTML title without the subtitle, so the article's bar
  would change.

**What goes with it:**

- When the notice's condition is turned round, the `$isIssueGalley ||`
  guard stays harmless.
- No stored data, API or hook changes.
- A test: under Eidos, a full-issue PDF galley opens the viewer page and
  logs no error.

Small: a guard and two changed lines in one theme template, and a test.

## Evidence

- Script:
  [`walk.js`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/full-issue-pdf-downloads-under-eidos/walk.js)
  (the steps and the Default Theme control; with `neighbour` as its
  argument, the viewer page of submission 17's PDF galley under Eidos),
  helpers in `lib.js` beside it:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs shared/playwright/checks/issues/full-issue-pdf-downloads-under-eidos/walk.js [neighbour]`.
- Tips: OJS `main`
  [a3434179fb](https://github.com/pkp/ojs/commit/a3434179fbceb0d16c8ff947f8e15d23f4f16fbd)
  (lib/pkp 8b5643375d, pdfJsViewer 77cb63b); `stable-3_5_0`
  [de74352074](https://github.com/pkp/ojs/commit/de7435207456b8d4ef51ca1268f8d0cbc7e2d001)
  (lib/pkp ce61febf00); `stable-3_4_0`
  [792fe5d38b](https://github.com/pkp/ojs/commit/792fe5d38b112ddef71db1a96198601834eb5082);
  `stable-3_3_0`
  [8c435cf489](https://github.com/pkp/ojs/commit/8c435cf48938fccb9bd6b69cee24c5efb2f7962a).
  Dataset pkp/datasets 27ee8da6 (2026-12-13), PostgreSQL; nothing here
  depends on the database.
- Code reads: `plugins/themes/` holds only `default` on `stable-3_5_0`,
  `stable-3_4_0` and `stable-3_3_0`; on `main`, the files the Cause
  names, plus `IssueHandler::view()` and `ArticleHandler::view()`.
- Unrelated to this fault and left out: every Eidos viewer page, an
  article's as well, logs "PHP Warning: Undefined variable $description"
  and "… $head" from `components/layout/galley.blade`, with the fix in
  and out.
- Upstream (2026-12-14): `pkp/pkp-lib#13242` (open) is the Eidos feature
  issue; `pkp/ojs#6092` (open) a rebase of `pkp/ojs#5784` made before its
  merge; `pkp/pkp-lib#5762` (closed, 2020) the same mistake in the
  Default Theme's template, fixed by `pkp/pdfJsViewer#53`. None is this
  fault.
