---
name: author-response-to-reviews
status: verified
---

# Author response to reviews {OJS}

> Conventions (markers, badges, footnotes): [Reading a spec](GLOSSARY.md#reading-a-spec).

## Purpose

Once the reviews of a round are in, an editor can ask the author for a
formal written response to them, in one place, before deciding. The editor
sends the request as an email from a dedicated page; the author answers
through a window on their own view of the review stage, saying which of the
submission's contributors the response speaks for; editors read the
response on the same stage, mark it as complete once read, and may
modify or remove it. One response exists per review round. This spec
covers the editor's "Author Response" table, the "Request Author
Response" page and its email, the author's "Author Response" card, the
response window and the view a submitted response is read in, on OJS.
The round the response belongs to is
[→ review stage & rounds](U26-review-stage-and-rounds.md#rounds); the
reviews it answers are completed in *Reviewer's review* and read by the
editor in
[→ reviewer assignment & management](U27-reviewer-assignment-and-management.md#read-review).

A press installs the same code but shows none of it on the workflow
screen: neither the editor's "Author Response" table nor the author's
"Author Response" card appears on the External Review or Internal Review
stage, whatever the round's state. The "Request Author Response" page
still opens by its address (Rule 14) and sends its email, and the Request
Revisions decision email still carries a "Submit Author Response" button;
both land the author on a workflow screen with nothing to respond in
⚠ [OMP1](#omp1). A preprint server has no review stage, so no round exists
to respond to: a preprint's Production stage shows no "Author Response"
table, and the request page's address shows the access-denied page, reading
"A workflow stage was not specified." for the Preprint Server Manager and a
Moderator and "The current role does not have access to this operation."
for the Author. <sup>a</sup>

## Actors & permissions

**Terms used below.** An **assigned author** is an Author listed on the
review stage's Participants panel: the submitting author always, a
co-author only once an editor assigned them there (*Stage participants*).
A **contributor** is a name on the submission's Contributors list, with or
without an account. The **editorial roles** of this spec are Journal
Manager, Editor, Site Administrator, and Section Editor and Guest Editor
assigned to the review stage; the Funding Coordinator, the one
assistant-level role that reaches the review stage
([→ stage access](U24-workflow-screen-and-stage-access.md#stage-access)),
is named where it differs. Who opens the review stage at all is the review
stage spec's row "Open the review stage". <sup>a</sup>

| Action | Who may, and when |
|--------|--------------------|
| **See the "Author Response" table** (editorial view of the review stage) | • Editorial roles; Funding Coordinator when assigned: on every round, always (Rule 1) <sup>c</sup> |
| **Request a response** ("Request Response" → the "Request Author Response" page) | • Editorial roles: while the round is ready, was not asked and holds no response (Rule 3); while an assigned author's account is disabled, pressing it shows a blank page instead (Rule 4b) [A15](#a15)<br>• Funding Coordinator: never; the table has no "Request Response" button for them <sup>e</sup> <sup>v</sup> |
| **See the "Author Response" card** (author view) | • Assigned author: while the round is in one of the three states of Rule 6 <sup>h</sup> |
| **Submit a response** | • Assigned author: once per round, while the card offers "Submit Response" (Rules 6, 8); any assigned author may, naming the contributors it speaks for <sup>j</sup> |
| **Read a submitted response** | • Assigned author, the submitter or another: "View Submitted Response" on the card, read-only (Rule 9)<br>• Editorial roles; Funding Coordinator: "View Response" on the row of the author who submitted it, or that row's "…" › "View" (Rule 10), also once that author is no longer an assigned author <sup>k</sup> <sup>x</sup> |
| **Modify a submitted response** | • Editorial roles: "Modify Response" in the view, then "Save Changes" (Rule 10a)<br>• Author: never; the view says so (Rule 9)<br>• Funding Coordinator: never; their view has no "Modify Response" (Rule 10) <sup>k</sup> <sup>v</sup> |
| **Delete a submitted response** | • Editorial roles: row action "Delete" (Rule 11)<br>• Funding Coordinator: never; their "…" holds "View" alone <sup>l</sup> <sup>v</sup> |
| **Mark a response as complete, or revert that** ("Mark as Complete" in the view; "Revert Decision" in the row's "…") | • Editorial roles (Rule 15)<br>• Funding Coordinator: never; neither control is there for them<br>• Everyone else, the assigned author included: no screen offers it, and the review API refuses it <sup>t</sup> <sup>v</sup> |
| **Read one response by its id** (the review API) | • Journal Manager, Editor, Site Administrator, a Section or Guest Editor assigned to the review stage, and the assigned authors, who get fewer of its details (Rule 15a)<br>• Everyone else, a reviewer and an unassigned Section Editor included: refused <sup>t</sup> |
| **Open the request page by its address** | • Editorial roles who may open the submission: the page opens for any of its rounds (Rule 14)<br>• Everyone else (an unassigned Section Editor or Guest Editor, Funding Coordinator, Author, Reviewer, Reader): the access-denied page (Rule 14) <sup>o</sup> |

## Fields & validation

The request page is an email editor; the response window, and the
editors' "Modify Author Response" window (Rule 10a), is a two-field form.
Once a response exists, everyone reads it in a view that shows the same
two fields as plain text (Rules 9, 10).

| Field (UI label) | Required? | Rules |
|------------------|-----------|-------|
| "To" (request page) | fixed | The assigned authors, one chip per person; there is no box to add anyone (Rule 13) <sup>f</sup> |
| "Add CC/BCC" → "CC", "BCC" (request page) | no | Pressing "Add CC/BCC" replaces the button with two empty boxes, "CC" and "BCC"; email addresses typed there, comma-separated, go on the email <sup>f</sup> |
| "Subject" (request page) | yes | Prefilled "Request For Author Response To Reviewer Feedback" from the template; emptied, "Submit Request" is refused with "This field is required." under it (Rule 4a) <sup>f</sup> <sup>f-a5</sup> |
| "Message" (request page) | yes | Rich text (bold, italic, superscript, subscript, link) prefilled from the "Request Author Review Response" template (Rule 4), with the "Submit Author Response" button and the reviewers' comments (Rule 5) already in it; emptied, "Submit Request" is refused the same way <sup>f</sup> <sup>f-a5</sup> |
| "Attach Files" (request page) | no | A toolbar button opening the "Attach Files" window with four sources: "Upload File", "Submission Files" (the author's files from the submission stage), "Review Files" (files uploaded by this round's reviewers) and "Library Files" <sup>f</sup> |
| "Author Response" (response window) | yes | Rich text (bold, italic, underline, bullet list), one box per form language, so one on the seeded journal; the submit button stays greyed while the box is empty. The toolbar has no picture button, yet a picture pasted into the box shows there. It is not kept with the response: "View Submitted Response" and the editor's "Author Response to Reviews" show the text without it, and "Modify Author Response" shows a broken picture ⚠ [A14](#a14) <sup>b</sup> |
| "Authors" (response window) | yes, at least one | One checkbox per contributor of the submission, described as "Author contributors who this response is being submitted on behalf of."; an assigned co-author who is not on the Contributors list has no box; none is ticked when the window opens, and the submit button stays greyed while none is ticked <sup>b</sup> <sup>w</sup> |

## Rules & state

<a id="panels"></a>
1. **Where the feature lives.** In the editorial view of the review stage,
   each round shows a table headed "Author Response", described "Invite the
   author to respond to reviewer feedback before moving forward", after the
   Reviewers panel and before the discussions. It has one row per assigned
   author whose account is enabled (Rule 4b), and, once a response
   exists, one more at the end for the author who submitted it when they
   are not among them (Rule 10); columns "Author" and
   "Response Status", and, for the editorial roles, the header button
   "Request Response". Once a response exists, two more columns follow:
   "Actions", holding the link "View Response" on the row of the author
   who submitted it, and a fourth without a visible heading, holding each
   row's "More Actions" button (Rule 10). In the author view
   the same stage shows a card headed "Author Response" below the
   "Revisions Uploaded" panel and above the discussions, only in the
   states of Rule 6; in any other state the author sees no card. <sup>c</sup>

<a id="status"></a>
2. **"Response Status"** reads, for the editorial roles, one of five
   things; each {date} in them is a day, written like 2026-12-07:

   | Cell | When |
   |------|------|
   | "Awaiting reviews or editor confirmation" | The round is not ready (Rule 3), and no request was sent |
   | "Ready to invite author" (shown with every word capitalised, "Ready To Invite Author") over "Editor can now request the author's response." | The round is ready, no request was sent, and it holds no response |
   | "Response Requested" over "Request sent on {date}. Waiting for the author to respond." | A request was sent (Rule 4) and no response exists yet; {date} is the day of the send |
   | "Response submitted on {date}" | A response exists that is not marked as complete; {date} is the day the author submitted it |
   | "Response completed by {name}" | An editor marked the response as complete (Rule 15); {name} is that editor |

   Once an editor has saved a change to the response (Rule 10a), the
   cell also carries the badge "Last modified by {name}" under its text,
   {name} being the editor who saved last. Every author row shows the same
   cell: the status is the round's, not the person's. What a Funding
   Coordinator's cell reads once the response is complete is open
   ⚠ [A17](#a17). <sup>d</sup>

<a id="ready"></a>
3. **When "Request Response" is enabled.** The round is **ready** when it
   has at least one reviewer whose request was not declined or cancelled
   ⚠ [A8](#a8), and every such reviewer has submitted their review and
   the editor has confirmed it ("Complete" or "Reviewer Thanked" in the
   Reviewers panel: Read Review › "Mark as Complete", confirmed in the
   dialog "Mark this review as complete?"); a round with no reviewer is
   not ready, and neither is one whose reviews are all in while one still
   reads "Review Submitted" or "Review Viewed". With "Minimum Confirmed
   Reviews Required" above 0 (Settings › Workflow › Review › "Setup";
   *Review setup & review forms*), the round is also ready as soon as that
   many reviews are confirmed (reading "Complete" or "Reviewer Thanked"),
   whatever the other reviewers have done. "Request Response" is
   greyed until the round is ready, and again once a request was sent or
   a response exists, and while no assigned author's account is enabled
   (Rule 4b). Back on the round after "Submit Request" (Rule 4), the cell
   reads "Response Requested" (Rule 2) and the button is greyed, and
   every other editor of the submission sees the same. <sup>e</sup>

<a id="request-page"></a>
4. **The "Request Author Response" page.** "Request Response" leaves the
   workflow screen for a full page headed "Request Author Response" (the
   browser tab shows the journal's name), with the line "You’re about to
   email the author to request a response to the completed reviews. Use
   the template below or customize your message as needed" and the
   breadcrumb Dashboard › "{family name}, {submission title}" › Request
   Author Response, {family name} being the first contributor's; with
   more than one contributor the middle item reads "{family name} et al.,
   {submission title}". Under the heading "Modify email shared with the
   user" (shown in capitals) sit "Templates to get you started!" with its "Find
   Template" box, the language switch ("Switch to French" on the seeded
   journal) and the email editor of Fields, prefilled from the "Request
   Author Review Response" template. "Cancel" returns to the workflow
   screen with the round open, nothing sent. "Submit Request" sends the
   email (Side effects) and shows the dialog "Request for review response
   sent" / "The author of the submission, {submission title}, have been
   notified and asked to submit their response to the reviewers' comments."
   with one link, "View Submission Summary", which returns to the workflow
   screen on the round. The dialog has no close button; Escape closes it
   and lands on the same screen. <sup>f</sup>

4a. **Refusals at "Submit Request".** The page keeps what was typed.
   An emptied "Subject" or "Message" is refused with "This field is
   required." under that field, and no dialog (retired [A5](#a5)). Every
   other refusal is a dialog headed "Error" with one button, "OK":

   - a round that is not ready (Rule 3): "This review round has review
     assignments that need to be completed and confirmed by an editor
     before a response can be requested from the Author.";
   - a round that already holds a response, whether or not every review is
     in: "Unable to complete the intended action on resource.";
   - a round already asked whose request still stands (no response yet,
     no "Delete" since; Rule 11): the same "Unable to complete the
     intended action on resource.", and no email goes out;
   - the only assigned author's account disabled while the page stood
     open (Rule 4c): "An email must have a "To", "Cc", or "Bcc" header.",
     because the app failed on the send. No email goes to anyone, and the
     round is not marked as asked, so the author sees no card (Rule 6)
     ⚠ [A16](#a16).

   The button is greyed in the first three states (Rule 3), so they are
   met through a typed address (Rule 14), and the third also on a request
   page that was opened before another editor's request went out.
   <sup>f</sup> <sup>u</sup>

<a id="disabled-author"></a>
4b. **An assigned author's account disabled.** While an assigned
   author's account is disabled (Settings › Users & Roles › "Disable
   User"), the "Author Response" table has no row for that
   author, as the Participants panel has none
   ([→ disabled participants](U35-stage-participants.md#disabled)). With
   the only assigned author disabled, the table reads "No authors are
   assigned to this submission. A response cannot be requested." in place
   of rows, and "Request Response" is greyed. With one of several
   disabled, "Request Response" still follows Rule 3, but pressing it
   shows a blank white page with no title and no text in place of the
   request page: the app failed. Typing the page's address (Rule 14)
   does the same, whether the disabled author is one of several or the
   only one. This holds for every editorial role ⚠ [A15](#a15). Enabling
   the account again brings back the row and the request page.
   <sup>u</sup> <sup>v</sup>

<a id="disabled-while-open"></a>
4c. **An author disabled while the page is open.** An assigned author
   whose account is disabled after the request page opened stays in its
   "To" and in its greeting. "Submit Request" sends the email,
   greeting unchanged, to the assigned authors whose accounts are still
   enabled; the disabled author receives nothing, and the copy to the other
   contributors (Side effects) says it was sent to the enabled authors
   alone. With no enabled assigned author left, the send fails
   (Rule 4a). <sup>u</sup>

<a id="email"></a>
5. **What the email says.** Subject "Request For Author Response To
   Reviewer Feedback". The body opens "Hello {author name}," naming every
   assigned author, comma-separated, in no fixed order; says "All peer
   reviews for your
   submission titled "{submission title}" have now been completed." and
   invites a response, shows the button "Submit Author Response" (Rule 7)
   and then, under a line, "The following comments were received from
   reviewers." followed by one block per review of the round the editor
   has confirmed (Rule 3):

   - the heading: "Reviewer 1:", "Reviewer 2:" … for anonymous reviews,
     numbered in the order the message lists them, which does not follow
     the Reviewers panel and can differ from one opening of the page to
     the next; or the reviewer's name alone for a review conducted openly;
   - "Recommendation: {the reviewer's recommendation}";
   - the text the reviewer wrote "For author and editor"; for a review on
     a review form, instead, each question marked "Included in message to
     author" as a line of its own with its answer as the paragraph under
     it, the other questions absent.

   A second line and "Kind regards," over the sender's name close the
   body. Reviews still outstanding or not yet confirmed and declined or
   cancelled requests contribute nothing [A8](#a8), and under a minimum (Rule 3) the opening sentence
   still says every review is in ⚠ [A6](#a6). A reviewer's uploaded files
   are not attached by themselves; the editor picks them under "Attach
   Files". The editor may rewrite any of this before sending. <sup>g</sup>

<a id="card"></a>
6. **The author's card.** The "Author Response" card appears on a round
   when any of three things holds: a request was sent for it (Rule 4); its
   status reads "Revisions have been requested."; or the submission was
   accepted from it with "Accept Submission", in which case the round's
   status box names the stage the submission is in now, for the author
   and the editor alike: "The submission is currently in the Copyediting
   stage." right after the acceptance, "… in the Production stage." once
   it has moved on
   ([→ round status](U26-review-stage-and-rounds.md#round-status)). Until
   a response exists it reads "Respond to Reviews" with the button "Submit
   Response"; afterwards "A response was submitted by {name}" with "View
   Submitted Response". The Request Revisions decision email carries the
   same "Submit Author Response" button as the request email, so an author
   asked for revisions can respond without a separate request; that
   email's subject is "Your submission has been reviewed and we encourage
   you to submit revisions" <sup>f-omp1</sup>. Once shown, the card stays
   on a requested round until an editor's "Delete" › "Delete response" on the round
   forgets the request (Rule 11); the card returns with the next request.
   The card a Request Revisions decision brings is not
   remembered: once the author uploads a revision, the round's status reads
   "Revisions have been submitted and a decision is needed." and the card
   is gone until an editor sends a request ⚠ [A7](#a7). <sup>h</sup>

<a id="link"></a>
7. **The email's button.** "Submit Author Response" opens My Submissions
   with the submission's workflow open on the review stage, that round
   selected, and the response window (Rule 8) already open once the screen
   has loaded; a signed-out author passes through Login first and lands on
   the same screen with the window open. Closing the window leaves the
   screen on the round, and a reload does not reopen the window
   ([→ deep links](U24-workflow-screen-and-stage-access.md#deep-link)).
   <sup>i</sup>

<a id="author-window"></a>
8. **Writing the response.** "Submit Response" opens a side window titled
   "Submit Your Response to Reviewer Feedback" whose intro reads "All
   reviews for your submission have been completed. Please review the
   comments and provide a written response to the reviewers. You can
   address their suggestions, clarify any points, and indicate any
   revisions you plan to make. Your response will be shared with the
   editorial team and may be sent back to reviewers if needed." Under it
   the two fields of Fields, then "Submit Response" (greyed until both fields are
   filled) and "Cancel" (Rule 8a). "Submit Response" closes
   the window with no message; the card flips to "A response was submitted
   by {name}" (Rule 6), and the round's status box changes its line
   (Rule 16). In the editor's table every author row reads "Response
   submitted on {date}" and gains a "More Actions" button ("…"), and the
   submitter's row the link "View Response" (Rule 10). The
   response belongs to the round: a second assigned author sees the
   flipped card with "View Submitted Response" only and cannot add a
   response of their own. A second author whose window was already open
   when the first submitted is refused on "Submit Response" with the
   dialog "Error" / "Unable to complete the intended action on
   resource." and "OK", the window still open, and their card keeps
   "Submit Response" until a reload ⚠ [A19](#a19). <sup>j</sup>

8a. **Backing out of the response window.** On a window left
   untouched, "Cancel" closes it at once. Once text is typed in "Author
   Response", "Cancel" first opens the dialog "Warning" / "The data on
   this form has changed. Do you wish to continue without saving?", with
   "Yes" and "No", the same question the editors' "Modify Author
   Response" window asks (Rule 10c). "No" closes the dialog and leaves
   the window open with the typed text. "Yes" closes the window and
   keeps nothing: "Submit Response" on the card opens it again with the
   "Author Response" box empty. <sup>j</sup>

<a id="author-reread"></a>
9. **Re-reading as the author.** "View Submitted Response" opens a
   read-only view under the same title, "Submit Your Response to Reviewer
   Feedback", with the intro "A review response has been submitted and is
   displayed below. This response cannot be edited by authors. If you
   would like any changes, please contact the assigned editor." Under the
   heading "Author Response" it shows the text, and under "Authors" the
   names of the contributors it speaks for, both as plain text: no box to
   type in, no checkbox, and no button but the window's "Close" (and, on
   a journal with a second form language, the button that shows that
   language's text beside the first). It shows no date. A contributor
   deleted from the Contributors list after the response was submitted
   is no longer named under "Authors", which can be left empty
   ⚠ [A20](#a20). A picture pasted
   into the response when it was written is not shown: the view shows
   the text without it, and nothing where it was [A14](#a14). <sup>j</sup>

<a id="editor-window"></a>
10. **Reading as an editor.** Once a response exists, every author row
    ends in a "More Actions" button ("…") with "View" and "Delete" (in
    red), and "Revert Decision" once the response is marked as complete
    (Rule 15); all are greyed on every row except the one of the person
    who submitted the response, whose row also carries "View Response".
    Once that person is no longer an assigned author (removed from the
    Participants panel, or their account disabled), their row stays, last
    in the table, with "View Response" and its "…" as before; a removal
    or a re-assignment in the Participants panel shows in the table
    without a reload. The rows appear only once the table has loaded, so
    "View Response" pressed as soon as it shows opens the window. <sup>x</sup>
    "View Response" and "…" › "View" open the same read-only side window,
    "Author Response to Reviews", which shows, from the top:

    - the note "The following response was submitted by the author.
      Editors may review the response and make edits if necessary.", and
      under it "Last modified by {name}" once an editor has saved a change
      (Rule 10a);
    - the submitter's name, and "Once you have read this response, press
      "Mark as Complete".";
    - a date box: "Submitted on:" with the date and time the author
      submitted, or "Completed on:" with the date and time it was marked
      as complete (Rule 15);
    - the text under "Author Response" and the contributors' names under
      "Authors", as plain text;
    - the buttons "Cancel" (closes), "Modify Response" (Rule 10a) and
      "Mark as Complete" (Rule 15).

    An assigned Funding Coordinator's "…" holds "View" alone, and their
    window shows the note and the two fields with no name, no date box and
    no button but the window's "Close". A picture the author pasted into
    the response is not shown in "Author Response to Reviews": the
    window shows the text without it, while "Modify Author Response"
    (Rule 10a) shows a broken picture [A14](#a14). <sup>k</sup> <sup>v</sup>

<a id="modify"></a>
10a. **Modifying.** "Modify Response" first asks, in the dialog "Modify
    this author response?" / "You are about to modify the response
    submitted by author - {name}. All modifications will be recorded in
    the activity log.", with "Modify Author Response" and "Cancel";
    "Cancel" leaves the view open and changes nothing. "Modify Author
    Response" opens the window "Modify Author Response" over the view:
    the editors' note, the submitter's name, "You are modifying a
    submitted response. All modifications will be recorded in the
    activity log.", the date box, the two fields editable (the
    contributors the response names already ticked), and "Cancel"
    and "Save Changes"; "Save Changes" greys while no "Authors" box is
    ticked. "Save Changes" replaces the text and the ticked contributors,
    closes that window and shows the notice "Your changes have been
    saved."; the view behind it shows the new text with "Last modified by
    {name}" under its note, {name} being the editor who saved, and once
    the view closes the table's cell carries the same badge (Rule 2). The
    author's "View Submitted Response" then shows the edited version, its
    contributors included, for every assigned author alike, the
    card still naming the original submitter. No activity log row records
    a modification yet (Side effects). <sup>k</sup> <sup>v</sup> <sup>w</sup>

10b. **Modifying a completed response.** A response marked as complete
    (Rule 15) may be modified too, and stays complete. When it is also
    public (Side effects, "A flag for the article page"), "Save Changes"
    first asks "Save changes to this author response?" / "This author
    response is publicly visible. Saving your changes will update it
    immediately on the public article page. All modifications will be
    recorded in the activity log.", with "Save Changes" and "Cancel"
    (Rule 10c). On a completed response that is not public, "Save
    Changes" saves with no such question. <sup>v</sup>

10c. **Backing out of a public save.** "Cancel" on the question "Save
    changes to this author response?" (Rule 10b) closes it and saves
    nothing; the window "Modify Author Response" stays open with the
    changed text in its box. The window's own "Cancel" then opens the
    dialog "Warning" / "The data on this form has changed. Do you wish to
    continue without saving?", with "Yes" and "No". "Yes" closes the
    window, and the view "Author Response to Reviews" behind it still
    shows the text as it was last saved. <sup>v</sup>

<a id="delete"></a>
11. **Deleting.** "Delete" opens the dialog "Delete this response?" /
    "This will delete the response and clear the request. The editor will
    need to request a response again. This action cannot be undone." with
    "Delete response" (in red) and "Cancel". On a response marked as
    complete (Rule 15) whose reviews are publicly visible it reads "Delete
    this public response?" / "This will delete the response, and it will
    not appear on the article page. It will also clear the request, so the
    editor will need to request a response again. This action cannot be
    undone.", whether or not the article is published. "Delete response"
    removes the response, and the table catches up
    on its own a few seconds after the dialog closes: every row returns to
    "Ready to invite author" (Rule 2), "View Response" and the "…" buttons
    go, and "Request Response" is enabled again. The delete also forgets
    the round's request: on a round whose card came from a request
    (Rule 6), the author's card is gone, and so is the author's line in
    the round's status box (Rule 16); the author may answer again only
    once an editor sends a new request, which is accepted (Rule 4a). A
    "Delete" that removes nothing is refused and changes nothing: if one editor deletes the response
    and sends a new request, a second editor whose table still shows the
    old response (not reloaded) gets the dialog "Error" / "The requested
    resource was not found." on "Delete response", and the new request stands, the
    author's card with it. On a round
    whose status brings the card (revisions requested, or accepted) it
    returns to "Respond to Reviews" with "Submit Response". "Cancel"
    changes nothing. A delete, an edit or a "Request Response" request
    typed into the browser's console that names a review round of
    another submission, in this journal or another, is refused and
    changes nothing. <sup>l</sup>

<a id="rounds"></a>
12. **Rounds.** Each round carries its own request and its own response.
    A new round starts at "Awaiting reviews or editor confirmation" and shows the author no card,
    while the earlier round keeps whatever card it had (its status box for
    the author then reads "The submission has been advanced to the next
    round of review", with Rule 16's line, if any, as a second line). A
    past round keeps its response, readable through the same "View
    Response" once that round is chosen in the workflow menu, and
    its "Request Response" still follows Rule 3, so a past round with
    its reviews complete and no response can be asked for one. Nothing on
    the Copyediting or Production stage shows a response. <sup>m</sup>

<a id="recipients"></a>
13. **Who is asked, who is named.** The request goes to every assigned
    author of the review stage whose account is enabled (a disabled one:
    Rules 4b and 4c) as one email: "To" lists them, one chip each, and
    cannot be edited, and the greeting names them all, in no fixed
    order. With "Notify All Authors" at its default
    (Settings › Workflow › Emails, under "Editorial Decisions": "Send an
    email notification to all authors of the submission."), every other
    contributor who has an email address also receives a copy (Side
    effects). The "Authors" boxes of the response window list the
    submission's contributors, account or not, so a response can speak
    for a contributor who was never emailed (Fields). <sup>n</sup>

<a id="by-address"></a>
14. **By address.** The request page's address is
    `{journal}/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId={round id}&submissionId={id}`
    (3 is the review stage, External Review on a press; the round id is
    the number after "workflow_3_" in the address bar with that round
    chosen in the workflow menu). The Journal Manager, Editor, Site
    Administrator and a Section or Guest Editor assigned to the submission
    get the page for any of its rounds (a blank page while an assigned
    author's account is disabled, Rule 4b); with a round id no
    submission has, or another submission's, the access-denied page reads "Invalid review
    round.". Every other role gets the access-denied page "The current
    role does not have access to this operation." and not the review
    stage: an unassigned Section or Guest Editor; Author, Reviewer, Reader
    and every assistant-level role, assigned or not. A page reached by a
    typed address (not through "Request Response") still returns to the
    submission: "Cancel" returns to the workflow screen with the round
    open, and after "Submit Request" the sent dialog's link reads "View
    Submission" instead of "View Submission Summary" and, like Escape on
    the dialog, opens the submission's workflow screen (retired
    [A4](#a4)). <sup>o</sup>

<a id="confirmation"></a>
15. **Marking as complete, and reverting.** An editor marks a response
    as complete once they have read it; only a completed response may be
    published with the article (Side effects, "A flag for the article
    page"), and the editor may revert that.

    - **"Mark as Complete"** in the view (Rule 10) asks, in the dialog
      "Mark this author response as complete?" / "You can still modify
      this response after marking it as complete.", with "Mark as
      Complete" and "Cancel"; on a public response the message opens with
      "This response will be made publicly visible alongside the
      reviews.". "Cancel" changes nothing. Confirmed, the notice "The
      author response has been marked as complete." shows, the view's
      date box reads "Completed on:", "Mark as Complete" is greyed, and
      the table's cell reads "Response completed by {name}" (Rule 2),
      {name} being that editor.
    - **"Revert Decision"**, which the row's "…" offers only while the
      response is complete, asks, in the dialog "Revert this decision?" /
      "This author response will no longer be marked as complete. You can
      modify it and mark it as complete again when you're ready. The
      response history will be preserved.", with "Revert Decision" and
      "Cancel". Confirmed, the cell reads "Response submitted on {date}"
      again, "Revert Decision" leaves the "…", and the view's date box
      reads "Submitted on:" with "Mark as Complete" enabled.

    The view keeps its line "Once you have read this response, press
    "Mark as Complete"." in every state. <sup>t</sup> <sup>v</sup>

15a. **What a response carries, and for whom.** Beside its text, its
    contributors and its submitter, a response read through the review
    API carries four details:

    | Detail | Comes with the response for | Where a screen shows it |
    |--------|-----------------------------|-------------------------|
    | The completion date (Rule 15) | The Journal Manager, Editor, Site Administrator, an assigned Section or Guest Editor, and the assigned authors | The view's "Completed on:" (Rule 10); for the author, only as the status line going away (Rule 16) |
    | The revert date (Rule 15b) | The Journal Manager, Editor, Site Administrator and an assigned Section or Guest Editor | Nowhere |
    | The editor who last completed or reverted it | The same roles as the row above | "Response completed by {name}" (Rule 2) |
    | The editor who last saved a change (Rule 10a); nobody on a response no editor has saved | The same roles as the row above | "Last modified by {name}" (Rules 2, 10) |

    Everyone else, an assigned Funding Coordinator, a reviewer reading the
    submission's data and anyone reading the open peer review record
    signed out (Side effects) included, gets the response without any of
    the four. <sup>t</sup>

15b. **What completing records.** Marking as complete records the date,
    clears any earlier revert date, and names the editor; reverting clears
    the completion date, records the revert date, and names the editor who
    did. Through the review API (the Actors row; its addresses in the
    footnote), completing a completed response, or reverting a reverted
    one, changes nothing, the date and the editor named included, and a
    response never completed (and so never reverted) cannot be reverted:
    "Only confirmed author responses can be reverted.". A response
    submitted, edited or kept from before the step existed counts as not
    complete, and modifying a completed response keeps it complete.
    <sup>t</sup>

<a id="status-lines"></a>
16. **The response's line in the round status box.** The review round's
    status box
    ([→ round status](U26-review-stage-and-rounds.md#round-status)) adds
    a line about the response under the round's own sentence, until an
    editor marks the response as complete (Rule 15):

    | View | The line | When |
    |------|----------|------|
    | Author view | "The editor has requested your response to the reviewer feedback." | From the request (Rule 4) until the author submits |
    | Author view | "Response to reviewer feedback has been submitted on {date}." | From the submit (Rule 8), in place of the line above, at once; {date} is the day of the submit, as in Rule 2 |
    | Editorial view, editorial roles | "An author response was submitted by {name}." | While a response exists; {name} is the submitter |

    Every assigned author sees the author view's lines, whoever
    submitted. Once marked as complete the line is gone, at once and
    after a reload; after a revert (Rule 15) the editors' line comes
    back, and so does the authors' "Response to reviewer feedback has
    been submitted on {date}.". A delete that
    forgets the request (Rule 11) takes the author's line away. An
    assigned Funding Coordinator's box has no such line. Beside the
    round's sentence, the line makes the box list its lines as bullets
    ([→ round status](U26-review-stage-and-rounds.md#round-status)).
    <sup>v</sup> <sup>w</sup>

## Side effects

- **The request email** "Request For Author Response To Reviewer Feedback"
  (Rule 5) goes to the assigned authors whose accounts are enabled
  (Rule 13) from the editor who pressed "Submit Request", with the CC,
  BCC and attachments typed on the page. It is recorded as an email the
  editor sent the author: the author's "Notifications" list on the review stage (each assigned author's) gains one row per send, and
  each row opens the "Notifications" window with the email as sent, its
  button working
  ([→ the "Notifications" list](U26-review-stage-and-rounds.md#author-emails)).
  <sup>p</sup> <sup>w</sup>
- **A copy to the other contributors.** With "Notify All Authors" at its
  default, each contributor who has an email address and is not an assigned
  author receives an email with the same subject. Its body opens "The
  following email was sent to {author} from {journal} regarding
  "{submission title}"." and "You are receiving a copy of this notification
  because you are identified as an author of the submission. Any
  instructions in the message below are intended for the submitting author,
  {author}, and no action is required of you at this time.", then the
  editor's message, button included (the "Notify Other Authors" template,
  *Emails management*). Switched to "Only send an email to authors assigned
  to the submission workflow. Usually, this is the submitting author.",
  nobody else is mailed. <sup>p</sup>
- **The round is marked as asked.** After "Submit Request" the round
  remembers the request, with the date and time it was sent: the
  author's card shows meanwhile (Rule 6), and a second request is
  refused (Rule 4a). An editor's "Delete" › "Delete response" that removes the
  round's response clears both; one that removes nothing is refused and
  clears neither (Rule 11). The editors' table shows the day of the
  request (Rule 2), and the author's status box says they were asked
  (Rule 16); the date also comes with the round in the submission's data to
  everyone who may read that data. <sup>h</sup>
- **No task, no notification.** The author gets no task and no in-app
  notification; the email, and the line in the round's status box
  (Rule 16), are the only notice. Submitting, modifying, completing or
  deleting a response sends no email and raises no task or notification
  for anyone: the header's "Tasks" panel stays at "No Items". <sup>p</sup>
- **The editorial dashboard's line.** While a submitted response is not
  marked as complete, the submission's row on the editorial dashboard
  gains the line "An author response was submitted by {name}." in its
  "Editorial Activity" cell, under the review lines
  ([→ the Editorial Activity cell](U23-submissions-dashboard.md#activity)),
  for the editorial roles in every view that lists the row ("Assigned
  to me", "All Active"). Marked as complete, the line is gone. A
  declined submission's row, and an assigned Funding Coordinator's
  dashboard, show no such line. <sup>v</sup>
- **The activity log** gains an email row "An email has been sent: Request
  For Author Response To Reviewer Feedback" per send, and a History line
  for each step of the response, naming its round: "An author response
  was requested for review round {n}.", "An author response was
  submitted for review round {n}. Select "View changes" to see the
  response.", "The author response was modified for review round {n}.
  Select "View changes" to see a detailed summary of all
  modifications.", "The author response for review round {n} was
  confirmed by an editor.", "The author response confirmation was
  reverted for review round {n}." and "The author response for review
  round {n} was deleted." (*Submission activity log & notes*). An editor's
  "Save" writes the modified line only when the text or the ticked
  authors changed; a confirm of a confirmed response, a revert of a
  reverted one and a refused request or delete write none, so the modify
  dialogs' "All modifications will be recorded in the activity log."
  (Rule 10a) holds for a saved change. <sup>p</sup> <sup>v</sup>
  - **"View changes"** on the submitted line opens "View changes" with the
    response ("Author Response", each language filled in under its
    language's name when there are several) and "Associated Authors"; on
    a modified line it lists only what changed, under "Updated Value" and
    "Previous Value". <sup>p</sup>
- **A flag for the article page.** When every review of the round that
  was not declined or cancelled was conducted with its comments publicly
  visible ("Publicly Show Reviewer Comments", *Review setup & review
  forms*), the response is marked as public; on the workflow screen the
  flag shows only in the wording of the "Mark as Complete" dialog
  (Rule 15) and in the "Save changes to this author response?" question
  (Rule 10b). A published article's open peer review record
  (its public reviews, round by round, as data anyone can read at the
  record's own address without signing in, given in the footnote)
  carries the response only when it is marked public and an editor has
  marked it as complete (Rule 15); reverted, it leaves the record again. A
  response that is not public stays out even when complete. The article
  page shows that record only under the Eidos theme, as its "Peer Review"
  tab, where the response is an "Author Response" row with "View
  Response" ([The Eidos theme](U76-the-eidos-theme.md), its Rule 36);
  under the default theme the article page shows no review and no
  response
  ([Article landing page & reading](U13-article-landing-page-and-reading.md),
  its Rule 23). <sup>q</sup> <sup>t</sup>

## Settings that modify behavior

- **"Minimum Confirmed Reviews Required"** (Settings › Workflow › Review,
  "Setup"; *Review setup & review forms*): 0 on a fresh install and on the
  seeded journal, so a round is ready only when every reviewer has
  submitted; above 0, as soon as that many reviews stand "Complete"
  (Rule 3).
- **"Notify All Authors"** (Settings › Workflow › Emails, under "Editorial
  Decisions"; *Emails management*): the default, "Send an email
  notification to all authors of the submission.", copies the request to
  every other contributor who has an email address (Rule 13, Side
  effects); the other choice sends the request to the assigned authors
  only.

## Cross-feature interactions

- **Review stage & rounds** owns the round, its status sentences (Rule 6
  reads two of them) and the status box that lists Rule 16's line beside
  them, the author view this card sits in, and the "Notifications" list
  where the request email is re-read.
- **Reviewer assignment & management** owns the Reviewers panel whose row
  statuses define "ready" (Rule 3) and the "Mark as Complete" that counts
  under "Minimum Confirmed Reviews Required".
- **Reviewer's review** owns the wizard that produces the completed reviews
  the email quotes (Rule 5); the scenarios here start from reviews already
  in.
- **Review setup & review forms** owns "Minimum Confirmed Reviews
  Required", "Publicly Show Reviewer Comments", the review type and review
  forms; this spec states only their effect on Rules 3 and 5.
- **Editorial decision recording** owns the Request Revisions and Accept
  Submission decisions and their emails; this spec keeps one line: the
  revisions email, and the "Notify Authors" message it is written in, carry
  the "Submit Author Response" button (Rule 6).
- **Workflow screen & stage access** owns the stage-set gate behind the
  Actors table and the deep link the email uses (Rule 7).
- **Stage participants** owns who is an assigned author (Rule 13) and
  what a disabled account does to the Participants panel (Rule 4b).
- **Contributors & affiliations** owns the Contributors list the "Authors"
  boxes are drawn from.
- **Emails management** owns the "Request Author Review Response" and
  "Notify Other Authors" templates.
- **Submission activity log & notes** owns the log, where this feature
  leaves only the request email's row "An email has been sent: Request For
  Author Response To Reviewer Feedback" (Side effects); the response's
  submit, modification, completion, revert and delete write nothing
  there.
- **Submissions dashboard** owns the "Editorial Activity" cell, where a
  response not yet marked as complete adds a line (Side effects).
- **The Eidos theme** owns the published article's "Peer Review" tab,
  where a public, completed response shows (Side effects).
- **Article landing page & reading** owns the article page under the
  default theme, which shows no review and no response.

## Canonical scenarios

Scenarios 1 to 4, 6, 8 and 10 run on the seeded journal with ready accounts
and scratch submissions; scenario 5, which raises "Minimum Confirmed
Reviews Required" and conducts its reviews openly, runs on a scratch
journal configured for both, scenario 9 on one whose reviews' comments
are publicly visible, each with throwaway accounts, and scenario 6
also reads a scratch journal's submission with its throwaway Author; the
press and preprint-server absence, scenario 7, runs on the seeded press
and preprint server with ready accounts. A review that is "in" is a completed
review the scenario starts from. Each email is read in the mailbox of the
address it was sent to. Accounts, passwords and the tooling recipe are in
the footnote. <sup>s</sup>

1. **From "Awaiting reviews" to a sent request**

   Given: Editor, with three submissions in review, the first with one
   Reviewer who accepted the request and has not reviewed, the second with
   its one review in, confirmed with "Mark as Complete", recommending
   "Revisions Required" with the comment "The method needs a control
   group.", beside a second Reviewer whose request was declined, and the
   third with its one review in but not yet confirmed.

   - **"Awaiting reviews or editor confirmation"**: open the first submission's review stage.
     After the Reviewers panel the table "Author Response" lists one row,
     the Author, whose "Response Status" reads "Awaiting reviews or editor confirmation", and
     "Request Response" is greyed.
   - **Not yet confirmed**: open the third submission's review stage: the
     Reviewers panel shows the review submitted, and the row still reads
     "Awaiting reviews or editor confirmation" with "Request Response" greyed.
   - **"Ready to invite author"**: open the second submission's review
     stage: the row reads "Ready to invite author" over "Editor can now
     request the author's response." and "Request Response" is enabled.
   - **The request page**: press it: the page "Request Author Response"
     opens with the Author as the one chip in "To" and no box to add
     anyone, "Subject" reading "Request For Author Response To Reviewer
     Feedback", and "Message" holding the "Submit Author Response" button,
     "The following comments were received from reviewers.", "Reviewer
     1:", "Recommendation: Revisions Required" and "The method needs a
     control group.".
   - **"Cancel"**: press "Cancel": the workflow screen shows the round
     again and no request reaches the Author's mailbox.
   - **An emptied "Subject", then an emptied "Message"**: press "Request
     Response" again, clear "Subject" and press "Submit Request": "This
     field is required." shows under "Subject", no "Error" dialog opens,
     and "Message" still holds "The following comments were received from
     reviewers.". Type "Request For Author Response To Reviewer Feedback"
     in "Subject", clear "Message" and press "Submit Request": "This field
     is required." shows under "Message" and no dialog opens. Press
     "Cancel": the round shows again and still no request has reached the
     Author's mailbox.
   - **"Submit Request"**: press "Request Response" again, then "Submit
     Request": the dialog "Request for review response sent" opens, and
     its link "View Submission Summary" returns to the round, where the
     row reads "Response Requested" and "Request Response" is greyed.
   - **The request's date**: under "Response Requested" the row reads
     "Request sent on {date}. Waiting for the author to respond.", {date}
     being today's date.
   - **The email**: in the Author's mailbox the email "Request For Author
     Response To Reviewer Feedback" opens "Hello {author name},", says
     "All peer reviews for your submission titled "{submission title}"
     have now been completed.", shows the "Submit Author Response" button,
     then the same reviewer block, and closes with "Kind regards," over
     the Editor's name.
   - **The declined request contributes nothing**: the row read "Ready to
     invite author" although the second Reviewer's request was declined,
     and the email holds one reviewer block, none for the declined
     request.
   - **The author's view**: Author: open the second submission's review
     stage from My Submissions: the "Notifications" list holds one row for
     that email, and below "Revisions Uploaded" the stage shows the card
     "Author Response" reading "Respond to Reviews" with "Submit
     Response", above "Review Tasks & Discussions".
   - **Control**: the first submission's review stage shows the Author no
     "Author Response" card.

2. **The author responds from the email**

   Given: Author, signed out, with scenario 1's request sent and its email
   in their mailbox.

   - **The email's button while signed out**: press "Submit Author
     Response" in the email. The Login page shows; sign in: My Submissions
     opens with the submission's workflow on the review stage, the round
     selected, and the window "Submit Your Response to Reviewer Feedback"
     already open, its intro opening "All reviews for your submission have
     been completed.".
   - **"Cancel" and a reload**: press "Cancel": the window closes and the
     screen stays on the round; reload the page: no window opens, the
     card "Author Response" reads "Respond to Reviews" with "Submit
     Response", and the box "Round 1 Status" holds the line "The editor
     has requested your response to the reviewer feedback.".
   - **"Cancel" with text typed**: press "Submit Response" on the card:
     the window opens. Type "Draft text the author abandons." in "Author
     Response" and press "Cancel": the dialog "Warning" / "The data on
     this form has changed. Do you wish to continue without saving?" opens
     with "Yes" and "No". Press "No": the dialog closes and the window
     stays open with "Draft text the author abandons." in its box. Press
     "Cancel" again: the same dialog opens; press "Yes": the window
     closes. Press "Submit Response" on the card: the window opens again
     with the "Author Response" box empty; press "Cancel": it closes at
     once, with no dialog.
   - **Writing the response**: press "Submit Response": the window opens
     again with "Submit Response" greyed. Type "We added a control group."
     in the one "Author Response" box: still greyed. Under "Authors" ("Author
     contributors who this response is being submitted on behalf of.")
     tick the one box, the Author's own name: "Submit Response" is
     enabled. Press it: the window closes with no message, the card
     reads "A response was submitted by {name}", {name} being the Author,
     with "View Submitted Response", and in "Round 1 Status" the line "The
     editor has requested your response to the reviewer feedback." has
     given way to "Response to reviewer feedback has been submitted on
     {date}.", {date} being today's date.
   - **Re-reading**: press "View Submitted Response": the window "Submit
     Your Response to Reviewer Feedback" opens with the intro "A review
     response has been submitted and is displayed below. This response
     cannot be edited by authors. If you would like any changes, please
     contact the assigned editor.", then "We added a control group." under
     "Author Response" and the Author's name under "Authors", as plain
     text: no box to type in, no checkbox and no "Submit Response". Close
     it with "Close".
   - **The editor's side**: Editor: open the round: the Author's row reads
     "Response submitted on {date}", today's date, with "View Response"
     and a "More Actions" button ("…"), and the header's "Tasks" panel
     reads "No Items".
   - **Control**: the Editor's mailbox holds no email about the
     response.

3. **The editor edits, deletes, and the author answers again**

   Given: Journal Manager, with scenario 2's response on the round.

   - **The dashboard's line**: on the Dashboard's "All Active" view, the
     submission's row holds "An author response was submitted by {name}.",
     {name} being the Author, in its "Editorial Activity" cell.
   - **The editors' line in the status box**: open the round: the box
     "Round 1 Status" lists the round's own sentence and under it "An
     author response was submitted by {name}.", {name} being the Author.
   - **"View Response"**: on the round press "View Response" on the
     Author's row. The window "Author Response to Reviews" opens with the
     note "The following response was submitted by the author. Editors may
     review the response and make edits if necessary.", the Author's name,
     "Once you have read this response, press "Mark as Complete".", the
     text "We added a control group." and the Author's name under
     "Authors", and the buttons "Cancel", "Modify Response" and "Mark as
     Complete".
   - **The date box**: in the same window, under "Once you have read this
     response, press "Mark as Complete".", the date box reads "Submitted
     on:" with the date and time the Author submitted the response.
   - **"Modify Response"**: press "Modify Response": the dialog "Modify
     this author response?" / "You are about to modify the response submitted by
     author - {name}. All modifications will be recorded in the activity
     log." opens with "Modify Author Response" and "Cancel". Press "Modify
     Author Response": the window "Modify Author Response" opens with the
     text and the ticked box, and the buttons "Cancel" and "Save Changes".
     Untick the box: "Save Changes" greys; tick it again, replace the text
     with "We added a control group and a power analysis." and press "Save
     Changes": that window closes, the notice "Your changes have been
     saved." shows, and the view reads "Last modified by {name}", the
     Journal Manager, under its note. Press "Cancel": the row's
     "Response Status" carries the badge "Last modified by {name}".
   - **"Mark as Complete"**: press "View Response", then "Mark as
     Complete": the dialog "Mark this author response as complete?" /
     "You can still modify this response after marking it as complete."
     opens with "Mark as Complete" and "Cancel"; press "Mark as Complete",
     then "Cancel" in the view: the row reads "Response completed by
     {name}", the Journal Manager.
   - **The completed view**: press "View Response": the date box reads
     "Completed on:" with the date and time the response was marked as
     complete, and "Mark as Complete" is greyed. Press "Cancel".
   - **The editors' lines gone**: the box "Round 1 Status" no longer holds
     "An author response was submitted by {name}.", and on the Dashboard's
     "All Active" view the submission's "Editorial Activity" cell no longer
     holds it either.
   - **The Author's line gone, and the completion date**: Author: open the
     round: the box "Round 1 Status" no longer holds "Response to reviewer
     feedback has been submitted on {date}.". A read of the response by its
     id in the browser's console <sup>s</sup>, as the Author, carries the
     completion date, later than the submit date, and no entry at all for
     the revert date or the editor who completed it.
   - **"Revert Decision"**: Journal Manager: on the Author's row press "…"
     › "Revert Decision": the dialog
     "Revert this decision?" opens with "Revert Decision" and "Cancel";
     press "Revert Decision": the row reads "Response submitted on
     {date}" again, today's date, and "…" no longer offers "Revert
     Decision".
   - **After "Revert Decision"**: press "View Response": the date box reads
     "Submitted on:" and "Mark as Complete" is enabled. Press "Cancel": the
     box "Round 1 Status" holds "An author response was submitted by
     {name}." again.
   - **The author's re-read**: Author: on the round press "View Submitted
     Response": the window shows "We added a control group and a power
     analysis." and the card still reads "A response was submitted by
     {name}", the Author's own name. The same read <sup>s</sup>, as the
     Author, names no editor who saved it.
   - **"Delete"**: Journal Manager: press "…" › "Delete" (in red): the
     dialog "Delete this response?" / "This will delete the response and
     clear the request. The editor will need to request a response again.
     This action cannot be undone." opens with "Delete response" (in red)
     and "Cancel". Press "Cancel", then "…" › "Delete" › "Delete
     response": within a few seconds the
     row reads "Ready to invite author", its "…" is gone and "Request
     Response" is enabled.
   - **The request is forgotten**: Author: the round shows no "Author
     Response" card.
   - **A new request**: Journal Manager: press "Request Response" and
     "Submit Request": the dialog "Request for review response sent"
     opens, and the Author's mailbox holds a second request email. A
     further "Request Response" request for the round, sent from the
     browser's console <sup>s</sup>, is answered with status 409, and no
     third email arrives.
   - **A stale delete**: from the console, a delete of the deleted
     response by the id the read above used <sup>s</sup>, the one a
     second editor's unreloaded table sends (Rule 11), is answered with
     status 404 and "The requested resource was not found.".
   - **A second response**: Author: the card reads "Respond to Reviews"
     with "Submit Response"; press it, type "We have reworked the
     analysis." in "Author Response", tick the box and press "Submit
     Response": the card reads "A response was submitted by {name}"
     again.
   - **The editor's table and the activity log**: Journal Manager: the row
     reads "Response submitted on {date}" with its "…" back, and the
     submission's activity log holds two rows "An email has been sent:
     Request For Author Response To Reviewer Feedback", two "An author
     response was requested for review round 1.", two "An author response
     was submitted for review round 1. …", one "The author response was
     modified for review round 1. …", one "The author response for review
     round 1 was confirmed by an editor.", one "The author response
     confirmation was reverted for review round 1." and one "The author
     response for review round 1 was deleted."; none of them shows the
     response's text.
   - **"View changes"**: press the modified line's arrow, then "View
     changes": the window "View changes" reads "Updated Value", "Author
     Response", "We added a control group and a power analysis.", then
     "Previous Value", "Author Response", "We added a control group.", and
     no "Associated Authors", the ticked author being unchanged.
   - **Control**: "Cancel" in the "Delete" dialog left the row reading
     "Response submitted on {date}" with its "…" in place.

4. **Revisions requested: the card without a request, and the co-author's
   response**

   Given: Author and a second assigned author (a co-author with an account
   who is not on the Contributors list), with a submission whose round has
   its one review in and a Request Revisions decision recorded, its
   decision email in the Author's mailbox, and no request sent.

   - **The decision email's button**: Author: in the mailbox the email
     "Your submission has been reviewed and we encourage you to submit
     revisions" carries "Submit Author Response"; press it: My Submissions
     opens with the submission's workflow on the review stage, the round
     selected, and the window "Submit Your Response to Reviewer Feedback"
     already open; press "Cancel": the window closes, the screen stays on
     the round, and the card "Author Response" reads "Respond to Reviews"
     with "Submit Response".
   - **The card without a request**: the co-author opens the review stage
     from My Submissions. The status box reads "Revisions have been
     requested." and below "Revisions Uploaded" the stage shows the card
     "Author Response" reading "Respond to Reviews" with "Submit
     Response", above "Review Tasks & Discussions".
   - **The co-author's response**: press it: under "Authors" the only box
     is the Author's name, the co-author having none; type "We will add
     the control group." in the "Author Response" box, tick the box and press
     "Submit Response": the card reads "A response was submitted by
     {name}", {name} being the co-author.
   - **The Author's view**: Author: open the same round: the card reads "A
     response was submitted by {name}" with "View Submitted Response" only
     and no "Submit Response".
   - **The editor's two rows**: Journal Manager: open the round: the
     "Author Response" table has two rows, the Author and the co-author,
     both reading "Response submitted on {date}" and each ending in "…",
     the co-author's row alone with "View Response"; "…" › "View" on the
     co-author's row opens "Author Response to Reviews" naming the
     co-author above "Once you have read this response, press "Mark as
     Complete".".
   - **Control**: on the Author's row "View" and "Delete" are greyed, on
     the co-author's row both are enabled.

5. **One confirmed review is enough when the minimum says so**

   Given: Journal Manager, on a scratch journal with "Minimum Confirmed
   Reviews Required" set to 1 whose reviews are conducted openly, and a
   submission in review with two Reviewers, the first's review in
   recommending "Revisions Required" with the comment "Shorten the
   introduction." and the second's request accepted.

   - **Before "Mark as Complete"**: open the round. The "Author Response"
     row reads "Awaiting reviews or editor confirmation" and "Request Response" is greyed.
   - **"Mark as Complete"**: in the Reviewers panel open the first
     reviewer's "Read Review", press "Mark as Complete" and confirm with
     "Mark as Complete" in the dialog "Mark this review as complete?": the
     row now reads "Ready to invite author" and "Request Response" is
     enabled while the second review is still due.
   - **The email**: press "Request Response", then "Submit Request", and
     read the email in the Author's mailbox: it opens "All peer reviews
     for your submission titled "{submission title}" have now been
     completed." ⚠ [A6](#a6) and holds one reviewer block, "Recommendation:
     Revisions Required" and "Shorten the introduction.".
   - **The open review's heading**: the block is headed with the first
     Reviewer's name alone, in place of "Reviewer 1:", the review having
     been conducted openly.
   - **Control**: the email holds no second reviewer block; the review
     still due contributes nothing.

6. **Who may request**

   Given: Section Editor and Funding Coordinator assigned to the review
   stage, Author, a co-author with an account assigned to the review
   stage, and Journal Manager, with a ready round (its one review in and
   confirmed) on a submission in the Section Editor's section; beside it,
   a second submission of the Author's and co-author's in review in this
   journal, the Funding Coordinator assigned to its review stage too, and
   a submission in review on a scratch journal with its own Author, each
   round asked once for a response and holding its Author's, "Our
   answer to the reviews." and "Our answer from the other journal."
   respectively; and a third and a fourth submission of the Author's in
   review in this journal, each with its one review in and confirmed,
   never asked.

   - **Section Editor**: open the round: the "Author Response" table reads
     "Ready to invite author" and "Request Response" is enabled; press it:
     the page "Request Author Response" opens, its address holding the
     round id (Rule 14); press "Cancel": the round shows again.
   - **The request to both assigned authors**: the table lists two rows,
     the Author and the co-author, both reading "Ready to invite author";
     press "Request Response" again: "To" holds two chips, the Author and
     the co-author, with no box to add anyone; press "Submit Request": the
     Author's mailbox and the co-author's hold the same email, "Request
     For Author Response To Reviewer Feedback", whose greeting "Hello"
     names both, in either order.
   - **A second editor's table**: Journal Manager: open the round: both
     rows read "Response Requested" over "Request sent on {date}. Waiting
     for the author to respond.", {date} being today's date, and "Request
     Response" is greyed.
   - **Requests naming another submission's round**: Section Editor, then
     Journal Manager, on this round: in the browser's console send three
     requests <sup>s</sup> naming this submission with the second
     submission's round, a delete of its response, an edit setting its
     text to "Rewritten from another submission." and a "Request
     Response", then again with the scratch journal's round: each is
     answered with a status outside 200–299. Journal Manager: open the
     second submission's round: the row still reads "Response submitted
     on {date}" and "View Response" shows "Our answer to the reviews.";
     each author's mailbox still holds one request for this
     submission and one for the second.
   - **The other journal's round**: the scratch journal's Author: open the
     submission's review stage from My Submissions: the card still reads
     "A response was submitted by {name}", "View Submitted Response" shows
     "Our answer from the other journal.", and their mailbox still holds
     one request.
   - **Funding Coordinator**: open the round: the table lists the Author's
     row, with no "Request Response" button; type the Rule 14 address
     with that round id: the access-denied page "The current role does not
     have access to this operation." shows and the review stage does not.
   - **Author, by the typed address**: the same address shows the Author
     the same page.
   - **The Funding Coordinator and a submitted response**: Funding
     Coordinator: open the second submission's round: "…" on the Author's
     row holds "View" alone; press it: the window shows the note "The
     following response was submitted by the author. Editors may review
     the response and make edits if necessary.", "Our answer to the
     reviews." under "Author Response" and the Author's name under
     "Authors", with no name above them, no date box and no button but the
     window's "Close": no "Modify Response", no "Mark as Complete" and no
     "Cancel". Close it: the box "Round 1 Status" holds no "An author
     response was submitted by {name}.", and on the Dashboard's "Assigned
     to me" view the second submission's row holds no such line in its
     "Editorial Activity" cell.
   - **A round id that does not exist**: Journal Manager: type the
     address with 99999 as the round id: the access-denied page reads
     "Invalid review round.".
   - **The typed address, its three ways out**: Journal Manager: type the
     Rule 14 address with the third submission's id and its round id: the
     page "Request Author Response" opens; press "Cancel": the third
     submission's workflow screen shows with the round open. Type the
     address again and press "Submit Request": the dialog "Request for
     review response sent" opens, its one link reading "View Submission",
     not "View Submission Summary"; press it: the third submission's
     workflow screen opens. Type the address with the fourth submission's
     id and its round id, press "Submit Request" and, on the dialog "Request
     for review response sent", press Escape: the fourth submission's
     workflow screen opens. The Author's mailbox holds one email "Request
     For Author Response To Reviewer Feedback" for the third submission
     and one for the fourth.
   - **Control**: the Journal Manager typing the address with the round's
     own id gets the "Request Author Response" page.

7. **A press and a preprint server** {OMP OPS}

   Given: Press Editor and press Author, with a monograph in External
   Review whose one review is in, revisions requested and the decision
   email in the press Author's mailbox; Preprint Server Manager, Moderator
   and preprint Author, with a submitted preprint.

   - **Press Editor**: open the monograph's External Review stage: no
     "Author Response" table follows the Reviewers panel.
   - **Press Author, from the decision email**: in the mailbox the email
     "Your submission has been reviewed and we encourage you to submit
     revisions" carries "Submit Author Response"; press it: the
     monograph's External Review stage opens reading "Revisions have been
     requested." with no "Author Response" card and no window
     ⚠ [OMP1](#omp1).
   - **Preprint Server Manager**: open the preprint's Production stage: no
     "Author Response" table; type the preprint's Rule 14 address (stage
     3, round id 1): the access-denied page "A workflow stage was not
     specified.".
   - **Moderator**: the same address shows the same page.
   - **Preprint Author**: the same address shows "The current role does
     not have access to this operation.".
   - **Control**: the Press Editor typing the monograph round's address
     (Rule 14) gets the "Request Author Response" page with the press
     Author in "To"; the absence is the workflow screen's alone.

8. **A past round's response beside an empty new round**

   Given: Editor and Author, with a submission in its second review
   round, round 1's one review in and confirmed, and round 2's one
   Reviewer having accepted the request and not reviewed.

   - **The new round**: open the review stage and choose round 2 in the
     workflow menu: the "Author Response" row reads "Awaiting reviews or editor confirmation" and
     "Request Response" is greyed.
   - **The past round's request**: choose round 1 in the workflow menu:
     the row reads "Ready to invite author" and "Request Response" is
     enabled; press it, then "Submit Request": the dialog "Request for
     review response sent" opens, and its link "View Submission Summary"
     returns to round 1.
   - **The author's past round**: Author: open the review stage from My
     Submissions and choose round 1 in the workflow menu: the status box
     lists "The submission has been advanced to the next round of review"
     and "The editor has requested your response to the reviewer
     feedback.", and below "Revisions Uploaded" the stage shows the card "Author
     Response" reading "Respond to Reviews" with "Submit Response", above
     "Review Tasks & Discussions"; press it, type "We answered the
     first round's reviews." in the "Author Response" box, tick the one box and
     press "Submit Response": the card reads "A response was submitted by
     {name}", {name} being the Author.
   - **The editor's two rounds**: Editor: choose round 1 in the workflow
     menu: the row reads "Response submitted on {date}" and "View
     Response" opens "Author Response to Reviews" showing "We answered the
     first round's reviews."; choose round 2: the row still reads
     "Awaiting reviews or editor confirmation" with no "…" and "Request Response" greyed.
   - **Control**: Author: choose round 2 in the workflow menu: the stage
     shows no "Author Response" card; the request and the response
     belong to round 1 alone.

9. **A public response marked as complete, modified and reverted**

   Given: Journal Manager, on a scratch journal with English and French
   forms whose reviews are conducted with their comments publicly
   visible, with a submission in
   review whose one review is in and confirmed, a request sent, and the
   Author's response "Our public answer." submitted.

   - **"Mark as Complete" on a public response**: open the round, press
     "View Response", then "Mark as Complete": the dialog "Mark this
     author response as complete?" opens, its message opening with "This
     response will be made publicly visible alongside the reviews.", with
     "Mark as Complete" and "Cancel". Press "Mark as Complete": the notice
     "The author response has been marked as complete." shows, the view's
     date box reads "Completed on:" and "Mark as Complete" is greyed.
   - **"Save Changes" on the completed public response**: press "Modify
     Response", then "Modify Author Response" in the dialog "Modify this
     author response?". In the window "Modify Author Response" replace the
     text with "Our public answer, revised." and press "Save Changes": the
     question "Save changes to this author response?" / "This author
     response is publicly visible. Saving your changes will update it
     immediately on the public article page. All modifications will be
     recorded in the activity log." opens with "Save Changes" and
     "Cancel".
   - **"Cancel" on the question**: press "Cancel": the question closes,
     and the window "Modify Author Response" stays open with "Our public
     answer, revised." in its box. Press the window's "Cancel": the
     dialog "Warning" / "The data on this form has changed. Do you wish to
     continue without saving?" opens with "Yes" and "No". Press "Yes": the
     window closes, and nothing is saved: the view behind it still shows
     "Our public answer.". Close the view with its "Cancel".
   - **"Revert Decision", then "Mark as Complete" again**: on the Author's
     row press "…" › "Revert Decision" and confirm with "Revert Decision".
     A read of the response by its id in the browser's console
     <sup>s</sup>, as the Journal Manager, carries the revert date, its
     latest date. Press "View Response", then "Mark as Complete"
     and "Mark as Complete" in the dialog: the same read now carries the
     new completion date and an empty revert date. Press "Cancel".
   - **Control**: on the Author's row press "…" › "Revert Decision" and
     confirm with "Revert Decision", so the response is no longer
     complete. Press "View Response", "Modify Response" and "Modify Author
     Response", replace the text with "Our public answer, revised." and
     press "Save Changes": no question opens; the window closes and the
     notice "Your changes have been saved." shows.
   - **A French text alone**: press "View Response", "Modify Response"
     and "Modify Author Response", then the form's "French" tab: a box
     headed "French" opens beside "Author Response". Type "Notre réponse
     publique." in it and press "Save Changes": the notice "Your changes
     have been saved." shows.
   - **The activity log**: open "Activity Log": "History" holds two "The
     author response for review round 1 was confirmed by an editor.", two
     "The author response confirmation was reverted for review round 1."
     and two "The author response was modified for review round 1. …",
     the save abandoned at the question having written none. The window
     "View changes" opens on the French save's line reads "Updated
     Value", "Author Response", "English", "Our public answer, revised.",
     "French", "Notre réponse publique.", then "Previous Value", "Author
     Response", "Our public answer, revised." under no language's name.

10. **Two assigned authors on the Contributors list**

    Given: Journal Manager, Author and a co-author with an account who is
    assigned to the review stage and is also on the submission's
    Contributors list, with a submission whose round has its one review
    in and confirmed, and a request sent.

    - **The Author's card before the response**: Author: open the review
      stage from My Submissions: the card "Author Response" reads
      "Respond to Reviews" with "Submit Response", and the box "Round 1
      Status" holds "The editor has requested your response to the
      reviewer feedback.".
    - **"Authors" with two boxes**: co-author: open the review stage from
      My Submissions and press "Submit Response" on the card "Author
      Response": the window "Submit Your Response to Reviewer Feedback"
      opens with two boxes under "Authors", one with the Author's name and
      one with the co-author's, neither ticked, and "Submit Response" greyed. Type "Our
      joint answer to the reviews." in "Author Response": "Submit
      Response" is still greyed. Tick the co-author's own box: "Submit
      Response" is enabled. Press it: the window closes and the card reads
      "A response was submitted by {name}", {name} being the co-author.
    - **The Author's card after the co-author's response**: Author: open
      the review stage from My Submissions again: the card reads "A
      response was submitted by {name}", {name} being the co-author, with
      "View Submitted Response" and no "Submit Response", and in "Round 1
      Status" the line "The editor has requested your response to the
      reviewer feedback." has given way to "Response to reviewer feedback
      has been submitted on {date}.", {date} being today's date. Press
      "View Submitted Response": the window shows "Our joint answer to the
      reviews." under "Author Response" and the co-author's name alone
      under "Authors". Close it with "Close".
    - **"Modify Response" changing the contributors**: Journal Manager:
      open the round and press "View Response" on the co-author's row,
      then "Modify Response", and "Modify Author Response" in the dialog
      "Modify this author response?": the window "Modify Author Response"
      opens with the co-author's box ticked and the Author's not. Tick the
      Author's box, untick the co-author's and press "Save Changes": the
      window closes and the notice "Your changes have been saved." shows.
    - **"Mark as Complete", and "Revert Decision" on the submitter's row
      alone**: in the view "Author Response to Reviews", still open behind
      it, press "Mark as Complete", then "Mark as
      Complete" in the dialog "Mark this author response as complete?",
      then the view's "Cancel": the co-author's row reads "Response
      completed by {name}", {name} being the Journal Manager. "…" on the
      co-author's row offers "Revert Decision", enabled; "…" on the
      Author's row holds "View", "Delete" and "Revert Decision", all
      greyed.
    - **Both authors after "Mark as Complete"**: Author: open the review
      stage from My Submissions again: "Round 1 Status" no longer holds
      "Response to reviewer feedback has been submitted on {date}.", and
      "View Submitted Response" shows the Author's name alone under
      "Authors", the co-author's no longer. Co-author: open the review
      stage from My Submissions: "View Submitted Response" shows the
      Author's name alone under "Authors" too.
    - **"Revert Decision"**: Journal Manager: on the co-author's row press
      "…" › "Revert Decision" and confirm with "Revert Decision" in the
      dialog "Revert this decision?": the row reads "Response submitted on
      {date}" again.
    - **The Author's line back**: Author: open the review stage from My
      Submissions again: "Round 1 Status" holds "Response to reviewer
      feedback has been submitted on {date}." again.
    - **"View changes"**: Journal Manager: open "Activity Log". The
      submitted line's "View changes" opens "View changes" with "Author
      Response", "Our joint answer to the reviews.", "Associated Authors"
      and the co-author's name, and no "Updated Value". The modified
      line's window reads "Updated Value", "Associated Authors", the
      Author's name, then "Previous Value", "Associated Authors", the
      co-author's name, and no "Author Response".
    - **Control**: the Author's card still reads "A response was
      submitted by {name}", {name} being the co-author, with no "Submit
      Response": changing the contributors the response speaks for did not
      change who submitted it.

11. **The author who responded, disabled and then removed**

    Given: Journal Manager, on a scratch journal, with an Author and a
    co-author with an account who is assigned to the review stage and is
    also on the submission's Contributors list, a round with its one
    review in and confirmed, a request sent, and the co-author's response
    submitted.

    - **The co-author's account disabled**: Journal Manager: in Users &
      Roles › Users, press the co-author's "…" › "Disable User", type a
      reason and press "OK"; then open the round: the table "Author
      Response" lists the Author's row first and the co-author's last,
      reading "Response submitted on {date}", {date} being today's date,
      with "View Response". "View Response" opens "Author Response to
      Reviews" with the response's text. The co-author's "…" holds "View"
      and "Delete", both enabled.
    - **Control**: the Author's row has no "View Response", and its "…"
      holds "View" and "Delete", both greyed.
    - **Enabled again, then removed**: Journal Manager: press the
      co-author's "…" › "Enable User" and "OK" in Users & Roles › Users,
      then open the round and, in the "Participants" panel, press the
      co-author's "…" › "Remove" and "OK" in the dialog "Remove
      Participant": the co-author leaves the "Participants" panel and,
      with no reload, the table still lists her row last, reading
      "Response submitted on {date}", with "View Response"; "View
      Response" opens "Author Response to Reviews" with the response's
      text.

## Coverage

Left out of the scenarios above, by reason:

- **Planned**:
  - the activity log rows for a modification, a completion and a revert
    (Side effects), which waits for pkp/pkp-lib#13526 [upstream 2026-12-10]
  - the guard for A7 (issue report
    `docs/issues/U30-A7-author-response-gone-after-revisions-upload.md`):
    after "Request Revisions" the author uploads a revised file first, and
    the "Author Response" card stays and the decision email's "Submit
    Author Response" opens the response form [report 2026-10-04]
  - the guard for OMP1 (issue report
    `docs/issues/U30-OMP1-press-author-response-button-leads-nowhere.md`),
    once the team rules that presses get author responses: the "Author
    Response" table and card on both of a press's review stages, and the
    decision email's button opening the response form [report 2026-10-04]
  - the guard for A14 (Fields row "Author Response"): a picture pasted
    into "Author Response" is kept with the response, so after "Submit
    Response" it shows in "View Submitted Response" and in the editor's
    "View"; waits for the fix [incidental 2026-12-07]
  - the guard for A15 (Rule 4b): with an assigned co-author's account
    disabled, "Request Response" opens the "Request Author Response"
    page; waits for the fix [incidental 2026-12-09]
  - the guard for A19 (Rule 8): an assigned author who submits after
    another's response is told a response was already submitted, and the
    card then reads "A response was submitted by {name}" without a
    reload; waits for the fix [other 2026-12-11]
  - the guard for A20 (Rule 9): deleting a contributor named in a
    response warns of it, or the response's "Authors" still names whom
    it spoke for; waits for the fix [other 2026-12-11]
- **Rarely met**:
  - a declined submission whose response was never marked as complete,
    its row on the editorial dashboard without "An author response was
    submitted by {name}." (Side effects "The editorial dashboard's
    line"): an editor seldom declines a submission with the author's
    response still unread, and declined rows sit apart from the
    working views
  - the only assigned author's account disabled: the table reads "No
    authors are assigned to this submission. A response cannot be
    requested." in place of rows and "Request Response" is greyed
    (Rule 4b): a manager seldom disables the account of an author whose
    submission is in review
  - an assigned co-author whose account is disabled while the request
    page stands open, the request then going to the enabled authors
    alone (Rules 4c, 13): a manager rarely disables an author in the
    minute an editor spends on the request page
- **Nothing new to test**:
  - Site Administrator (the Journal Manager's offer, scenarios 1 and 3)
  - Guest Editor (the Section Editor's gate, scenario 6)
  - Reviewer, Reader, and a Section Editor or Guest Editor not assigned to the submission, by the request page's typed address (the Author's access-denied page, scenario 6)
  - the typed address on a preprint server with the preprint's own stage (scenario 7's page)
  - Press Editor on Internal Review (External Review's absence, scenario 7)
  - no reviewer on the round (the "Awaiting reviews or editor confirmation" cell of scenario 1)
  - the accepted round's card without a request (scenario 4's card under another status sentence)
  - a review form on the assignment (the email's form block is the one *Reviewer's review* documents)
- **Register carries it**:
  - A7 (revisions uploaded before responding)
  - A8 (a cancelled request beside a completed review)
  - A14 (a picture pasted into the response box)
  - A15 (an assigned author's account disabled: the table without their row, the blank page in place of the request page)
  - A16 (the only assigned author's account disabled while the request page stands open)
  - the author who responded removed from the participants, or their account disabled (Rule 10)
  - A19 (a second author submitting after another's response)
  - A20 (a contributor named in a response deleted)
- **No seed**:
  - "Notify All Authors" at its default, the copy to other contributors (needs a contributor with an email and no account)
  - "Notify All Authors" off (no scenario key)
- **Owned by another feature**:
  - the "Request Author Review Response" template (*Emails management*)
  - "Publicly Show Reviewer Comments" (*Article landing page & reading*)
  - the public, completed response on the published article's "Peer Review" tab, gone from it again after "Revert Decision", and a completed response that is not public never there (Rule 15; Side effects "A flag for the article page") (*The Eidos theme*)
  - the published article's peer review status, the line that ends Eidos's "Reviewer Recommendations" block, which is about the review rounds rather than the response (Side effects "A flag for the article page") (*The Eidos theme*)
  - a second form language's two "Author Response" boxes, and the button of the read-only view that shows that language's text beside the first (Fields row "Author Response"; Rule 9) (*Languages & locales*)
  - the round status box listing its lines as bullets beside Rule 16's line and showing a single line plain, in both views (Rule 16) (*Review stage & rounds*, scenario 15)

## Findings register

Verdicts are the author's judgment (claude, 2026-09-06), unreviewed unless
an entry notes otherwise; the team settles them on spec review.

| ID | Finding (one line, symptom) | Bug? | Impact | Review |
|----|------------------------------|------|--------|--------|
| [A7](#a7) | Author who uploads revisions first can no longer respond to the reviewers, as the decision email asks | 🐞 | medium | issues (claude), 2026-11-12 — re-verified |
| [A14](#a14) | Author's response to reviews: a pasted picture shows while writing, then is lost on submit | 🐞 | medium · crash: script | issues (claude), 2026-12-14 — re-verified |
| [A15](#a15) | With an assigned author's account disabled, "Request Response" shows a blank page instead of the request page | 🐞 | medium · crash: server | issues (claude), 2026-12-14 — re-verified |
| [A16](#a16) | A request sent after the only assigned author's account was disabled ends in a mail error dialog | 🐞 | medium · crash: server | issues (claude), 2026-12-14 — re-verified |
| [A19](#a19) | A second author who submits after another's response gets a generic error, and the card keeps offering "Submit Response" | 🐞 | minor | — |
| [A20](#a20) | Deleting a contributor named in a response drops them from it without a word, which can leave "Authors" empty | 🐞 | minor | — |
| [OMP1](#omp1) | Press author's "Submit Author Response" email button opens a review round with nothing to respond in | 🐞 | medium | issues (claude), 2026-10-04 — re-verified |
| [A6](#a6) | Under a minimum, the request email says every review is in while one is still due | ❓ | minor | — |
| [A8](#a8) | A cancelled reviewer's effect on readiness and on the email was not seen | ❓ | minor | — |
| [A17](#a17) | A Funding Coordinator's table reads "Response submitted on …" for a response already marked complete | ❓ | minor | with the team (the developer, 2026-12-10) |

### All apps

<a id="a6"></a>
**A6 — Under a minimum, the email says every review is in** · ❓ · minor.
With "Minimum Confirmed Reviews Required" at 1 and a second review still
due, the request email opens "All peer reviews for your submission titled
"{submission title}" have now been completed." and quotes the one confirmed
review, so the author is told the reviews are over while one is
outstanding. Question: should the template say only that the required
reviews are in when a minimum made the round ready? Lean: yes; the
sentence misstates the round, and the outstanding review's comments will
reach the author later, if at all, through a further request. Basis:
probe. <sup>f-a6</sup>

<a id="a7"></a>
**A7 — Author who uploads revisions first can no longer respond to the reviewers, as the decision email asks** · 🐞 · medium.
An author asked for revisions gets an email that asks them both to
respond to the reviewers ("Submit Author Response") and to upload their
revised files, in no set order. If they upload the revised file first,
the author's "Author Response" card disappears. The email's button then
opens the round with no card and no response form, so the response the
email asked for cannot be written.

The only way back is for an editor to send a separate "Request
Response", and the editors' "Author Response" table still reads "Ready
to invite author", as if the author had never been asked.

No release carries author responses yet: the fault is on `main` only and
would ship with the next release, where no setting turns the feature
off, so every OJS journal would meet it.
Since: 2026-01-23 (pkp/pkp-lib#12207) · Basis: probe, 2026-11-12. <sup>f-a7</sup>

<a id="a8"></a>
**A8 — A cancelled reviewer's effect was not seen** · ❓ · minor. Rule 3
counts a cancelled request like a declined one, so a round with one
completed review and one cancelled request should read "Ready to invite
author", and Rule 5 leaves the cancelled reviewer out of the email; neither
was seen on a screen. Question: does "Cancel Reviewer" on the accepted
request of such a round leave the cell at "Ready to invite author" and the
request page with one reviewer block? Lean: yes; the app drops a cancelled
request wherever it drops a declined one. Basis: code. <sup>f-a8</sup>

<a id="a14"></a>
**A14 — Author's response to reviews: a pasted picture shows while writing, then is lost on submit** · 🐞 · medium · crash: script.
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
Since: 2026-01-23 (pkp/pkp-lib#12048) · Basis: probe, 2026-12-14. <sup>f-a14</sup>

<a id="a15"></a>
**A15 — With an assigned author's account disabled, "Request Response" shows a blank page instead of the request page** · 🐞 · medium · crash: server.
A manager disables the account of one of a submission's assigned
authors (Settings › Users & Roles › "Disable User"), and another
assigned author's account stays enabled. On the review round, "Request
Response" stays enabled, but pressing it shows a blank white page with
no title and no text instead of "Request Author Response": the app
failed. The page's typed address does the same, on a press too, and
also when the disabled author is the only one. It happens for every
editorial role. The editor expects the request page addressed to the
authors who can still receive it, and cannot send the request to any
author until the account is enabled again.
Basis: probe, 2026-12-14. <sup>f-a15</sup>

<a id="a16"></a>
**A16 — A request sent after the only assigned author's account was disabled ends in a mail error dialog** · 🐞 · medium · crash: server.
An editor has the "Request Author Response" page open when a manager
disables the account of the round's only assigned author. "Submit
Request" then fails: the app breaks on the send and shows the dialog
"Error" / "An email must have a "To", "Cc", or "Bcc" header." over the
page; no email goes to anyone, and the round is not marked as asked. The editor expects either the
request to go out or a refusal that says no author can receive it; the
mail error names neither the author nor the cause. Rarely met: it needs
the account disabled during the minutes the page stands open.
Basis: probe, 2026-12-14. <sup>f-a16</sup>

<a id="a17"></a>
**A17 — A Funding Coordinator reads "submitted" for a completed response** · ❓ · minor.
Once an editor has pressed "Mark as Complete", the editors' "Author
Response" table reads "Response completed by {name}", but a Funding
Coordinator assigned to the stage reads "Response submitted on {date}",
with no "Last modified by" badge, after a fresh sign-in. Question: should
the Funding Coordinator see the same state as the editors? Lean: yes; the
cell claims a state the response has left, and the Funding Coordinator
already reads the response itself. The team has it under review. Basis:
probe. <sup>f-a17</sup>

<a id="a19"></a>
**A19 — A second author who submits after another's response gets a generic error, and the card keeps offering "Submit Response"** · 🐞 · minor.
Two assigned authors open "Submit Response" on the same round, and one
of them submits first. When the second presses "Submit Response", the
dialog "Error" / "Unable to complete the intended action on resource."
opens with "OK", and the window stays open; its "Cancel" › "Yes"
discards their text. Their card still reads "Respond to Reviews" with
"Submit Response", and the status box still holds "The editor has
requested your response to the reviewer feedback."; "Submit Response"
opens an empty window that fails the same way, until a reload shows the
other author's response. One response per round is intended (Rule 8);
the author expects to be told that a response was already submitted,
and by whom, and to see the card as it now is.
Since: 2026-01-23 (pkp/pkp-lib#12207) · Basis: probe, 2026-12-11. <sup>f-a19</sup>

<a id="a20"></a>
**A20 — Deleting a contributor named in a response drops them from it without a word, which can leave "Authors" empty** · 🐞 · minor.
An author responds with only one contributor ticked under "Authors".
An editor then deletes that contributor in the submission's
Publication › Contributors; the delete's dialog says nothing of the
response. The editor's "View Response" and the author's "View Submitted
Response" now show the text over an "Authors" heading with no name
under it, and "Modify Response" opens with every box unticked and
"Save Changes" greyed, so an editor who wants to correct the text must
first tick a contributor. The response window never saves with no box
ticked (Fields), so the editor expects either a warning on the delete
or the response still naming whom it spoke for.
Since: 2026-01-23 (pkp/pkp-lib#12207) · Basis: probe, 2026-12-11. <sup>f-a20</sup>

### OMP

<a id="omp1"></a>
**OMP1 — Press author's "Submit Author Response" email button opens a review round with nothing to respond in** · 🐞 · medium.
When a press editor records "Request Revisions" on External Review or
Internal Review, the author's email invites them to "Submit Author
Response", as a journal's does. Pressing the button opens the
monograph's review round with no "Author Response" card and no response
form, so the author cannot do what the email asks.

The press's editors have no "Author Response" table on either review
stage, so they cannot see or request a response either. The "Request
Author Response" page still opens by its address and sends an email with
the same button, which leads to the same empty round.

Whether presses should have author responses is the team's call, and the
fix follows from it. The recommended fix adds the table and the card to
both of a press's review stages; the other way is to take the button out
of the press's emails.
Since: 2026-01-23 (pkp/ui-library#767) · Basis: probe, 2026-10-04. <sup>f-omp1</sup>

### Retired

<a id="a1"></a>
**A1 — Editors' "Author Response" table still read "Ready To Invite Author" after the request was sent** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13525).

<a id="a2"></a>
**A2 — Nobody was told when the response arrived** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13525).

<a id="a3"></a>
**A3 — A Funding coordinator was offered "Request Response" and "Delete" on "Author Response", then refused** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13523).

<a id="a4"></a>
**A4 — "Request Author Response" page opened by its address: "Cancel" and the sent dialog led to "404 Not Found"** · ✅ · retired. Fixed upstream (pkp/ui-library#1045, for pkp/pkp-lib#13727).

<a id="a5"></a>
**A5 — "Request Author Response" refused an empty subject or message with "An unexpected error has occurred"** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13715).

<a id="a9"></a>
**A9 — In French the Author Response screens show raw codes** · ✅ · retired. Overturned: a missing translation is no finding.

<a id="a10"></a>
**A10 — Withdrawn from this register** · ✅ · retired. Kept outside this repo.

<a id="a11"></a>
**A11 — A Section Editor could delete, and another journal's manager delete or rewrite, an author's response to reviews** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13510, for pkp/pkp-lib#13509).

<a id="a12"></a>
**A12 — Confirming a response again clears the date its confirmation was reverted** · ✅ · retired. Ruled intended.

<a id="a13"></a>
**A13 — A "Delete" that removed no author response still cancelled the round's open request** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13987, for pkp/pkp-lib#13985).

<a id="a18"></a>
**A18 — Once the author who responded was no longer an assigned author, no editor could read, complete, revert or delete the response** · ✅ · retired. Fixed upstream (pkp/ui-library#1100, for pkp/pkp-lib#14044).

---

<a id="footnotes"></a>
## Footnotes — mechanism & evidence

<a id="fn-a"></a>
**a** — Roles. The request page `PKP\pages\reviewResponse\ReviewResponseHandler::__construct()` assigns `requestAuthorResponse` to `ROLE_ID_MANAGER`, `ROLE_ID_SITE_ADMIN`, `ROLE_ID_SUB_EDITOR` and adds `SubmissionAccessPolicy`, `ReviewStageAccessPolicy` (the `stageId` query parameter) and `ReviewRoundRequiredPolicy`. The API `PKP\API\v1\reviews\PKPReviewController::getGroupRoutes()` gates `POST …/authorResponse/requestResponse`, `PUT …/authorResponse/{responseId}` and `DELETE …/authorResponse/{responseId}` on the same three roles and `POST …/authorResponse/` on `ROLE_ID_AUTHOR`; `authorize()` adds `SubmissionAccessPolicy`. Form requests: `AddResponse::passedValidation()` requires a `StageAssignment` with `ROLE_ID_AUTHOR` on the round's stage, no existing `AuthorResponse` for the round (409 otherwise) and the round in `REVIEW_ROUND_STATUS_REVISIONS_REQUESTED` / `REVIEW_ROUND_STATUS_ACCEPTED` or `isAuthorResponseRequested`; `EditResponse::passedValidation()` requires an assigned `ROLE_ID_SUB_EDITOR`, or the manager role in the context, or site admin. The "editorial roles" of the Actors table are the union of those three gates. Absence on OMP and OPS: `workflowConfigEditorialOMP.js` / `workflowConfigAuthorOMP.js` and the OPS pair (`lib/ui-library/src/pages/workflow/composables/useWorkflowConfig/`) never push `AuthorResponseRequestManager` or `AuthorResponseManager`, and `WorkflowPageOMP.vue` / `WorkflowPageOPS.vue` do not import them; only `WorkflowPageOJS.vue` and the OJS configs do. `api/v1/reviews/index.php` exists in OJS and OMP, not in OPS. Live-probed 2026-09-06 (Actors rows 1–2, 8; the absence paragraph): `sectioneditor.ana` and `admin` see the table and open the page; `assistant.rita` (Funding Coordinator) is sent to `user/authorizationDenied?message=user.authorization.roleBasedAccessDenied` from the button (since pkp/ui-library#1023 the button is not there for that role, note v); on OMP neither `workflow_3_{round}` (External Review) nor `workflow_2_{round}` (Internal Review) renders the table for `editor.diana`, while the typed page renders and `POST …/requestResponse` answers 200; on OPS the typed address redirects to `user/authorizationDenied?message=user.authorization.workflowStageRequired` for `manager.maya` and `sectioneditor.ana` (Moderator) and `…roleBasedAccessDenied` for `author.alex`, never a 404. With the preprint's own stage in the address (`stageId=5`) the Preprint Server Manager lands on `…invalidReviewRound` ("Invalid review round."); an Editorial Board Member and a Reader get the Author's page, "The current role does not have access to this operation." (scratch server, 2026-09-06).

<a id="fn-b"></a>
**b** — The response form is `lib/ui-library/src/managers/ReviewRoundResponseManager/useAuthorResponseForm.js`: `addFieldRichTextArea('authorResponse', {toolbar: 'bold italic underline bullist', isRequired: true, isMultilingual: true, label: submission.reviewRound.authorResponse})` and `addFieldOptions('associatedAuthorIds', 'checkbox', {options: authorOptions (the publication's authors), label: submission.authors, description: submission.reviewRound.associatedAuthors.description, isRequired: true})`; `setCanSubmit(canUserSubmitForm)` where `canUserSubmitForm` needs both `hasFormResponseValue` and `hasFormAuthorsValue`, plus (author) no existing response or (editor) an existing one. `isEditor` is `hasCurrentUserAtLeastOneAssignedRoleInStage(submission, stageId, [SUB_EDITOR, MANAGER, SITE_ADMIN])`, which is why an assigned Funding Coordinator (`ROLE_ID_ASSISTANT`) opens the window with "Save" greyed. Server side `ReviewRoundAuthorResponseCommonValidator::commonRules()` requires `authorResponse` (array) and `associatedAuthorIds` (array) and `commonAfter()` checks every id against the publication's authors (the round's `publicationId`, else the current publication). Live-probed 2026-09-06 (Fields rows 6–7): the button greys and enables with the text and the tick in every combination; `author.bea`, assigned on the stage but not a contributor, has no box, while a contributor added on the Contributors list without an account does; one editor box on the seeded journal (one form language). Live-probed 2026-12-07 on OJS `main` (ojs `9e3ce0d0ef`, lib/pkp `0b62383932`, ui-library `e5c1010d`), PKP's dataset, submission 1 as `amwandenga`, five runs (Fields row "Author Response"; A14): the toolbar Bold, Italic, Underline, Bullet list and no picture button; on the dataset's two-language journal the switch "French English", "0/2 languages completed" and two boxes; "Submit Response" disabled with the box empty, disabled with text and two pasted pictures but no tick, enabled once "Alan Mwandenga" is ticked; the pasted pictures note f-a14.

<a id="fn-c"></a>
**c** — `workflowConfigEditorialOJS.js`, `[WORKFLOW_STAGE_ID_EXTERNAL_REVIEW].getPrimaryItems()`: `FileManager` (revisions), `FileManager` (review files), `ReviewerManager`, `AuthorResponseRequestManager` (props `submission`, `reviewRoundId`, `reviewRound`, `contextMinReviewsPerSubmission`, `stageId`), `DiscussionManager`, unconditionally. `workflowConfigAuthorOJS.js`, same stage: `WorkflowListingEmails`; `ReviewerManager` (redacted) only when the round has an open-review assignment the editor has confirmed (`getOpenAndCompletedReviewAssignmentsForRound()`: `reviewMethod` open and `isConfirmedByEditor`); `FileManager`; then `AuthorResponseManager` only when `selectedReviewRound?.isAuthorResponseRequested` or `statusId ∈ {REVIEW_ROUND_STATUS_ACCEPTED, REVIEW_ROUND_STATUS_REVISIONS_REQUESTED}`; then `DiscussionManager`. That order holds since pkp/ui-library#981 (`f2a4757a`, merged 2026-11-11); before it `AuthorResponseManager` came after `DiscussionManager`. Table chrome: `AuthorResponseRequestManager.vue` (`PkpTable` label `submission.reviewRound.authorResponse` "Author Response", description `editor.submission.reviewRound.RequestAuthorResponse.description`); columns from `useReviewRoundAuthorResponseConfig::getColumns()` (`user.role.author` "Author", `editor.submission.reviewRound.responseStatus` "Response Status", and only when `reviewRound.authorResponse` `grid.columns.actions` "Actions" and, since pkp/ui-library#1023, `common.moreActions` with `headerSrOnly`, note v); rows = participants of the stage whose stage assignment's user group has `roleId === ROLE_ID_AUTHOR` (`AuthorResponseRequestManagerStore::authors`, from `GET submissions/{id}/participants/{stageId}`). Live-probed 2026-09-06 (Rule 1): the table sits after "Reviewers" and before "Review Tasks & Discussions" for every editorial role and the Funding Coordinator; the "Actions" header was then `<span class="sr-only">` and the column existed only once a response did (two headers before, three after, read again 2026-09-06; at the PR heads of note v four after, "Actions" visible); the author's card is an `h4` box (the stage's other panels are `h3`), absent before any request or decision; reached through the workflow menu from another stage the table first shows "No Items" and fills within seconds. Live-probed 2026-11-12 on OJS `main` (ojs `7fc2376322`, lib/ui-library `51f9eaa1`), two runs (Rule 1; scenarios 1 and 4's author bullets): as `author.alex` the card sits after "Revisions Uploaded" and before "Review Tasks & Discussions" on a requested round, on a "Revisions have been requested." round and on an accepted round, before and after a response and again after a reload, and is absent on a round with a review still out and on a ready round with no request; on an open-review scratch journal the author's "Reviewers" panel is absent while the open review is only submitted and shows between "Notifications" and "Revisions Uploaded" once the editor marked it "Complete" in Read Review, the card still after "Revisions Uploaded"; a completed anonymous review brings the author no "Reviewers" panel; `editor.diana`, an assigned `sectioneditor.ana` and a scratch Journal Manager see the table after "Reviewers" and before "Review Tasks & Discussions". Scenario 8's past round was not re-driven; its card comes from the same list, whose order does not depend on the round's state.

<a id="fn-d"></a>
**d** — `AuthorResponseRequestManagerCellStatus.vue`: `canRequestReviewRoundAuthorResponse` → `editor.submission.reviewRound.authorResponse.readyToInvite` "Ready to invite author" (CSS `capitalize`, so it may render with capitals) over `…editorCanRequest` "Editor can now request the author's response."; else `reviewHasResponse` → `…authorResponse.completedBy` "Response completed by {$userFullName}" (`confirmationChangedByUser.fullName`) when `dateConfirmed`, else `…authorResponse.submittedOn` "Response submitted on {$date}" (`formatShortDate(createdAt)`), with the `Badge` `…authorResponse.lastModifiedBy` "Last modified by {$userFullName}" when `lastModifiedByUser`; else `isResponseRequested` (`isAuthorResponseRequested`) → `…authorResponse.responseRequested` "Response Requested" over `…requestSentOn` "Request sent on {$date}." (`formatShortDate(dateAuthorResponseRequested)`) and `…awaitingResponse` "Waiting for the author to respond."; else `submission.dashboard.view.awaitingReviewsOrConfirmation` "Awaiting reviews or editor confirmation" (pkp/pkp-lib#13836 and pkp/ui-library#1074 for pkp/pkp-lib#13831, read and driven at the PR heads `6fe679e079` and `c8132640`, before their merge; until then `submission.dashboard.view.awaitingReviews` "Awaiting reviews"). The requested, submitted and completed branches and the badge since pkp/ui-library#1023 (note v); before it a response read "A response was submitted by {$userFullName}" and a request changed nothing. The walk of note v ran on a base without pkp/pkp-lib#13831 and so read "Awaiting reviews" for a round not ready; the PRs are rebased onto `main`, where the fallback is the text above. The cell reads the store, not the row, so every row is identical. Live-probed 2026-09-06 (Rule 2): the cells of that time seen, identical on `author.alex`'s and `author.bea`'s rows; the DOM and accessible name read "Ready to invite author" while the rendered text is "Ready To Invite Author" (tests match the DOM string).

<a id="fn-e"></a>
**e** — `AuthorResponseRequestManagerStore::canRequestReviewRoundAuthorResponse`: `!!authors.length && !reviewHasResponse && !isResponseRequested && (passesMinimumReviewsCheck || areAllReviewAssignmentsConfirmed)` (the `authors` and `isResponseRequested` terms since pkp/ui-library#1023, note v; before it `!reviewHasResponse && (…)` alone, so the button stayed enabled after a request); `areAllReviewAssignmentsConfirmed` = the round's `getActiveReviewAssignments()` (statuses not declined/cancelled) is non-empty and every status is in `ConfirmedReviewAssignmentStatuses` (`COMPLETE`, `THANKED`, `useSubmission.js`; until pkp/ui-library#1074, `CompletedReviewAssignmentStatuses`, which adds `RECEIVED` and `VIEWED`); `passesMinimumReviewsCheck` = `checkMinimumConsideredReviews()` with `contextMinReviewsPerSubmission` > 0 and at least that many `ConfirmedReviewAssignmentStatuses` (`COMPLETE`, `THANKED`). `AuthorResponseRequestManagerActionButton.vue` binds `:is-disabled="!store.canRequestReviewRoundAuthorResponse"`, and `useReviewRoundAuthorResponseConfig::getTopItems()` pushes it only when `canManageAuthorResponse()` (note v). Server twin `RequestAuthorResponse::passedValidation()`: assignments filtered `filterByIsAccepted(true)`, every one `ReviewAssignment::isCompleteAndConfirmed()` (a `dateCompleted` and `isConfirmedByEditor()`: `dateConsidered` or `dateAcknowledged`, not `considered` = UNCONSIDERED), or `OpenReviewStatusData::meetsConfiguredMinimumReviewCount()`, the minimum counting confirmed reviews (since pkp/pkp-lib#13836; before it, submitted reviews, a looser gate than the screen's), reachable only by a typed page (Rule 4a's refusal text `api.reviewRound.422.reviewAssignments`); an existing response, or (since pkp/pkp-lib#13905) a set `isAuthorResponseRequested`, answers 409 `api.409.resourceActionConflict`, checked in `RequestAuthorResponse::passedValidation()` before the readiness check; the page's `useFetch` hands a 409 to `openDialogNetworkError()`, the dialog "Error" with the response's `error` text (Rule 4a). The 409 on a round already asked, and no second email, driven 2026-12-03 by scenario 3's console request (before it, 2026-09-06, three sends on one round each answered 200 and sent an email); the dialog read in `useFetch` and `openDialogNetworkError()`, not driven. Live-probed 2026-09-06 (Rule 3; Coverage states rows 1–4): a round with no reviewer and a round with one accepted request both read "Awaiting reviews" with the button `disabled`; at the PR heads above (2026-12-07, scenario 1) a round whose one review is submitted and not confirmed reads "Awaiting reviews or editor confirmation" with the button `disabled`; a completed review beside a declined request is ready (the cancelled twin was not driven, note f-a8); on a scratch journal with `numReviewsPerSubmission: 1` a "Review Submitted" row is not enough and "Complete" (Read Review › "Mark as Complete" › the dialog "Mark this review as complete?") is.

<a id="fn-f"></a>
**f** — Page: `useReviewRoundAuthorResponseConfig::getTopItems()` → `AuthorResponseRequestManagerStore::navigateToRequestAuthorReviewResponsePage()` → `redirectToPage('reviewResponse/requestAuthorResponse', {stageId, reviewRoundId, submissionId, ret: 'dashboard/editorial?…workflowSubmissionId=…'})`. `ReviewResponseHandler::requestAuthorResponse()` renders `lib/pkp/templates/reviewResponse/requestAuthorResponse.tpl` (`<request-review-round-author-response>`, registered in `lib/pkp/js/load.js`) with `RequestReviewResponsePage::getConfig()`: `recipients` = users with an author stage assignment on `stageId`, `canChangeRecipients: false`, `initialTemplateKey: REQUEST_REVIEW_ROUND_AUTHOR_RESPONSE`, `emailTemplates` = that template plus its alternates, `attachers` = `Upload`, `FileStage` (submission files), `ReviewFiles` (this round's assignments), `Library`; breadcrumb `navigation.dashboard`, the truncated title, `editor.submission.reviewRound.requestAuthorResponse` "Request Author Response". `RequestReviewRoundAuthorResponse.vue`: `RequestResponseHeader` (`…requestAuthorResponse`, `…aboutToRequestAuthorReviewResponse`), heading `emails.modifyEmailSharedWithUser` in `class="uppercase"`, the `Composer` with `email.to` "To", `common.addCCBCC`, `email.subject`, `stageParticipants.notify.message` "Message", `common.attachFiles`; buttons `common.cancel` (warnable; `window.location.href = getReturnUrl()`: `ret`, else the page's `submissionUrl`, note f-a4) and `editor.submission.reviewRound.authorReviewResponse.submitRequest` "Submit Request" → `POST reviews/{submissionId}/{reviewRoundId}/authorResponse/requestResponse` with `{bcc, cc, locale, recipients: [], subject, body, attachments}`; on success `openDialog` `…authorReviewResponseRequestSent` / `…RequestSent.description` (`{$submissionTitle}`), `modalStyle: 'success'`, one `<a>` action, `submission.list.viewSubmissionSummary` "View Submission Summary" when `ret` is present, else `submission.list.viewSubmission` "View Submission", with `href: getReturnUrl()`, and `close: () => window.location = getReturnUrl()`. `RequestAuthorResponse` form request: `subject`, `body`, `locale` required strings; `cc`, `bcc`, `attachments` nullable arrays; attachments validated per kind. Live-probed 2026-09-06 (Rules 4, 4a; Fields rows 1–5): the page as described, browser title "Journal of Public Knowledge", breadcrumb "Dashboard / Author, {title} / Request Author Response"; an emptied subject or message posts and gets 422, shown as `openDialogNetworkError`'s generic "Error" dialog; the not-ready and holds-a-response refusals are the 422 and 409 dialogs quoted in Rule 4a, and a response on the round answers 409 before the not-ready 422, with or without `ret` (2026-09-06); the sent dialog's "View Submission Summary" is an `<a>` to `ret`, and Escape lands on `ret` too. Breadcrumb: the middle item is `PKPPublication::getTruncatedTitle()`, `getShortAuthorString()` (the first contributor's family name, with "et al." when there are more) and the title, cut at 50 characters; live-probed 2026-12-09 on OJS and OMP `main`: "Baptiste, U30 I1 S2 …" with one contributor, "Asante et al., U30 I1 S1 …" and "Eriksen et al., U30 I1 S4 …" with two, an assigned co-author not on the Contributors list not counting. Not driven: a send with CC, BCC or an attachment filled. Seen once, automation-caveated: "Submit Request" is enabled while "Message" still reads "Loading", and a press then gets the "Error" dialog (a 422 with no email).

<a id="fn-g"></a>
**g** — `PKP\mail\mailables\RequestReviewRoundAuthorResponse` (`REQUEST_REVIEW_ROUND_AUTHOR_RESPONSE`, `GROUP_REVIEW`, from `ROLE_ID_SUB_EDITOR` to `ROLE_ID_AUTHOR`, `Configurable`, `supportsTemplates`): built by `AuthorResponseManager::getMailable()` with `getConfirmedReviewAssignments()` (`filterByIsAccepted(true)`, `filterByIsConfirmedByEditor(true)`, then `isCompleteAndConfirmed()`, on the round; since pkp/pkp-lib#13836, before it `getCompletedReviewAssignments()` with `filterByCompleted(true)`). Template `emails.reviewRound.requestAuthorResponse.subject` / `.body` (`lib/pkp/locale/en/emails.po`): greeting `{$recipientName}`, the "Submit Author Response" anchor on `{$reviewRoundAuthorResponseUrl}`, `<hr>`, "The following comments were received from reviewers." and `{$allReviewerComments}`. `PKP\mail\traits\ReviewerComments::setupReviewerCommentsVariable()`: per assignment `<strong>` = reviewer full name when `getReviewMethod() == SUBMISSION_REVIEW_METHOD_OPEN`, else `submission.comments.importPeerReviews.reviewerLetter` "Reviewer {$reviewerLetter}:" (A, B…), then `submission.recommendation` "Recommendation: {$recommendation}", the `SubmissionComment` rows with `getViewable()` (the "For author and editor" text), then `getReviewFormComments()` for elements with `getIncluded()`. Live-probed 2026-09-06 (Rule 5; Coverage settings rows 5–6): the block is `<p><strong>Reviewer 1:</strong><br>Recommendation: Revisions Required</p><p>{comment}</p>` (a digit, on the page, in the email and in the author's "Notifications" window; a round with two anonymous reviews showed "Reviewer 1:" and "Reviewer 2:", once with each review first, 2026-09-06); an open review on a scratch journal (`defaultReviewMode: 'open'`) is headed `<strong>Rowan Openreviewer</strong>` with no colon; a review form (`reviewForms: [{elements: [{included: true}, {included: false}]}]`) gives `<p>Is the method sound?</p><p>Sound.</p>` on the page, while in the sent email the question sits outside any `<p>` with the answer as the paragraph under it, and omits the not-included question; no attachments; on OMP the same block reads "Recommendation:" with nothing after it.

<a id="fn-h"></a>
**h** — `isAuthorResponseRequested` is a review-round setting (`ReviewRoundDAO::getAdditionalFieldNames()`), set true by `PKPReviewController::requestAuthorResponse()` after the send, beside `dateAuthorResponseRequested` (`Core::getCurrentDate()`), and both set to null by `deleteAuthorResponse()` when the delete removed a response of the round (pkp/pkp-lib#13905 for pkp/pkp-lib#13876, before which the flag was never cleared; the condition since pkp/pkp-lib#13987 for pkp/pkp-lib#13985, note l); both exposed per round by `PKP\submission\maps\Schema::getPropertyReviewRounds()` together with `authorResponse` (`ReviewRoundAuthorResponseResource`), with no role check of their own. Live-probed 2026-12-04 (Side effects "The round is marked as asked"), OJS `main` (ojs `7e5d178d9d`, lib/pkp `14be02ceee`), as a scratch journal's Section Editor: `GET submissions/{id}` `reviewRounds[]` read both null before the request, `isAuthorResponseRequested` true and `dateAuthorResponseRequested` "2026-12-04 12:27:27" (`Y-m-d H:i:s`) after it, and both null after a delete. Since pkp/ui-library#1023 the editors' cell reads `dateAuthorResponseRequested` (note d) and the author's status box `isAuthorResponseRequested` (note v). Card `AuthorResponseManager.vue`: heading `submission.reviewRound.authorResponse`, text `editor.submission.reviewRound.responseWasSubmitted` when `reviewRound.authorResponse` else `submission.reviewRound.respondToReviews` "Respond to Reviews", button `…viewSubmittedResponse` "View Submitted Response" / `…authorReviewResponse.submit` "Submit Response". The Request Revisions email: `PKP\mail\mailables\DecisionRequestRevisionsNotifyAuthor` uses `ReviewRoundAuthorResponse::setupReviewAuthorResponseVariable()` and the template `emails.editorDecisionRevisions.body` carries the same "Submit Author Response" anchor. Live-probed 2026-09-06 (Rule 6; Coverage states rows 8–9): the card on a requested round, on a `requestRevisions` round without a request, and on an `accept` round without a request, whose "Status" box reads "The submission is currently in the Copyediting stage." for `author.alex` and `manager.maya` alike; after a delete the card read "Respond to Reviews" again and a second response was accepted (before pkp/pkp-lib#13905; re-driven 2026-12-03 at pkp/ojs#6130 `7b961ed214`, lib/pkp `04cdcf19ae`: after the delete the requested round shows the author no card, and a new request brings it back, scenario 3); on the `requestRevisions` round with no request, the card was gone once the author uploaded a revision (status "Revisions have been submitted and a decision is needed."), note f-a7. Read 2026-12-07 on PKP's dataset (OJS `main` `9e3ce0d0ef`, five runs; Rule 6): submission 1, accepted from round 1 and since moved to Production, shows `amwandenga` the card "Respond to Reviews" while the round's status box reads "The submission is currently in the Production stage." for him and for `dbarnes` alike.

<a id="fn-i"></a>
**i** — `PKP\mail\traits\ReviewRoundAuthorResponse::setupReviewAuthorResponseVariable()`: `{$reviewRoundAuthorResponseUrl}` = `dashboard/mySubmissions?workflowSubmissionId={id}&workflowMenuKey=workflow_{stageId}_{reviewRoundId}&reviewResponseAction=respond`. `AuthorResponseManager.vue` watches `isReady` (round, publication and submission loaded) and, when `queryParamsUrl.reviewResponseAction === 'respond'`, calls `openReviewResponseFormModal()`; `cleanQueryParams()` nulls the parameter on success and on close. The `workflowMenuKey` handling is the dashboard's (`dashboardPageStore.js`). Live-probed 2026-09-06 (Rule 7): signed in, the href lands with the window open; "Cancel" drops `reviewResponseAction` from the address and a reload opens the round without the window; signed out, Login shows with `source=` carrying the address and the sign-in lands on the same screen with the window open. Seen once, not re-driven in a fresh session: the href still opened the window after a response existed, in its "cannot be edited" state.

<a id="fn-j"></a>
**j** — `AuthorResponseFormModal.vue`: title `submission.reviewRound.submitYourResponse` when `isAuthor` (`hasCurrentUserAtLeastOneAssignedRoleInStage(…, [ROLE_ID_AUTHOR])`), description `submission.reviewRound.authorResponse.note` (no response) or `…authorCannotEdit` (response exists); submit label `submission.reviewRound.authorReviewResponse.submit` for non-editors, `common.cancel`. Submit `POST reviews/{submissionId}/{reviewRoundId}/authorResponse` → `PKPReviewController::submitAuthorResponse()` (`AuthorResponse::create()` with the current user as `userId`, then `associateAuthorsToResponse()`); `onSuccessFn` triggers `triggerDataChange()` and closes. Live-probed 2026-09-06 (Rules 8, 9; Actors rows 3–5): the intro texts verbatim (the same on an open, form-based round); the re-read window's box is still `contenteditable` and the tick can be removed, with "Submit Response" `disabled` throughout and nothing saved on "Cancel"; `author.bea` sees the flipped card with "View Submitted Response" only. Live-probed 2026-12-07 on PKP's dataset (OJS `main` `9e3ce0d0ef`, `amwandenga` on submission 1, five runs; Rules 8, 9): the window, intro and fields as described, the "Authors" boxes "Alan Mwandenga", "Amina Mansour", "Nicolas Riouf"; "Submit Response" answered 200, closed the window with no notice and flipped the card to "A response was submitted by Alan Mwandenga"; the re-read intro verbatim, a picture pasted there accepted (note f-a14) with "Submit Response" still disabled, and "Cancel" leaving the stored text unchanged. Since pkp/ui-library#1023 "View Submitted Response" opens `AuthorResponseViewModal.vue` (`useAuthorResponseForm(…, {inDisplayMode: true})`, the form `display-only`): the same title and `…authorCannotEdit` intro, no info block and no buttons for an author (note v). Live-probed 2026-12-11 (Rule 8a only) on OJS `main` (ojs `8e9a4c06ac`, lib/pkp `6d030f98dd`, ui-library `964319d1`), two runs on reset scratch journals with the same outcome, and once on OJS `ore` (ojs `93309f3617`, ui-library `5b01776b`, carrying pkp/ui-library#1082, the port of #1023) with the same outcome, as the Author of a scratch journal's submission whose round held two confirmed reviews and a sent request: opened and cancelled with nothing typed, the window closed with no dialog; with "Draft text the author abandons." typed, "Cancel" left the window open under the dialog "Warning" / "The data on this form has changed. Do you wish to continue without saving?" with "Yes" and "No"; "No" closed the dialog with the window still open, and a second "Cancel" asked again; "Yes" closed the window, and reopened through the card's "Submit Response" its box was empty; no failed request and no page error. The question is `useFormChanged(form, [], {warnOnClose: !inDisplayMode})` in `useAuthorResponseForm.js` (`confirmClose()`), which the author's window shares with "Modify Author Response" since pkp/ui-library#1023 (note v); seen 2026-11-12, before it, "Cancel" closed the author's window with no question.

<a id="fn-k"></a>
**k** — `useReviewRoundAuthorResponseConfig::getAuthorItemActions()`: no actions without a response; with one, `common.view` "View" (`responseView`), then, only for `canManageAuthorResponse()` (note v), `common.delete` "Delete" (`responseDelete`, warnable) and, with `dateConfirmed`, `editor.review.revertDecision` "Revert Decision" (`responseRevert`), each `disabled: submittingUser.id !== authorUser.id`; `getAuthorItemPrimaryActions()` gives the submitter's row `…authorResponse.viewResponse` "View Response"; rendered by `AuthorResponseRequestManagerCellMoreActions.vue` (`DropdownActions` labelled `common.moreActions` "More Actions", ellipsis). Since pkp/ui-library#1023 `responseView()` opens the read-only `AuthorResponseViewModal.vue` and the edit window is `AuthorResponseFormModal.vue` behind "Modify Response" (note v). Before it, the editor window: title `submission.reviewRound.authorResponseToReviews` "Author Response to Reviews", description `submission.reviewRound.authorResponse.noteForEditor` (then with `{$userFullName}`), submit label `common.save` when `isEditor`; `PUT reviews/{submissionId}/{reviewRoundId}/authorResponse/{responseId}` → `PKPReviewController::editAuthorResponse()` updates `authorResponse` and re-associates the authors; `userId` (the submitter) is untouched, hence the unchanged name. Live-probed 2026-09-06 (Rule 10; Actors rows 5–6): "More Actions" on both author rows, "View" and "Delete" `aria-disabled` on the non-submitter's, "Delete" styled `text-negative`; the editor's "Save" greys with the box unticked; the saved text is what the author's window then shows; `assistant.rita` gets the same title and note with a `disabled` "Submit Response" and no "Save". Live-probed 2026-12-07 on PKP's dataset (OJS `main` `9e3ce0d0ef`, five runs; Rule 10): `dbarnes`'s one author row reads "Alan Mwandenga · A response was submitted by Alan Mwandenga" with "More Actions"; "View" opens the window with the note naming Alan Mwandenga, the two fields, "Cancel" and "Save"; with a picture pasted and nothing saved, "Cancel" closes at once with no browser or page prompt and the stored text unchanged (before pkp/ui-library#1023; since it the view is read-only and the edit window asks Rule 10c's question, note v). The greying on a non-submitter's row was not re-read (the dataset's round has one author row), nor at the PR heads of note v, where the walked rounds had one author row; it is read in `getAuthorItemActions()`, as is "View Response" on the submitter's row alone.

<a id="fn-l"></a>
**l** — `AuthorResponseRequestManagerStore::responseDelete()`: `openDialog({title, message, modalStyle: 'negative', actions: [submission.reviewRound.authorResponse.delete.button (warnable) → DELETE reviews/{id}/{roundId}/authorResponse/{responseId}, common.cancel]})`, then `triggerDataChange()`; title and message are `submission.reviewRound.authorResponse.delete.title` / `.message`, or their `.publiclyVisible` twins when `isAuthorResponsePublic()` (`useAuthorResponse.js`: `isPublic && dateConfirmed`, the publication's status not read), since pkp/ui-library#1100 with pkp/pkp-lib#14045 (note x); before it `common.delete` / `common.confirmDelete` with `common.ok`. `PKPReviewController::deleteAuthorResponse()` deletes by round and response id, after checking (since `pkp/pkp-lib#13510`, 2026-10-20) that the round belongs to the authorized submission; since pkp/pkp-lib#13905 it then sets `isAuthorResponseRequested` and `dateAuthorResponseRequested` to null and saves the round; since pkp/pkp-lib#13987 (for pkp/pkp-lib#13985) only when the delete removed a row, else it answers 404 `api.404.resourceNotFound` and saves nothing (from pkp/pkp-lib#13905 to it the round was cleared and 200 answered whatever the delete removed: retired A13), so a requested round's card goes (the author's config, note c, reads the flag) and a new `POST …/requestResponse` is accepted; a round shown by its status (`REVISIONS_REQUESTED`, `ACCEPTED`) keeps the card, by code. Live-probed 2026-09-06 (Rule 11; Actors row 7): the dialog's confirm button (then "OK") is `text-negative` and precedes "Cancel"; after "OK" the settled read still shows the old cell and the table changes by itself within 15 s (a test polls for "Ready to invite author"); after a reload no row has "…"; the Funding Coordinator's `DELETE` answers 401 and the dialog turns into "Error" / "The current role does not have access to this operation." with the response intact for `manager.maya`. A delete that removes nothing, driven 2026-12-08 at the PR head `4d78e8b4d4` of pkp/pkp-lib#13987 (OJS pkp/ojs#6198 `fb1213a20a`; OMP with the PR in `lib/pkp`; OJS `ore` at pkp/pkp-lib#13990 `910e080f24`), before its merge: on a scratch journal and press (`shared/playwright/checks/sync/pkp-lib-13905/stray-delete.js`) `DELETE …/authorResponse/999999` and a second `DELETE` of a response already deleted and asked for again each answered 404 `{"error":"The requested resource was not found."}`, `isAuthorResponseRequested` stayed true with its date, the author's card kept "Submit Response" and the author's answer was accepted (200), while the first, real delete still cleared both (200); on PKP's default dataset, OJS (`walk.js`, `MODE=nb`), `dbuskins`'s window loaded before `dbarnes` deleted John Novak's response and asked again showed the dialog "Error" / "The requested resource was not found." with "OK" after "Delete" › "OK", and `jnovak` kept the card "Respond to Reviews" with "Submit Response", the newest request e-mail's "Submit Author Response" opening "Submit Your Response to Reviewer Feedback". The store calls `triggerDataChange()` only on success, so that window's row stays until a reload (by code). At the PR's base the same calls answered 200 and cancelled the request (2026-12-04 to 2026-12-07).

<a id="fn-m"></a>
**m** — One `AuthorResponse` per round (`AddResponse::passedValidation()` 409 on an existing one; `Schema::getPropertyReviewRounds()` maps `first()` per round). The editorial config pushes `AuthorResponseRequestManager` for whichever round is selected (note c), and `canRequestReviewRoundAuthorResponse` reads that round's assignments, so a past round's button follows Rule 3. Live-probed 2026-09-06 (Rule 12; Coverage states row 15): two rounds seeded as `decisions: ['sendExternalReview']` with two `reviewRounds[]` entries (round 1 completed, round 2 accepted): round 1 ready and requested, its response readable under "View" after "Review Round 1" is chosen in the workflow menu, round 2 "Awaiting reviews" with no card for the author; the author's round 1 status box reads "The submission has been advanced to the next round of review."; an accepted submission's Copyediting and Production stages show nothing of the response.

<a id="fn-n"></a>
**n** — Recipients: `RequestReviewResponsePage::getAssignedAuthors()` and `AuthorResponseManager::getAssignedAuthorIds()` both read `StageAssignment` rows with `ROLE_ID_AUTHOR` on the review stage. `AuthorResponseManager` uses `PKP\decision\types\traits\NotifyAuthors::sendAuthorEmail()`: `Mail::send()` to those users, then, when `$context->getData('notifyAllAuthors')` (`PKPEmailSetupForm`, label `manager.setup.notifyAllAuthors` "Notify All Authors", options `…allAuthors` / `…assignedAuthors`, schema default true), a `DecisionNotifyOtherAuthors` mailable per publication author with an email not among the assigned authors' addresses, body = that template with `{$messageToSubmittingAuthor}` = the editor's body. "Authors" options: `publication.value.authors` from `GET submissions/{id}/publications/{publicationId}` (the round's `publicationId` or the current one). Live-probed 2026-09-06 (Rule 13; Side effects bullet 2; Coverage settings rows 3–4): with `author.bea` assigned, one message with both in the To header and a greeting naming both, in either order across runs; on a scratch journal a contributor added through Publication › Contributors › "Add Contributor" (no account) receives the copy with the request's own subject and the two wrapper sentences quoted in Side effects; the setting lives under "Editorial Decisions" on the Emails tab with the question "Who should receive a notification email when an editorial decision is recorded?", and with the second radio saved the contributor's mailbox stays unchanged on a second send. `NotifyAuthors::sendAuthorEmail()` looks the assigned authors up with `Repo::user()->get()` and drops the nulls, so an author whose account is disabled receives nothing (note u). Re-probed 2026-12-09 on a scratch OJS journal (Rule 13; Side effects bullets 1–2): one message with both assigned authors in its To header, the greeting naming them in either order, the copy to a contributor without an account at the default and none at the second radio.

<a id="fn-o"></a>
**o** — Address `{journal}/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId={round}&submissionId={id}[&ret=…]` (`lib/pkp/pages/reviewResponse/index.php`). Roles per note a; a role outside the assignment gets the handler's standard access denial; `ReviewRoundRequiredPolicy` returns 404 for an unknown round, and `requestAuthorResponse()` throws `NotFoundHttpException` when the round's submission is not in the current context. `ret` handling per notes f and f-a4. Live-probed 2026-09-06 (Rule 14; Actors row 8): `author.alex`, `reader.rosa`, `reviewer.julia` and `assistant.rita` land on `user/authorizationDenied?message=user.authorization.roleBasedAccessDenied`, and so do an unassigned scratch `sectionEditor` (OJS, OMP) and `guestEditor` (OJS); `reviewRoundId=99999`, or another submission's round id, on `…?message=user.authorization.invalidReviewRound` ("Invalid review round."); `manager.maya` without `ret` gets the page, and each "Submit Request" there sent a real email; the same on OMP (`editor.diana`).

<a id="fn-p"></a>
**p** — `NotifyAuthors::sendAuthorEmail()` logs the mailable with `Repo::emailLogEntry()->logMailable(SubmissionEmailLogEventType::EDITOR_NOTIFY_AUTHOR, …)`, the event type `WorkflowListingEmails.vue` lists (review stage spec note k). No `Notification` and no mailable is created by `submitAuthorResponse()`, `editAuthorResponse()` or `deleteAuthorResponse()`, and none by `requestAuthorResponse()` beyond the email log (grep of `lib/pkp/classes/notification`, `classes/observers` for `authorResponse`: nothing). Since pkp/pkp-lib#13869 (for pkp/pkp-lib#13526) each of `requestAuthorResponse()`, `submitAuthorResponse()`, `editAuthorResponse()`, `editAuthorResponseConfirmation()` and `deleteAuthorResponse()` writes a `Repo::eventLog()` entry against the submission once its validation has passed, `SUBMISSION_LOG_REVIEW_AUTHOR_RESPONSE_{REQUESTED,SUBMITTED,MODIFIED,CONFIRMED,UNCONFIRMED,DELETED}` with the settings `reviewRoundId`, `reviewRoundNumber` and (but the request) `authorResponseId`, the message `submission.event.review.authorResponse.*`; the confirmation writes none when it returns early (a confirm of a confirmed response, a revert of a reverted one), and `editAuthorResponse()` none when neither the text (compared with `!=`, so a language sent `''` and stored null is no change) nor the associated authors' names changed. The submitted and modified entries carry `data`, a JSON object whose `changes` (`SubmissionGenericFieldChange::CHANGES_KEY`) lists one `PKP\log\event\SubmissionGenericFieldChange` per field, serialized with all five keys `label`, `labelKey`, `type` (`text` or `list`), `old` and `new`, null when unset (the text, `submission.event.field.authorResponse`; the names, `submission.event.field.associatedAuthors`, `type` `list`; the submitted entry's `old` null; a modified entry only the changed fields); `EventLogGridRow` gives both "View changes" (`common.viewChanges`, the author-editor gate of the review lines), opening `view-review-change` until pkp/pkp-lib#14059 (for the same issue): since it, `GenericSubmissionChangeLinkAction` opens `submission-event-log-grid/view-generic-submission-change` (`SubmissionEventLogGridHandler::viewGenericSubmissionChange()`, the roles of the grid's `fetchGrid`; the entry looked up by `logEntryId` and refused with "The requested resource was not found." unless its assoc is the authorized submission), in a window titled "View changes" (`common.viewChanges`, intended: taslangraham in the thread 2026-12-17, "the generic window will be showing more than just review related items"), while the four reviewer-edit lines keep `view-review-change` and "View Review"; driven at the PR head `644c7c4fd4`, before its merge (PR review round 2, 2026-12-17, OJS and OMP, `shared/playwright/checks/sync/pkp-lib-14059/walk.js`, run `.reports/pr14059/head2/`): the submitted line's window read "Author Response", the text, "Associated Authors", the modified line's "Updated Value" and "Previous Value", each the same after a later confirmation, and another submission's entry asked for under this one's id was refused. Rendered by `SubmissionGenericFieldChangedEventLogFormatter`, which validates the stored data (`rules()`) and maps each change back to a `SubmissionGenericFieldChange` ("Updated Value" / "Previous Value" headings only when an entry has a non-null `old` and a non-null `new`; a multilingual value with more than one language filled shows each under `Locale::getMetadata()`'s display name, otherwise the best localized one). Driven at the PR head `aea276a3da`, before its merge (PR review round 3, 2026-12-16; OJS and OMP, `lib/pkp` at the head, which sits on the apps' pointer `0b15e76fd8`; `shared/playwright/checks/sync/pkp-lib-13869/walk.js`, `ui-save.js`; runs `.reports/pr13869/head3/`, `.reports/pr13869/uisave3/`; the same results at round 2's head `31402fa6a3`): request, a bilingual response, a French-only edit, an edit of the English text and the ticked authors, an unchanged save, confirm twice, revert, delete twice wrote seven History lines (requested, submitted, modified twice, confirmed, reverted, deleted), each naming round 1; "View changes" on the submitted line listed English and French under their names and "Associated Authors", on the French-only edit's line only "Author Response" with both languages under "Updated Value" and "Previous Value"; through the screens (OJS) the editor's "View Response" › "Modify Response" › "Modify Author Response" › "Save Changes" with nothing changed, on an English-only response (the form sends `fr_CA` null, the author's submit `''`) and on a bilingual one, wrote no line. Merged as `cf1c2c6008` (2026-12-16). Driven at OJS `9d26fe3a2e` (2026-12-16, scenarios 9 and 10's tests): the modify form offers a language tab only on a journal whose submissions take a second language (`supportedSubmissionLocales` beside `supportedFormLocales`; the seeded journal's form shows "Author Response" alone); its "French" tab sets a box headed "French" beside "Author Response", and a save with that box alone typed into lists both languages under their names in "View changes" over the English alone; an authors-only save lists "Associated Authors" alone. Before that change, live-probed 2026-09-06 (Side effects bullets 1, 4, 6): the author's "Notifications" list holds one `listitem` per send, each opening the "Notifications" window with the email and its link; "Activity Log & Notes" › History gained "An email has been sent: Request For Author Response To Reviewer Feedback" per send and nothing for the submit, edit, delete or re-submit; "Tasks" reads "No Items" for `editor.diana`; Mailpit counts for `editor.diana` and `sectioneditor.ana` on the title stayed 0 through every author action.

<a id="fn-q"></a>
**q** — `AuthorResponse::isPublic()`: true when the round's non-declined, non-cancelled `review_assignments` rows all have `is_review_publicly_visible` set; surfaced in `ReviewRoundAuthorResponseResource` as `isPublic` and consumed by `lib/ui-library/src/frontend/components/PkpOpenReview/PkpOpenReviewAuthorResponseContent.vue`. `AuthorResponse` carries no DOI: pkp/pkp-lib#13530 removed the `doiId`, its `doi_id` column (from a fresh install and from the 3.6 upgrade) and the author-response DOI kind (read at the PR head `4ab9e1dc2a`, before its merge). No screen in this feature shows either. The open peer review record is `GET api/v1/peerReviews/open/submissions/{submissionId}` (OJS only, signed out); `SubmissionPeerReviewResource` adds the round's response only when it is `isPublic` and confirmed (note t). The status rules of pkp/pkp-lib#13831 (`PKP\peerReview\OpenReviewStatusData`, `OpenPeerReviewVersionRules`, `PeerReviewLoader`; Coverage, Planned) were driven state by state at the PR heads `6fe679e079` and `c8132640` (2026-12-07) and again at `b10184f621` (2026-12-09, before the merge as `53ea785aa8`) on PKP's test dataset with `shared/playwright/checks/sync/pkp-lib-13836/ac.sh`. OJS `ArticleHandler` builds an `OpenReviewComponent` (on `SubmissionPeerReviewResource`) for every article page, but only the Eidos theme's `plugins/themes/eidos/templates/components/article/tabs.blade` draws it, under the context's `defaultReviewPublicVisibility`; the default theme's templates never read `openReviewConfig`. Live-probed 2026-12-07 on PKP's dataset (OJS `main` `9e3ce0d0ef`, five runs; Side effects "A flag for the article page"), submission 1's three round-1 reviews made completed, publicly visible and considered in the database and the response confirmed by `dbarnes` (`PUT …/confirmation` `{markAs: confirmed}`, 200): the signed-out record `GET api/v1/peerReviews/open/submissions/1` answered 200 with one round carrying `authorResponse.response.en`; the default theme's article page held neither "Review" nor "Response" in its text; with "Eidos" chosen (Settings › Website › Appearance › Theme) and "Make reviewer comments publicly visible with published content" ticked (Workflow › Review › Setup), the page's "Peer Review" tab held one item "Author Response" / "Alan Mwandenga on December 7, 2026" / "View Response" opening the response's text; without that box ticked, no "Peer Review" tab.

<a id="fn-s"></a>
**s** — Scenario tooling. Ready accounts: `editor.diana` (Editor; manager level), `manager.maya` (Journal Manager), `sectioneditor.ana` (Section Editor of "Articles"), `assistant.rita` (Funding Coordinator, review-stage access), `reviewer.julia` and `reviewer.paul` (Reviewers), `author.alex` (submitter) and `author.bea` (co-author with an account, never a contributor); passwords per `docs/process/users.md`. A submission in review: `POST scenarios/submission` `{submitter: 'author.alex', decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: 'reviewer.julia', status: 'accepted'}]}], participants: [{username: 'sectioneditor.ana', role: 'sectionEditor'}]}`. A review that is in: `status: 'completed'`, with the optional `recommendation` (OJS only: `accept` by default, `pendingRevisions` = "Revisions Required") and `comments` (the "For author and editor" text; default "Seeded review comments for {tag}."); the seed runs the reviewer wizard's own steps, so the app's "Review complete…" and "Thank you for your submission…" emails go out and a mailbox count is matched by the submission title. The round id for a typed address comes from the seed response (`reviewRounds[].id`). Scenario 1: two submissions, one `accepted`, one `completed` with `recommendation: 'pendingRevisions', comments: 'The method needs a control group.'` beside `{username: 'reviewer.paul', status: 'declined'}` in the same `reviewers[]`; the seeded journal's review mode is anonymous, so the email's heading reads "Reviewer 1:"; a test waits for the composer (the iframe present and "Loading" gone) before "Submit Request", and reads the sent email by the submission title in `author.alex`'s mailbox; each press with an emptied field is answered with that field's error and sends no email (note f-a5), and the mailbox is counted by the submission title after that bullet's "Cancel"; the request's date in the row is the day of the send in the install's time zone, in the short date format (note d), the same day `GET submissions/{id}` reads in `reviewRounds[0].dateAuthorResponseRequested` ("Y-m-d H:i:s", note h). Scenario 2: scenario 1's ready submission after one request; the signed-out click on the email's button is a fresh browser context opening the href; `editor.diana`'s mailbox is counted by the submission title before and after. Scenario 3: scenario 2's state (the request sent and `author.alex`'s response submitted through the window); after "Delete" › "OK" a test polls the table for "Ready to invite author" (note l); the response's id is `reviewRounds[0].authorResponse.id` of `GET submissions/{id}`, and `GET reviews/{submissionId}/{reviewRoundId}/authorResponse/{responseId}` from `author.alex`'s page after "Save Changes" carries no `lastModifiedByUser` key (from `manager.maya`'s page it carries `lastModifiedByUser.fullName` of `manager.maya`, what "Last modified by" shows; note t); after the new request, `POST reviews/{submissionId}/{reviewRoundId}/authorResponse/requestResponse` and then `DELETE reviews/{submissionId}/{reviewRoundId}/authorResponse/{responseId}` with that same id go from `manager.maya`'s page as scenario 6's do, answered 409 (note e) and 404 (note l); the dates in the rows are today's in the short date format (note d), the date box's in the short date-and-time format (note v); the dashboard bullets read `manager.maya`'s "All Active" view (not assigned to the submission, so not "Assigned to me"); after the first "Mark as Complete" the same `GET` from `author.alex`'s page carries `dateConfirmed` (the completion date; `createdAt` is the submit date) and none of `dateReverted` (the revert date), `confirmationChangedByUser` (the editor who completed it) and `lastModifiedByUser`, each key absent, not null (note t). Scenario 4: `decisions: ['sendExternalReview']` with the reviewer `completed` and `{username: 'author.bea', role: 'author'}` in `participants`, then the Request Revisions decision recorded by `manager.maya` through the wizard, as scenario 7's press decision is, which sends the decision email the Author's bullet reads in `author.alex`'s mailbox by the submission title (a seeded `requestRevisions` sends none); the co-author opens the round from My Submissions; the co-author is a stage assignment, not a contributor, so the "Authors" boxes show one name. Scenario 5: `POST scenarios/context` with `review: {numReviewsPerSubmission: 1, defaultReviewMode: 'open'}` and `users[]` holding a `manager`, two `externalReviewer`s and an `author`, then a submission with the first reviewer `completed` (`recommendation: 'pendingRevisions', comments: 'Shorten the introduction.'`) and the second `accepted`; a submission seeded after the mode is set carries open as its assignments' review type (seed-facts 2026-09-05), so the email's block is headed with the first reviewer's full name and no colon (note g); a roster reviewer named on a scratch context is assigned but not enrolled (seed-facts 2026-09-05), hence the throwaway reviewers. Scenario 6: scenario 1's ready shape without the declined reviewer (section "Articles", `sectioneditor.ana` assigned) plus `{username: 'assistant.rita', role: 'funding'}` and `{username: 'author.bea', role: 'author'}` in `participants`; the one request email is found in `author.alex`'s and `author.bea`'s mailboxes by the submission title (both addresses sit in its To header, note n); the wrong-round address uses `reviewRoundId=99999`; the second submission is `author.alex`'s, seeded like the first with `reviewer.paul` `completed` and `confirmed: true` and with `{username: 'author.bea', role: 'author'}` and `{username: 'assistant.rita', role: 'funding'}` in its `participants` (the Section Editor not), its request sent by `manager.maya` through "Request Response" › "Submit Request" and `author.alex`'s response written through the window with the one box ticked; the scratch journal is `POST scenarios/context` with `users[]` holding an `externalReviewer` and an `author`, a submission by that author with the reviewer `completed`, its request sent by `admin` (a manager in every scratch context) through the page and its author's response written through the window; the six requests are sent from the signed-in page's console with the page's CSRF token, `DELETE` and `PUT reviews/{submissionId}/{reviewRoundId}/authorResponse/{responseId}` (notes l, k; the `PUT` body `{authorResponse: {en: 'Rewritten from another submission.'}, associatedAuthorIds: [the other submission's author]}`, note b) and `POST reviews/{submissionId}/{reviewRoundId}/authorResponse/requestResponse` (`{subject, body, locale}`, note f), with scenario 6's submission id and the other round's id and response id from the seed and the other submission's `reviewRounds[]` (note h), read as `admin`; a test counts any answer outside 2xx as refused, and the mailboxes by the other submissions' titles; the Journal Manager's real-round address is opened without `ret`. The third and fourth submissions are `author.alex`'s, each seeded by the general recipe above with `reviewer.julia` `completed` and `confirmed: true` and a title of its own; the Journal Manager types their addresses without `ret` (note f-a4), the round ids from the seed, and a test counts the two request emails in `author.alex`'s mailbox by those titles. The Funding Coordinator's dashboard is `assistant.rita`'s landing view, "Assigned to me". Scenario 7: OMP `decisions: ['sendExternalReview']` with `reviewRounds: [{stage: 'external', reviewers: [{username: 'reviewer.julia', status: 'completed'}]}]` (no `recommendation` on a press) and the Request Revisions decision recorded by `editor.diana` through the wizard ("Require New Review Round" › "Next", "Notify Authors", "Notify Reviewers", "Record Decision"), which sends the decision email the scenario reads; OPS a plain submitted preprint (OPS refuses `reviewRounds`), with `manager.maya` as Preprint Server Manager, `sectioneditor.ana` as Moderator and `author.alex` as its Author, the address typed with `stageId=3&reviewRoundId=1`. Scenario 8: `decisions: ['sendExternalReview']` with two `reviewRounds[]` entries, `[{reviewers: [{username: 'reviewer.julia', status: 'completed', confirmed: true}]}, {reviewers: [{username: 'reviewer.paul', status: 'accepted'}]}]`: the decision seeds the first entry into round 1 and the entry left over builds round 2 (the shape note m relies on; seed-facts 2026-09-06), so round 1 is the past round and round 2 the current one; the response is written through the window on round 1, never seeded; the request email is read in `author.alex`'s mailbox by the submission title. Scenario 9: `POST scenarios/context` with `review: {defaultReviewPublicVisibility: true}` and `users[]` holding a `manager`, an `externalReviewer` and an `author`, then a submission by that author with the reviewer `completed` and `confirmed: true`; the builder gives each request the context's `defaultReviewPublicVisibility`, so the one review is public and so is the response (note q); the request is sent by the manager through "Request Response" › "Submit Request" and the response written by the author through the window with the one box ticked, never seeded; the reads by id are scenario 3's `GET`, from the manager's page, `dateReverted` set after the first revert (with `dateConfirmed` null) and, the key still present, null after the second "Mark as Complete" with a new `dateConfirmed` (notes t, v). Scenario 10: `decisions: ['sendExternalReview']` with `reviewer.julia` `completed` and `confirmed: true`, `{username: 'author.bea', role: 'author'}` in `participants` and `contributors: [{givenName: 'Bea', familyName: 'Author', email: 'author.bea@mail.test'}]`, so `author.bea` is an assigned author and, under her own name and address, a contributor after `author.alex`'s own entry (the shape of note w's second author); the request is sent by `manager.maya` through "Request Response" › "Submit Request" and the response written by `author.bea` through the window, never seeded; each author's read is a fresh load of the round from My Submissions, never a page opened before the editor's action; the dates are today's in the short date format (note d). Emails are read in Mailpit by recipient address (PRINCIPLES A8; the roster mailboxes are shared, so a test matches the submission title in the subject line's body or uses a throwaway author). The request page's address: `…/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId={id}&submissionId={id}` (on a press `stageId=3` is External Review).

<a id="fn-t"></a>
**t** — pkp/pkp-lib#13620 (for pkp/pkp-lib#13593), merged 2026-11-17 as lib/pkp `2f2c07fea7`, with pkp/ojs#5985 `0b12d7646e`, OMP `5b348c3f3` and OPS `79f7713367` (each adding `I13593_AddDateConfirmedAndDateRevertedToReviewRoundAuthorResponses` to `upgrade.xml`). Routes in `PKPReviewController::getGroupRoutes()`: `GET {submissionId}/{reviewRoundId}/authorResponse/{responseId}` (`getAuthorResponse()`; role gate manager, site admin, sub editor, author, then `ReviewRound::canUserAccessAuthorResponses($user, [ROLE_ID_SUB_EDITOR, ROLE_ID_AUTHOR], $context)`: the manager role in the context or site admin, or a `StageAssignment` with one of the roles on the round's stage in the context) and `PUT …/{responseId}/confirmation` (`EditAuthorReviewResponseConfirmation`: role gate manager, site admin, sub editor; `markAs` `confirmed` or `reverted`; the round must belong to the submission of the request's context and hold the response; then `canUserAccessAuthorResponses(…, [ROLE_ID_SUB_EDITOR], …)`, else 403; a revert of a response neither confirmed nor reverted answers 422 `api.reviewRound.422.authorResponse.revert`). `editAuthorResponseConfirmation()` returns the response unchanged when confirming a confirmed one or reverting a reverted one, else writes `dateConfirmed` now and `dateReverted` null, or the reverse, and the setting `confirmationChangedByUserId`. `ReviewRoundAuthorResponseResource` (since pkp/pkp-lib#13905, `04cdcf19ae`, 2026-12-03, for pkp/pkp-lib#13876) adds `dateReverted`, `confirmationChangedByUser` and `lastModifiedByUser` (each `userId`, `fullName`) only when the signed-in user passes `canUserAccessAuthorResponses(…, [ROLE_ID_SUB_EDITOR], …)`, and `dateConfirmed` also when they pass `canUserAccessAuthorResponses(…, [ROLE_ID_AUTHOR], …)` (an author stage assignment on the round's stage); before it, all three confirmation keys went to the first check only. `editAuthorResponse()` writes `lastModifiedById` as the signed-in user; nothing else sets it, so it is null until an editor's "Save Changes". The keys reach every read built on the resource: the `GET` by id, the submissions API's `reviewRounds[].authorResponse` (note h) and, for a signed-in user, the open peer review record. Read in the code 2026-12-04 (Rules 15a, 15b; Actors row "Read one response by its id"); the screens that show the keys since pkp/ui-library#1023 are note v's; seen 2026-12-04 only in the author's own answer to a submit (`POST …/authorResponse/`, note l's probe of 2026-12-04), which carried `dateConfirmed` (null) and none of `dateReverted`, `confirmationChangedByUser` and `lastModifiedByUser`. `SubmissionPeerReviewResource` lists `authorResponse` only when `isPublic && isConfirmed`; the JATS template plugin's `PeerReview` builds on it. `editAuthorResponse()` leaves the confirmation as it is. Columns `date_confirmed`, `date_reverted` on `review_round_author_responses` (install migration; the upgrade above, run on PKP's 3.5 dataset for OMP and OPS on 2026-11-18: both columns present). Walked 2026-11-18, before pkp/pkp-lib#13905, at the merged tips on PKP's default dataset, OJS, each run from a fresh reset (`shared/playwright/checks/sync/pkp-lib-13620/completion.js`; regression read rr13593): with one public review of three, the signed-out record's `authorResponse` stays null before and after `dbarnes` confirms, reverts and confirms again; with all three public, null until confirmed, listed after (`isPublic` true, keys `id`, `reviewRoundId`, `response`, `associatedAuthors`, `submittedByUser`, `isPublic`, `createdAt`), null after the revert. The submissions API gave the assigned author `amwandenga` and the reviewer `amccrae` the same seven keys, `dbarnes` also the three confirmation keys. The same walk drove the refusals: the GET answers 200 to `dbarnes`, `dbuskins` (assigned Section Editor) and `amwandenga` (assigned author, without the three confirmation keys), 401 "The current role does not have access to this operation." to `minoue` (unassigned Section Editor), `ccorino` (another submission's author) and `amccrae` (reviewer), 401 signed out, 404 with another submission's round either way; the PUT answers 401 to the author and to `minoue`, 422 to a `markAs` other than the two ("The selected mark as is invalid.") and to another submission's round, and 422 "Only confirmed author responses can be reverted." to a revert of a response never confirmed; `dbuskins` confirms (200), `dbarnes` confirms again (200, the same date and editor), reverts, `dbuskins` reverts again (200, unchanged), `dbarnes` confirms again (revert date cleared). The PR review drove the same at the heads `d7c6c3bc06` and `b0145df8f5` (2026-10-26, 2026-10-27), where the author's read still carried the confirmation keys.

<a id="fn-u"></a>
**u** — Rules 4a's fourth bullet, 4b and 4c. The page: `RequestReviewResponsePage::getAssignedAuthors()` reads the review stage's `StageAssignment` rows with `ROLE_ID_AUTHOR` and looks each user up with `Repo::user()->get($id)`, whose `$allowDisabled` defaults to false, so a disabled account comes back null; `recipientOptions()` then calls `getFullName()` on it (note f-a15). The send: `PKPReviewController::requestAuthorResponse()` → `AuthorResponseManager::sendAuthorRequest()` → `NotifyAuthors::sendAuthorEmail()`, which looks the recipients up the same way at send time and drops the nulls (`array_filter`) before `Mail::send()`; the `DecisionNotifyOtherAuthors` copy names those recipients. The round's `isAuthorResponseRequested` and `dateAuthorResponseRequested` are written only after the send returns (note f-a16). Live-probed 2026-12-09 on OJS `main` (ojs `a57f39a5c9`, lib/pkp `ec9b4fe8c2`) and OMP `main` (omp `fd3bb1bfe`), two runs each on a scratch journal and press, accounts disabled and enabled again through Settings › Users & Roles › "Options" › "Disable User" / "Enable User": with a co-author (assigned, not a contributor) or the sole assigned author disabled, the editor's table listed only the submitter or read "No Items", "Request Response" enabled, and the request page answered 500 (note f-a15); enabled again, the row was back and the page opened with every assigned author in "To". With the page opened while everyone was enabled and the co-author disabled before "Submit Request" (OJS): the POST answered 200, the email's To header held the submitter alone under the greeting "Hello Cyril Coauthor, Ama Asante," the page had composed, the co-author's mailbox stayed empty, and the contributor's copy opened "The following email was sent to Ama Asante from {journal} …". The same with the sole assigned author disabled: note f-a16.

<a id="fn-v"></a>
**v** — pkp/ui-library#1023 with pkp/pkp-lib#13588 (English locale keys only; the server is unchanged) and pkp/ojs#5969, for pkp/pkp-lib#13523, #13524 and #13525; read and driven at the PR head `096437acc1` (ui-library) and `048e371e85` (pkp-lib), ojs `f8953e5aeb`, before its merge. Code: `canManageAuthorResponse()` (`useAuthorResponse.js`: `hasCurrentUserAtLeastOneAssignedRoleInStage()` with site admin, manager or sub-editor, the routes' roles) gates the "Request Response" top item, "Delete" and "Revert Decision" (note k), the view's buttons and info block (`AuthorResponseViewModal.vue`, `useAuthorResponseView.js`, `AuthorResponseInfo.vue`: the submitter's name, `…authorResponse.readConfirmation` or `…modify.description`, the box `…submittedOn` / `…completedOn` on `createdAt` / `dateConfirmed` with `formatShortDateTime`), the editors' status line and the dashboard line. "Modify Response": dialog `…modify.confirmTitle` / `…confirmMessage` (`submittedByUser.fullName`), then `AuthorResponseFormModal.vue` (title `…modifyAuthorResponse`, submit `common.saveChanges`, `canUserSubmitForm` still needing a ticked box); on success `notify(common.changesSaved)` and the view reloads the response by its id. `useAuthorResponseForm::handleFormSubmission()` first asks `…saveChanges.title` / `…message` when `isPublic && dateConfirmed`. "Mark as Complete": dialog `…markAsComplete.title`, message prefixed with `…message.publiclyVisible` when `isPublic`, `PUT …/{responseId}/confirmation` `{markAs: 'confirmed'}`, then `…markAsComplete.success`; `responseRevert()`: dialog `…revertDecision.title` / `…message`, `{markAs: 'reverted'}` (note t). Status box `WorkflowSubmissionStatus.vue`: `lines` = the minimum line, the round's sentence and `authorResponseNote`, empty ones dropped, more than one as `<ul class="list-disc">`, one as `<p>`, on every stage; `authorResponseNote` for the selected round: on My Submissions (`workflowStore.dashboardPage`) none with `dateConfirmed`, `…submittedByYouOn` (`createdAt`) with a response, else `…requestedFromYou` when `isAuthorResponseRequested`; on the editorial dashboard `editor.submission.roundStatus.authorResponseSubmitted` for `canManageAuthorResponse()` while a response lacks `dateConfirmed`. Dashboard: `useDashboardConfigEditorialActivity::getAuthorResponseActivityForEditorialDashboard()`, appended by `dashboardPageStore.js` to every row's activity list: active stage a review stage, not `STATUS_DECLINED`, `canManageAuthorResponse()`, the current round's response without `dateConfirmed`. Table: `AuthorResponseRequestManagerStore::hasNoActiveAuthors` (participants loaded, none an author; disabled users are left out of participants) shows `…authorResponse.noActiveAuthors` as the table's empty text. The server (note t) sends no email and writes no log row for the confirmation route. Walked 2026-12-07 on OJS at those heads, scratch journals with English and French form languages, with open, publicly visible reviews, and with "Minimum Confirmed Reviews Required" 1, as an assigned Section Editor, an unassigned Journal Manager, an assigned Funding Coordinator and the Author (Actors rows 2, 5–8; Rules 1–3, 4b, 8–10a, 15, 16; Side effects bullets 4–6; scenarios 1–3, 6): every text quoted in those rules verbatim, dates as "2026-12-07" in the cell and the author's line and "2026-12-07 04:33 PM" in the date box; the request cell and the greyed button after the send; "No authors are assigned to this submission. A response cannot be requested." with the button greyed once the only author's account was disabled; the author's view with no editable box, no checkbox and no button but "Close" and the language button; "Modify Response" › "Cancel" leaving the view open, "Save Changes" closing the edit window with the notice, "Last modified by" in the view and as the cell's badge once it closed; "Mark as Complete" › "Cancel" changing nothing, then the notice, "Completed on:", the button disabled, "Response completed by"; the "…" holding "View, Delete" before, "View, Delete, Revert Decision" once complete and "View, Delete" after the revert, the cell back to "Response submitted on" with no reload; the public journal's two dialog texts and "Cancel" on the save question sending no request; the status lines with no reload and after one, the editors' line gone once complete and back after the revert, the author's line gone once complete and after a delete; two lines as a bulleted list, one as a plain paragraph; for the Funding Coordinator no "Request Response", "…" with "View" alone, a view with no buttons, name or date box, no status line and no dashboard line; the dashboard line for the Section Editor ("Assigned to me") and the Journal Manager ("All Active"), gone once complete and absent from a declined submission's row; no activity log row for a modification, a completion or a revert; no 5xx, page error or console error. The regression read of the same heads (2026-12-07, OJS, OMP and OPS scratch contexts) saw the box on every stage walked (OMP Submission, Internal Review, External Review, Copyediting; OPS Production; OJS Submission, Review, Copyediting; the OJS and OMP author view), two lines as `<ul><li>` and one as `<p>`, and the dashboards of OMP and OPS with no new line. By code, not driven: "View Response" on the submitter's row alone and the greying on a non-submitter's row (note k), the author's line on a past round (scenario 8), "Save Changes" greying with no box ticked, a picture pasted into "Modify Author Response" (note f-a14). Test run 2026-12-10 (Rule 10c; scenario 9), OJS `main` `b499ee646f` with pkp-lib `dfed6d8628` and ui-library `964319d1`, two runs: after "Cancel" on the save question, the window's "Cancel" left "Modify Author Response" open under the dialog "Warning" ("The data on this form has changed. Do you wish to continue without saving?", "Yes", "No"); "Yes" closed it with no save request, and the view still read "Our public answer."; a reload with the form changed raised the browser's leave-page question instead. The question is `useFormChanged(form, [], {warnOnClose: !inDisplayMode})` in `useAuthorResponseForm.js` (`confirmClose()`: `common.warning` / `form.dataHasChanged`, `common.yes` / `common.no`, plus a `beforeunload` handler), added by pkp/ui-library#1023.

<a id="fn-w"></a>
**w** — Several assigned authors, walk ma1211 (2026-12-11), OJS `main` with ui-library `964319d1` and pkp-lib `8b5643375d`, scratch journals `ma1211xma1211godrj3` and `ma1211rma1211gt2wgs`, each submission with three assigned authors (the submitter; a second who is also a contributor under his own address; a third who is not a contributor), two contributors without an account, and one completed, confirmed review (records and screenshots in `.reports/U30/ma1211/`, slot s1; script `walk.js`). Seen (Fields row "Authors"; Rules 10a, 16; Side effects bullet 1): the response window's "Authors" boxes listed the four contributors, none ticked on opening, the third author with no box (`ma-race-S1-*-open-ojs.json`); each assigned author's "Notifications" list held one row "Request For Author Response To Reviewer Feedback" and their status box "The editor has requested your response to the reviewer feedback." (`ma-authors-requested-au{1,2,3}-ojs.json`); after the second author submitted for himself and a contributor, the other two authors' cards read "A response was submitted by {name}" with "View Submitted Response", their status boxes "Response to reviewer feedback has been submitted on 2026-12-11." and their views the two names under "Authors" (`ma-after-au{1,3}-ojs.json`); "Modify Author Response" opened with those two boxes ticked, and after "Save Changes" with another contributor ticked in place of the first, all three authors' views named the new pair (`ma-editor-modify-ojs.json`, `ma-aftermodify-au{1,2,3}-ojs.json`); after "Mark as Complete" the status-box line was gone for all three authors, and after "Revert Decision" it was back for the two authors read (`ma-complete-au*-ojs.json`, `ma-revert-au{1,3}-ojs.json`). Also seen, as the body already states: one request email with all three in its To header and the greeting naming them, the copy to the two contributors without an account, and none to the author who is also a contributor (Rule 13; Side effects bullet 2; `ma-mail-S1-ojs.json`); "View Response" on the submitter's row alone and, on the other rows, "View", "Delete" and, once complete, "Revert Decision" greyed (Rule 10; note k read them in the code; `ma-editor-table-ojs.json`, `ma-complete-ojs.json`); after a delete and a new request, the author who is not a contributor responding for the submitter alone, his row then the one with "View Response" (`ma-rerespond-*-ojs.json`); two windows pressing "Submit Response" at the same moment, one answered 200, one 409, one response stored (Rule 8; `ma-simul-S5-*-r2-ojs.json`). With one of several assigned authors disabled, "Request Response" still gave the blank page of A15 on this tip.

<a id="fn-x"></a>
**x** — pkp/ui-library#1100 with pkp/pkp-lib#14045 (the `en` strings) and pkp/ojs#6276 (the pointers), for pkp/pkp-lib#14044; `ore` pkp/ui-library#1101, pkp/pkp-lib#14046, pkp/ojs#6277, the same patches. `AuthorResponseRequestManager.vue` draws `store.authorRows`: `[]` until both the participants and the publication fetches have answered, then the participants with the author role (note k) plus `reviewRound.authorResponse.submittedByUser` when not among them, so note k's match to the submitter's row still finds a row; `useDataChanged()` refetches both on a change in the Participants panel (the fetches keep their data while they run: `useFetch`'s `clearData` is false). Read and driven at the PR heads `5e824cb376` (ui-library) and `d6125afd65` (pkp-lib), ojs `ae10be4c38`, before its merge, 2026-12-17 (round 2 of its review, `docs/reports/pr-review/2026-12-17-pkp-lib-14044.md`; round 1 at `8db26ebe8b` / `4e2921533e` / `74223781cd`): the issue's walk on a scratch journal, the submitter's row kept with "View Response", "View", "Delete" and "Revert Decision" working once they were removed from the Participants panel and once their account was disabled, the rows following a removal and a re-assignment with no reload (round 1); "View Response" pressed the moment it showed opened "Author Response to Reviews" 7 of 7, two of them with the participants fetch held 3 s (at round 1's head 0 of 5, a `TypeError` reading `authors` of the null publication; `shared/playwright/checks/sync/ui-library-1100/early-view.js`); "…" › "Delete" on a completed response on an unpublished submission read "Delete this public response?" with the publicly visible reviews and "Delete this response?" without, with "Delete response" and "Cancel" (`delete-wording.js`).

<a id="fn-f-a4"></a>
**f-a4** — Note f. pkp/ui-library#1045 (merged as `e5c1010d22`; the `ore` twin pkp/ui-library#1078, `1ebc4fc6ad`), taken by pkp/ojs#6032, pkp/omp#2551 and pkp/ops#1484 (2026-12-07), added `getReturnUrl()` to `RequestReviewRoundAuthorResponse.vue` (`ret`, else the page's `submissionUrl` prop) for "Cancel", the sent dialog's action and its `close`; before it, without `ret` all three went to `null`: "Cancel" and Escape to `reviewResponse/null` ("404 Not Found"), the action an `<a>` with no `href`. Walked 2026-12-07 on OJS `main` and OMP `main`, the address typed without `ret`: "Cancel" opens `dashboard/editorial?workflowSubmissionId={id}&currentViewId=assigned-to-me&workflowMenuKey=workflow_3_{round}`; "Submit Request" answers 200 with the sent dialog, whose "View Submission" links to `…/dashboard/editorial?workflowSubmissionId={id}` and opens the workflow; Escape on the dialog opens the same workflow.
Issue report: [pkp-e2e#813](https://github.com/pkp/e2e/issues/813), closed at the fix (2026-12-07); the team's copy `pkp/pkp-lib#13727` (closed as completed).

<a id="fn-f-a5"></a>
**f-a5** — Note f: `RequestAuthorResponse` refuses a missing `subject` or `body` with 422, and `RequestReviewRoundAuthorResponse.vue` routes every non-2xx answer of "Submit Request" to `openDialogNetworkError` (the generic "Error" dialog) instead of `setErrors` on the composer, so the field-level message never shows. Live-probed 2026-09-06: two 422s, the same dialog both times, the page's content intact after "OK".
Issue report: [pkp-e2e#815](https://github.com/pkp/e2e/issues/815), retired with the fix; the report deleted, its walk kept beside `shared/playwright/checks/sync/ui-library-1042/extra.js`, which uses its `lib.js`. The team's copy `pkp/pkp-lib#13715` (2026-11-04). Fixed by `pkp/ui-library#1042` (merged 2026-11-08 as `8700ac5d1c`, the reviewed `ae8e084134`): `RequestReviewRoundAuthorResponse.vue` hands a 422's field errors to the composer, which shows them under its fields. Walked 2026-11-09 at OJS `407246bb8e` and OMP `d93fcd11a4` on fresh datasets (`walk.js` steps and neighbour, `extra.js`).

<a id="fn-f-a6"></a>
**f-a6** — Note g: `emails.reviewRound.requestAuthorResponse.body` opens with a fixed sentence ("All peer reviews for your submission titled "{$submissionTitle}" have now been completed.") and `getConfirmedReviewAssignments()` quotes only the confirmed reviews (`getCompletedReviewAssignments()`, every review with a `dateCompleted`, before pkp/pkp-lib#13836), so the minimum branch of note e sends the sentence with one block. Live-probed 2026-09-06 on a scratch journal with `numReviewsPerSubmission: 1`, the second reviewer "Request Accepted".

<a id="fn-f-a7"></a>
**f-a7** — Note c: the author's config shows the card only for `isAuthorResponseRequested` or a round in `REVIEW_ROUND_STATUS_REVISIONS_REQUESTED` / `REVIEW_ROUND_STATUS_ACCEPTED`; an uploaded revision moves the round to `REVIEW_ROUND_STATUS_REVISIONS_SUBMITTED` (`editor.submission.roundStatus.revisionsSubmitted`), and the Request Revisions decision sets no request flag, so the card goes and the email's `reviewResponseAction=respond` finds no card to open. Live-probed 2026-09-06 (OJS, `author.alex` on a `requestRevisions` round without a request): the card present after the decision (status "Revisions have been requested."); after the author's upload under "Revisions Uploaded", the status "Revisions have been submitted and a decision is needed." and no card; the decision email's href, still carrying `reviewResponseAction=respond`, landed with no card and no window; the editor's table read "Ready to invite author" with "Request Response" enabled.
Issue report: [pkp-e2e#816](https://github.com/pkp/e2e/issues/816) ([docs/issues/U30-A7-author-response-gone-after-revisions-upload.md](../issues/U30-A7-author-response-gone-after-revisions-upload.md)).

<a id="fn-f-a8"></a>
**f-a8** — Note e: `getActiveReviewAssignments()` drops declined and cancelled assignments alike, and `ReviewerComments::setupReviewerCommentsVariable()` iterates the completed assignments only, so a cancelled request should count like a declined one on both the cell and the email. Not driven: the scenario API seeds no `cancelled` reviewer status. The settling read: on a round with one completed review and one accepted request, the editor takes the accepted reviewer's "…" › "Cancel Reviewer", then reads the cell (expected "Ready to invite author", "Request Response" enabled) and opens the request page (expected one reviewer block).

<a id="fn-f-a14"></a>
**f-a14** — Note b. `FieldRichTextarea.vue` `compiledInit()` sets `paste_data_images: true` and an `images_upload_handler` that posts the pasted file to `uploadUrl`, whose default is `''` (since pkp/pkp-lib#4890, ui-library `0d4e01fc`, 2019); `useAuthorResponseForm.js` (ui-library `8d29739f`, 2026-01-23, pkp/pkp-lib#12048) passes no `uploadUrl`, so jQuery posts to the current page, the HTML answer has no `url`, the handler resolves `undefined`, and TinyMCE's attempt to set the picture's `src` to it throws (console `Invalid call to Attribute.set. Key  src :: Value  undefined`, then the uncaught `Attribute value was not simple`), leaving the `blob:` address in the content the form posts. Server log per paste: `[200]: POST /index.php/publicknowledge/en/dashboard/mySubmissions?workflowSubmissionId=1&workflowMenuKey=workflow_3_1&currentViewId=active` (the editor's window: `[200]: POST /index.php/publicknowledge/en/dashboard/editorial?workflowSubmissionId=1&workflowMenuKey=workflow_3_1&currentViewId=assigned-to-me`), no PHP warning or error beside it. Live-probed 2026-12-07 on OJS `main` (ojs `9e3ce0d0ef`, lib/pkp `0b62383932`, ui-library `e5c1010d`), PKP's dataset, submission 1 (round 1 accepted) as `amwandenga` and `dbarnes`, five runs and a sixth before two script additions, each from a fresh reset: a pasted image file and pasted HTML holding a `data:` picture each drawn in the box and each sending one `POST` to the page's address (`text/html`, 200); `POST api/v1/reviews/1/1/authorResponse` (200) stored a `review_round_author_response_settings` row holding two `<img src="blob:http://127.0.0.1:8061/…">`; in "View Submitted Response" on the same page and after a reload, and in `dbarnes`'s "View", both pictures undrawn (width 0, console `net::ERR_FILE_NOT_FOUND`); the signed-out open peer review record (note q) carried the same `blob:` addresses, and the Eidos "Peer Review" tab's response showed both pictures undrawn; the script error four times per run (the two author pastes, a paste in the author's read-only window, one in the editor's window). `stable-3_5_0` has no response window (its ui-library has no `ReviewRoundResponseManager`; read 2026-12-07 on PKP's dataset there: `amwandenga` on submission 1's round sees no "Author Response" card), so the fault is `main`'s only. At the PR head of note v (pkp/ui-library#1023) the views a response is read in are display-only, so nothing can be pasted there; "Modify Author Response" uses the same `addFieldRichTextArea()` with no `uploadUrl` (by code, not driven). Walked 2026-12-14, after pkp/ui-library#1023's merge, on OJS `main` (ojs `a3434179fb`, pkp-lib `8b5643375d`, ui-library `964319d1`), PKP's dataset (pkp/datasets `27ee8da6`), submission 1's round 1 as `amwandenga` and `dbarnes`, a PNG alone on the browser's clipboard pasted with Ctrl+V (Fields row "Author Response"; Rules 9, 10, 10a): "Submit Response" (200) stored the text with the picture as a `blob:` address; "View Submitted Response", also after a reload, and the editor's "Author Response to Reviews" showed the text and "Alan Mwandenga" with no picture and nothing where it was (the read-only views print the response through `v-strip-unsafe-html`, whose DOMPurify drops a `blob:` source); "Modify Author Response" showed a broken picture after the text (`net::ERR_FILE_NOT_FOUND`); a picture pasted there went the same way, "Save Changes" (200) stored both as `blob:` addresses, and "Author Response to Reviews" under the window again showed neither. The walk is kept as `shared/playwright/checks/issues/author-response-pasted-picture-broken/walk.js`.
Issue report: [pkp-e2e#1250](https://github.com/pkp/e2e/issues/1250) ([docs/issues/U30-A14-author-response-pasted-picture-broken.md](../issues/U30-A14-author-response-pasted-picture-broken.md)).

<a id="fn-f-a15"></a>
**f-a15** — Note u. `RequestReviewResponsePage::getAssignedAuthors()` passes no `allowDisabled` to `Repo::user()->get()`, and `recipientOptions()` dereferences the null: the server log reads `PHP Fatal error: Uncaught Error: Call to a member function getFullName() on null` in `lib/pkp/classes/components/RequestReviewResponsePage.php`, and `GET {journal}/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId={round}&submissionId={id}&ret=…` answers 500 with an empty body (no title, no text). Live-probed 2026-12-09, two runs each: on OJS through "Request Response" as a Section Editor assigned to the submission, the Journal Manager and the Site Administrator, on OMP through the typed address as an assigned Series Editor and the Press Manager, on a round with one of two assigned authors disabled and on one whose sole assigned author was disabled (6 page loads per run on OJS, 4 on OMP, every one 500); with the accounts enabled again, the same loads answered 200. A fix looks the authors up with disabled accounts allowed and leaves them out of "To", or names them as not reachable. At the PR head of note v (pkp/ui-library#1023, 2026-12-07) the sole author's case no longer reaches the page through the button: the table reads "No authors are assigned to this submission. A response cannot be requested." and the button is greyed; the page itself is unchanged (pkp/pkp-lib#13588 adds locale keys only), so the typed address and the one-of-several case stand.
Issue report: [pkp-e2e#1251](https://github.com/pkp/e2e/issues/1251) ([docs/issues/U30-A15-A16-request-author-response-disabled-author-server-error.md](../issues/U30-A15-A16-request-author-response-disabled-author-server-error.md)).

<a id="fn-f-a16"></a>
**f-a16** — Note u. With no enabled recipient left, `NotifyAuthors::sendAuthorEmail()` hands `Mail::send()` a message without a To header, and the mailer throws "An email must have a "To", "Cc", or "Bcc" header."; `PKPReviewController::requestAuthorResponse()` has not yet marked the round as asked, so nothing is recorded. Live-probed 2026-12-09 on OJS `main`, two runs: the page opened with the sole assigned author enabled, the account disabled from the manager's browser, then "Submit Request": `POST api/v1/reviews/{submissionId}/{roundId}/authorResponse/requestResponse` answered 500 and the page showed the dialog "Error" / that sentence with one button "OK", the request page still behind it; the author's mailbox stayed empty, and with the account enabled again the author's view showed no "Author Response" card and the editor's row read "Ready to invite author". OMP shares the send code (no override in the app) and was not driven.
Issue report: [pkp-e2e#1251](https://github.com/pkp/e2e/issues/1251) ([docs/issues/U30-A15-A16-request-author-response-disabled-author-server-error.md](../issues/U30-A15-A16-request-author-response-disabled-author-server-error.md)).

<a id="fn-f-a17"></a>
**f-a17** — Note v. `ReviewRoundAuthorResponseResource::toArray()` sends `dateConfirmed` only to a user `canUserAccessAuthorResponses()` with `ROLE_ID_SUB_EDITOR` (managers included) or `ROLE_ID_AUTHOR`, and `confirmationChangedByUser` and `lastModifiedByUser` only to the former; `AuthorResponseRequestManagerCellStatus.vue` chooses "completed by" on `authorResponse.dateConfirmed`, so for a Funding Coordinator it takes the "submitted on" branch. Live-probed 2026-12-07 on OJS at the PR heads of note v (`.reports/sync/qa1207/`, `qa-complete-asst-menu-ojs.json` and `qa-retry-asst-ojs.json`), in two scratch journals: the assigned Section Editor's table read "Response completed by Sam Sectioned" with "Last modified by Sam Sectioned", the assigned Funding Coordinator's "Response submitted on 2026-12-07" with no badge; no failed request. Reported in the PR review of pkp/pkp-lib#13523 (item 1); the developer answered on 2026-12-10 that the team is reviewing it, and the PRs merged with the behaviour as driven.
Issue report: [pkp-e2e#1270](https://github.com/pkp/e2e/issues/1270) ([docs/issues/pkp-lib-14098-assistant-completed-author-response-reads-submitted.md](../issues/pkp-lib-14098-assistant-completed-author-response-reads-submitted.md)).

<a id="fn-f-a19"></a>
**f-a19** — Notes j, m. A second `POST …/authorResponse` on a round that holds a response is refused 409 with the generic `api.409.resourceActionConflict` (`lib/pkp/api/v1/reviews/formRequests/AddResponse.php:65-70`), which `useFetch.js:182` shows in the generic "Error" dialog; the card refreshes only in `onSuccessFn` (`AuthorResponseManager.vue:93-99`), and its `onClose` refresh (`:102-103`) is skipped when nothing was saved (`modalStore.js:247`). Introduced by pkp-lib `3dff6a7b6e` (pkp/pkp-lib#12207 for pkp/pkp-lib#12048) and ui-library `8d29739f` (pkp/ui-library#767), 2026-01-23. Lines: `main` and `ore`. Walk ma1211 (2026-12-11), OJS `main` with ui-library `964319d1` and pkp-lib `8b5643375d`, journals `ma1211xma1211godrj3` and `ma1211rma1211gt2wgs` (2 of 2): the submitter and a second assigned author each opened "Submit Response", typed and ticked; the second submitted first (200), then the submitter: 409 `{"error":"Unable to complete the intended action on resource."}`, the dialog "Error" with that text and "OK", the window still open, "Cancel" › "Yes" discarding the text, the card still "Respond to Reviews" / "Submit Response" with the requested line, and "Submit Response" opening an empty window that failed the same way; a reload showed the other author's response (`ma-race-S1-A-submit-ojs.json`, `ma-race-S1-A-submit-r2-ojs.json`, `race-S1-A-card-noreload-ojs.png`). Once more with both presses at the same moment: one 200, one 409, one response stored. Fix (not tried): on a 409 refresh the round and close the window, with a specific message ("A response to these reviews was already submitted by {name}.").

<a id="fn-f-a20"></a>
**f-a20** — Notes b, k. `review_round_author_response_authors.author_id` is declared with `onDelete('cascade')` (`lib/pkp/classes/migration/install/ReviewRoundAuthorResponse.php:97-101`; the same in `upgrade/v3_6_0/I12048_ReviewRoundAuthorResponse.php`), and the contributor delete checks nothing, so the link row goes silently; since ui-library `964319d1` the view lists only `associatedAuthors` (`useAuthorResponseForm.js:142-146`), hence the empty heading. Introduced by pkp-lib `3dff6a7b6e` (pkp/pkp-lib#12207 for pkp/pkp-lib#12048, 2026-01-23); the empty list's shape by ui-library `964319d1` (pkp/ui-library#1023). Lines: `main` and `ore`. Walk ma1211 (2026-12-11), OJS `main` with ui-library `964319d1` and pkp-lib `8b5643375d`, journals `ma1211xma1211godrj3` and `ma1211rma1211gt2wgs` (2 of 2): the submitter responded with only the contributor "Nora Nocount" ticked; the editor deleted her in Publication › Contributors (the dialog silent on the response); "View Response" and the author's view then read "Author Response / Ada answers for Nora only. / Authors" with nothing under "Authors", and "Modify Response" opened with every box unticked and "Save Changes" greyed (`ma-contrib-editor-view-ojs.json`, `ma-contrib-editor-view-r2-ojs.json`, `contrib-editor-view-ojs.png`, `ma-contrib-A-view-ojs.json`). Fix (not tried): warn or refuse in the contributor delete when the contributor is named in a response; or show "No contributors are named in this response." when the list is empty.

<a id="fn-f-omp1"></a>
**f-omp1** — Note a for the missing components; note h for the shared `DecisionRequestRevisionsNotifyAuthor` and template. Seen 2026-07-31 on a press during the review-stage probes (recorded in the review stage spec's note a: no Author Response panel in either view, console clean, while the author still received the letter inviting a response). Re-observed 2026-09-06 on the current build: no table on `workflow_3_{round}` or `workflow_2_{round}`; the typed page renders, `POST …/requestResponse` 200, the email's anchor `…mySubmissions?workflowSubmissionId={id}&workflowMenuKey=workflow_3_{round}&reviewResponseAction=respond`; the Request Revisions wizard's "Notify Authors" message and the "Your submission has been reviewed and we encourage you to submit revisions" email carry the same anchor; the author lands on External Review with the headings "Round 1 Status", "Notifications", "Revisions Uploaded", "Review Tasks & Discussions", no "Author Response" and no window, console clean (own console listeners; the kit's `screen()` does not capture it).
Issue report: [pkp-e2e#817](https://github.com/pkp/e2e/issues/817) ([docs/issues/U30-OMP1-press-author-response-button-leads-nowhere.md](../issues/U30-OMP1-press-author-response-button-leads-nowhere.md)).

## Reference — entry points & surfaces

| Entry | Path | Atom |
|-------|------|------|
| "Author Response" table (editorial view, review stage) | `{journal}/dashboard/editorial?workflowSubmissionId={id}` → Review › round | AFFW-326 · VUE-049 (the atlas file `ReviewRoundResponseManager.vue` no longer exists; the manager is split into `AuthorResponseRequestManager/` and `AuthorResponseManager/`) |
| "Request Response" header button | the table | AFFW-579 |
| "Response Status" cell and the "Actions" column ("View Response") | the table | AFFW-582 |
| Row "…" › "View" / "Delete" / "Revert Decision" | the table, once a response exists | AFFW-580 · AFFW-581 |
| The read-only view ("Author Response to Reviews"; the author's "Submit Your Response to Reviewer Feedback") with "Modify Response" and "Mark as Complete" | "View Response", the row's "View", the card's "View Submitted Response"; `GET` / `PUT api/v1/reviews/{id}/{round}/authorResponse/{responseId}[/confirmation]` | — |
| The round status box's response line | the review stage, both views | — |
| The editorial dashboard's response line | Dashboard › the row's "Editorial Activity" cell | — |
| Delete dialog "Delete response" / "Cancel" | row "Delete" | AFFW-583 |
| "Request Author Response" page | `{journal}/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId={round}&submissionId={id}&ret=…`; sends `POST api/v1/reviews/{id}/{round}/authorResponse/requestResponse` | ROUTE-023 · VUE-008 · API-032 (authorResponse cluster) |
| The request email | "Request Author Review Response" template, key `REQUEST_REVIEW_ROUND_AUTHOR_RESPONSE` | MAIL-033 |
| "Author Response" card (author view) | `{journal}/dashboard/mySubmissions?workflowSubmissionId={id}` → Review › round | AFFW-354 |
| "Submit Response" / "View Submitted Response" | the card | AFFW-577 |
| The email's "Submit Author Response" button | `…/dashboard/mySubmissions?workflowSubmissionId={id}&workflowMenuKey=workflow_3_{round}&reviewResponseAction=respond` | AFFW-578 |
| Response window ("Submit Your Response to Reviewer Feedback" / "Modify Author Response") | the card's "Submit Response", the view's "Modify Response"; `POST` / `PUT api/v1/reviews/{id}/{round}/authorResponse[/{responseId}]` | VUE-070 · AFFW-584 · AFFW-585 |
| Row "Delete" › "Delete response" | `DELETE api/v1/reviews/{id}/{round}/authorResponse/{responseId}` | API-032 |
| Open peer review record (signed out; a published article's public review rounds with the round's response) | `{journal}/api/v1/peerReviews/open/submissions/{id}` | API-030 |

## Reference — code anchors

- `lib/pkp/api/v1/reviews/PKPReviewController.php` (`getGroupRoutes()`, `requestAuthorResponse()`, `submitAuthorResponse()`, `editAuthorResponse()`, `deleteAuthorResponse()`); `formRequests/AddResponse.php`, `EditResponse.php`, `RequestAuthorResponse.php`, `ReviewRoundAuthorResponseCommonValidator.php`; `resources/ReviewRoundAuthorResponseResource.php`; `lib/pkp/api/v1/peerReviews/PeerReviewController.php`, `resources/SubmissionPeerReviewResource.php` (the open peer review record); `plugins/generic/jatsTemplate/classes/PeerReview.php` (`createAuthorComment()`) · `ojs api/v1/reviews/index.php`, `omp api/v1/reviews/index.php` (no OPS file)
- `lib/pkp/pages/reviewResponse/ReviewResponseHandler.php`, `index.php`; `lib/pkp/classes/components/RequestReviewResponsePage.php`; `lib/pkp/templates/reviewResponse/requestAuthorResponse.tpl`
- `lib/pkp/classes/submission/reviewRound/authorResponse/AuthorResponse.php`, `AuthorResponseManager.php`; `lib/pkp/classes/submission/reviewRound/ReviewRound.php` (`getAuthorResponse()`), `ReviewRoundDAO.php` (`isAuthorResponseRequested`); `lib/pkp/classes/submission/maps/Schema.php` (`getPropertyReviewRounds()`); `lib/pkp/classes/migration/install/ReviewRoundAuthorResponse.php`
- `lib/pkp/classes/mail/mailables/RequestReviewRoundAuthorResponse.php`, `DecisionRequestRevisionsNotifyAuthor.php`; `lib/pkp/classes/mail/traits/ReviewRoundAuthorResponse.php`, `ReviewerComments.php`; `lib/pkp/classes/decision/types/traits/NotifyAuthors.php`; `lib/pkp/locale/en/emails.po` (`emails.reviewRound.requestAuthorResponse.*`), `submission.po` (`submission.reviewRound.*`, `editor.submission.reviewRound.*`)
- lib/ui-library `src/managers/ReviewRoundResponseManager/` (`AuthorResponseFormModal.vue`, `useAuthorResponseForm.js`, `AuthorResponseViewModal.vue`, `useAuthorResponseView.js`, `useAuthorResponse.js` (`canManageAuthorResponse()`), `AuthorResponseInfo.vue`, `AuthorResponseManager/AuthorResponseManager.vue`, `AuthorResponseRequestManager/*.vue`, `AuthorResponseRequestManagerStore.js`, `useReviewRoundAuthorResponseConfig.js`); `src/pages/workflow/components/primary/WorkflowSubmissionStatus.vue` (the response line, the bullets); `src/pages/dashboard/composables/useDashboardConfigEditorialActivity.js` (`getAuthorResponseActivityForEditorialDashboard()`), `dashboardPageStore.js`; `src/pages/requestReviewRoundAuthorResponse/RequestReviewRoundAuthorResponse.vue`, `RequestResponseHeader.vue`; `src/pages/workflow/WorkflowPageOJS.vue`, `composables/useWorkflowConfig/workflowConfigEditorialOJS.js`, `workflowConfigAuthorOJS.js`; `src/composables/useSubmission.js` (`CompletedReviewAssignmentStatuses`, `checkMinimumConsideredReviews()`); `src/components/Form/fields/FieldRichTextarea.vue` (`compiledInit()`, the paste upload); `lib/pkp/js/load.js`
- `lib/pkp/classes/components/forms/context/PKPEmailSetupForm.php` (`notifyAllAuthors`); `lib/pkp/schemas/context.json`, `reviewRound.json`
