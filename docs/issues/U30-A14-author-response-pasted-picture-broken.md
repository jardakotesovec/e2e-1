# Author's response to reviews: a pasted picture shows while writing, then is lost on submit

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Crash** script
- **Affects**
  - main: OJS
  - 3.5: none (no author response)
  - 3.4: none (code; no author response)
  - 3.3: none (code; no author response)
- **Introduced** `pkp/ui-library#49` for `pkp/pkp-lib#4890` · [0d4e01fc2](https://github.com/pkp/ui-library/commit/0d4e01fc29a5ccdfb1b9dba58be03e37ceb7c417) · 2019-10-31 · Nate Wright (NateWr); reached by the author's response since `pkp/ui-library#767` for `pkp/pkp-lib#12048` · [8d29739f](https://github.com/pkp/ui-library/commit/8d29739f60c4f2fd21417a8c68f74e42efed8cbf) · 2026-01-23 · Taslan A. Graham (taslangraham)
- **Upstream** none found (2026-12-14)
- **Tracked in** spec U30 [A14](https://github.com/pkp/e2e/blob/main/docs/specs/U30-author-response-to-reviews.md#a14)
- **Checked** 2026-12-14, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

An author writing the response to reviews pastes a screenshot into the
"Author Response" box, which has no picture button. The picture shows
in the box at once. Behind the scenes the page's script fails, with no
message on screen; "Submit Response" still works. The response is saved
with the picture pointing at a temporary copy held by the author's
browser.

From then on the picture is missing wherever the response is read.
"View Submitted Response" and the editor's "Author Response to Reviews"
show the text without it, and "Modify Author Response" shows a broken
picture. The author expects the editor to see the picture and is never
told it is lost. A screenshot an editor pastes into "Modify Author
Response" is lost the same way.

The fault is in the formatted text box that every screen shares
(ui-library): it takes a pasted picture even when nothing is set up to
store it. By the code, other boxes without a picture button, such as a
discussion message or an abstract, lose a pasted picture the same way;
those were not walked. The author's response itself is new on `main`
and in no release yet.

## Impact

- **Lost**: the pasted picture. The response's text and the authors
  ticked under "Authors" are saved and shown.
- **Who**: an author who pastes a screenshot into the response, or an
  editor who pastes one while modifying it, on any review round where
  the author is offered a response (after an editor's request, or a
  decision to accept or to request revisions).
- **Way round**: none in the box, and an author cannot edit a submitted
  response. Once someone notices, the author can send the picture as a
  file in a discussion.

Medium: the loss is silent, but the input is narrow (a screenshot
pasted into the response). It would be high if authors
commonly answered reviewers with figures, or if a walk of the other
boxes showed the same loss there.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for OJS `main`. Submission 1, "The
  Signalling Theory Dividends: A Review Of The Literature And Empirical
  Evidence", by `amwandenga` (Alan Mwandenga): it was accepted after
  review round 1, so the author's review stage shows the "Author
  Response" card with "Submit Response".
- A screenshot on the clipboard, the clipboard holding only the image
  (Print Screen, or the system's screenshot tool set to copy). A picture
  copied from a web page with "Copy image" also carries its web address,
  goes in as a link to that address, and does not show the fault.

Writing (the author):

1. Sign in as `amwandenga` (password `amwandengaamwandenga`).
2. Open submission 1 from My Submissions, and in its workflow open
   "Review" › "Round 1"
   (`/index.php/publicknowledge/en/dashboard/mySubmissions?workflowSubmissionId=1&workflowMenuKey=workflow_3_1`).
3. On the card "Author Response", press "Submit Response". The window
   "Submit Your Response to Reviewer Feedback" opens.
4. Type "u30ir1214a We thank the reviewers. The figure below shows the
   revised model." in the "Author Response" box (English).
5. Paste the screenshot at the end of the text (Ctrl+V or Cmd+V).
6. Under "Authors", tick "Alan Mwandenga".
7. Press "Submit Response".
8. Press "View Submitted Response" on the card.
9. Close the window, reload the page and press "View Submitted
   Response" again.

Reading (the editor):

10. Sign in as `dbarnes` (password `dbarnesdbarnes`).
11. Open submission 1's workflow at "Review" › "Round 1"
    (`/index.php/publicknowledge/en/dashboard/editorial?workflowSubmissionId=1&workflowMenuKey=workflow_3_1`).
12. In the table "Author Response", press "View Response" on Alan
    Mwandenga's row. The window "Author Response to Reviews" opens.

Modifying (the editor):

13. Press "Modify Response", then "Modify Author Response" in the dialog
    "Modify this author response?".
14. In the window "Modify Author Response", paste the screenshot at the
    end of the "Author Response" text.
15. Press "Save Changes".

**Expected:** the box takes no picture it cannot keep, so the paste in
steps 5 and 14 leaves the box as it was and the page's script does not
fail; what the author and the editor see in the box is what is saved
and read.

**Observed:** the picture shows in the box at once (step 5). The paste
sends a `POST` of the picture to the page's own address, answered 200
with the page's HTML, and the page's script fails, with nothing on
screen:

```
POST /index.php/publicknowledge/en/dashboard/mySubmissions?workflowSubmissionId=1&workflowMenuKey=workflow_3_1&currentViewId=active   200 text/html
console error: Invalid call to Attribute.set. Key  src :: Value  undefined :: Element …
uncaught error: Attribute value was not simple
```

"Submit Response" (`POST /api/v1/reviews/1/1/authorResponse`, 200)
saves the English text with the browser's temporary address in it:

```html
<p>u30ir1214a We thank the reviewers. The figure below shows the revised model.<img src="blob:http://127.0.0.1:8367/d1e670de-2d49-40c9-99ac-c890221823f9"></p>
```

"View Submitted Response" (step 8, and after the reload in step 9) and
"Author Response to Reviews" (step 12) show the text and "Alan
Mwandenga" with no picture and nothing where it was. "Modify Author
Response" (step 13) shows a broken picture after the text, and the
browser reports `net::ERR_FILE_NOT_FOUND` for it. The paste in step 14
goes as in step 5 (a `POST` to the page's own address, the same script
error). "Save Changes" (200) stores both pictures as `blob:` addresses,
and "Author Response to Reviews", still open under the window, again
shows neither.

## Cause

ui-library's `FieldRichTextarea.vue`, `compiledInit()`, configures
TinyMCE the same way for every box: `paste_data_images: true`, and an
`images_upload_handler` that posts each pasted or dropped picture to
the `uploadUrl` prop with `$.ajax`. That prop is optional ("Optionally
provide a URL where images and other files can be uploaded") and
defaults to `''`. The author's response box
(`useAuthorResponseForm.js`, which calls `addFieldRichTextArea()` with
`toolbar: 'bold italic underline bullist'` and `plugins: ['lists']`)
gives it none, so TinyMCE still takes a pasted picture and uploads it,
and jQuery posts it to the current page.

The page answers 200 with HTML, so `success(r)` resolves `r.url`,
which is undefined. TinyMCE's `EditorUpload.uploadImages()` treats the
upload as done: it removes the picture's data from its blob cache, then
fails to set `src` to undefined (the two script errors above). The
picture stays in the box under its `blob:` address, and TinyMCE's
`replaceBlobUris()`, which would write a picture it still holds as a
`data:` address, no longer has the data. The form posts the `blob:`
address and the server stores it.

The read-only views print the response through `v-strip-unsafe-html`,
whose DOMPurify drops a `blob:` source, so the picture is not shown at
all; TinyMCE in the edit window asks the browser for the dead address
and draws a broken picture.

The handler, and pasting turned on for every box, came with
`pkp/ui-library#49`, which restored picture uploads for boxes given an
address; nothing turns pasting off for a box given none.

Reach:

- The author's response window and "Modify Author Response" (walked).
- Every other Vue-built box: none in ui-library passes `uploadUrl`. A
  discussion or task message (`useDiscussionManagerForm.js`), the review
  comments and competing interests in the review forms
  (`useReviewContentFields.js`, `useReviewDetailsForm.js`), and "Summary
  of Changes" on a file revision and on a new version
  (`useFileMetadataForm.js`, `useWorkflowVersionForm.js`) (code).
- PHP-built forms: 16 form classes in pkp-lib and OJS build
  `FieldRichTextarea` fields without `uploadUrl`, among them the
  abstract (`TitleAbstractForm`), a contributor's biography
  (`ContributorForm`), "Comments for the Editor" in the submission
  wizard (`CommentsForTheEditors`) and the email to users
  (`PKPNotifyUsersForm`), in all three apps (code). The forms that pass
  `_uploadPublicFile`'s address (masthead, information, appearance,
  announcements) are not affected, nor are the legacy boxes, which the
  TinyMCE plugin always gives an address.
- A text already holding a `data:` picture, opened in a box without an
  address: on load TinyMCE converts it and uploads it the same way, so
  the picture would be lost at the next save (code; not walked).
- The published article: `PeerReviewLoader` serves the stored response
  in the open peer review record, so a theme that shows the author's
  response gets the dead address too (code).
- 3.5, 3.4 and 3.3 carry the same `paste_data_images: true` and upload
  handler (TinyMCE 7, 5 and 4 forms) and boxes without an address of
  their own, such as the abstract (code); none has the author's
  response.

## Proposed fix

Tie TinyMCE's picture handling to the upload address in
`FieldRichTextarea.vue`, the component every Vue box shares: without an
address the box neither takes a pasted or dropped picture nor uploads
one it holds
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/author-response-pasted-picture-broken/fix.diff)):

```diff
--- a/lib/ui-library/src/components/Form/fields/FieldRichTextarea.vue
+++ b/lib/ui-library/src/components/Form/fields/FieldRichTextarea.vue
@@ -208,6 +208,9 @@
 		 */
 		compiledInit() {
 			var self = this;
+			// Without an upload address a picture has nowhere to be kept, so the box
+			// takes none pasted or dropped, and sends none it holds for upload
+			const canUploadImages = !!this.uploadUrl;
 			var urlConverterCallback = function (url) {
 				// removes script_host from smarty variables
 				const smartyVariable = /\{\$(\w*)\}/.exec(url);
@@ -224,7 +227,8 @@
 				sandbox_iframes: false,
 				skin_url: pkp?.tinyMCE?.skinUrl,
 				content_css: $.pkp.app.tinyMceContentCSS,
-				paste_data_images: true,
+				paste_data_images: canUploadImages,
+				automatic_uploads: canUploadImages,
 				relative_urls: false,
 				remove_script_host: false,
 				convert_urls: true,
```

With `paste_data_images` off, TinyMCE inserts no pasted or dropped
picture file and strips `data:` pictures from pasted HTML; pictures with
a web address in pasted HTML stay, as today. With `automatic_uploads`
off, it never posts to the empty address. A box with an address keeps
today's behaviour, and a caller can still override both through `init`.
The refusal is silent: a pasted screenshot simply does not appear, as
in any box TinyMCE is told takes no pictures.

Tried on OJS `main`. With the fix, both pastes (steps 5 and 14) leave
the box as it was, send no request and raise no script error; the saved
response holds the typed text alone, and every view shows it as the
author saw it. A screenshot pasted into Settings › Website ›
"Appearance" › "Setup" › "Page Footer", a box with an upload address,
is uploaded to the site's public files and shown from there, with the
fix and without it.

**Alternatives**

- Give the author's response an upload address (`_uploadPublicFile`,
  as the masthead form does). Its pictures would be stored in the
  site's public files, while the response stays private until it is
  published. Whether responses should carry pictures at all is a
  product decision, and every other box without an address would stay
  broken.
- Fix only the handler (reject when the answer has no `url`). Each
  pasted picture would still send a request to the page and then vanish
  with a "Failed to upload image" notice.
- Turn off only `automatic_uploads`. The picture would be saved inside
  the text as `data:`, an embedded picture whose type and size the site
  never checks.

**What goes with it**

- A theme option's box that loads the picture plugin without an address
  (open `pkp/pkp-lib#6427` gives it one) loses pasting too; its picture
  window's own upload stays as broken as it is today.
- No API, hook or stored data changes. Responses already saved with
  `blob:` addresses cannot be repaired, since the picture never left the
  author's browser; an upgrade step could remove those `<img>` tags,
  which show only as a broken picture in the edit window.
- Backport: the two lines apply as written on 3.5, and 3.4 and 3.3 take
  the same two options, for their own boxes without an address.
- Guard: the e2e scenario planned for spec U30's A14 (a screenshot
  pasted into "Author Response" is kept or refused, never lost).
  ui-library's own tests cover composables only, so a unit test of the
  component would be its first.

Small: two options in one shared component; the guard is an e2e
scenario already planned.

## Evidence

- Kept walk:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/author-response-pasted-picture-broken/walk.js)
  with its
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/author-response-pasted-picture-broken/lib.js),
  on an install freshly loaded from PKP's default test dataset
  (pkp/datasets `27ee8da6`, 2026-12-13, `ojs/main/pgsql`; PostgreSQL,
  PHP 8.3):
  `npm run fleet-prep -- --feature <f> --dataset <n> --reset` then
  `PROBE_FEATURE=<f> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/author-response-pasted-picture-broken/walk.js`
  (3.5: `PKP_E2E_LINE=stable-3_5_0` in front of both). It takes Steps
  1–15 and records each. It puts a PNG on the browser's clipboard as
  `image/png` alone (no HTML, no text), as a screenshot does, and
  pastes it with Ctrl+V. The stored text is read from
  `review_round_author_response_settings` as evidence only.
- Tips: `main` OJS `a3434179fb`, pkp-lib `8b5643375d`, ui-library
  `964319d1`; `stable-3_5_0` OJS `de74352074`, pkp-lib `ce61febf00`,
  ui-library `da8eeb50`; `stable-3_4_0` OJS `792fe5d38b`, pkp-lib
  `c0bff44f51`, ui-library `ab1cff85`; `stable-3_3_0` OJS `8c435cf489`,
  pkp-lib `1b0700cb7f`, ui-library `b24e5beb`.
- `main`: walked on OJS, Steps 1–15, as Observed. OMP and OPS were not
  walked: a press's review stage has no working response window (a
  report of its own) and a preprint server has no review.
- 3.5: walked; submission 1's "Review" › "Round 1" for `amwandenga`
  shows no "Author Response" card, and 3.5's ui-library has no
  `ReviewRoundResponseManager`. Its `FieldRichTextarea.vue` has the same
  `paste_data_images: true` (line 215) and handler (from line 231), and
  its `TitleAbstractForm` and `ContributorForm` pass no `uploadUrl`
  (code, not walked).
- 3.4 and 3.3 (code): ui-library `origin/stable-3_4_0` and
  `origin/stable-3_3_0` `FieldRichTextarea.vue` have
  `paste_data_images: true` and an `images_upload_handler` with
  TinyMCE's older `(blobInfo, success, failure)` callbacks, posting
  to `self.uploadUrl` and calling `success(r.url)`; no file in either
  branch's ui-library or pkp-lib names an author response. Their PHP forms without `uploadUrl` were
  listed with `git grep "new FieldRichTextarea"` on each branch (13 on
  3.4, 11 on 3.3).
- Code read for the Cause: TinyMCE 7.9.3 (`tinymce.js` in the OJS
  checkout): `pasteImageData()`, `registerDataImageFilter()`, the drop
  handler, `EditorUpload.uploadImages()`, `replaceImageUriInView()`,
  `replaceBlobUris()`, the `SetContent` automatic upload; ui-library
  `stripUnsafeHtml.js` (DOMPurify defaults), `FormDisplayItemBasic.vue`,
  `FieldRichTextareaDisplay.vue`; `PeerReviewLoader::getAuthorResponses()`.
  The instance count: `uploadUrl` appears nowhere in ui-library's
  `src/` outside `FieldRichTextarea.vue`; in pkp-lib and OJS, 16 PHP
  form files build a `FieldRichTextarea` and never set `uploadUrl`.
- Introduced: `git blame` on `FieldRichTextarea.vue` lines 150–153 and
  227 gives 0d4e01fc2 (`pkp/ui-library#49`, per the GitHub API's
  `commits/<sha>/pulls`); the handler was rewritten as a Promise in
  e77417b99 (`pkp/pkp-lib#11001`) with the same `resolve(r.url)`.
  `pkp/ui-library#1023` (964319d1, 2026-12-09, ui-library `main`'s tip
  on the walk) added the read-only views and the editor's "Modify Author
  Response" window, so steps 8–9 and 12–15 take their present shape
  only since then; before it the views were the same editable box.
- Upstream: pkp/pkp-lib, pkp/ojs and pkp/ui-library searched by the
  symptom's words and by `uploadUrl`, `FieldRichTextarea`,
  `images_upload_handler` and `paste_data_images`; `pkp/pkp-lib#6427`
  is a neighbouring gap, not this fault.
- Not driven: the published article's peer review display, a dropped
  picture, the other address-less boxes, a stored `data:` picture opened
  in an address-less box, and a paste from a real desktop clipboard in
  Firefox or Safari (the walk used headless Chromium's clipboard).
- Fix trial: `fix.diff` applied to the OJS `main` checkout (ui-library
  rebuilt), Steps 1–15 and the "Page Footer" control walked, the fix
  taken out, and the control walked again. The control's paste went to
  `POST /api/v1/_uploadPublicFile` (200, `mceclip0.png` under the
  manager's public images) both times. Not tried on OMP or OPS, whose
  ui-library carries the same file.
