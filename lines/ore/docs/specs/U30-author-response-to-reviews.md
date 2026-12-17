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
| **Request a response** ("Request Response" → the "Request Author Response" page) | • Editorial roles: while the round is ready, was not asked and holds no response (Rule 3)<br>• Funding Coordinator: never; the table has no "Request Response" button for them <sup>e</sup> <sup>v</sup> |
| **See the "Author Response" card** (author view) | • Assigned author: while the round is in one of the three states of Rule 6 <sup>h</sup> |
| **Submit a response** | • Assigned author: once per round, while the card offers "Submit Response" (Rules 6, 8); any assigned author may, naming the contributors it speaks for <sup>j</sup> |
| **Read a submitted response** | • Assigned author, the submitter or another: "View Submitted Response" on the card, read-only (Rule 9)<br>• Editorial roles; Funding Coordinator: "View Response" on the row of the author who submitted it, or that row's "…" › "View" (Rule 10), also once that author is no longer an assigned author <sup>k</sup> <sup>x</sup> |
| **Modify a submitted response** | • Editorial roles: "Modify Response" in the view, then "Save Changes" (Rule 10a)<br>• Author: never; the view says so (Rule 9)<br>• Funding Coordinator: never; their view has no "Modify Response" (Rule 10) <sup>k</sup> <sup>v</sup> |
| **Delete a submitted response** | • Editorial roles: row action "Delete" (Rule 11)<br>• Funding Coordinator: never; their "…" holds "View" alone <sup>l</sup> <sup>v</sup> |
| **Mark a response as complete, or revert that** ("Mark as Complete" in the view; "Revert Decision" in the row's "…") | • Editorial roles (Rule 15)<br>• Funding Coordinator: never; neither control is there for them<br>• Everyone else, the assigned author included: no screen offers it <sup>v</sup> |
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
| "Author Response" (response window) | yes | Rich text (bold, italic, underline, bullet list), one box per form language, so one on the seeded journal; the submit button stays greyed while the box is empty <sup>b</sup> |
| "Authors" (response window) | yes, at least one | One checkbox per contributor of the submission, described as "Author contributors who this response is being submitted on behalf of."; an assigned co-author who is not on the Contributors list has no box; the submit button stays greyed while none is ticked <sup>b</sup> |

## Rules & state

<a id="panels"></a>
1. **Where the feature lives.** In the editorial view of the review stage,
   each round shows a table headed "Author Response", described "Invite the
   author to respond to reviewer feedback before moving forward", after the
   Reviewers panel and before the discussions. It has one row per assigned
   author, and, once a response exists, one more at the end for the
   author who submitted it when they are not among them (Rule 10);
   columns "Author" and "Response Status", and, for the editorial
   roles, the header button "Request Response". Once a response exists,
   two more columns follow: "Actions", holding the link "View Response"
   on the row of the author who submitted it, and a fourth without a
   visible heading, holding each row's "More Actions" button (Rule 10).
   In the author view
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
   cell: the status is the round's, not the person's. <sup>d</sup>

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
   a response exists. Back on the round after "Submit Request" (Rule 4),
   the cell reads "Response Requested" (Rule 2) and the button is
   greyed, and every other editor of the submission sees the same.
   <sup>e</sup>

<a id="request-page"></a>
4. **The "Request Author Response" page.** "Request Response" leaves the
   workflow screen for a full page headed "Request Author Response" (the
   browser tab shows the journal's name), with the line "You’re about to
   email the author to request a response to the completed reviews. Use
   the template below or customize your message as needed" and the
   breadcrumb Dashboard › "{family name}, {submission title}" › Request
   Author Response. Under the heading "Modify email shared with the user"
   (shown in capitals) sit "Templates to get you started!" with its "Find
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
     intended action on resource.", and no email goes out.

   The button is greyed in all three states (Rule 3), so they are met
   through a typed address (Rule 14), and the third also on a request
   page that was opened before another editor's request went out.
   <sup>f</sup>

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
   status box reads "The submission is currently in the Copyediting
   stage." for the author and the editor alike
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
   response of their own. <sup>j</sup>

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
   language's text beside the first). It shows no date. <sup>j</sup>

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
    no button but the window's "Close". <sup>k</sup> <sup>v</sup>

<a id="modify"></a>
10a. **Modifying.** "Modify Response" first asks, in the dialog "Modify
    this author response?" / "You are about to modify the response
    submitted by author - {name}. All modifications will be recorded in
    the activity log.", with "Modify Author Response" and "Cancel";
    "Cancel" leaves the view open and changes nothing. "Modify Author
    Response" opens the window "Modify Author Response" over the view:
    the editors' note, the submitter's name, "You are modifying a
    submitted response. All modifications will be recorded in the
    activity log.", the date box, the two fields editable, and "Cancel"
    and "Save Changes"; "Save Changes" greys while no "Authors" box is
    ticked. "Save Changes" replaces the text and the ticked contributors,
    closes that window and shows the notice "Your changes have been
    saved."; the view behind it shows the new text with "Last modified by
    {name}" under its note, {name} being the editor who saved, and once
    the view closes the table's cell carries the same badge (Rule 2). The
    author's "View Submitted Response" then shows the edited version, the
    card still naming the original submitter. No activity log row records
    a modification yet (Side effects). <sup>k</sup> <sup>v</sup>

10b. **Modifying a completed response.** A response marked as complete
    (Rule 15) may be modified too, and stays complete. When it is also
    public (Side effects, "A flag for the article page"), "Save Changes"
    first asks "Save changes to this author response?" / "This author
    response is publicly visible. Saving your changes will update it
    immediately on the public article page. All modifications will be
    recorded in the activity log.", with "Save Changes" and "Cancel";
    "Cancel" keeps the window open and saves nothing. On a completed
    response that is not public, "Save Changes" saves with no such
    question. <sup>v</sup>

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
    author of the review stage as one email: "To" lists them, one chip
    each, and cannot be edited, and the greeting names them all, in no
    fixed order. With "Notify All Authors" at its default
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
    get the page for any of its rounds; with a round id no submission has,
    or another submission's, the access-denied page reads "Invalid review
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
    "Mark as Complete"." in every state. <sup>v</sup>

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

    Once marked as complete the line is gone, at once and after a reload;
    after a revert (Rule 15) the editors' line comes back. A delete that
    forgets the request (Rule 11) takes the author's line away. An
    assigned Funding Coordinator's box has no such line. Beside the
    round's sentence, the line makes the box list its lines as bullets
    ([→ round status](U26-review-stage-and-rounds.md#round-status)).
    <sup>v</sup>

## Side effects

- **The request email** "Request For Author Response To Reviewer Feedback"
  (Rule 5) goes to the assigned authors from the editor who pressed "Submit
  Request", with the CC, BCC and attachments typed on the page. It is
  recorded as an email the editor sent the author: the author's
  "Notifications" list on the review stage gains one row per send, and
  each row opens the "Notifications" window with the email as sent, its
  button working
  ([→ the "Notifications" list](U26-review-stage-and-rounds.md#author-emails)).
  <sup>p</sup>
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
  forms*), the response is marked as public for the article page's
  display of the peer reviews (*Article landing page & reading*), which
  carries it only once an editor has marked it as complete (Rule 15). On
  the workflow screen the flag shows only in the wording of the "Mark as
  Complete" dialog (Rule 15) and in the "Save changes to this author
  response?" question (Rule 10b).
  <sup>q</sup> <sup>v</sup>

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
- **Stage participants** owns who is an assigned author (Rule 13).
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
- **Article landing page & reading** owns the public display of open
  reviews and the response flagged in Side effects.

## Canonical scenarios

Scenarios 1 to 4, 6 and 8 run on the seeded journal with ready accounts
and scratch submissions; scenario 5, which raises "Minimum Confirmed
Reviews Required" and conducts its reviews openly, runs on a scratch
journal configured for both, with throwaway accounts; the press and
preprint-server absence, scenario 7, runs on the seeded press and preprint
server with ready accounts. A review that is "in" is a completed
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

   - **"View Response"**: open the round and press "View Response" on the
     Author's row. The window "Author Response to Reviews" opens with the
     note "The following response was submitted by the author. Editors may
     review the response and make edits if necessary.", the Author's name,
     "Once you have read this response, press "Mark as Complete".", the
     text "We added a control group." and the Author's name under
     "Authors", and the buttons "Cancel", "Modify Response" and "Mark as
     Complete".
   - **"Modify Response"**: press it: the dialog "Modify this author
     response?" / "You are about to modify the response submitted by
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
   - **"Revert Decision"**: on the Author's row press "…" › "Revert
     Decision": the dialog
     "Revert this decision?" opens with "Revert Decision" and "Cancel";
     press "Revert Decision": the row reads "Response submitted on
     {date}" again, today's date, and "…" no longer offers "Revert
     Decision".
   - **The author's re-read**: Author: on the round press "View Submitted
     Response": the window shows "We added a control group and a power
     analysis." and the card still reads "A response was submitted by
     {name}", the Author's own name. A read of the response by its id in
     the browser's console <sup>s</sup>, as the Author, names no editor
     who saved it.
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
   stage, and Journal Manager, with a ready round (its one review in) on a
   submission in the Section Editor's section; beside it, a second and a
   third submission of the Author's in review in this journal, each with
   its one review in and confirmed, never asked.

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
   - **Funding Coordinator**: open the round: the table lists the Author's
     row, with no "Request Response" button; type the Rule 14 address
     with that round id: the access-denied page "The current role does not
     have access to this operation." shows and the review stage does not.
   - **Author, by the typed address**: the same address shows the Author
     the same page.
   - **A round id that does not exist**: Journal Manager: type the
     address with 99999 as the round id: the access-denied page reads
     "Invalid review round.".
   - **The typed address, its three ways out**: Journal Manager: type the
     Rule 14 address with the second submission's id and its round id:
     the page "Request Author Response" opens; press "Cancel": the second
     submission's workflow screen shows with the round open. Type the
     address again and press "Submit Request": the dialog "Request for
     review response sent" opens, its one link reading "View Submission",
     not "View Submission Summary"; press it: the second submission's
     workflow screen opens. Type the address with the third submission's
     id and its round id, press "Submit Request" and, on the dialog
     "Request for review response sent", press Escape: the third
     submission's workflow screen opens. The Author's mailbox holds one
     email "Request For Author Response To Reviewer Feedback" for the
     second submission and one for the third.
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
   round, round 1's one review in and round 2's one Reviewer having
   accepted the request and not reviewed.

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

## Coverage

Left out of the scenarios above, by reason:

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
- **No seed**:
  - "Notify All Authors" at its default, the copy to other contributors (needs a contributor with an email and no account)
  - "Notify All Authors" off (no scenario key)
- **Owned by another feature**:
  - the "Request Author Review Response" template (*Emails management*)
  - "Publicly Show Reviewer Comments" (*Article landing page & reading*)
  - a second form language's two "Author Response" boxes (*Languages & locales*)

## Findings register

Verdicts are the author's judgment (claude, 2026-09-06), unreviewed unless
an entry notes otherwise; the team settles them on spec review.

| ID | Finding (one line, symptom) | Bug? | Impact | Review |
|----|------------------------------|------|--------|--------|
| [A7](#a7) | Author who uploads revisions first can no longer respond to the reviewers, as the decision email asks | 🐞 | medium | issues (claude), 2026-10-04 — re-verified |
| [OMP1](#omp1) | Press author's "Submit Author Response" email button opens a review round with nothing to respond in | 🐞 | medium | issues (claude), 2026-10-04 — re-verified |
| [A6](#a6) | Under a minimum, the request email says every review is in while one is still due | ❓ | minor | — |
| [A8](#a8) | A cancelled reviewer's effect on readiness and on the email was not seen | ❓ | minor | — |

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
the round's "Author Response" card disappears. The email's button then
opens the round with no card and no response form, so the response the
email asked for cannot be written.

The only way back is for an editor to send a separate "Request
Response", and the round's "Author Response" table still reads "Ready to
invite author", as if the author had never been asked.

No setting turns author responses on or off, so every OJS journal on
`main` meets this.
Since: 2026-01-23 (pkp/pkp-lib#12207) · Basis: probe, 2026-10-04. <sup>f-a7</sup>
Report: refresh owed — pkp/ui-library#981 (`f2a4757a`, merged 2026-11-11) moved the author's "Author Response" card from the end of the round to below "Revisions Uploaded" and above "Review Tasks & Discussions", so step 4's "ends with the "Author Response" card" no longer holds; it touched `workflowConfigAuthorOJS.js`, where `AuthorResponseManager` now comes before `DiscussionManager`, and left the condition the Cause quotes unchanged, so the pinned line link there still reads true (2026-11-12)

<a id="a8"></a>
**A8 — A cancelled reviewer's effect was not seen** · ❓ · minor. Rule 3
counts a cancelled request like a declined one, so a round with one
completed review and one cancelled request should read "Ready to invite
author", and Rule 5 leaves the cancelled reviewer out of the email; neither
was seen on a screen. Question: does "Cancel Reviewer" on the accepted
request of such a round leave the cell at "Ready to invite author" and the
request page with one reviewer block? Lean: yes; the app drops a cancelled
request wherever it drops a declined one. Basis: code. <sup>f-a8</sup>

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
**A1 — Editors' "Author Response" table still read "Ready To Invite Author" after the request was sent** · ✅ · retired. Fixed upstream (pkp/ui-library#1082, for pkp/pkp-lib#13525).

<a id="a2"></a>
**A2 — Nobody was told when the response arrived** · ✅ · retired. Fixed upstream (pkp/ui-library#1082, for pkp/pkp-lib#13525).

<a id="a3"></a>
**A3 — A Funding coordinator was offered "Request Response" and "Delete" on "Author Response", then refused** · ✅ · retired. Fixed upstream (pkp/ui-library#1082, for pkp/pkp-lib#13523).

<a id="a4"></a>
**A4 — "Request Author Response" page opened by its address: "Cancel" and the sent dialog led to "404 Not Found"** · ✅ · retired. Fixed upstream (pkp/ui-library#1078, for pkp/pkp-lib#13727).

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
**A13 — A "Delete" that removed no author response still cancelled the round's open request** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13990, for pkp/pkp-lib#13985).

---

<a id="footnotes"></a>
## Footnotes — mechanism & evidence

<a id="fn-a"></a>
**a** — Roles. The request page `PKP\pages\reviewResponse\ReviewResponseHandler::__construct()` assigns `requestAuthorResponse` to `ROLE_ID_MANAGER`, `ROLE_ID_SITE_ADMIN`, `ROLE_ID_SUB_EDITOR` and adds `SubmissionAccessPolicy`, `ReviewStageAccessPolicy` (the `stageId` query parameter) and `ReviewRoundRequiredPolicy`. The API `PKP\API\v1\reviews\PKPReviewController::getGroupRoutes()` gates `POST …/authorResponse/requestResponse`, `PUT …/authorResponse/{responseId}` and `DELETE …/authorResponse/{responseId}` on the same three roles and `POST …/authorResponse/` on `ROLE_ID_AUTHOR`; `authorize()` adds `SubmissionAccessPolicy`. Form requests: `AddResponse::passedValidation()` requires a `StageAssignment` with `ROLE_ID_AUTHOR` on the round's stage, no existing `AuthorResponse` for the round (409 otherwise) and the round in `REVIEW_ROUND_STATUS_REVISIONS_REQUESTED` / `REVIEW_ROUND_STATUS_ACCEPTED` or `isAuthorResponseRequested`; `EditResponse::passedValidation()` requires an assigned `ROLE_ID_SUB_EDITOR`, or the manager role in the context, or site admin. The "editorial roles" of the Actors table are the union of those three gates. Absence on OMP and OPS: `workflowConfigEditorialOMP.js` / `workflowConfigAuthorOMP.js` and the OPS pair (`lib/ui-library/src/pages/workflow/composables/useWorkflowConfig/`) never push `AuthorResponseRequestManager` or `AuthorResponseManager`, and `WorkflowPageOMP.vue` / `WorkflowPageOPS.vue` do not import them; only `WorkflowPageOJS.vue` and the OJS configs do. `api/v1/reviews/index.php` exists in OJS and OMP, not in OPS. Live-probed 2026-09-06 (Actors rows 1–2, 8; the absence paragraph): `sectioneditor.ana` and `admin` see the table and open the page; `assistant.rita` (Funding Coordinator) is sent to `user/authorizationDenied?message=user.authorization.roleBasedAccessDenied` from the button (since pkp/ui-library#1082 the button is not there for that role, note v); on OMP neither `workflow_3_{round}` (External Review) nor `workflow_2_{round}` (Internal Review) renders the table for `editor.diana`, while the typed page renders and `POST …/requestResponse` answers 200; on OPS the typed address redirects to `user/authorizationDenied?message=user.authorization.workflowStageRequired` for `manager.maya` and `sectioneditor.ana` (Moderator) and `…roleBasedAccessDenied` for `author.alex`, never a 404. With the preprint's own stage in the address (`stageId=5`) the Preprint Server Manager lands on `…invalidReviewRound` ("Invalid review round."); an Editorial Board Member and a Reader get the Author's page, "The current role does not have access to this operation." (scratch server, 2026-09-06).

<a id="fn-b"></a>
**b** — The response form is `lib/ui-library/src/managers/ReviewRoundResponseManager/useAuthorResponseForm.js`: `addFieldRichTextArea('authorResponse', {toolbar: 'bold italic underline bullist', isRequired: true, isMultilingual: true, label: submission.reviewRound.authorResponse})` and `addFieldOptions('associatedAuthorIds', 'checkbox', {options: authorOptions (the publication's authors), label: submission.authors, description: submission.reviewRound.associatedAuthors.description, isRequired: true})`; `setCanSubmit(canUserSubmitForm)` where `canUserSubmitForm` needs both `hasFormResponseValue` and `hasFormAuthorsValue`, plus (author) no existing response or (editor) an existing one. `isEditor` is `hasCurrentUserAtLeastOneAssignedRoleInStage(submission, stageId, [SUB_EDITOR, MANAGER, SITE_ADMIN])`, which is why an assigned Funding Coordinator (`ROLE_ID_ASSISTANT`) opens the window with "Save" greyed. Server side `ReviewRoundAuthorResponseCommonValidator::commonRules()` requires `authorResponse` (array) and `associatedAuthorIds` (array) and `commonAfter()` checks every id against the publication's authors (the round's `publicationId`, else the current publication). Live-probed 2026-09-06 (Fields rows 6–7): the button greys and enables with the text and the tick in every combination; `author.bea`, assigned on the stage but not a contributor, has no box, while a contributor added on the Contributors list without an account does; one editor box on the seeded journal (one form language).

<a id="fn-c"></a>
**c** — `workflowConfigEditorialOJS.js`, `[WORKFLOW_STAGE_ID_EXTERNAL_REVIEW].getPrimaryItems()`: `FileManager` (revisions), `FileManager` (review files), `ReviewerManager`, `AuthorResponseRequestManager` (props `submission`, `reviewRoundId`, `reviewRound`, `contextMinReviewsPerSubmission`, `stageId`), `DiscussionManager`, unconditionally. `workflowConfigAuthorOJS.js`, same stage: `WorkflowListingEmails`; `ReviewerManager` (redacted) only when the round has an open-review assignment the editor has confirmed (`getOpenAndCompletedReviewAssignmentsForRound()`: `reviewMethod` open and `isConfirmedByEditor`); `FileManager`; then `AuthorResponseManager` only when `selectedReviewRound?.isAuthorResponseRequested` or `statusId ∈ {REVIEW_ROUND_STATUS_ACCEPTED, REVIEW_ROUND_STATUS_REVISIONS_REQUESTED}`; then `DiscussionManager`. That order holds since pkp/ui-library#981 (`f2a4757a`, merged 2026-11-11); before it `AuthorResponseManager` came after `DiscussionManager`. Table chrome: `AuthorResponseRequestManager.vue` (`PkpTable` label `submission.reviewRound.authorResponse` "Author Response", description `editor.submission.reviewRound.RequestAuthorResponse.description`); columns from `useReviewRoundAuthorResponseConfig::getColumns()` (`user.role.author` "Author", `editor.submission.reviewRound.responseStatus` "Response Status", and only when `reviewRound.authorResponse` `grid.columns.actions` "Actions" and, since pkp/ui-library#1082, `common.moreActions` with `headerSrOnly`, note v); rows = participants of the stage whose stage assignment's user group has `roleId === ROLE_ID_AUTHOR` (`AuthorResponseRequestManagerStore::authors`, from `GET submissions/{id}/participants/{stageId}`). Live-probed 2026-09-06 (Rule 1): the table sits after "Reviewers" and before "Review Tasks & Discussions" for every editorial role and the Funding Coordinator; the "Actions" header was then `<span class="sr-only">` and the column existed only once a response did (two headers before, three after, read again 2026-09-06; since note v's PRs four after, "Actions" visible, seen on `main`'s walk of note v); the author's card is an `h4` box (the stage's other panels are `h3`), absent before any request or decision; reached through the workflow menu from another stage the table first shows "No Items" and fills within seconds. Live-probed 2026-11-12 on OJS `main` (ojs `7fc2376322`, lib/ui-library `51f9eaa1`), two runs (Rule 1; scenarios 1 and 4's author bullets): as `author.alex` the card sits after "Revisions Uploaded" and before "Review Tasks & Discussions" on a requested round, on a "Revisions have been requested." round and on an accepted round, before and after a response and again after a reload, and is absent on a round with a review still out and on a ready round with no request; on an open-review scratch journal the author's "Reviewers" panel is absent while the open review is only submitted and shows between "Notifications" and "Revisions Uploaded" once the editor marked it "Complete" in Read Review, the card still after "Revisions Uploaded"; a completed anonymous review brings the author no "Reviewers" panel; `editor.diana`, an assigned `sectioneditor.ana` and a scratch Journal Manager see the table after "Reviewers" and before "Review Tasks & Discussions". Scenario 8's past round was not re-driven; its card comes from the same list, whose order does not depend on the round's state.

<a id="fn-d"></a>
**d** — `AuthorResponseRequestManagerCellStatus.vue`: `canRequestReviewRoundAuthorResponse` → `editor.submission.reviewRound.authorResponse.readyToInvite` "Ready to invite author" (CSS `capitalize`, so it may render with capitals) over `…editorCanRequest` "Editor can now request the author's response."; else `reviewHasResponse` → `…authorResponse.completedBy` "Response completed by {$userFullName}" (`confirmationChangedByUser.fullName`) when `dateConfirmed`, else `…authorResponse.submittedOn` "Response submitted on {$date}" (`formatShortDate(createdAt)`), with the `Badge` `…authorResponse.lastModifiedBy` "Last modified by {$userFullName}" when `lastModifiedByUser`; else `isResponseRequested` (`isAuthorResponseRequested`) → `…authorResponse.responseRequested` "Response Requested" over `…requestSentOn` "Request sent on {$date}." (`formatShortDate(dateAuthorResponseRequested)`) and `…awaitingResponse` "Waiting for the author to respond."; else `submission.dashboard.view.awaitingReviewsOrConfirmation` "Awaiting reviews or editor confirmation" (since pkp/pkp-lib#14010 and pkp/ui-library#1085, the port of pkp/pkp-lib#13831, read and driven at the PR heads `25f1d5ad9b` and `5b01776b2e` on 2026-12-10, before their merge; before them `submission.dashboard.view.awaitingReviews` "Awaiting reviews"). The requested, submitted and completed branches and the badge since pkp/ui-library#1082 (note v); before it a response read "A response was submitted by {$userFullName}" and a request changed nothing. The cell reads the store, not the row, so every row is identical. Live-probed 2026-09-06 (Rule 2): the cells of that time seen, identical on `author.alex`'s and `author.bea`'s rows; the DOM and accessible name read "Ready to invite author" while the rendered text is "Ready To Invite Author" (tests match the DOM string).

<a id="fn-e"></a>
**e** — `AuthorResponseRequestManagerStore::canRequestReviewRoundAuthorResponse`: `!!authors.length && !reviewHasResponse && !isResponseRequested && (passesMinimumReviewsCheck || areAllReviewAssignmentsConfirmed)` (the `authors` and `isResponseRequested` terms since pkp/ui-library#1082, note v; before it `!reviewHasResponse && (…)` alone, so the button stayed enabled after a request); `areAllReviewAssignmentsConfirmed` = the round's `getActiveReviewAssignments()` (statuses not declined/cancelled) is non-empty and every status is in `ConfirmedReviewAssignmentStatuses` (`COMPLETE`, `THANKED`, `useSubmission.js`; until pkp/ui-library#1085, `CompletedReviewAssignmentStatuses`, which adds `RECEIVED` and `VIEWED`); `passesMinimumReviewsCheck` = `checkMinimumConsideredReviews()` with `contextMinReviewsPerSubmission` > 0 and at least that many `ConfirmedReviewAssignmentStatuses` (`COMPLETE`, `THANKED`). `AuthorResponseRequestManagerActionButton.vue` binds `:is-disabled="!store.canRequestReviewRoundAuthorResponse"`, and `useReviewRoundAuthorResponseConfig::getTopItems()` pushes it only when `canManageAuthorResponse()` (note v). Server twin `RequestAuthorResponse::passedValidation()`: assignments filtered `filterByIsAccepted(true)`, every one `ReviewAssignment::isCompleteAndConfirmed()` (a `dateCompleted` and `isConfirmedByEditor()`), or `OpenReviewStatusData::meetsConfiguredMinimumReviewCount()` with `$context->getNumReviewsPerSubmission()`, the minimum counting confirmed reviews (since pkp/pkp-lib#14010; before it, in `PKPReviewController::requestAuthorResponse()`, completed reviews, a looser gate than the screen's), reachable only by a typed page (Rule 4a's refusal text `api.reviewRound.422.reviewAssignments`); an existing response, or (since pkp/pkp-lib#13925) a set `isAuthorResponseRequested`, answers 409 `api.409.resourceActionConflict`, checked in `RequestAuthorResponse::passedValidation()` before the readiness check; the page's `useFetch` hands a 409 to `openDialogNetworkError()`, the dialog "Error" with the response's `error` text (Rule 4a). The 409 on a round already asked, and no second email, driven 2026-12-03 by scenario 3's console request (before pkp/pkp-lib#13925, 2026-09-06, three sends on one round each answered 200 and sent an email); the dialog read in `useFetch` and `openDialogNetworkError()`, not driven. Live-probed 2026-09-06 (Rule 3; Coverage states rows 1–4): a round with no reviewer and a round with one accepted request both read "Awaiting reviews" with the button `disabled` (since pkp/pkp-lib#14010 "Awaiting reviews or editor confirmation", as a round whose one review is submitted and not confirmed reads, scenario 1); a completed review beside a declined request is ready (the cancelled twin was not driven, note f-a8); on a scratch journal with `numReviewsPerSubmission: 1` a "Review Submitted" row is not enough and "Complete" (Read Review › "Mark as Complete" › the dialog "Mark this review as complete?") is.

<a id="fn-f"></a>
**f** — Page: `useReviewRoundAuthorResponseConfig::getTopItems()` → `AuthorResponseRequestManagerStore::navigateToRequestAuthorReviewResponsePage()` → `redirectToPage('reviewResponse/requestAuthorResponse', {stageId, reviewRoundId, submissionId, ret: 'dashboard/editorial?…workflowSubmissionId=…'})`. `ReviewResponseHandler::requestAuthorResponse()` renders `lib/pkp/templates/reviewResponse/requestAuthorResponse.tpl` (`<request-review-round-author-response>`, registered in `lib/pkp/js/load.js`) with `RequestReviewResponsePage::getConfig()`: `recipients` = users with an author stage assignment on `stageId`, `canChangeRecipients: false`, `initialTemplateKey: REQUEST_REVIEW_ROUND_AUTHOR_RESPONSE`, `emailTemplates` = that template plus its alternates, `attachers` = `Upload`, `FileStage` (submission files), `ReviewFiles` (this round's assignments), `Library`; breadcrumb `navigation.dashboard`, the truncated title, `editor.submission.reviewRound.requestAuthorResponse` "Request Author Response". `RequestReviewRoundAuthorResponse.vue`: `RequestResponseHeader` (`…requestAuthorResponse`, `…aboutToRequestAuthorReviewResponse`), heading `emails.modifyEmailSharedWithUser` in `class="uppercase"`, the `Composer` with `email.to` "To", `common.addCCBCC`, `email.subject`, `stageParticipants.notify.message` "Message", `common.attachFiles`; buttons `common.cancel` (warnable; `window.location.href = getReturnUrl()`: `ret`, else the page's `submissionUrl`, note f-a4) and `editor.submission.reviewRound.authorReviewResponse.submitRequest` "Submit Request" → `POST reviews/{submissionId}/{reviewRoundId}/authorResponse/requestResponse` with `{bcc, cc, locale, recipients: [], subject, body, attachments}`; on success `openDialog` `…authorReviewResponseRequestSent` / `…RequestSent.description` (`{$submissionTitle}`), `modalStyle: 'success'`, one `<a>` action, `submission.list.viewSubmissionSummary` "View Submission Summary" when `ret` is present, else `submission.list.viewSubmission` "View Submission", with `href: getReturnUrl()`, and `close: () => window.location = getReturnUrl()`. `RequestAuthorResponse` form request: `subject`, `body`, `locale` required strings; `cc`, `bcc`, `attachments` nullable arrays; attachments validated per kind. Live-probed 2026-09-06 (Rules 4, 4a; Fields rows 1–5): the page as described, browser title "Journal of Public Knowledge", breadcrumb "Dashboard / Author, {title} / Request Author Response"; an emptied subject or message posts and gets 422, shown as `openDialogNetworkError`'s generic "Error" dialog; the not-ready and holds-a-response refusals are the 422 and 409 dialogs quoted in Rule 4a, and a response on the round answers 409 before the not-ready 422, with or without `ret` (2026-09-06); the sent dialog's "View Submission Summary" is an `<a>` to `ret`, and Escape lands on `ret` too. Not driven: a send with CC, BCC or an attachment filled. Seen once, automation-caveated: "Submit Request" is enabled while "Message" still reads "Loading", and a press then gets the "Error" dialog (a 422 with no email).

<a id="fn-g"></a>
**g** — `PKP\mail\mailables\RequestReviewRoundAuthorResponse` (`REQUEST_REVIEW_ROUND_AUTHOR_RESPONSE`, `GROUP_REVIEW`, from `ROLE_ID_SUB_EDITOR` to `ROLE_ID_AUTHOR`, `Configurable`, `supportsTemplates`): built by `AuthorResponseManager::getMailable()` with `getConfirmedReviewAssignments()` (`filterByIsAccepted(true)`, `filterByIsConfirmedByEditor(true)`, then `isCompleteAndConfirmed()`, on the round; since pkp/pkp-lib#13836, before it `getCompletedReviewAssignments()` with `filterByCompleted(true)`). Template `emails.reviewRound.requestAuthorResponse.subject` / `.body` (`lib/pkp/locale/en/emails.po`): greeting `{$recipientName}`, the "Submit Author Response" anchor on `{$reviewRoundAuthorResponseUrl}`, `<hr>`, "The following comments were received from reviewers." and `{$allReviewerComments}`. `PKP\mail\traits\ReviewerComments::setupReviewerCommentsVariable()`: per assignment `<strong>` = reviewer full name when `getReviewMethod() == SUBMISSION_REVIEW_METHOD_OPEN`, else `submission.comments.importPeerReviews.reviewerLetter` "Reviewer {$reviewerLetter}:" (A, B…), then `submission.recommendation` "Recommendation: {$recommendation}", the `SubmissionComment` rows with `getViewable()` (the "For author and editor" text), then `getReviewFormComments()` for elements with `getIncluded()`. Live-probed 2026-09-06 (Rule 5; Coverage settings rows 5–6): the block is `<p><strong>Reviewer 1:</strong><br>Recommendation: Revisions Required</p><p>{comment}</p>` (a digit, on the page, in the email and in the author's "Notifications" window; a round with two anonymous reviews showed "Reviewer 1:" and "Reviewer 2:", once with each review first, 2026-09-06); an open review on a scratch journal (`defaultReviewMode: 'open'`) is headed `<strong>Rowan Openreviewer</strong>` with no colon; a review form (`reviewForms: [{elements: [{included: true}, {included: false}]}]`) gives `<p>Is the method sound?</p><p>Sound.</p>` on the page, while in the sent email the question sits outside any `<p>` with the answer as the paragraph under it, and omits the not-included question; no attachments; on OMP the same block reads "Recommendation:" with nothing after it.

<a id="fn-h"></a>
**h** — `isAuthorResponseRequested` is a review-round setting (`ReviewRoundDAO::getAdditionalFieldNames()`), set true by `PKPReviewController::requestAuthorResponse()` after the send, beside `dateAuthorResponseRequested` (`Core::getCurrentDate()`), and both set to null by `deleteAuthorResponse()` when the delete removed a response of the round (pkp/pkp-lib#13925 for pkp/pkp-lib#13876, before which the flag was never cleared; the condition since pkp/pkp-lib#13990 for pkp/pkp-lib#13985, note l); exposed per round by `PKP\submission\maps\Schema::getPropertyReviewRounds()` together with `authorResponse` (`ReviewRoundAuthorResponseResource`). Since pkp/ui-library#1082 the editors' cell reads `dateAuthorResponseRequested` (note d) and the author's status box `isAuthorResponseRequested` (note v). Card `AuthorResponseManager.vue`: heading `submission.reviewRound.authorResponse`, text `editor.submission.reviewRound.responseWasSubmitted` when `reviewRound.authorResponse` else `submission.reviewRound.respondToReviews` "Respond to Reviews", button `…viewSubmittedResponse` "View Submitted Response" / `…authorReviewResponse.submit` "Submit Response". The Request Revisions email: `PKP\mail\mailables\DecisionRequestRevisionsNotifyAuthor` uses `ReviewRoundAuthorResponse::setupReviewAuthorResponseVariable()` and the template `emails.editorDecisionRevisions.body` carries the same "Submit Author Response" anchor. Live-probed 2026-09-06 (Rule 6; Coverage states rows 8–9): the card on a requested round, on a `requestRevisions` round without a request, and on an `accept` round without a request, whose "Status" box reads "The submission is currently in the Copyediting stage." for `author.alex` and `manager.maya` alike; after a delete the card read "Respond to Reviews" again and a second response was accepted (before pkp/pkp-lib#13925; re-driven 2026-12-03 at pkp/ojs#6143 `0667e5d940`, lib/pkp `050d39c39b`: after the delete the requested round shows the author no card, and a new request brings it back, scenario 3); on the `requestRevisions` round with no request, the card was gone once the author uploaded a revision (status "Revisions have been submitted and a decision is needed."), note f-a7.

<a id="fn-i"></a>
**i** — `PKP\mail\traits\ReviewRoundAuthorResponse::setupReviewAuthorResponseVariable()`: `{$reviewRoundAuthorResponseUrl}` = `dashboard/mySubmissions?workflowSubmissionId={id}&workflowMenuKey=workflow_{stageId}_{reviewRoundId}&reviewResponseAction=respond`. `AuthorResponseManager.vue` watches `isReady` (round, publication and submission loaded) and, when `queryParamsUrl.reviewResponseAction === 'respond'`, calls `openReviewResponseFormModal()`; `cleanQueryParams()` nulls the parameter on success and on close. The `workflowMenuKey` handling is the dashboard's (`dashboardPageStore.js`). Live-probed 2026-09-06 (Rule 7): signed in, the href lands with the window open; "Cancel" drops `reviewResponseAction` from the address and a reload opens the round without the window; signed out, Login shows with `source=` carrying the address and the sign-in lands on the same screen with the window open. Seen once, not re-driven in a fresh session: the href still opened the window after a response existed, in its "cannot be edited" state.

<a id="fn-j"></a>
**j** — `AuthorResponseFormModal.vue`: title `submission.reviewRound.submitYourResponse` when `isAuthor` (`hasCurrentUserAtLeastOneAssignedRoleInStage(…, [ROLE_ID_AUTHOR])`), description `submission.reviewRound.authorResponse.note` (no response) or `…authorCannotEdit` (response exists); submit label `submission.reviewRound.authorReviewResponse.submit` for non-editors, `common.cancel`. Submit `POST reviews/{submissionId}/{reviewRoundId}/authorResponse` → `PKPReviewController::submitAuthorResponse()` (`AuthorResponse::create()` with the current user as `userId`, then `associateAuthorsToResponse()`); `onSuccessFn` triggers `triggerDataChange()` and closes. Live-probed 2026-09-06 (Rules 8, 9; Actors rows 3–5): the intro texts verbatim (the same on an open, form-based round); the re-read window's box is still `contenteditable` and the tick can be removed, with "Submit Response" `disabled` throughout and nothing saved on "Cancel"; `author.bea` sees the flipped card with "View Submitted Response" only. Since pkp/ui-library#1082 "View Submitted Response" opens `AuthorResponseViewModal.vue` (`useAuthorResponseForm(…, {inDisplayMode: true})`, the form `display-only`): the same title and `…authorCannotEdit` intro, no info block and no buttons for an author (note v). Live-probed 2026-12-11 (Rule 8a only) on OJS `main` (ojs `8e9a4c06ac`, lib/pkp `6d030f98dd`, ui-library `964319d1`), two runs on reset scratch journals with the same outcome, and once on OJS `ore` (ojs `93309f3617`, ui-library `5b01776b`, carrying pkp/ui-library#1082, the port of #1023) with the same outcome, as the Author of a scratch journal's submission whose round held two confirmed reviews and a sent request: opened and cancelled with nothing typed, the window closed with no dialog; with "Draft text the author abandons." typed, "Cancel" left the window open under the dialog "Warning" / "The data on this form has changed. Do you wish to continue without saving?" with "Yes" and "No"; "No" closed the dialog with the window still open, and a second "Cancel" asked again; "Yes" closed the window, and reopened through the card's "Submit Response" its box was empty; no failed request and no page error. The question is `useFormChanged(form, [], {warnOnClose: !inDisplayMode})` in `useAuthorResponseForm.js` (`confirmClose()`), which the author's window shares with "Modify Author Response" since pkp/ui-library#1023 (note v); seen 2026-11-12, before it, "Cancel" closed the author's window with no question.

<a id="fn-k"></a>
**k** — `useReviewRoundAuthorResponseConfig::getAuthorItemActions()`: no actions without a response; with one, `common.view` "View" (`responseView`), then, only for `canManageAuthorResponse()` (note v), `common.delete` "Delete" (`responseDelete`, warnable) and, with `dateConfirmed`, `editor.review.revertDecision` "Revert Decision" (`responseRevert`), each `disabled: submittingUser.id !== authorUser.id`; `getAuthorItemPrimaryActions()` gives the submitter's row `…authorResponse.viewResponse` "View Response"; rendered by `AuthorResponseRequestManagerCellMoreActions.vue` (`DropdownActions` labelled `common.moreActions` "More Actions", ellipsis). Since pkp/ui-library#1082 `responseView()` opens the read-only `AuthorResponseViewModal.vue` and the edit window is `AuthorResponseFormModal.vue` behind "Modify Response" (note v). Before it, the editor window: title `submission.reviewRound.authorResponseToReviews` "Author Response to Reviews", description `submission.reviewRound.authorResponse.noteForEditor` (then with `{$userFullName}`), submit label `common.save` when `isEditor`; `PUT reviews/{submissionId}/{reviewRoundId}/authorResponse/{responseId}` → `PKPReviewController::editAuthorResponse()` updates `authorResponse` and re-associates the authors; `userId` (the submitter) is untouched, hence the unchanged name. Live-probed 2026-09-06 (Rule 10; Actors rows 5–6): "More Actions" on both author rows, "View" and "Delete" `aria-disabled` on the non-submitter's, "Delete" styled `text-negative`; the editor's "Save" greys with the box unticked; the saved text is what the author's window then shows; `assistant.rita` gets the same title and note with a `disabled` "Submit Response" and no "Save". On `ore` scenario 4's test drives "View Response" on the submitter's row alone and the greyed "View" and "Delete" on the other row (note v).

<a id="fn-l"></a>
**l** — `AuthorResponseRequestManagerStore::responseDelete()`: `openDialog({title, message, modalStyle: 'negative', actions: [submission.reviewRound.authorResponse.delete.button (warnable) → DELETE reviews/{id}/{roundId}/authorResponse/{responseId}, common.cancel]})`, then `triggerDataChange()`; title and message are `submission.reviewRound.authorResponse.delete.title` / `.message`, or their `.publiclyVisible` twins when `isAuthorResponsePublic()` (`useAuthorResponse.js`: `isPublic && dateConfirmed`, the publication's status not read), since pkp/ui-library#1101 with pkp/pkp-lib#14046 (note x); before it `common.delete` / `common.confirmDelete` with `common.ok`. `PKPReviewController::deleteAuthorResponse()` deletes by round and response id, after checking (since `pkp/pkp-lib#13510`, 2026-10-20) that the round belongs to the authorized submission; Since pkp/pkp-lib#13925 it also sets `isAuthorResponseRequested` and `dateAuthorResponseRequested` to null and saves the round; since pkp/pkp-lib#13990 (for pkp/pkp-lib#13985) only when the delete removed a row, else it answers 404 `api.404.resourceNotFound` and saves nothing (from pkp/pkp-lib#13925 to it the round was cleared and 200 answered whatever the delete removed: retired A13), so a requested round's card goes (the author's config, note c, reads the flag) and a new `POST …/requestResponse` is accepted; a round shown by its status (`REVISIONS_REQUESTED`, `ACCEPTED`) keeps the card, by code. Live-probed 2026-09-06 (Rule 11; Actors row 7): the dialog's confirm button (then "OK") is `text-negative` and precedes "Cancel"; after "OK" the settled read still shows the old cell and the table changes by itself within 15 s (a test polls for "Ready to invite author"); after a reload no row has "…"; the Funding Coordinator's `DELETE` answers 401 and the dialog turns into "Error" / "The current role does not have access to this operation." with the response intact for `manager.maya`. A delete that removes nothing, driven 2026-12-08 at the PR head `910e080f24` of pkp/pkp-lib#13990 (pkp/ojs#6199 `68931349d9`), before its merge, on a scratch journal (`shared/playwright/checks/sync/pkp-lib-13905/stray-delete.js`): `DELETE …/authorResponse/999999` and a second `DELETE` of a response already deleted and asked for again each answered 404 `{"error":"The requested resource was not found."}`, `isAuthorResponseRequested` stayed true with its date, the author's card kept "Submit Response" and the author's answer was accepted (200), while the first, real delete still cleared both (200). The two-editor path's dialog "Error" / "The requested resource was not found." was walked on `main` at its twin pkp/pkp-lib#13987 (the same lines); the store calls `triggerDataChange()` only on success, so the stale row stays until a reload (by code).

<a id="fn-m"></a>
**m** — One `AuthorResponse` per round (`AddResponse::passedValidation()` 409 on an existing one; `Schema::getPropertyReviewRounds()` maps `first()` per round). The editorial config pushes `AuthorResponseRequestManager` for whichever round is selected (note c), and `canRequestReviewRoundAuthorResponse` reads that round's assignments, so a past round's button follows Rule 3. Live-probed 2026-09-06 (Rule 12; Coverage states row 15): two rounds seeded as `decisions: ['sendExternalReview']` with two `reviewRounds[]` entries (round 1 completed, round 2 accepted): round 1 ready and requested, its response readable under "View" after "Review Round 1" is chosen in the workflow menu, round 2 "Awaiting reviews" with no card for the author; the author's round 1 status box reads "The submission has been advanced to the next round of review."; an accepted submission's Copyediting and Production stages show nothing of the response.

<a id="fn-n"></a>
**n** — Recipients: `RequestReviewResponsePage::getAssignedAuthors()` and `AuthorResponseManager::getAssignedAuthorIds()` both read `StageAssignment` rows with `ROLE_ID_AUTHOR` on the review stage. `AuthorResponseManager` uses `PKP\decision\types\traits\NotifyAuthors::sendAuthorEmail()`: `Mail::send()` to those users, then, when `$context->getData('notifyAllAuthors')` (`PKPEmailSetupForm`, label `manager.setup.notifyAllAuthors` "Notify All Authors", options `…allAuthors` / `…assignedAuthors`, schema default true), a `DecisionNotifyOtherAuthors` mailable per publication author with an email not among the assigned authors' addresses, body = that template with `{$messageToSubmittingAuthor}` = the editor's body. "Authors" options: `publication.value.authors` from `GET submissions/{id}/publications/{publicationId}` (the round's `publicationId` or the current one). Live-probed 2026-09-06 (Rule 13; Side effects bullet 2; Coverage settings rows 3–4): with `author.bea` assigned, one message with both in the To header and a greeting naming both, in either order across runs; on a scratch journal a contributor added through Publication › Contributors › "Add Contributor" (no account) receives the copy with the request's own subject and the two wrapper sentences quoted in Side effects; the setting lives under "Editorial Decisions" on the Emails tab with the question "Who should receive a notification email when an editorial decision is recorded?", and with the second radio saved the contributor's mailbox stays unchanged on a second send.

<a id="fn-o"></a>
**o** — Address `{journal}/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId={round}&submissionId={id}[&ret=…]` (`lib/pkp/pages/reviewResponse/index.php`). Roles per note a; a role outside the assignment gets the handler's standard access denial; `ReviewRoundRequiredPolicy` returns 404 for an unknown round, and `requestAuthorResponse()` throws `NotFoundHttpException` when the round's submission is not in the current context. `ret` handling per notes f and f-a4. Live-probed 2026-09-06 (Rule 14; Actors row 8): `author.alex`, `reader.rosa`, `reviewer.julia` and `assistant.rita` land on `user/authorizationDenied?message=user.authorization.roleBasedAccessDenied`, and so do an unassigned scratch `sectionEditor` (OJS, OMP) and `guestEditor` (OJS); `reviewRoundId=99999`, or another submission's round id, on `…?message=user.authorization.invalidReviewRound` ("Invalid review round."); `manager.maya` without `ret` gets the page, and each "Submit Request" there sent a real email; the same on OMP (`editor.diana`).

<a id="fn-p"></a>
**p** — `NotifyAuthors::sendAuthorEmail()` logs the mailable with `Repo::emailLogEntry()->logMailable(SubmissionEmailLogEventType::EDITOR_NOTIFY_AUTHOR, …)`, the event type `WorkflowListingEmails.vue` lists (review stage spec note k). No `Notification` and no mailable is created by `submitAuthorResponse()`, `editAuthorResponse()` or `deleteAuthorResponse()`, and none by `requestAuthorResponse()` beyond the email log (grep of `lib/pkp/classes/notification`, `classes/observers` for `authorResponse`: nothing). Since pkp/pkp-lib#14062 (into `ore`, for pkp/pkp-lib#13526: the two commits `main` took as pkp-lib#13869 `cf1c2c6008` and #14059 `5dc7d04d4d`, patch-identical; with pkp/ojs#6295) each of `requestAuthorResponse()`, `submitAuthorResponse()`, `editAuthorResponse()`, `editAuthorResponseConfirmation()` and `deleteAuthorResponse()` writes a `Repo::eventLog()` entry against the submission once its validation has passed, `SUBMISSION_LOG_REVIEW_AUTHOR_RESPONSE_{REQUESTED,SUBMITTED,MODIFIED,CONFIRMED,UNCONFIRMED,DELETED}` with the settings `reviewRoundId`, `reviewRoundNumber` and (but the request) `authorResponseId`, the message `submission.event.review.authorResponse.*`; the confirmation writes none when it returns early (a confirm of a confirmed response, a revert of a reverted one), and `editAuthorResponse()` none when neither the text (compared with `!=`, so a language sent `''` and stored null is no change) nor the associated authors' names changed. The submitted and modified entries carry `data`, a JSON object whose `changes` (`SubmissionGenericFieldChange::CHANGES_KEY`) lists one `PKP\log\event\SubmissionGenericFieldChange` per field, serialized with all five keys `label`, `labelKey`, `type` (`text` or `list`), `old` and `new`, null when unset (the text, `submission.event.field.authorResponse`; the names, `submission.event.field.associatedAuthors`, `type` `list`; the submitted entry's `old` null; a modified entry only the changed fields); `EventLogGridRow` gives both "View changes" (`common.viewChanges`, the author-editor gate of the review lines), `GenericSubmissionChangeLinkAction` opening `submission-event-log-grid/view-generic-submission-change` (`SubmissionEventLogGridHandler::viewGenericSubmissionChange()`, the roles of the grid's `fetchGrid`; the entry looked up by `logEntryId` and refused with "The requested resource was not found." unless its assoc is the authorized submission), in a window titled "View changes" (`common.viewChanges`, intended: taslangraham in the thread 2026-12-17, "the generic window will be showing more than just review related items"), while the four reviewer-edit lines keep `view-review-change` and "View Review"; driven on `ore` at the PR heads pkp-lib `a2683fbfcf` and ojs `c850161196`, before their merge (PR review, 2026-12-17, `shared/playwright/checks/sync/pkp-lib-14059/walk.js`, run `.reports/pr14062/head/`): the submitted line's window read "Author Response", the text, "Associated Authors", the modified line's "Updated Value" and "Previous Value", each the same after a later confirmation. Rendered by `SubmissionGenericFieldChangedEventLogFormatter`, which validates the stored data (`rules()`) and maps each change back to a `SubmissionGenericFieldChange` ("Updated Value" / "Previous Value" headings only when an entry has a non-null `old` and a non-null `new`; a multilingual value with more than one language filled shows each under `Locale::getMetadata()`'s display name, otherwise the best localized one). On `main`, driven at the PR head `aea276a3da`, before its merge (PR review round 3, 2026-12-16; OJS and OMP, `lib/pkp` at the head, which sits on the apps' pointer `0b15e76fd8`; `shared/playwright/checks/sync/pkp-lib-13869/walk.js`, `ui-save.js`; runs `.reports/pr13869/head3/`, `.reports/pr13869/uisave3/`; the same results at round 2's head `31402fa6a3`): request, a bilingual response, a French-only edit, an edit of the English text and the ticked authors, an unchanged save, confirm twice, revert, delete twice wrote seven History lines (requested, submitted, modified twice, confirmed, reverted, deleted), each naming round 1; "View changes" on the submitted line listed English and French under their names and "Associated Authors", on the French-only edit's line only "Author Response" with both languages under "Updated Value" and "Previous Value"; through the screens (OJS) the editor's "View Response" › "Modify Response" › "Modify Author Response" › "Save Changes" with nothing changed, on an English-only response (the form sends `fr_CA` null, the author's submit `''`) and on a bilingual one, wrote no line. Before that change, live-probed 2026-09-06 (Side effects bullets 1, 4, 6): the author's "Notifications" list holds one `listitem` per send, each opening the "Notifications" window with the email and its link; "Activity Log & Notes" › History gained "An email has been sent: Request For Author Response To Reviewer Feedback" per send and nothing for the submit, edit, delete or re-submit; "Tasks" reads "No Items" for `editor.diana`; Mailpit counts for `editor.diana` and `sectioneditor.ana` on the title stayed 0 through every author action.

<a id="fn-q"></a>
**q** — `AuthorResponse::isPublic()`: true when the round's non-declined, non-cancelled `review_assignments` rows all have `is_review_publicly_visible` set; surfaced in `ReviewRoundAuthorResponseResource` as `isPublic` and consumed by `lib/ui-library/src/frontend/components/PkpOpenReview/PkpOpenReviewAuthorResponseContent.vue`. `AuthorResponse` carries no DOI: pkp/pkp-lib#13530 removed the `doiId`, its `doi_id` column from a fresh install (an install upgraded to 3.6 keeps it until `PKP\migration\upgrade\v3_6_0\I13530_RemoveDoiIdFromReviewRoundAuthorResponses` is run by hand with `lib/pkp/tools/migration.php`) and the author-response DOI kind (read at the PR head `dcf20f2548`, before its merge). No screen in this feature shows either. The open peer review record is `GET api/v1/peerReviews/open/submissions/{submissionId}` (OJS only, signed out); `SubmissionPeerReviewResource` adds the round's response only when it is `isPublic` and `isConfirmed` (`dateConfirmed` set, Rule 15), read in the `ore` checkout 2026-12-10.

<a id="fn-s"></a>
**s** — Scenario tooling. Ready accounts: `editor.diana` (Editor; manager level), `manager.maya` (Journal Manager), `sectioneditor.ana` (Section Editor of "Articles"), `assistant.rita` (Funding Coordinator, review-stage access), `reviewer.julia` and `reviewer.paul` (Reviewers), `author.alex` (submitter) and `author.bea` (co-author with an account, never a contributor); passwords per `docs/process/users.md`. A submission in review: `POST scenarios/submission` `{submitter: 'author.alex', decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: 'reviewer.julia', status: 'accepted'}]}], participants: [{username: 'sectioneditor.ana', role: 'sectionEditor'}]}`. A review that is in: `status: 'completed'`, with the optional `recommendation` (OJS only: `accept` by default, `pendingRevisions` = "Revisions Required") and `comments` (the "For author and editor" text; default "Seeded review comments for {tag}."); the seed runs the reviewer wizard's own steps, so the app's "Review complete…" and "Thank you for your submission…" emails go out and a mailbox count is matched by the submission title. The round id for a typed address comes from the seed response (`reviewRounds[].id`). Scenario 1: two submissions, one `accepted`, one `completed` with `recommendation: 'pendingRevisions', comments: 'The method needs a control group.'` beside `{username: 'reviewer.paul', status: 'declined'}` in the same `reviewers[]`; the seeded journal's review mode is anonymous, so the email's heading reads "Reviewer 1:"; a test waits for the composer (the iframe present and "Loading" gone) before "Submit Request", and reads the sent email by the submission title in `author.alex`'s mailbox; the request's date in the row is the day of the send in the install's time zone, in the short date format (note d). Scenario 2: scenario 1's ready submission after one request; the signed-out click on the email's button is a fresh browser context opening the href; `editor.diana`'s mailbox is counted by the submission title before and after. Scenario 3: scenario 2's state (the request sent and `author.alex`'s response submitted through the window); after "Delete" › "OK" a test polls the table for "Ready to invite author" (note l); the response's id is `reviewRounds[0].authorResponse.id` of `GET submissions/{id}`, read from `manager.maya`'s page, and `GET reviews/{submissionId}/{reviewRoundId}/authorResponse/{responseId}` from `author.alex`'s page after "Save Changes" carries no `lastModifiedByUser` key; after the new request, `POST reviews/{submissionId}/{reviewRoundId}/authorResponse/requestResponse` and then `DELETE reviews/{submissionId}/{reviewRoundId}/authorResponse/{responseId}` with that same id are sent from `manager.maya`'s page with its CSRF token, answered 409 (note e) and 404 (note l); the dates in the rows are today's in the short date format (note d). Scenario 4: `decisions: ['sendExternalReview']` with the reviewer `completed` and `{username: 'author.bea', role: 'author'}` in `participants`, then the Request Revisions decision recorded by `manager.maya` through the wizard, as scenario 7's press decision is, which sends the decision email the Author's bullet reads in `author.alex`'s mailbox by the submission title (a seeded `requestRevisions` sends none); the co-author opens the round from My Submissions; the co-author is a stage assignment, not a contributor, so the "Authors" boxes show one name. Scenario 5: `POST scenarios/context` with `review: {numReviewsPerSubmission: 1, defaultReviewMode: 'open'}` and `users[]` holding a `manager`, two `externalReviewer`s and an `author`, then a submission with the first reviewer `completed` (`recommendation: 'pendingRevisions', comments: 'Shorten the introduction.'`) and the second `accepted`; a submission seeded after the mode is set carries open as its assignments' review type (seed-facts 2026-09-05), so the email's block is headed with the first reviewer's full name and no colon (note g); a roster reviewer named on a scratch context is assigned but not enrolled (seed-facts 2026-09-05), hence the throwaway reviewers. Scenario 6: scenario 1's ready shape without the declined reviewer (section "Articles", `sectioneditor.ana` assigned) plus `{username: 'assistant.rita', role: 'funding'}` and `{username: 'author.bea', role: 'author'}` in `participants`; the one request email is found in `author.alex`'s and `author.bea`'s mailboxes by the submission title (both addresses sit in its To header, note n); the wrong-round address uses `reviewRoundId=99999`; the Journal Manager's real-round address is opened without `ret`. The second and third submissions are `author.alex`'s, each seeded by the general recipe above with `reviewer.julia` `completed` and `confirmed: true` and a title of its own; the Journal Manager types their addresses without `ret` (note f-a4), the round ids from the seed, and a test counts the two request emails in `author.alex`'s mailbox by those titles. Scenario 7: OMP `decisions: ['sendExternalReview']` with `reviewRounds: [{stage: 'external', reviewers: [{username: 'reviewer.julia', status: 'completed'}]}]` (no `recommendation` on a press) and the Request Revisions decision recorded by `editor.diana` through the wizard ("Require New Review Round" › "Next", "Notify Authors", "Notify Reviewers", "Record Decision"), which sends the decision email the scenario reads; OPS a plain submitted preprint (OPS refuses `reviewRounds`), with `manager.maya` as Preprint Server Manager, `sectioneditor.ana` as Moderator and `author.alex` as its Author, the address typed with `stageId=3&reviewRoundId=1`. Scenario 8: `decisions: ['sendExternalReview']` with two `reviewRounds[]` entries, `[{reviewers: [{username: 'reviewer.julia', status: 'completed'}]}, {reviewers: [{username: 'reviewer.paul', status: 'accepted'}]}]`: the decision seeds the first entry into round 1 and the entry left over builds round 2 (the shape note m relies on; seed-facts 2026-09-06), so round 1 is the past round and round 2 the current one; the response is written through the window on round 1, never seeded; the request email is read in `author.alex`'s mailbox by the submission title. Emails are read in Mailpit by recipient address (PRINCIPLES A8; the roster mailboxes are shared, so a test matches the submission title in the subject line's body or uses a throwaway author). The request page's address: `…/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId={id}&submissionId={id}` (on a press `stageId=3` is External Review).

<a id="fn-v"></a>
**v** — pkp/ui-library#1082 with pkp/pkp-lib#14001 (English locale keys only; the server is unchanged) and pkp/ojs#6218, the `ore` port of `main`'s pkp/ui-library#1023, pkp/pkp-lib#13588 and pkp/ojs#5969 (the same sources and strings), for pkp/pkp-lib#13523, #13524 and #13525; read at the PR heads `39a1d824` (ui-library) and `22fd49793e` (pkp-lib), before their merge into `ore`. Code: `canManageAuthorResponse()` (`useAuthorResponse.js`: `hasCurrentUserAtLeastOneAssignedRoleInStage()` with site admin, manager or sub-editor, the routes' roles) gates the "Request Response" top item, "Delete" and "Revert Decision" (note k), the view's buttons and info block (`AuthorResponseViewModal.vue`, `useAuthorResponseView.js`, `AuthorResponseInfo.vue`: the submitter's name, `…authorResponse.readConfirmation` or `…modify.description`, the box `…submittedOn` / `…completedOn` on `createdAt` / `dateConfirmed` with `formatShortDateTime`), the editors' status line and the dashboard line. "Modify Response": dialog `…modify.confirmTitle` / `…confirmMessage` (`submittedByUser.fullName`), then `AuthorResponseFormModal.vue` (title `…modifyAuthorResponse`, submit `common.saveChanges`, `canUserSubmitForm` still needing a ticked box); on success `notify(common.changesSaved)` and the view reloads the response by its id. `useAuthorResponseForm::handleFormSubmission()` first asks `…saveChanges.title` / `…message` when `isPublic && dateConfirmed`. "Mark as Complete": dialog `…markAsComplete.title`, message prefixed with `…message.publiclyVisible` when `isPublic`, `PUT …/{responseId}/confirmation` `{markAs: 'confirmed'}` (`PKPReviewController::editAuthorResponseConfirmation()`, which writes `dateConfirmed` and `confirmationChangedByUserId`, sends no email and writes no log row), then `…markAsComplete.success`; `responseRevert()`: dialog `…revertDecision.title` / `…message`, `{markAs: 'reverted'}`. Status box `WorkflowSubmissionStatus.vue`: `lines` = the minimum line, the round's sentence and `authorResponseNote`, empty ones dropped, more than one as `<ul class="list-disc">`, one as `<p>`, on every stage; `authorResponseNote` for the selected round: on My Submissions (`workflowStore.dashboardPage`) none with `dateConfirmed`, `…submittedByYouOn` (`createdAt`) with a response, else `…requestedFromYou` when `isAuthorResponseRequested`; on the editorial dashboard `editor.submission.roundStatus.authorResponseSubmitted` for `canManageAuthorResponse()` while a response lacks `dateConfirmed`. Dashboard: `useDashboardConfigEditorialActivity::getAuthorResponseActivityForEditorialDashboard()`, appended by `dashboardPageStore.js` to every row's activity list: active stage a review stage, not `STATUS_DECLINED`, `canManageAuthorResponse()`, the current round's response without `dateConfirmed`. Driven 2026-12-10 on `ore` with the three PRs merged, by this folder's suite (scenarios 1–4, 6 and 8; *Review stage & rounds* scenario 15): the request cell with its date and the greyed button after the send; the author's status lines before and after the submit, on the current round and on a past one; the author's read-only view with no box, no checkbox and no "Submit Response", closed by "Close"; "Response submitted on" with "View Response" on the submitter's row alone; the editor's view with its note, the submitter's name, the instruction line and its three buttons; the "Modify Response" dialog's text, "Save Changes" greyed with no box ticked, the notice "Your changes have been saved." and "Last modified by" in the view and as the cell's badge; the "Mark as Complete" dialog's text, "Response completed by", "Revert Decision" taking the cell back and leaving the "…"; the Funding Coordinator's table with no "Request Response". The rest of the rules citing this note (the public questions of Rules 10b and 15, the completion notice and date box, the multilingual view, the editors' line, the dashboard line, the Funding Coordinator's view, the activity log) are the same code as `main`'s walk of 2026-12-07 at pkp/ui-library#1023 `096437acc1`, not driven on `ore`.

<a id="fn-x"></a>
**x** — pkp/ui-library#1101 with pkp/pkp-lib#14046 (the `en` strings) and pkp/ojs#6277 (the pointers), for pkp/pkp-lib#14044, each the same patch as its `main` twin (pkp/ui-library#1100, pkp/pkp-lib#14045, pkp/ojs#6276; `git range-diff`, all `=`). `AuthorResponseRequestManager.vue` draws `store.authorRows`: `[]` until both the participants and the publication fetches have answered, then the participants with the author role (note k) plus `reviewRound.authorResponse.submittedByUser` when not among them, so note k's match to the submitter's row still finds a row; `useDataChanged()` refetches both on a change in the Participants panel. Read at the PR heads `10874fec9e` (ui-library), `c25e85eb13` (pkp-lib), ojs `bb908393a4`, before its merge, 2026-12-17; driven on `main` at the twins' heads (`main`'s U30 note x), the ORE site's theme and plugins using none of it (`surface.js`).

<a id="fn-f-a4"></a>
**f-a4** — Note f. pkp/ui-library#1078 (`1ebc4fc6ad`, the `ore` twin of `main`'s pkp/ui-library#1045, `e5c1010d22`), taken by pkp/ojs `ore` `111086ef52`, added `getReturnUrl()` to `RequestReviewRoundAuthorResponse.vue` (`ret`, else the page's `submissionUrl` prop) for "Cancel", the sent dialog's action and its `close`; before it, without `ret` all three went to `null`: "Cancel" and Escape to `reviewResponse/null` ("404 Not Found"), the action an `<a>` with no `href`. Walked 2026-12-07 on OJS `main` and OMP `main`, the address typed without `ret`: "Cancel" opens `dashboard/editorial?workflowSubmissionId={id}&currentViewId=assigned-to-me&workflowMenuKey=workflow_3_{round}`; "Submit Request" answers 200 with the sent dialog, whose "View Submission" links to `…/dashboard/editorial?workflowSubmissionId={id}` and opens the workflow; Escape on the dialog opens the same workflow. On `ore` (pkp/ojs `c9f9fff099`, `lib/ui-library` `1ebc4fc6ad`) scenario 6's test drove the same three ways out green on 2026-12-08.
Issue report: [pkp-e2e#813](https://github.com/pkp/e2e/issues/813), closed at the fix (2026-12-07); the team's copy `pkp/pkp-lib#13727` (closed as completed).

<a id="fn-f-a5"></a>
**f-a5** — Note f: `RequestAuthorResponse` refuses a missing `subject` or `body` with 422, and `RequestReviewRoundAuthorResponse.vue` routes every non-2xx answer of "Submit Request" to `openDialogNetworkError` (the generic "Error" dialog) instead of `setErrors` on the composer, so the field-level message never shows. Live-probed 2026-09-06: two 422s, the same dialog both times, the page's content intact after "OK".
Issue report: [pkp-e2e#815](https://github.com/pkp/e2e/issues/815), retired with the fix; the report deleted, its walk kept beside `shared/playwright/checks/sync/ui-library-1042/extra.js`, which uses its `lib.js`. The team's copy `pkp/pkp-lib#13715` (2026-11-04). Fixed by `pkp/ui-library#1042` (merged 2026-11-08 as `8700ac5d1c`, the reviewed `ae8e084134`): `RequestReviewRoundAuthorResponse.vue` hands a 422's field errors to the composer, which shows them under its fields. Walked 2026-11-09 at OJS `407246bb8e` and OMP `d93fcd11a4` on fresh datasets (`walk.js` steps and neighbour, `extra.js`). On `ore` the port is `pkp/ui-library#1049` (merged 2026-11-08 as `b1577b9c2c`, `=` `8700ac5d1c`; OJS `ore` `8e022b2591` points at it), walked 2026-11-09 at that tip on a fresh dataset fleet with the same three runs and the same results.

<a id="fn-f-a6"></a>
**f-a6** — Note g: `emails.reviewRound.requestAuthorResponse.body` opens with a fixed sentence ("All peer reviews for your submission titled "{$submissionTitle}" have now been completed.") and `getConfirmedReviewAssignments()` quotes only the confirmed reviews (`getCompletedReviewAssignments()`, every review with a `dateCompleted`, before pkp/pkp-lib#13836), so the minimum branch of note e sends the sentence with one block. Live-probed 2026-09-06 on a scratch journal with `numReviewsPerSubmission: 1`, the second reviewer "Request Accepted".

<a id="fn-f-a7"></a>
**f-a7** — Note c: the author's config shows the card only for `isAuthorResponseRequested` or a round in `REVIEW_ROUND_STATUS_REVISIONS_REQUESTED` / `REVIEW_ROUND_STATUS_ACCEPTED`; an uploaded revision moves the round to `REVIEW_ROUND_STATUS_REVISIONS_SUBMITTED` (`editor.submission.roundStatus.revisionsSubmitted`), and the Request Revisions decision sets no request flag, so the card goes and the email's `reviewResponseAction=respond` finds no card to open. Live-probed 2026-09-06 (OJS, `author.alex` on a `requestRevisions` round without a request): the card present after the decision (status "Revisions have been requested."); after the author's upload under "Revisions Uploaded", the status "Revisions have been submitted and a decision is needed." and no card; the decision email's href, still carrying `reviewResponseAction=respond`, landed with no card and no window; the editor's table read "Ready to invite author" with "Request Response" enabled.
Issue report: [pkp-e2e#816](https://github.com/pkp/e2e/issues/816) ([docs/issues/U30-A7-author-response-gone-after-revisions-upload.md](../../../../docs/issues/U30-A7-author-response-gone-after-revisions-upload.md)).

<a id="fn-f-a8"></a>
**f-a8** — Note e: `getActiveReviewAssignments()` drops declined and cancelled assignments alike, and `ReviewerComments::setupReviewerCommentsVariable()` iterates the completed assignments only, so a cancelled request should count like a declined one on both the cell and the email. Not driven: the scenario API seeds no `cancelled` reviewer status. The settling read: on a round with one completed review and one accepted request, the editor takes the accepted reviewer's "…" › "Cancel Reviewer", then reads the cell (expected "Ready to invite author", "Request Response" enabled) and opens the request page (expected one reviewer block).


<a id="fn-f-omp1"></a>
**f-omp1** — Note a for the missing components; note h for the shared `DecisionRequestRevisionsNotifyAuthor` and template. Seen 2026-07-31 on a press during the review-stage probes (recorded in the review stage spec's note a: no Author Response panel in either view, console clean, while the author still received the letter inviting a response). Re-observed 2026-09-06 on the current build: no table on `workflow_3_{round}` or `workflow_2_{round}`; the typed page renders, `POST …/requestResponse` 200, the email's anchor `…mySubmissions?workflowSubmissionId={id}&workflowMenuKey=workflow_3_{round}&reviewResponseAction=respond`; the Request Revisions wizard's "Notify Authors" message and the "Your submission has been reviewed and we encourage you to submit revisions" email carry the same anchor; the author lands on External Review with the headings "Round 1 Status", "Notifications", "Revisions Uploaded", "Review Tasks & Discussions", no "Author Response" and no window, console clean (own console listeners; the kit's `screen()` does not capture it).
Issue report: [pkp-e2e#817](https://github.com/pkp/e2e/issues/817) ([docs/issues/U30-OMP1-press-author-response-button-leads-nowhere.md](../../../../docs/issues/U30-OMP1-press-author-response-button-leads-nowhere.md)).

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
- lib/ui-library `src/managers/ReviewRoundResponseManager/` (`AuthorResponseFormModal.vue`, `useAuthorResponseForm.js`, `AuthorResponseViewModal.vue`, `useAuthorResponseView.js`, `useAuthorResponse.js` (`canManageAuthorResponse()`), `AuthorResponseInfo.vue`, `AuthorResponseManager/AuthorResponseManager.vue`, `AuthorResponseRequestManager/*.vue`, `AuthorResponseRequestManagerStore.js`, `useReviewRoundAuthorResponseConfig.js`); `src/pages/workflow/components/primary/WorkflowSubmissionStatus.vue` (the response line, the bullets); `src/pages/dashboard/composables/useDashboardConfigEditorialActivity.js` (`getAuthorResponseActivityForEditorialDashboard()`), `dashboardPageStore.js`; `src/pages/requestReviewRoundAuthorResponse/RequestReviewRoundAuthorResponse.vue`, `RequestResponseHeader.vue`; `src/pages/workflow/WorkflowPageOJS.vue`, `composables/useWorkflowConfig/workflowConfigEditorialOJS.js`, `workflowConfigAuthorOJS.js`; `src/composables/useSubmission.js` (`CompletedReviewAssignmentStatuses`, `checkMinimumConsideredReviews()`); `lib/pkp/js/load.js`
- `lib/pkp/classes/components/forms/context/PKPEmailSetupForm.php` (`notifyAllAuthors`); `lib/pkp/schemas/context.json`, `reviewRound.json`
