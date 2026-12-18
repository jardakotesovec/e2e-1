---
name: reader-comments-and-moderation
status: verified
---

# Reader comments & moderation {OJS}

> Conventions (markers, badges, footnotes): [Reading a spec](GLOSSARY.md#reading-a-spec).

## Purpose

Public comments let anyone with an account discuss a published article
under it. A signed-in visitor writes a comment on the article's landing
page; the comment waits, visible only to its writer, until a Journal Manager
approves it, and every approved comment is shown to all visitors, signed in
or not. Anyone signed in can report a comment they find objectionable. The
Journal Manager switches the feature on for the journal and moderates on
the journal's **Comments page** (the editorial side menu's Content ›
Comments): approves, hides and deletes comments, and reads and deletes
reports. The feature exists so that a journal can open a moderated
discussion under its articles without any comment reaching the public
before an editor has seen it. The spec is written for a journal and its
articles; the press and preprint-server words follow the glossary. <sup>a</sup>

A press and a preprint server do not install the reader-side half: the
monograph and preprint landing pages carry no "Comments on this
publication" section, no "Comments" block in the sidebar and no way to
write, report or read a comment through the screens. Both do install the
"Comments" tab of the Website settings and the Comments page, exactly as a
journal does (Rules 2, 3c and 10 to 17 hold there as written); with nothing
that writes comments, the Comments page on a press or a preprint server
lists "No Items" under every tab, and switching the setting on changes only
the side menu (Rule 3c). <sup>a</sup>

## Actors & permissions

**Moderator** in this spec means a Journal Manager or an Editor of the
journal (both manager-level roles) and, on a journal, the Site
Administrator; Rule 17 says how far a Site Administrator holding no manager
role in the journal gets in each app. **A signed-in visitor** is any account signed
in to the journal, whatever its roles: a Reader, an Author, a Reviewer, a
Section Editor and a Journal Manager all get the same offer on the landing
page. Every row below assumes the journal has public comments switched on
(Rule 2); with the setting off, the landing page offers nothing and the
Comments page is refused (Rule 2b). On an article with a version
published as "Author's Original", the landing page offers nothing
either ⚠ [A26](#a26).
<sup>a</sup>

| Action | Who may, and when |
|--------|--------------------|
| **Read the comments under an article** | • anyone, signed in or not, on a published article's landing page: the approved comments (Rule 6)<br>• the writer of a comment that is not approved, signed in: that comment as well, marked "Your comment will be visible to everyone once a moderator approves it." (Rule 6); nobody else sees it, a moderator included <sup>e</sup> |
| **Write a comment** | • any signed-in visitor, with or without a role in the journal (an account registered with another journal of the site included), on the article's latest published version only, while comments are on (Rule 4)<br>• a visitor who is not signed in is offered "Sign in to leave a comment" instead, which leads through the Login page back to the comments (Rule 4b) <sup>f</sup> |
| **Report a comment** | • any signed-in visitor, with or without a role in the journal, on another person's comment that is showing, through the comment's "…" menu (Rule 8); a moderator gets the same offer there and nothing more<br>• nobody on their own comment: its menu offers "Delete Comment" and no "Report" (Rule 7) <sup>g</sup> |
| **Delete a comment from the landing page** | • the comment's own writer, signed in, through the comment's "…" menu (Rule 9); the menu on anyone else's comment offers no "Delete Comment", and a moderator deletes other people's comments on the Comments page only (Rule 14) <sup>h</sup> |
| **Switch public comments on or off** | • a Journal Manager, an Editor whose role permits settings changes (the Roles screen's "Permit changes to Settings", ticked by default), and a Site Administrator working in the journal, on Settings › Website › Content › "Comments" (Rule 2) <sup>b</sup> |
| **Open the Comments page** | • a Journal Manager and an Editor, whether or not their role permits settings changes: the Content › Comments menu entry and the page's address while the setting is on (Rule 3); with the setting off the address answers the access-denied page (Rule 2b)<br>• a Site Administrator holding no manager role in the journal: on a journal the page opens; on a press or a preprint server the menu entry is offered but the address answers the access-denied page ⚠ [OMP1](#omp1) ⚠ [OPS1](#ops1) (Rule 17)<br>• a Section Editor, an Assistant, an Author, a Reviewer or a Reader: no menu entry, and the address answers the access-denied page<br>• a visitor who is not signed in: the address answers the Login page<br>• a visitor who is not signed in and the Site Administrator, at the page's address with "index", the site, in place of the journal's path ("…/index.php/index/management/settings/userComments"): the visitor gets the Login page, the Site Administrator the notice {OJS} "No journal was found that matched your request.", {OMP} "No press was found that matched your request.", {OPS} "No server in context!" (a wording *[Navigation menus & site chrome](U08-navigation-menus-and-site-chrome.md#ops4)* records as a defect, its OPS4) <sup>i</sup> <sup>m</sup> |
| **Approve, hide or delete a comment; view or delete a report** | • whoever can open the Comments page (the row above), on every comment of the journal, their own included, while comments are on (Rules 12 to 16); nobody on another journal's comment <sup>j</sup> |
| **Receive the moderation tasks** | • every Journal Manager and Editor of the journal, in the Tasks panel (Side effects); a Site Administrator holding no manager role in the journal gets none <sup>l</sup> |

## Fields & validation

**The landing page** (Rules 3 to 9). <sup>d</sup> <sup>f</sup> <sup>g</sup>

| Field (UI label) | Required? | Rules |
|------------------|-----------|-------|
| The comment box (no visible label; its placeholder reads "What do you think about this publication? Type your comments here.") | yes | Free text, no length limit. "Submit" stays grayed out while the box is empty or holds only spaces, and while a submit is in flight. The text is kept as typed; simple formatting tags typed into it (bold, a link) are kept and shown formatted, anything unsafe is stripped without a message (Rule 5). Leaving the page with text typed and not submitted asks nothing and posts nothing: the browser's Back brings the page back with the text still in the box, a reload shows the box empty <sup>f</sup> |
| "Please tell us why you want to report this comment" (the "Report Comment" dialog) | yes | Free text. With the box empty or holding only spaces, "Submit" does nothing: the dialog stays open and no message appears ⚠ [A3](#a3) (Rule 8) <sup>g</sup> |

**The "Comments" tab** of Settings › Website › Content (Rule 2). <sup>b</sup>

| Field (UI label) | Required? | Rules |
|------------------|-----------|-------|
| "Comments" group: the box "Enable Public Comments" | no | Unticked on a fresh journal. "Save" is enabled whether or not the box changed and records it as it stands; "Saving" shows for a moment, then the whole page reloads on Appearance › Theme with no "Saved" on the reloaded page ("Saved" may show for a moment before the reload) [A5](#a5) (Rule 2a). Leaving the tab with an unsaved tick asks nothing: another tab of the same page keeps the tick, leaving the page drops it <sup>b</sup> |

**The Comments page** (Rules 10 to 16). <sup>i</sup> <sup>j</sup> <sup>k</sup>

| Field (UI label) | Required? | Rules |
|------------------|-----------|-------|
| The tabs "All", "Approved", "Hidden/Needs Approval", "Reported" | — | Which comments the table lists (Rule 10). The chosen tab is written into the page's address after "#" and comes back on reload <sup>i</sup> |
| The comments table: columns "Submission", "Comment", "User", "Status" and an unlabelled "…" ("More Actions") column | — | One row per comment, newest first, 25 per page (Settings bullet 2). "Submission" reads "{submission number}. {authors} ; {title}" (the authors part is the family names, a space on each side of the semicolon), "Comment" the comment's text cut to one line, "User" the writer's name, "Status" as Rule 10b. With nothing to list the table reads "No Items" <sup>i</sup> |
| The comment panel "View comment details by {writer}" | — | Opened by "View Comment" (Rule 12). Above the title the same submission line as the table's "Submission" cell; then "Comment preview" with the date and time, the text, the writer's name, their ORCID iD when they have one (verified: a solid icon and the iD's ORCID address, such as "https://orcid.org/0000-0002-1825-0097"; not verified: a hollow icon and the address followed by " (unauthenticated)"; in both the text is a link that opens the iD's ORCID page in a new tab) and their affiliation; then the "Reports" table; on the right the approval note and the three buttons "Approve Comment", "Delete Comment", "Hide Comment" <sup>j</sup> |
| The "Reports" table inside the comment panel: columns "Reported By", "Reason", "Date Reported" and an unlabelled "…" column; described "This is the list of all the users who have reported this comment" | — | One row per report, newest first, 25 per page; with none, "No one has reported this comment yet" (Rule 15) <sup>k</sup> |
| The report panel "View report details by {reporter}" | — | Opened by "View Report" (Rule 15): "Report preview" with the date and time, the reason as typed, the reporter's name, ORCID iD and affiliation, shown as the comment panel shows the writer's, and the button "Delete Report" <sup>k</sup> |

## Rules & state

1. **Where the feature lives.** Public comments are off on a fresh journal.
   Once on, the feature has three screens: the article's landing page,
   where comments are written and read (Rules 3 to 9); the Comments page,
   where moderators work (Rules 10 to 16); and the "Comments" tab of the
   Website settings, where the switch is (Rule 2). Nothing about comments
   appears on the workflow screen, on the submissions dashboard or in the
   activity log. <sup>a</sup>
2. **The switch.** <sup>b</sup>
   - 2a. **Switching on.** Settings › Website › the "Content" tab › the
     "Comments" side tab; tick "Enable Public Comments" and press "Save":
     "Saving" shows for a moment, then the whole Website Settings page
     reloads and lands on Appearance › Theme with no "Saved" ("Saved"
     may show for a moment before the reload) ⚠ [A5](#a5); reopen the "Content" tab's "Comments" side tab to see
     the box ticked. On
     that reload the editorial side menu of every moderator already
     carries the entry Content › Comments (Rule 3c), and from the next
     page load every published article's landing page carries the
     comments blocks (Rule 3).
   - 2b. **Switching off.** Untick the box and "Save" (the page reloads
     as in 2a). The landing pages
     lose both comments blocks at once, and the Content › Comments entry
     leaves the side menu. A moderator opening the Comments page by its
     address ("…/management/settings/userComments" after the journal's
     address) lands on the access-denied page, which reads "Access
     denied.", and so does the address ending in "/" or carrying one more
     part ("…/management/settings/userComments/x").
   - 2c. **While the setting is off.** Every request about comments is
     refused, a moderator's included, so nothing is listed, approved,
     hidden or deleted on any screen until the box is ticked again. The
     comments, their reports and the moderators' tasks stay kept;
     switching on again lists them on the Comments page and shows them on
     the landing pages exactly as before.
3. **The two blocks on the landing page.** On an article with a version
   published as "Author's Original" (shown as "Author's Original 1.0"),
   the current version or an earlier one, both blocks stay empty
   ⚠ [A26](#a26). <sup>d</sup>
   - 3a. **The main block.** Under the article's abstract and details, a
     section headed "Comments on this publication" holds one collapsible
     part per published version, newest version first ⚠ [A27](#a27),
     headed "{version} ({number of comments})" — "Version of Record 1.0 (2)".
     The newest version's part is open when the page loads and the older ones
     are closed, and one part is open at a time: pressing a closed heading
     opens its part and closes the open one, pressing the open heading
     closes it. Inside a part: the
     comment box or its substitute (Rule 4), then the comments (Rule 6),
     then "Show {remaining} more comments" when there are more (Rule 6c).
   - 3b. **The sidebar block.** In the column beside the article, a block
     headed "Comments" with the link "All Comments ({count})", which
     scrolls the page to the main block, and, for a visitor who is not
     signed in, the button "Sign in to leave a comment" (Rule 4b). The count is the
     number of approved comments over every version; it does not count the
     viewer's own unapproved ones; while the page is open it changes only
     when the viewer deletes an approved comment of their own (Rule 9).
   - 3c. **The side-menu entry.** With the setting on, the editorial side
     menu shows a "Content" group with "Comments" in it: on a journal the
     group also holds "Issues", on a press "Catalog", and on a preprint
     server the group exists only while comments are on and holds
     "Comments" alone. The group shows for moderators only.
   - 3d. **An article not yet published.** Before any version is
     published, a Journal Manager can open the article's page at its
     address (the journal's address, then "/article/view/" and the
     submission's number); the page opens with the line "This is a
     preview and has not been published.". There the main block shows
     its heading "Comments on this publication" with no part and no
     comment box under it, and the sidebar block reads
     "All Comments (0)".
4. **Only the latest version takes comments.** <sup>f</sup>
   - 4a. A signed-in visitor sees the comment box and "Submit" in the
     newest version's part only. An older version's part shows, in place
     of the box, the notice "Discussion is closed on this version, please
     comment on the latest version above." with an alert icon; its
     comments stay readable and keep their "…" menus (Rule 7), so a report
     is still filed from there. Publishing a new version moves the box to
     the new version's part [A27](#a27) and closes the previous one this
     way, with its comments still under its own heading (the versions
     themselves are
     *[Publish, schedule & versions](U49-publish-schedule-and-versions.md)*'s).
     The blocks are the article's, not a version's: an older version's own
     page (its address names the version) shows the same parts, with the
     box under the newest version.
   - 4b. A visitor who is not signed in sees the button "Sign in to leave
     a comment" in the newest version's part (and in the sidebar block). It
     opens the journal's Login page; after signing in the browser returns
     to the same article at the comments' address, with the main block on
     screen part-way down the window (not at its top, where "All Comments"
     puts it), and the comment box is there. <sup>pr13242</sup>
5. **Writing a comment.** Type in the box and press "Submit". The box
   empties and the comment appears at the top of that version's comments
   with a help icon and the notice "Your comment will be visible to
   everyone once a moderator approves it." above its date; the count in
   the version heading goes up by one (it counts the viewer's own
   unapproved comments), while the sidebar's "All Comments" count does
   not (Rule 3b). Nothing is sent to the writer, and no message announces
   the submit beyond the comment showing. The moderators are told (Side
   effects). <sup>f</sup> <sup>pr13242</sup>
6. **Who sees which comment.** <sup>e</sup>
   - 6a. **Three states, one word on screen.** A comment is *pending*
     (just written), *approved* (a moderator pressed "Approve Comment") or
     *hidden* (a moderator pressed "Hide Comment" on an approved one). The
     landing page and the Comments page both treat pending and hidden the
     same: the Comments page lists both under "Hidden/Needs Approval", and
     the landing page shows both to their writer alone with the same
     "Your comment will be visible to everyone once a moderator approves
     it." notice, so
     a writer cannot tell a hidden comment from one not yet looked at
     ⚠ [A1](#a1).
   - 6b. **What each viewer gets.** Everyone, signed in or not, sees the
     approved comments of the article, newest first, each with its date
     and time, its text and the writer's name. Directly after the name
     comes the writer's ORCID icon when they have an iD: solid when the iD
     is verified, hollow when it is not. The iD itself is not written out;
     the icon is a link, read out by a screen reader as "ORCID iD", that
     opens the iD's ORCID page in a new tab, for a verified and an
     unverified iD alike, and nothing but the icon's look tells the two
     apart ⚠ [A15](#a15). The writer's
     affiliation is on the line below the name when the profile holds one.
     A signed-in visitor sees,
     in addition, their own pending and hidden comments on that article,
     each carrying the notice. Nobody else's unapproved comment is ever
     shown on the landing page, whatever the viewer's role. Comments on
     other articles never show, and the count in a version heading covers
     that version alone.
   - 6c. **Show more.** A version's part loads 25 comments (Settings
     bullet 2) and offers "Show {remaining} more comments" below them (the
     same words for one: "Show 1 more comments"); each press
     appends the next 25 to the list. The button is absent once every
     comment is listed.
7. **The "…" menu on a comment.** Each comment's header carries a "…"
   button for signed-in visitors only; a visitor who is not signed in gets
   no button. The button has no name a screen reader can read out, unlike
   the Comments page's row menu "More Actions" ⚠ [A7](#a7). On another
   person's comment the menu offers "Report" alone;
   on the viewer's own comment it offers "Delete Comment" alone. A
   moderator gets exactly the same menus on the landing page (Actors). <sup>g</sup>
8. **Reporting.** "Report" opens the dialog "Report Comment": the line
   "Please tell us why you think this comment from {writer}, {affiliation}
   is inappropriate. Our moderators will review your message." with the
   writer's name and affiliation in bold (", {affiliation}" left out when
   the writer has none), the comment's text, the
   box "Please tell us why you want to report this comment", and the
   buttons "Submit" and "Cancel". "Submit" with a reason closes the dialog;
   nothing on the page confirms the report, the comment looks as before,
   and its menu offers "Report" again, so the same person can report the
   same comment a second time, which files a second report ⚠ [A3](#a3).
   A report the server refuses raises an "Error" window naming the
   failure ("The requested resource was not found.", for one), and the
   "Report Comment" dialog closes behind it with the typed reason gone
   ⚠ [A14](#a14).
   No screen but the Comments page shows the report (Rule 15)
   [A17](#a17); the comment stays showing. The moderators are told
   (Side effects). <sup>g</sup> <sup>pr13242</sup>
9. **Deleting one's own comment.** "Delete Comment" opens the dialog
   "Delete Comment": "Are you sure you want to delete your comment?",
   without the comment's text, and the buttons
   "Delete" and "Cancel". "Delete" removes the comment from the list at
   once, and the count in the version heading drops by one with it; so
   does the sidebar's "All Comments ({count})" when the comment was
   approved.
   The comment is gone from the Comments page too, with every report made
   against it and the moderators' tasks about it (Side effects). <sup>h</sup> <sup>pr13242</sup>
10. **The Comments page.** Content › Comments in the editorial side menu,
    or its address, while public comments are on (Rule 2b). The page is headed "Comments" and holds four
    tabs over one table (Fields). The browser tab reads the journal's
    name alone, with no page name, whichever of the four tabs is chosen
    and with a panel open ⚠ [A13](#a13). <sup>i</sup>
    - 10a. **The tabs.** "All" lists every comment of the journal;
      "Approved" the approved ones; "Hidden/Needs Approval" the pending and
      hidden ones; "Reported" every comment with at least one report,
      approved or not. Each tab keeps the page number it was last on while
      the page stays open, so coming back to a tab lands on the page it
      was left at. Comments of other journals never appear.
    - 10b. **The "Status" cell.** Under "All" it reads "Approved" or
      "Hidden/Needs Approval", followed by ", Reported" when the comment
      has a report. Under any other tab every row reads that tab's own
      word.
    - 10c. **Order and paging.** Newest first, 25 rows per page, with the
      page links under the table beyond 25 (Settings bullet 2).
11. **The "…" menu on a row.** Every row's "…" ("More Actions") menu
    offers "View Comment", which opens the comment panel (Rule 12), and
    "Delete Comment" (Rule 14). <sup>i</sup>
12. **The comment panel.** "View Comment" opens the panel described in
    Fields over the page and writes the comment's number into the page's
    address, so the address can be shared: opening it lands on the
    Comments page with that panel open (Rule 16). A number no comment has
    (a deleted comment's, for instance) opens the page on "All" under the
    dialog "Error" reading "The requested resource was not found." with
    "OK". Pressing "OK" leaves the number in the address, so reloading
    the page brings the same dialog back. Closing the panel drops the
    number from the address. The table
    behind it reloads only when something changed in the panel, a report
    deleted from it for instance; a panel only viewed and then closed does
    not reload the table. The right-hand note
    reads "Approving this comment will make it visible to all users on the
    site" while the comment is pending or hidden, and "This comment was
    approved on {date} by {moderator}." once it is approved. <sup>j</sup>
13. **Approve and Hide.** "Approve Comment" is the panel's highlighted
    button while the comment is pending or hidden and grayed out once it is
    approved; "Hide Comment" is grayed out until the comment is approved.
    Pressing either shows the notice "The comment has been updated
    successfully." at the top right, closes the panel and reloads the
    table: an approved comment leaves the "Hidden/Needs Approval" tab for
    "Approved", a hidden one the reverse. Approving makes the comment show
    to every visitor from their next page load (Rule 6b); hiding takes it
    off the landing page for everyone but its writer (Rule 6a). Hiding
    keeps the comment's reports; approving a comment again after a hide
    rewrites the note with the new date and moderator. Neither press tells
    the writer anything, and neither clears the moderators' task about the
    comment ⚠ [A2](#a2). <sup>j</sup>
14. **Deleting a comment as a moderator.** "Delete Comment", from the
    row's menu or the panel, opens the dialog "Delete Comment": "Are you
    sure you want to delete this comment? This action cannot be undone."
    with "Delete" and "Cancel". "Delete" shows "The comment has been
    deleted successfully.", closes the panel when it was open, and reloads
    the table without the row. The comment leaves the landing page, its
    reports go with it, and so do the tasks about it and them (Side
    effects). The writer is not told. <sup>j</sup>
15. **Reports.** The comment panel's "Reports" table lists the comment's
    reports (Fields). A row's "…" menu offers "View Report", which opens
    the report panel over the comment panel and writes the report's number
    into the address as well, and "Delete Report". Closing the report
    panel, or deleting the report from it, drops both numbers from the
    address, the comment's included, although the comment panel stays open
    ⚠ [A8](#a8). Once a report has been deleted, from either panel, the
    comment panel's own "Close" reloads the table (Rule 12). "Delete
    Report", from
    the row or from the report panel, opens the dialog "Delete Report":
    "Are you sure you want to delete this report? This action cannot be
    undone." with "Delete" and "Cancel"; "Delete" shows "The report has
    been deleted successfully.", closes the report panel when it was open
    and reloads the reports table. Deleting a comment's last report takes
    the comment off the "Reported" tab; deleting reports never changes
    whether the comment is approved. The reporter is not told. <sup>k</sup>
16. **Arriving from a task.** Pressing a comment task in the Tasks panel
    opens the Comments page with that comment's panel already open;
    pressing a report task opens the page with the comment panel and the
    report panel on top of it. While public comments are off, both land
    on the access-denied page instead (Rule 2b). <sup>l</sup>
17. **A Site Administrator's reach.** How far a Site Administrator who
    holds no manager role in the journal gets depends on the app and on
    the role they keep. <sup>m</sup>
    - 17a. **On a journal, with another editorial role.** With a Section
      Editor's role, say, they open the Comments page, work its panels and
      change the "Comments" setting like a Journal Manager.
    - 17b. **On a journal, with Reader as their only role.** The page opens
      with its rows listed, under an "Error" dialog reading "The current
      role does not have access to this operation." with "OK". The dialog
      is the side menu's, not this page's: every editorial page shows it
      to this account on each load ⚠ [A9](#a9). Once "OK" is pressed the
      page works as a Journal Manager's: each tab lists its comments, the
      row's "…" and the comment panel offer the same actions, and
      "Approve Comment" approves (Rules 10 to 13). The next page load
      brings the dialog back.
    - 17c. **On a press and on a preprint server.** With a Section
      Editor's role they are offered Content › Comments in the side menu,
      but the entry, the page's address and Settings › Website answer the
      access-denied page ⚠ [OMP1](#omp1) ⚠ [OPS1](#ops1). With Reader
      alone, the address and Settings › Website answer that page too, with
      no "Error" dialog. Enrolled as a Press Manager or Preprint Server
      Manager, they get in.
18. **When the article or the account goes.** <sup>o</sup>
    - 18a. **The article is deleted.** Deleting a submission (an article
      published straight from the Submission stage is unpublished,
      declined there and deleted: *[Submission
      stage](U25-submission-stage.md)*'s "Delete") deletes its comments
      and their reports.
    - 18b. **The account is merged.** Merging a user account into another
      (Users & Roles › Users › the row's "Merge user") hands the comments
      and the reports the merged account wrote to the account it is merged
      into, with the rest of its work: each comment stays on its tabs of
      the Comments page and on the landing page, under the kept account's
      name, and each report stays in its comment's "Reports" table, in that
      name. A report one of the two accounts had filed on the other's
      comment stays too, now a report on the kept account's own comment.
      The comments a merged moderator approved keep showing, their note
      naming the account merged into.
    - 18c. **The account is removed.** "Remove User" on the same row only
      ends the person's roles in the journal and keeps their comments and
      reports listed.
    - 18d. **The tasks.** Deleting a submission (18a) deletes every
      moderator's tasks about its comments and their reports with them;
      after a merge (18b) the tasks stay, about comments and reports that
      are still there.
    - 18e. **Unpublishing.** Unpublishing a version keeps its comments on
      the Comments page and takes them off the landing page with the
      version; with no published version left, the article's page itself
      answers "404 Not Found" to everyone, the writer included. A version
      published again shows its comments again: the approved ones to
      every visitor, a pending one to its writer.

## Side effects

- **A task for each moderator on every new comment.** Writing a comment
  (Rule 5) raises, for every Journal Manager and Editor of the journal, an
  unread row in the Tasks panel reading "A comment has been submitted and
  is pending review by a moderator." with the comment's text under it
  where a task normally shows the submission's title, cut to its first 200
  characters and "..." when it is longer. Pressing the row opens the
  Comments page with the comment's panel (Rule 16). No email accompanies
  it, and no row on the Profile's Notifications tab governs it: the task
  cannot be switched off. A Site Administrator holding no manager role in
  the journal gets no row. <sup>l</sup>
- **A task for each moderator on every report.** Reporting a comment
  (Rule 8) raises the same way a row reading "A report was submitted for a
  comment and requires review by a moderator." with the reason under it,
  cut the same way; pressing it opens the comment panel with the report
  panel on top (Rule 16). No email, no Notifications-tab row. <sup>l</sup>
- **Deleting clears the tasks; approving and hiding do not.** Deleting a
  comment, by its writer or by a moderator, deletes every moderator's tasks
  about that comment and about its reports, and no other task [A11](#a11);
  deleting a report deletes the tasks about that report. A request made
  by hand, which no screen sends, deletes all of a comment's reports at
  once, with their tasks [A19](#a19). A comment
  that goes with its submission takes its tasks and its reports' tasks
  with it (Rule 18).
  Approving or hiding a comment leaves the
  "pending review" task in every moderator's panel until each deletes it
  by hand ⚠ [A2](#a2). <sup>l</sup>
- **Nothing to the writer or the reporter.** No email, task or on-screen
  message reaches the writer when their comment is approved, hidden or
  deleted, or the reporter when a report is acted on. <sup>l</sup>
- **No activity log entry.** Comments, reports and moderation leave no
  line in the submission's activity log. <sup>a</sup>
- **Warnings in the server's error log** (the PHP error log the web
  server writes; no screen shows it). Every load of an article's landing
  page writes two warnings for each comment the visitor may see there
  ⚠ [A24](#a24). Every press of "Approve Comment" or "Hide Comment"
  writes two ⚠ [A25](#a25). <sup>f-a24</sup> <sup>f-a25</sup>

## Settings that modify behavior

- **"Enable Public Comments"** — Settings › Website › the "Content" tab ›
  the "Comments" side tab; unticked on a fresh journal, press or preprint
  server. Ticked: the landing page carries the two comments blocks
  (Rule 3) and the side menu the Content › Comments entry (Rule 3c).
  Unticked: no comments block on any landing page, no menu entry, and
  the Comments page's address answers the access-denied page; every
  comment is kept for the next switch-on (Rules 2b, 2c). <sup>b</sup>
- **"Items per page"** — Settings › Website › the "Setup" tab › the
  "Lists" side tab; 25 on a fresh journal. Sets how many comments a
  version's part shows before "Show {remaining} more comments" (Rule
  6c), how many rows the Comments page shows per page (Rule 10c) and how
  many reports the "Reports" table shows per page (Fields); the setting
  belongs to the Website settings and is only read here.
  <sup>i</sup> <sup>pr13242</sup>

## Cross-feature interactions

- **The Tasks panel** — the moderators' tasks are rows in the panel
  described by *[Notifications center & email preferences](U05-notifications-center-and-email-preferences.md)*;
  this spec owns only the two task sentences, who gets them and what
  pressing them opens (Side effects, Rule 16). <sup>p</sup>
- **The article landing page** — the page the blocks sit on is *Article
  landing page & reading*'s (spec not yet written); this spec owns the two
  blocks (Rule 3) and everything inside them. <sup>p</sup>
- **Versions** — creating and publishing a new version, which moves the
  comment box (Rule 4a), is
  *[Publish, schedule & versions](U49-publish-schedule-and-versions.md)*'s. <sup>p</sup>
- **The writer's name, ORCID iD and affiliation** shown with a comment are
  the account's own, from *[User profile](U03-user-profile.md)* and
  *[ORCID integration](U04-orcid-integration.md)*; a comment shows whatever
  the profile holds at the moment the page loads. The name is the
  account's "Preferred Public Name" when the profile holds one, the given
  and family name otherwise, under the comment and in the Comments page's
  "User" cell and panels alike. <sup>e</sup>
- **The Website settings screen** the "Comments" tab sits in, and its
  "Lists" tab, belong to *Journal identity & about pages* and *Appearance
  & theming* (specs not yet written); this spec owns the one tab. <sup>p</sup>
- **"Permit changes to Settings"** on a role, which gates the settings tab
  but not the Comments page (Actors rows 5 and 6), is *Users management*'s
  (spec not yet written). <sup>p</sup>

## Canonical scenarios

Every scenario runs on a scratch journal with throwaway accounts, since the
seeded journal keeps public comments off and has no published article; the
accounts, the seeding and the mail catcher's address are in each
scenario's footnote. <sup>s0</sup>

1. **Switching public comments on and off** {OJS OMP OPS}

   Given: Journal Manager, on a scratch journal with public comments on and
   a published article carrying one approved comment and a second approved
   comment that a Reader has reported; a second, fresh scratch journal on
   which public comments were never switched on.

   - **The "Comments" tab**: open Settings › Website › the "Content" tab ›
     the "Comments" side tab: the box "Enable Public Comments" is ticked,
     and "Save" is enabled with nothing changed.
   - **Switching off**: untick the box and press "Save": "Saving" shows for
     a moment, then the whole Website Settings page reloads and lands on
     Appearance › Theme, and the reloaded page shows no "Saved" ⚠ [A5](#a5); reopen the
     "Content" tab's "Comments" side tab: the box is unticked.
   - **The side menu after the reload**: the editorial side menu no longer
     offers Content › Comments (on a journal the "Content" group keeps
     "Issues", on a press "Catalog"; on a preprint server the group is
     gone).
   - **The landing page** {OJS}: reload the article's page: neither the
     section "Comments on this publication" nor the sidebar block
     "Comments" is there.
   - **The page by address**: open the Comments page's address
     ("…/management/settings/userComments" after the journal's address):
     the access-denied page opens, reading "Access denied.", and no page
     headed "Comments".
   - **The address ending in "/" or carrying one more part**: open the same
     address with "/" at its end, then
     "…/management/settings/userComments/x": each opens the access-denied
     page, reading "Access denied.".
   - **The tasks while off**: open the Tasks panel: the row "A comment has
     been submitted and is pending review by a moderator." about each
     comment and the row "A report was submitted for a comment and requires
     review by a moderator." are still there; press the row with the first
     comment's text under it: the access-denied page opens, reading "Access
     denied."; press the report's row: the same page.
   - **Switching on again**: tick the box and press "Save": the page
     reloads the same way; the side menu carries Content › Comments again;
     {OJS} the article's page shows both blocks with the comments exactly
     as before; {OMP OPS} the Comments page lists the first comment again,
     its "Status" reading "Approved".
   - **An unsaved tick**: untick the box without pressing "Save", open the
     "Appearance" tab and come back to the "Content" tab's "Comments" side
     tab: the box is still unticked and nothing was asked; open the
     dashboard and return to the tab: the box is ticked, the unsaved change
     dropped.
   - **Control**: on the fresh journal the same tab shows the box unticked,
     the side menu offers no Content › Comments, and the Comments page's
     address opens the access-denied page as well. <sup>s1</sup>

2. **Approving and hiding on the Comments page** {OJS OMP OPS}

   Given: Journal Manager, on a scratch journal with public comments on and
   a published article carrying three comments: a pending one by a Reader
   whose profile carries a verified ORCID iD and an affiliation, an
   approved one by a Reader whose profile carries an ORCID iD that is not
   verified and no affiliation, and an approved one, by a Reader with no
   ORCID iD and no affiliation, that a second Reader has reported; a second
   scratch journal with public comments on, a Journal Manager and one
   approved comment of its own.

   - **Content › Comments**: press the side menu's Content › Comments: the
     page headed "Comments" opens with the tabs "All", "Approved",
     "Hidden/Needs Approval" and "Reported" over a table with the columns
     "Submission", "Comment", "User" and "Status". Under "All" the three
     rows: "Submission" reads "{submission number}. {authors} ; {title}",
     "Comment" the comment's text cut to one line, "User" the writer's
     name, and "Status" "Hidden/Needs Approval" for the pending comment,
     "Approved" for the second and "Approved, Reported" for the third.
   - **The tabs**: "Approved" lists the two approved comments, every row's
     "Status" reading "Approved"; "Hidden/Needs Approval" the pending one;
     "Reported" the reported one, its "Status" reading "Reported". The
     chosen tab is written into the page's address after "#", and a reload
     comes back on it.
   - **Another journal's comment**: its text is on no tab.
   - **The comment panel**: on the pending comment's row press "…" ("More
     Actions") › "View Comment": the panel "View comment details by
     {writer}" opens over the page, with the same submission line as the
     table's "Submission" cell above its title; "Comment preview" shows the
     date and time, the text, the writer's name, their ORCID iD as a link
     with a solid icon and their affiliation; the "Reports" table reads "No
     one has reported this comment yet"; on the right the note "Approving
     this comment will make it visible to all users on the site", "Approve
     Comment" highlighted and "Hide Comment" grayed out; the page's address
     now carries the comment's number.
   - **"Approve Comment"**: press it: the notice "The comment has been
     updated successfully." shows at the top right, the panel closes and
     the table reloads: the row has left "Hidden/Needs Approval" for
     "Approved". Reopen its panel: the note reads "This comment was
     approved on {date} by {moderator}.", "Approve Comment" is grayed out
     and "Hide Comment" enabled; press "Close": the number leaves the
     address.
   - **The panel of a writer whose iD is not verified**: on that writer's
     row press "…" › "View Comment": "Comment preview" shows, after the
     writer's name, a hollow ORCID icon and the iD's ORCID address
     followed by " (unauthenticated)"; the text is a link that opens the
     iD's ORCID page in a new tab.
   - **The landing page after the approval** {OJS}: signed out, the
     article's page lists the comment with its date and time, its text, the
     writer's name followed by a solid ORCID icon (a link named "ORCID iD"
     to the writer's iD) and the affiliation on the line below, and the
     sidebar reads "All Comments (3)".
   - **A writer whose iD is not verified** {OJS}: on the same page, under
     that writer's comment, the name is followed by a hollow ORCID icon, a
     link named "ORCID iD" like the solid one, with no iD written out; it
     opens the iD's ORCID page in a new tab ⚠ [A15](#a15).
   - **A writer with no iD, and writers with no affiliation** {OJS}: on the
     same page, the reported comment's writer's name carries no ORCID icon,
     and neither that writer nor the writer whose iD is not verified has a
     line below the name.
   - **"Hide Comment"**: open the reported comment's panel and press "Hide
     Comment": the notice "The comment has been updated successfully.", the
     panel closes and the row leaves "Approved" for "Hidden/Needs
     Approval"; it stays on "Reported", and under "All" its "Status" reads
     "Hidden/Needs Approval, Reported".
   - **The landing page after the hide** {OJS}: signed out, the hidden
     comment is gone and the sidebar reads "All Comments (2)"; its writer,
     signed in, sees it with the notice "Your comment will be visible to
     everyone once a moderator approves it." above its date ⚠ [A1](#a1).
   - **Control**: the second journal's Journal Manager: its Comments page
     lists its own comment alone and none of this journal's. <sup>s2</sup>

3. **Reports on the Comments page** {OJS OMP OPS}

   Given: Journal Manager, on a scratch journal with public comments on and
   a published article carrying two approved comments, one of them reported
   twice, by two Readers whose profiles carry an ORCID iD that is not
   verified, with reasons of their own, the other never reported.

   - **The "Reported" tab**: lists the reported comment alone, its "Status"
     reading "Reported".
   - **The "Reports" table**: open that comment's panel ("…" › "View
     Comment"): under the preview the table "Reports", described "This is
     the list of all the users who have reported this comment", with the
     columns "Reported By", "Reason" and "Date Reported" and one row per
     report.
   - **"View Report"**: on the first row press "…" › "View Report": the
     panel "View report details by {reporter}" opens over the comment panel
     with "Report preview": the date and time, the reason as typed and the
     reporter's name, and the button "Delete Report"; the address carries
     the report's number as well as the comment's.
   - **The reporter's iD, not verified**: in the same "Report preview",
     after the reporter's name, a hollow ORCID icon and the iD's ORCID
     address followed by " (unauthenticated)"; the text is a link that
     opens the iD's ORCID page in a new tab.
   - **"Close" on the report panel**: press it: the comment panel stays
     open, and both numbers leave the address, the comment's included
     ⚠ [A8](#a8).
   - **"Delete Report" from the report panel**: open the first report again
     and press "Delete Report": the dialog "Delete Report" reads "Are you
     sure you want to delete this report? This action cannot be undone."
     with "Delete" and "Cancel"; press "Delete": the notice "The report has
     been deleted successfully." shows, the report panel closes and the
     "Reports" table reloads with one row.
   - **"Delete Report" from the row**: on the remaining row press "…" ›
     "Delete Report" and then "Delete": the notice again, and the table
     reads "No one has reported this comment yet"; the note on the right
     still reads "This comment was approved on {date} by {moderator}.".
     Press "Close": with the reports deleted, the table reloads, the
     comment is gone from "Reported",
     and under "All" its "Status" reads "Approved".
   - **Control**: the never-reported comment's panel reads "No one has
     reported this comment yet", and its row is on "Approved" and never on
     "Reported", before and after. <sup>s3</sup>

4. **Deleting a comment as a moderator** {OJS OMP OPS}

   Given: Journal Manager, on a scratch journal with public comments on and
   a published article carrying three comments: two approved, one of them
   reported, and one pending.

   - **From the row**: on the unreported approved comment's row press "…" ›
     "Delete Comment": the dialog "Delete Comment" reads "Are you sure you
     want to delete this comment? This action cannot be undone." with
     "Delete" and "Cancel"; press "Delete": the notice "The comment has
     been deleted successfully." shows and the table reloads without the
     row.
   - **From the panel**: under "All" press the reported comment's "…" ›
     "View Comment"; note the address, with the comment's number; press
     "Delete Comment", then "Delete": the notice shows, the panel closes,
     the table reloads without the row; the comment is on no tab and
     "Reported" reads "No Items".
   - **The noted address**: open it: the page opens on "All" under the
     dialog "Error" reading "The requested resource was not found." with
     "OK".
   - **After "OK"**: press "OK": the page's address still carries the
     comment's number; reload the page: the same dialog "Error" reading
     "The requested resource was not found." shows again.
   - **The landing page** {OJS}: signed out, the article's page lists no
     comment; the version's heading reads "{version} (0)" and the sidebar
     "All Comments (0)".
   - **Control**: the pending comment is still listed under "All" and
     "Hidden/Needs Approval" after both deletions. <sup>s4</sup>

5. **The moderators' tasks** {OJS OMP OPS}

   Given: a Journal Manager, an Editor {OJS OMP} and a Section Editor of a
   scratch journal with public comments on and a published article carrying
   an approved comment of more than 200 characters by a Reader, reported by
   a second Reader with a reason of more than 200 characters; no moderator
   has opened their Tasks panel yet.

   - **The Journal Manager's Tasks panel**: two unread rows: "A comment has
     been submitted and is pending review by a moderator." with the
     comment's text under it, cut to its first 200 characters and "...",
     and "A report was submitted for a comment and requires review by a
     moderator." with the reason under it, cut the same way.
   - **The Editor's Tasks panel** {OJS OMP}: the same two rows.
   - **Pressing the comment's row**: the Comments page opens with that
     comment's panel already open.
   - **Pressing the report's row**: the Comments page opens with the
     comment panel and the report panel on top of it.
   - **Profile › Notifications**: the tab lists no row about comments: the
     tasks cannot be switched off.
   - **After "Hide Comment"**: hide the comment from its panel: the
     "pending review" row stays in every moderator's panel ⚠ [A2](#a2).
   - **After "Delete Report"**: delete the report from the "Reports" table:
     the "requires review" row leaves every moderator's panel; the "pending
     review" row stays.
   - **After "Delete Comment"**: delete the comment from its panel: the
     "pending review" row leaves every moderator's panel.
   - **Mailboxes**: the writer's, the reporter's and each moderator's
     mailbox hold no email about the comment, the report, the hide or the
     deletions; judge each mailbox only after an email sent to it by
     other means has arrived (the footnote names one).
   - **Control**: the Section Editor's Tasks panel gained no row at any
     step. <sup>s5</sup>

6. **Who opens the Comments page** {OJS OMP OPS}

   Given: a Section Editor, an Author and a Reader of a scratch journal
   with public comments on, a signed-out visitor's browser, the Journal
   Manager and the Site Administrator.

   - **The Section Editor**: signed in, the editorial side menu has no
     "Content" group; the Comments page's address
     ("…/management/settings/userComments" after the journal's address)
     answers the access-denied page ("The current role does not have access
     to this operation.").
   - **The Author**: the dashboard's side menu has no "Content" group; the
     address answers the access-denied page.
   - **The Reader**: the address answers the access-denied page.
   - **Signed out**: the address answers the Login page.
   - **The address at the site, with no journal**: open
     "…/index.php/index/management/settings/userComments", the page's
     address with "index", the site, in place of the journal's path: signed
     out, the Login page opens; signed in as the Site Administrator, the
     notice {OJS} "No journal was found that matched your request.",
     {OMP} "No press was found that matched your request.", {OPS} "No
     server in context!" (a wording
     *[Navigation menus & site chrome](U08-navigation-menus-and-site-chrome.md#ops4)*
     records as a defect).
   - **Control**: the Journal Manager's side menu holds Content › Comments,
     and the address opens the page headed "Comments". <sup>s6</sup>

7. **More than a page of comments** {OJS OMP OPS}

   Given: Journal Manager, on a scratch journal with public comments on and
   a published article carrying 26 approved comments.

   - **The first page**: under "All" the table lists 25 rows with the page
     links under it; press the second page's link: one row.
   - **Coming back to a tab**: from the second page open "Approved" (25
     rows and the page links again) and come back to "All": the second
     page is still shown.
   - **The landing page** {OJS}: signed out, the version's part, headed
     "{version} (26)", lists 25 comments and then the button "Show 1
     more comments"; press it: the remaining comment is appended below
     them and the button is absent.
   - **Control**: "Hidden/Needs Approval" and "Reported", with nothing to
     list, read "No Items" and carry no page links. <sup>s7</sup>

8. **Writing a comment** {OJS}

   Given: two Readers and the Journal Manager of a scratch journal with
   public comments on and a published article carrying one approved comment
   by the second Reader; a second published article of the journal with no
   comment; a third article of the journal, not yet published; a
   signed-out visitor's browser.

   - **Signed out**: open the article's landing page: under the abstract
     and details the section "Comments on this publication" holds one part,
     headed "{version} (1)" and open, with the button "Sign in to leave a comment"
     and then the approved comment with its date and time, its text and the
     writer's name, and no "…" button on it; in the column beside the
     article the block "Comments" holds the link "All Comments (1)" and the
     button "Sign in to leave a comment". Press "All Comments (1)": the page scrolls
     to the main block.
   - **"Sign in to leave a comment"**: press either one: the journal's Login page
     opens; sign in as the first Reader: the browser returns to the same
     article, its address ending "#public-comments", with the main block on
     screen and, in the version's part, the comment box (its placeholder
     "What do you think about this publication? Type your comments here.")
     and "Submit".
   - **"Submit" while the box is empty**: "Submit" is grayed out; type three
     spaces: still grayed out; type "A first reader comment." in the box:
     "Submit" is enabled.
   - **Submitting**: press "Submit": the box empties and the comment appears
     at the top of the version's comments with a help icon and the notice
     "Your comment will be visible to everyone once a moderator approves
     it." above its date; the heading reads "{version} (2)" while the sidebar still reads
     "All Comments (1)"; no message announces the submit.
   - **The "…" menus**: the "…" button on the own comment offers "Delete
     Comment" alone; on the second Reader's comment it offers "Report"
     alone.
   - **Formatting**: type `<b>bold</b> <script>alert(1)</script> plain` in
     the box and press "Submit": the new comment reads "bold plain", "bold"
     in bold, and no pop-up or notice appears.
   - **Leaving with text typed**: type "A comment left unsent." in the box
     and, without pressing "Submit", open the journal's second article:
     nothing asks about the typed text; press the browser's Back: the
     article's page shows "A comment left unsent." still in the box; reload
     the page: the box is empty and no comment reading "A comment left
     unsent." is listed.
   - **The second Reader**: signed in on the same page, sees the approved
     comment alone, the heading reading "{version} (1)"; the "…" on their
     own comment offers "Delete Comment" alone.
   - **The Journal Manager**: signed in on the same page, sees the approved
     comment alone as well, its "…" offering "Report" alone.
   - **An article not yet published**: the Journal Manager opens the third
     article's page at its address (the journal's address, then
     "/article/view/" and the submission's number): the page opens with
     the line "This is a preview and has not been published."; the section
     "Comments on this publication" shows its heading with no part and no
     comment box under it, and the sidebar block "Comments" reads "All
     Comments (0)".
   - **Control**: the journal's second article shows the first Reader,
     signed in, "{version} (0)" and "All Comments (0)": comments on other
     articles never show. <sup>s8</sup>

9. **Reporting a comment** {OJS}

   Given: a Reader and the Journal Manager of a scratch journal with public
   comments on and a published article carrying an approved comment by a
   second Reader whose profile carries no affiliation.

   - **"Report"**: signed in as the Reader, on the comment's "…" press
     "Report": the dialog "Report Comment" opens with the line "Please tell
     us why you think this comment from {writer} is inappropriate. Our
     moderators will review your message." ({writer} in bold), the
     comment's text, the box "Please tell us why you want to report this
     comment", and the buttons "Submit" and "Cancel".
   - **An empty reason**: press "Submit" with the box empty: the dialog
     stays open and no message appears ⚠ [A3](#a3).
   - **A filed report**: type "Off topic." in the box and press "Submit":
     the dialog closes; nothing on the page confirms the report, the
     comment looks as before, and its "…" menu offers "Report" again
     ⚠ [A3](#a3).
   - **The Comments page**: the Journal Manager: "Reported" lists the
     comment with "Status" "Reported", and under "All" its "Status" reads
     "Approved, Reported"; its panel's "Reports" table holds one row:
     "Reported By" the Reader's name, "Reason" "Off topic." and "Date
     Reported" the day's date; the note on the right still reads "This
     comment was approved on {date} by {moderator}.".
   - **Control**: the Journal Manager, signed in on the landing page, gets
     the same "…" menu on the comment, "Report" alone, and nothing more.
     <sup>s9</sup>

10. **Deleting one's own comment** {OJS}

    Given: a Reader and the Journal Manager of a scratch journal with public
    comments on and a published article carrying two approved comments: the
    Reader's, which a second Reader has reported, and the second Reader's;
    the Journal Manager's Tasks panel holds the rows about the Reader's
    comment and its report.

    - **"Delete Comment"**: signed in as the Reader, on the own comment's
      "…" press "Delete Comment": the dialog "Delete Comment" reads "Are you
      sure you want to delete your comment?", without the comment's text,
      and the buttons "Delete" and "Cancel"; press
      "Delete": the comment leaves the list, and at once the heading reads
      "{version} (1)" and the sidebar "All Comments (1)"; reload the page:
      the same.
    - **The Comments page**: the Journal Manager: the comment is on no tab,
      and "Reported" reads "No Items".
    - **The Tasks panel**: the Journal Manager's panel no longer holds the
      row about the comment or the row about its report.
    - **Control**: the second Reader's comment is still listed on the
      landing page and under "All" and "Approved". <sup>s10</sup>

11. **A new version closes the old discussion** {OJS}

    Given: two Readers and the Journal Manager of a scratch journal with
    public comments on and a published article with one published version
    carrying two approved comments, one by each Reader; the Journal Manager
    on the article's workflow page.

    - **A new version**: the Journal Manager creates a new version of the
      article and publishes it (*[Publish, schedule & versions](U49-publish-schedule-and-versions.md)*).
    - **The parts**: the first Reader, signed in, reloads the article's
      page: "Comments on this publication" now holds two parts: the newest
      version's, headed "{version} (0)" and open, with the comment box and
      "Submit", and the older version's, headed "{version} (2)" and closed.
    - **One part open at a time**: press the older part's heading: it opens
      and the newest closes; press it again: it closes.
    - **The older part**: shows, in place of the box, the notice
      "Discussion is closed on this version, please comment on the latest
      version above." with an alert icon, and its two comments with their
      "…" menus; on the second Reader's comment press "Report", type
      "Reported from the old version." in the box and press "Submit": the
      Journal Manager's Comments page lists the comment on "Reported".
    - **The newest part**: type "A comment on the new version." in the box
      and press "Submit": the comment appears under the newest part with
      the notice "Your comment will be visible to everyone once a
      moderator approves it.", and the heading reads "{version} (1)"; the
      older part's heading still reads "{version} (2)".
    - **The sidebar**: "All Comments (2)": the approved comments over every
      version, the pending one not counted.
    - **Control**: signed out, the same page shows "Sign in to leave a comment" in
      the newest part only, and the closed notice in the older.
      <sup>s11</sup>

12. **The article is unpublished, published again and deleted** {OJS}

    Given: a Reader and the Journal Manager of a scratch journal with public
    comments on and an article published straight from the Submission stage
    carrying two comments by the Reader, one approved and reported by a
    second Reader, one pending; a second published article carrying an
    approved comment; the Journal Manager on the first article's workflow
    page.

    - **Unpublished**: the Journal Manager unpublishes the version
      (*[Publish, schedule & versions](U49-publish-schedule-and-versions.md)*):
      the Comments page still lists both comments; the article's page
      answers "404 Not Found" signed out and to the Reader.
    - **Published again**: the Journal Manager publishes the version again:
      signed out, the article's page shows the approved comment under
      "{version} (1)"; the Reader sees both, "{version} (2)", the pending
      one with its notice.
    - **Deleted**: the Journal Manager unpublishes the version again,
      presses "Decline Submission" on the Submission stage and then "Delete"
      (*[Submission stage](U25-submission-stage.md)*): the Comments page
      lists neither comment on any tab and "Reported" reads "No Items".
    - **The Tasks panel**: the Journal Manager's rows about both comments
      and the report are gone; the row about the second article's comment
      stays.
    - **Control**: the second article's comment is still listed under "All"
      and "Approved". <sup>s12</sup>

13. **The writer's account is merged away or removed from the journal** {OJS}

    Given: two Readers, A and B, the Journal Manager, a Journal editor and a
    Section editor of a scratch journal with public comments on and a
    published article carrying an approved comment by A, reported by B, an
    approved comment by B, and a second comment by A that the Journal editor
    approved on the Comments page; the Journal Manager's Tasks panel holds
    the rows about the first two comments and the report; the Journal
    Manager on Settings › Users & Roles › Users.

    - **"Merge user"**: on B's row press "Merge user" and merge the account
      into A's: B's comment is still listed under "All" and "Approved", with
      A's name under "User", and shown on the landing page under A's name;
      "Reported" still lists A's comment, whose "Reports" table holds B's
      reason in A's name.
    - **A moderator's "Merge user"**: merge the Journal editor's account
      into the Section editor's: the comment the Journal editor approved is
      still listed under "All" and "Approved", its panel's note reading
      "approved on {today} by" the Section editor's name, and shown on the
      landing page.
    - **"Remove User"**: on A's row press "Remove User" and confirm: A's
      comment is still listed under "All" and "Approved".
    - **The Tasks panel**: the Journal Manager's rows about B's comment and
      B's report keep their text.
    - **Control**: the row about A's comment still opens the Comments page
      with that comment's panel. <sup>s13</sup>

14. **No reader-side half on a press or a preprint server** {OMP OPS}

    Given: the Press Manager (on a preprint server the Preprint Server
    Manager) and a Reader of a scratch press with public comments on and a
    published monograph (on a preprint server, a posted preprint); a
    signed-out visitor's browser.

    - **The landing page, signed out**: the monograph's landing page carries
      no section "Comments on this publication", no "Comments" block in the
      sidebar and no "Sign in to leave a comment".
    - **The landing page, signed in**: the Reader sees the same page: no
      comment box, no "Submit" and no comment.
    - **The "Comments" tab**: the Press Manager opens Settings › Website › the
      "Content" tab › the "Comments" side tab: the box "Enable Public
      Comments", ticked, and "Save".
    - **The Comments page**: the side menu's "Content" group holds
      "Comments" (beside "Catalog" on a press; alone on a preprint server);
      press it: the page headed "Comments" lists "No Items" under each of
      "All", "Approved", "Hidden/Needs Approval" and "Reported".
    - **Control**: untick the box and press "Save" (scenario 1): Content ›
      Comments leaves the side menu while the landing page reads exactly as
      before: the setting changes only the side menu here. <sup>s14</sup>

15. **Deleting a comment leaves the tasks of others numbered like it** {OJS OMP OPS}

    Given: Journal Manager, on a scratch journal with public comments on and
    a published article carrying three approved comments, the first
    reported by a Reader, the second carrying that report's number and the
    third reported in a report carrying the first comment's number (the
    numbers the page's address shows with a comment's or a report's panel
    open), with a row about each comment and each report in the Journal
    Manager's Tasks panel.

    - **"Delete Comment"**: on the Comments page, on the first comment's row
      press "…" ("More Actions") › "Delete Comment" and then "Delete": the
      notice "The comment has been deleted successfully." shows and the
      table reloads without the row.
    - **The Tasks panel**: the row "A comment has been submitted and is
      pending review by a moderator." with the first comment's text under
      it and the row "A report was submitted for a comment and requires
      review by a moderator." with its report's reason under it are gone;
      the "pending review" rows with the second and the third comment's text
      and the "requires review" row with the third comment's report's
      reason stay.
    - **Control**: press the row with the third comment's report's reason:
      the Comments page opens with the third comment's panel and the report
      panel on top of it. <sup>s15</sup>

16. **A reader of another journal** {OJS}

    Given: an account registered as a Reader with a second journal of the
    site and holding no role in this one, and the Journal Manager, of a
    scratch journal with public comments on and a published article
    carrying an approved comment by a Reader.

    - **The landing page**: sign in as the account on this journal's Login
      page and open the article's page: the version's part holds the comment
      box and "Submit", and the approved comment's "…" offers "Report"
      alone.
    - **Writing**: type "A comment from another journal's reader." in the
      box and press "Submit": the box empties and the comment appears at
      the top of the version's comments with the notice "Your comment will
      be visible to everyone once a moderator approves it." above its date.
    - **Reporting**: on the approved comment's "…" press "Report", type
      "Reported by another journal's reader." in the box "Please tell us
      why you want to report this comment" and press "Submit": the dialog
      "Report Comment" closes.
    - **The Comments page**: the Journal Manager: "Hidden/Needs Approval"
      lists the new comment, its "User" the account's name; "Reported" lists
      the approved comment, and its panel's "Reports" table holds one row,
      "Reported By" the account's name and "Reason" "Reported by another
      journal's reader.".
    - **Control**: signed out, the article's page lists the approved comment
      alone; the new comment is not shown. <sup>s16</sup>

## Coverage

Left out of the scenarios above, by reason:

- **Planned**:
  - the guard for A14 (issue report `docs/issues/U14-A14-refused-comment-report-loses-reason.md`): once fixed, a reader whose report is refused because the session ended keeps "Report Comment" open with the typed reason under the "Error" window, and a report on a comment hidden meanwhile drops the comment from the list. [report 2026-10-26]
  - the Comments page's browser tab reading "Comments | {journal}" on each of its lists and after a reload (Rule 10; A13) [report 2026-10-04]
  - the guard for A26 (issue report `docs/issues/U76-A65-author-original-article-comments-never-show.md`): once fixed, an article published as "Author's Original" with public comments on shows both blocks, its part headed "Author's Original 1.0 (0)" with the comment box, and its page's script runs without failing; waits for the fix (Rule 3; A26) [report 2026-12-18]
- **Rarely met**:
  - an Editor whose role does not permit settings changes, refused the "Comments" tab and still opening the Comments page {OJS OMP} (Actors rows 5 and 6; a preprint server has no second manager-level role to untick): unticking "Permit changes to Settings" on a role is a setup few journals make, not a state an editor meets in an ordinary week
  - a Site Administrator holding no manager role in the journal, with no task row in their Tasks panel (Actors row 7): the state needs the Site Administrator's manager role ended on their own edit page, a setup no journal makes in an ordinary week
  - a comment request made by hand in one journal, which no screen sends, naming another journal's published article (Actors row 2): nobody meets it through the landing page, and the body states the offer, not the answer such a request gets
- **Nothing new to test**:
  - "Items per page" at another value (Settings bullet 2): the same paging scenario 7 reads at 25
  - "Cancel" on the "Report Comment", "Delete Comment" and "Delete Report" dialogs (Rules 8, 9, 14, 15): the dialogs scenarios 3, 4, 9 and 10 open, left as they are
  - the shared address with a comment number opened directly (Rule 12): the same panel scenarios 2 and 5 open by "View Comment" and from a task row
  - an older version's own page showing the article's blocks (Rule 4a): the parts scenario 11 reads on the article's page
  - an Editor as the moderator, or at the switch, instead of the Journal Manager (Actors rows 5 and 6): the same screens scenarios 1 to 4 read
  - an Assistant and a Reviewer at the Comments page's address (Actors row 6): the refusal scenario 6's Section Editor, Author and Reader meet
  - a hidden comment approved again, its note rewritten (Rule 13): the note scenario 2 reads after the first approval
  - the "Report Comment" dialog's line with the writer's affiliation after a comma (Rule 8): a wording variant of the line scenario 9 reads
- **Register carries it**:
  - A3 (a second report on the same comment by the same person; Rule 8)
  - A7 (the comment's "…" button without a name for a screen reader; Rule 7)
  - A8 (closing the report panel clearing both numbers from the address; Rule 15; scenario 3 marks it)
  - A9 (the Site Administrator with Reader as their only journal role: the "Error" dialog over the Comments page, and the page working after "OK"; Rule 17b)
  - A15 (the verified and the unverified ORCID icon under a comment sharing one name and no text; Rule 6b)
  - A24 (the two warnings per comment in the server's error log on each load of an article's landing page; Side effects)
  - A25 (the two warnings in the server's error log on each "Approve Comment" or "Hide Comment"; Side effects)
  - A26 (an article with an "Author's Original" version among its published versions: both blocks empty and the page's script failing; Rule 3, Actors)
  - A27 (an "Author's Original" published after a "Version of Record": the order of the parts and where the box sits; Rules 3a, 4a)
  - OMP1 and OPS1 (the Site Administrator holding no manager role: the Comments page open on a journal, refused on a press and a preprint server; Rules 17a, 17c)
- **Owned by another feature**:
  - the Tasks panel's own controls on a comment task, Mark Read and Delete (Cross-feature interactions; *Notifications center & email preferences*, scenario 2)
  - creating and publishing the new version scenario 11 needs (Cross-feature interactions; *Publish, schedule & versions*, scenarios 4 and 5)
  - unpublishing and publishing again the version scenario 12 walks through (Rule 18; *Publish, schedule & versions*, scenarios 3 and 10)
  - declining and deleting the submission scenario 12 ends with (Rule 18; *Submission stage*, scenarios 4 and 6)
  - "Remove User" and "Merge user" themselves, beyond what they do to comments (Rule 18; *[Users management](U53-users-management.md)*, scenarios 5 and 6)
  - "Permit changes to Settings" on a role (Cross-feature interactions; *Users management*)
  - the profile's name, ORCID iD and affiliation a comment shows (Cross-feature interactions; *User profile*, *ORCID integration*)
  - the Website settings screen around the "Comments" tab, and "Items per page" itself (Cross-feature interactions; *Journal identity & about pages*, *Appearance & theming*)

## Findings register

Verdicts are the author's judgment (claude, 2026-09-16), unreviewed unless
an entry notes otherwise; the team settles them on spec review. The
summary is sorted 🐞 → ❓ → ✅ and the entries below are the source; badges,
Impact and Basis: [Reading a spec](GLOSSARY.md#reading-a-spec).

| ID | Finding (one line, symptom) | Bug? | Impact | Review |
|----|------------------------------|------|--------|--------|
| [A13](#a13) | On the editorial Comments page, the browser tab shows only the journal's name, not "Comments" | 🐞 | low | issues (claude), 2026-10-04 — re-verified |
| [A14](#a14) | A reader's comment report the server refuses closes the "Report Comment" window and loses the typed reason | 🐞 | low | @jarda.kotesovec 2026-10-22 · handled separately; issues (claude), 2026-10-26 — re-verified |
| [A24](#a24) | Each load of an article's page writes two PHP warnings to the error log per comment shown | 🐞 | low | issues (claude), 2026-11-16 — re-verified |
| [A25](#a25) | A moderator's "Approve Comment" or "Hide Comment" writes two PHP warnings to the server's error log | 🐞 | low | issues (claude), 2026-12-15 — re-verified |
| [A26](#a26) | With public comments on, an article with an "Author's Original" version shows no comments and no way to comment | 🐞 | medium · crash: script | — |
| [A1](#a1) | A hidden comment reads to its writer exactly like one awaiting approval | ❓ | minor | — |
| [A2](#a2) | Approving or hiding a comment leaves every moderator's "pending review" task in place | ❓ | minor | — |
| [A3](#a3) | The report dialog neither refuses an empty reason with a message nor confirms a filed report, and the same person can report the same comment again | ❓ | minor | — |
| [A5](#a5) | The Comments tab's "Save" reloads the Website Settings page on Appearance › Theme instead of confirming in place | ❓ | minor | — |
| [A7](#a7) | The comment's "…" button has no name for a screen reader | ❓ | minor | — |
| [A8](#a8) | Closing the report panel wipes the open comment's number from the address too | ❓ | minor | — |
| [A9](#a9) | A Site Administrator whose only journal role is Reader gets an "Error" dialog on every editorial page, the Comments page included | ❓ | minor | claim check (claude), 2026-09-28 — the dialog is the side menu's |
| [A15](#a15) | Under a comment, nothing but the icon's fill tells an unverified ORCID iD from a verified one, and the iD is no longer written out | ❓ | minor | — |
| [A27](#a27) | An "Author's Original" published after a "Version of Record" would be listed below it, the comment box staying with the "Version of Record" | ❓ | latent | — |
| [OMP1](#omp1) | On a press, a Site Administrator holding no manager role is offered Content › Comments but the page answers the access-denied page | ❓ | minor | — |
| [OPS1](#ops1) | On a preprint server, a Site Administrator holding no manager role is offered Content › Comments but the page answers the access-denied page | ❓ | minor | — |

### All apps

<a id="a1"></a>
**A1 — A hidden comment looks like a pending one** · ❓ · minor.
A writer whose approved comment a moderator has hidden sees it again with
"Your comment will be visible to everyone once a moderator approves it.",
the notice a fresh comment carries, and no word says it was taken down.
Expected either a distinct notice or nothing; observed the pending notice.
Question: is a hidden comment meant to read as "awaiting approval" to its
writer? Lean: intended; moderation is deliberately silent towards the
writer, and one notice keeps the screen simple. Basis: test run. <sup>f-a1</sup>

<a id="a2"></a>
**A2 — The moderation task outlives the moderation** · ❓ · minor.
A moderator who approves or hides a comment from the Comments page keeps
the "A comment has been submitted and is pending review by a moderator."
row in their Tasks panel, and so does every other moderator, until each
deletes it by hand; only deleting the comment clears it. Expected the task
to clear when the comment is acted on, as other tasks clear with their
action; observed it stays.
Question: should approving or hiding a comment clear the task for every
moderator? Lean: oversight; the delete path already clears the tasks, the
approve path does not. Basis: test run. <sup>f-a2</sup>

<a id="a3"></a>
**A3 — Reporting gives no feedback** · ❓ · minor.
In the "Report Comment" dialog, "Submit" with an empty reason does nothing
and shows no message; after a filed report the dialog closes with no
confirmation, the comment looks unchanged and "Report" is offered again,
so a second press files a second report by the same person. Expected a
"required" message and a confirmation or a changed menu; observed silence.
Question: is a silent, repeatable report intended? Lean: oversight; every
other dialog in the application names a missing required field. Basis:
test run. <sup>f-a3</sup>

<a id="a5"></a>
**A5 — The Comments tab's "Save" reloads the page instead of confirming in place** · ❓ · minor.
Pressing "Save" on the "Comments" tab shows "Saving" for a moment, then
the whole Website Settings page reloads and lands on its Appearance ›
Theme tab with no "Saved" ("Saved" may show for a moment before the
reload: the confirmation's timer and the reload start from the same
answer, so it shows when the reloaded page is slow to arrive; seen on
about one save in three, 2026-12-09) and the box is off screen, so the
manager reopens the "Content" tab's "Comments" side tab to see the tick
kept. The other tabs
of the same page (Setup › Information, Setup › Lists) show "Saving" then
"Saved" in place and stay where they are. Expected the same in-place
"Saved"; observed the reload.
Question: is the reload meant, so that the side menu's Content › Comments
entry follows at once, or an oversight? Lean: oversight; landing on
another tab with no confirmation reads as an accident, and the menu could
follow on the next page load as the landing pages do. Basis: test run.
<sup>f-a5</sup>

<a id="a7"></a>
**A7 — The comment's "…" button has no name for a screen reader** · ❓ · minor.
The "…" button on a landing-page comment is an image inside a button with
no name a screen reader can read out; the Comments page's row menu, the
same kind of control, reads "More Actions". Expected a name; observed
none.
Question: is the icon-only button meant to ship without a name? Lean:
oversight; the same control elsewhere is named. Basis: test run.
<sup>f-a7</sup>

<a id="a8"></a>
**A8 — Closing the report panel wipes the open comment from the address** · ❓ · minor.
With the comment panel and the report panel open, closing the report panel
("Close", or deleting the report from it) drops both numbers from the
page's address although the comment panel stays open, so the address no
longer names the comment on screen until that panel is closed too.
Expected the comment's number to stay while its panel is open, as it does
when the comment panel is opened on its own; observed both numbers gone.
Question: is that intended? Lean: oversight; the address is meant to be
shareable and briefly names nothing that is open. Basis: test run.
<sup>f-a8</sup>

<a id="a9"></a>
**A9 — A Site Administrator with only a Reader role gets an error dialog on every editorial page** · ❓ · minor.
On a journal, a Site Administrator whose only role in the journal is
Reader gets the Comments page with its rows listed under an "Error"
dialog reading "The current role does not have access to this
operation." with "OK", on each load; after "OK" the page works (Rule
17b). The dialog is the side menu's, not this page's: the menu offers
this account "Editor Dashboard" although the dashboard lists nothing for
it, and every editorial page shows the dialog to this account, the
dashboard, the settings pages, Announcements, Statistics and Tools
included. A press and a preprint server show it on the editorial pages
they open to the account. The full entry, its question and its lean are
*[Submissions dashboard (editorial)](U23-submissions-dashboard.md#a9)*'s
A9.
Re-checked: claim check (claude), 2026-09-28 — this entry's question (the
Comments page's dialog or the dashboard's) settled: the side menu's.
Basis: probe. <sup>f-a9</sup>

<a id="a13"></a>
**A13 — On the editorial Comments page, the browser tab shows only the journal's name, not "Comments"** · 🐞 · low.
A Journal Manager or Journal editor who opens Content › Comments, the
page for moderating readers' comments, gets a browser tab that reads the
journal's name alone ("Journal of Public Knowledge"). Every other page
of the editorial side menu names itself first: "Website Settings |
Journal of Public Knowledge", "Announcements | Journal of Public
Knowledge", "Submissions | Journal of Public Knowledge". (Journal editor
and Press editor are the editor roles with manager rights; on a preprint
server only the manager sees the page.)
The page itself works. Only the browser tab, the browser history and a
bookmark lose the page's name, so a moderator with several browser tabs
of the journal open cannot tell which one is the Comments page. The
browser tab shows the journal's name only whichever of the page's four
lists (All, Approved, Hidden/Needs Approval, Reported) is chosen, and
after a reload.
Basis: probe, 2026-10-04. <sup>f-a13</sup>

<a id="a14"></a>
**A14 — A reader's comment report the server refuses closes the "Report Comment" window and loses the typed reason** · 🐞 · low.
A signed-in reader reports a comment under an article ("…" › "Report",
a reason typed, "Submit") and the server refuses the report. An "Error"
window opens with the server's message, and the "Report Comment" window
under it closes at the same moment, taking the typed reason with it.
The report is refused when the reader's session has ended since the
page loaded (logged out in another tab, a week idle, or an address
change), when the comment was hidden or deleted meanwhile, when public
comments were switched off, and on a server error or a lost connection.
After an ended session the message asks the reader to reload the page,
and the reason is already gone. After a hidden comment the comment
stays listed with "Report", and every new try is refused the same way.
Reader comments are new in OJS 3.6: they run on `main` and on the `ore`
branch the ORE project runs in production, and no 3.x release has them.
OMP and OPS have no reader comments.
Since: 2026-09-29 · Basis: probe, 2026-10-22, at the PR head `f810cbba` of pkp/ui-library#1024, before its merge; issue report walk, 2026-10-26, on `main` after its merge. <sup>f-a14</sup>

> **Reviewed — @jarda.kotesovec, 2026-10-22**: confirmed 🐞. Ruling:
> "preserving the typed reason for a report on failure will be handled
> separately."

<a id="a15"></a>
**A15 — Only the icon's fill tells an unverified ORCID iD under a comment from a verified one** · ❓ · minor.
Under a comment on the landing page, a verified and an unverified
writer's ORCID icon are both a link named "ORCID iD", with no text beside
it and nothing shown on hover; only the icon's look differs, solid or
hollow, where the page used to write "(unauthenticated)" after the iD, as
the comment panel still does. A screen-reader user, or a reader who does
not know the two icons, cannot tell an unverified iD from a verified one,
and nobody can read the iD itself without following the link. Expected
the unverified state to be named in words; observed one name for both.
Question: is the icon alone meant to carry the difference between a
verified and an unverified iD? Lean: the look is intended, since the page
was changed on purpose to show the iD as an icon after the name; the
shared name is an oversight, two states read out as one.
Since: 2026-10-01 · Basis: probe. <sup>f-a15</sup>

<a id="a24"></a>
**A24 — Each load of an article's page writes two PHP warnings to the error log per comment shown** {OJS} · 🐞 · low.
With public comments on, each load of an article's page writes
"Undefined property: stdClass::$user_comment_id" twice to the server's
error log for every comment the visitor may see there: the approved ones
and, for a signed-in visitor, their own comments awaiting approval.
The page and its counts show correctly, and no screen shows the
warnings, since PKP ships with PHP's error display off. The
cause: the page counts the comments without reading each one's number,
which the step that loads a comment's settings then looks for. Expected
a clean log; observed two warnings per comment on every load.
Basis: probe, 2026-11-16. <sup>f-a24</sup>

<a id="a25"></a>
**A25 — A moderator's "Approve Comment" or "Hide Comment" writes two PHP warnings to the server's error log** · 🐞 · low.
Each press of "Approve Comment" or "Hide Comment" in the comment panel
on the Comments page writes two warnings to the server's PHP error log:
"The setting approvedAt doesn\'t have a defined type, using string
instead" (the backslash is in the logged text) and the same for
approvedByUserId. The change is stored and shows as expected, and no
screen shows the warnings. The cause: the comment declares no type for
the two settings that record who approved it and when. Opening the
Comments page, its panels and its reports, and deleting a report, write
none. Expected a clean log; observed two warnings per press.
Basis: probe, 2026-12-15. <sup>f-a25</sup>

<a id="a26"></a>
**A26 — With public comments on, an article with an "Author's Original" version shows no comments and no way to comment** {OJS} · 🐞 · medium · crash: script.
With public comments on, a visitor opening an article that has a
version published with the stage "Author's Original" (shown as "Author's
Original 1.0"), the current version or an earlier one, gets a page whose
script fails as it loads. Under the abstract the comments section is
empty: no "Comments on this publication" heading, no version part, no
comment box and no "Sign in to leave a comment". The sidebar block shows
its heading "Comments" and nothing under it, no "All Comments ({count})".
It is the same for every visitor, signed in or not, and on the earlier
version's own page. Comments the article had before such a version was
published stay stored but no longer show to anyone, so nobody can read,
write, report or delete a comment there. The apostrophe in the stage's
name sets it off: an article whose published versions are all "Version
of Record" shows both blocks. Expected the two blocks as on any other
article; observed both empty. The same fault under the Eidos theme is
*[The Eidos theme](U76-the-eidos-theme.md#a65)*'s A65.
Since: 2026-10-08 · Basis: probe, 2026-12-18. <sup>f-a26</sup>
Report: refresh owed — the fold of 2026-12-18 makes this entry the Default Theme's half of the report, whose "Tracked in" names only The Eidos theme's A65; the Summary, the Default Theme's Observed and the Cause say only that the comments section is lost, where the drive saw the sidebar block lose "All Comments ({count})" and "Sign in to leave a comment" too (the throw on the comments section's root stops `VueRegistry.initVueFromAttributes()` before it mounts the sidebar's root in `templates/frontend/objects/article_details.tpl`), and saw that an article published as "Version of Record" loses every comment it shows once an "Author's Original" version is published after it; `UserCommentComponent::__construct()` is unchanged (2026-12-18)

<a id="a27"></a>
**A27 — An "Author's Original" published after a "Version of Record" would be listed below it, the comment box staying with the "Version of Record"** {OJS} · ❓ · latent.
When an article's "Version of Record 1.0" is published and an "Author's
Original 1.0" version is published after it, the app keeps the "Version
of Record" as the article's current version: the article's page lists
"Version of Record 1.0" first on its "Versions" line, and the "Author's
Original" opens at a version address of its own. The comments follow
that order: the main block would show the "Version of Record" part
first and open, with the comment box, and the newer "Author's Original"
part below it, closed, under "Discussion is closed on this version,
please comment on the latest version above." No screen shows the blocks
yet, since such an article's blocks stay empty ([A26](#a26)).
Question: should the comment box sit under the version published last,
or under the version the app takes as current, as now? Lean: as now;
the app ranks a "Version of Record" above an "Author's Original"
whatever the order of publishing (which version is current is
*[Publish, schedule & versions](U49-publish-schedule-and-versions.md)*'s),
and the comments follow the current version. The blocks show it once
A26 is fixed.
Basis: probe, 2026-12-18. <sup>f-a27</sup>

### OMP

<a id="omp1"></a>
**OMP1 — Content › Comments offered to a Site Administrator the page refuses** · ❓ · minor.
On a press with public comments on, a Site Administrator who holds no
manager role on the press sees Content › Comments in the side menu;
pressing it lands on the access-denied page, and so does the page's
address. On a journal the same person opens the page. Expected the menu
and the page to agree; observed the offer without the access.
Question: should a Site Administrator without a manager role moderate
comments, as on a journal, or should the menu entry not be offered? Lean:
oversight; the journal lets the Site Administrator in and the press's
menu code is the journal's. Basis: test run. <sup>f-omp1</sup>

### OPS

<a id="ops1"></a>
**OPS1 — Content › Comments offered to a Site Administrator the page refuses** · ❓ · minor.
On a preprint server with public comments on, a Site Administrator who
holds no manager role on the server sees the "Content" group with
"Comments" as its only entry in the side menu; pressing it lands on the
access-denied page, and so does the page's address. On a journal the same
person opens the page. Expected the menu and the page to agree; observed
the offer without the access.
Question: as OMP1, for the preprint server. Lean: oversight, as OMP1.
Basis: test run. <sup>f-ops1</sup>

### Retired

<a id="a4"></a>
**A4 — The Comments page outlives the setting** · ✅ · retired. Settled upstream (pkp/pkp-lib#13550).

<a id="a6"></a>
**A6 — The link to an unverified ORCID iD in the comment and report panels opened a wrong address** · ✅ · retired. Fixed upstream (`pkp/pkp-lib#13476`, `pkp/ui-library#1014`, `pkp/ojs#5913`).

<a id="a10"></a>
**A10 — A comment deleted with its article or its writer's merged account left blank, dead rows in every moderator's Tasks** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13813).

<a id="a11"></a>
**A11 — Deleting a comment removes unrelated tasks that share its number** {OMP OPS} · ✅ · retired. Fixed upstream (pkp/pkp-lib#12401).

<a id="a12"></a>
**A12 — Another journal's comments could be moderated and reported by requests made by hand** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13550).

<a id="a16"></a>
**A16 — Merging an account deleted its public comments and reports, and a merged moderator's approved comments stopped loading** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13813).

<a id="a17"></a>
**A17 — Anyone could read who reported a comment and why from the public comment list** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13550).

<a id="a18"></a>
**A18 — Any signed-in account could comment by hand on unpublished submissions and learn their title and first author** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13550).

<a id="a19"></a>
**A19 — Deleting all of a comment's reports at once failed with a server error unless it had exactly one** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13550).

<a id="a20"></a>
**A20 — An account holding no role in the journal is offered the comment box and "Report", and both are refused** {OJS} · ✅ · retired. Overturned: not a bug.

<a id="a21"></a>
**A21 — A comment request naming another journal's published article answers a server error** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13550).

<a id="a22"></a>
**A22 — With public comments off, the Comments page still opened when its address carried one more part** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13550).

<a id="a23"></a>
**A23 — The Comments page's address at the site, with no journal, answered a server error** · ✅ · retired. Fixed upstream (pkp/pkp-lib#13550).

---

<a id="footnotes"></a>
## Footnotes — mechanism & evidence

<a id="fn-a"></a>
**a — reachability per app, and the badge.** Read at the 2026-09-15 tips
(ojs `ae597ff9d9`, omp `0ec98a508`, ops `9ce633ee1d`, all on pkp-lib
`b262d27b81`) and live-probed 2026-09-16 on scratch contexts of the three
apps at those tips; the code below is the mechanism behind what the
screens showed. Three surfaces:
(1) the settings form `PKP\components\forms\context\ContentCommentsForm`
(`FORM_CONTENT_COMMENT`, one `FieldOptions` checkbox `enablePublicComments`,
label `manager.userComment.comments` "Comments", option
`manager.userComment.enableComments` "Enable Public Comments"), mounted by
`lib/pkp/templates/management/website.tpl` under the top tab
`navigation.content` "Content" › side tab id `publicComments`, built in
`PKP\pages\management\ManagementHandler::website()` for all three apps
(no app override of `website()` touches it: OJS/OMP/OPS `SettingsHandler`
only add role assignments and other tabs); (2) the moderation page
`ManagementHandler::userComments()` → `management/userComments.tpl` →
`<user-comments-page>` (`lib/ui-library/src/pages/userComments/UserCommentsPage.vue`,
registered in `lib/pkp/js/load.js`), reached through the `settings` op with
arg `userComments` (`ManagementHandler::settings()` switch), in all three
apps; (3) the reader block: `ojs/pages/article/ArticleHandler::view()`
builds `PKP\components\UserCommentComponent` when
`$context->getData('enablePublicComments')` and
`ojs/templates/frontend/objects/article_details.tpl` mounts
`<pkp-comments>` inside `{if $enablePublicComments}` (main block
`#public-comments`, heading `userComment.commentsOnThisPublication`) and
`<pkp-scroll-to-comments>` in the sidebar (heading `userComment.comments`).
No OMP or OPS handler or frontend template names `UserCommentComponent`,
`enablePublicComments` or `pkp-comments` (grep of `omp/` and `ops/` outside
`lib/`, 2026-09-16), so the reader side is OJS-only and the title carries
`{OJS}`; the absence paragraph states the two shared surfaces the press and
the server keep. The install default is `enablePublicComments: false`
(`lib/pkp/schemas/context.json`). No activity-log call exists anywhere in
`lib/pkp/api/v1/comments/UserCommentController.php` or
`lib/pkp/classes/userComment/`. The upstream Cypress test
`lib/pkp/cypress/tests/integration/publicComments/PublicComments.cy.js`
returns early unless the app's default genre is "Article Text", i.e. it
runs on OJS only, which matches the reading. Live-probed 2026-09-16 (the
absence paragraph, Rule 1): on a press and a preprint server with "Enable
Public Comments" ticked, a published monograph's and a posted preprint's
landing pages, signed out and as a Reader, an Author, a Section Editor,
an Assistant and the manager, carried no block headed "Comments" or
"Comments on this publication" and no "Log in to comment"; the manager's
Content › Comments opened the page headed "Comments" with "No Items" under
each of the four tabs. On the three apps the submissions dashboard, the
workflow screen and the "Activity Log & Notes" window (on a journal after
a comment, an approval, a report, a hide, a report deletion and two
deletions) carried no line about comments.

<a id="fn-b"></a>
**b — the switch.** `ContentCommentsForm` PUTs to the context API
(`$contextApiUrl`); the form shows "Saving" and then, unlike the other
Website tabs, the browser navigates to the same address again right after
the save request and the page opens on its first tab (A5). Access to the
tab: `ManagementHandler::authorize()` adds
`CanAccessSettingsPolicy` to every `settings` op except the `announcements`
and `userComments` args (the comment in the code: "moved out of settings
without changing their URL"); the policy permits a site admin group or a
manager group with `permitSettings` (Roles screen string
`settings.roles.permitSettings` "Permit changes to Settings"). So the
Comments page is open to a manager without settings permission while the
"Comments" tab is not. Live-probed 2026-09-16 (Rule 2, Fields, Actors
rows 5 and 6, A5) on a journal, a press and a preprint server: "Save",
enabled with nothing changed, posted the box's value; "Saving" showed for
a beat, the whole page reloaded at the same address (still ending
"#publicComments") and landed on Appearance › Theme with the box off
screen and no "Saved" within 6 s; the Setup › Information (journal,
press) and Setup › Lists (server) forms, the control, showed "Saving" then
"Saved" in place. The side menu read "Content › Comments" on that reload
and lost it the same way after an untick; the landing page's blocks
behaved as Rules 2a and 2b say, and the page by address still opened
with the comments written before listed after the untick (as built
then; footnote f-a4). Since pkp/pkp-lib#13550 (heads `9be1c9efb0` and
`035769b365`, before its merge) `ManagementHandler::authorize()` returns
false, before the parent's policies run, when the request's first
argument is `userComments` (`$requestedArgs[0] ?? null`; at `9be1c9efb0`
the arguments had to be exactly `['userComments']`, A22) and there is a
context whose `enablePublicComments` is off (at `9be1c9efb0` the context
was not checked, A23); `PKPPageRouter::handleAuthorizationFailure()`
sends the browser to
"…/user/authorizationDenied?message=user.authorization.accessDenied",
the context's access-denied page reading "Access denied." (its breadcrumb read "Home / Access denied." at that probe;
on `main` since pkp/pkp-lib#13242 the page is headed "Error", its breadcrumb "Home / Error",
[Navigation menus & site chrome](U08-navigation-menus-and-site-chrome.md) Rule 26a and note td14, 2026-12-15). `UserCommentController::authorize()` refuses
every comments route while the setting is off (its comment: "All
/comments endpoints should be inaccessible if comments are disabled"),
the public list and a writer's own `DELETE comments/{id}` included
(read in the code), with `401` "You are not authorized to access the
requested resource.". Nothing is deleted when the setting goes off.
Probe at the head, before its merge, 2026-10-21 on the default dataset
(Rules 2b, 2c, Actors row 6, scenario 1): signed in as `dbarnes`, the
page's address with comments off landed on that page on OJS, OMP and
OPS; the comment request (`POST comments`) answered `401` on the three
apps and the moderator's list request (`GET comments`) on OJS; at the
base `d43737309c` the address opened the page headed "Comments".
Scenario 1's tests passed on the VM on the three apps against the heads
the same day, the comment listed again after the switch-on on a press
and a preprint server. A moderator's task row with the setting off
(Rule 16) was read in the code, not pressed: its address is the
Comments page's with `?commentId=N`, whose arguments are
`['userComments']`, so the same gate refuses it. Leaving the tab ticked and unsaved
raised no dialog: switching to Appearance and back kept the tick, leaving
to the dashboard lost it. Roles screen: the manager row ("Journal
manager" / "Press manager" / "Preprint Server manager") offers no "Edit";
"Permit changes to Settings" was unticked on the "Journal editor" /
"Press editor" role (ticked by default), after which that role's holder
was refused Settings › Website with the access-denied page, had no
"Settings" group in the side menu and still had "Content › Comments" and
opened the Comments page; re-ticked, the tab returned. A preprint server
has no second manager-level role to edit, so that state was not reached
there. With the permission on, the Editor opened the tab and saved it.

<a id="fn-d"></a>
**d — the two blocks and the side menu.** `UserCommentComponent::getConfig()`
passes `publications` (the submission's `getPublishedPublications()` in
reverse order, each `{id, version: versionString}`), `latestPublicationId`
(`getCurrentPublication()`), `itemsPerPage` (`Repo::userComment()->getPerPage()`
= the context's `itemsPerPage`), `loginUrl` (the `login` page with
`source` = the request path + `#public-comments`), `allCommentsCount`
(approved comments over the published publications only) and
`commentsCountPerPublication` (approved plus the signed-in user's own,
approved or not). `PkpComments.vue` renders a `PkpAccordionRoot` whose
`default-value` is the first publication (the newest), one
`PkpAccordionItem` per publication headed `store.getVersionLabel()` =
`userComment.versionWithCount` "{$versionLabel} ({$versionCommentsCount})",
`versionString` being "Version of Record 1.0"-style
(`publication.versionStage.versionOfRecord`, `Publication` DAO). Inside:
`PkpCommentsLogInto` (signed out and latest), `PkpCommentsNotificationNotLatest`
(`userComment.discussionClosed` with the `Error` icon, on every
non-latest part), `PkpCommentsNew` (signed in and latest), the messages,
`PkpCommentsShowMore`. The sidebar `PkpScrollToComments` holds
`PkpScrollToCommentsAllComments` (an `<a href="#public-comments">` reading
`userComment.allComments` "All Comments ({$commentCount})" from
`allCommentsCount`, which the store lowers by one when a delete it sends
succeeds on an approved comment (`usePkpCommentsStore.js`,
`comment.isApproved`), and never raises) and `PkpScrollToCommentsLogInto`
(signed out). Side menu: each app's `classes/template/TemplateManager.php`
(`setupBackendPage`) adds a `content` menu group for manager or site-admin
roles; the `userComments` entry (`manager.userComment.comments`
"Comments", url `management/settings/userComments`) only when
`enablePublicComments` is set; OJS's group always holds `issues`, OMP's
`catalog`, and OPS builds the group only inside the `enablePublicComments`
branch ("The only submenu item for Content menu in OPS is User Comments").
Live-probed 2026-09-16 (Rule 3) on a journal with two published versions:
signed out, the main block headed "Comments on this publication" with the
parts "Version of Record 1.1 (0)" open and "Version of Record 1.0 (2)"
closed; pressing the older heading opened it and closed the newest,
pressing an open heading closed it; the sidebar block headed "Comments"
with "All Comments (3)" and, signed out, "Log in to comment"; the link put
the main block at the top of the window; the older part carried
"Discussion is closed on this version, please comment on the latest
version above." with an icon and no box; publishing 1.1 through "Create
New Version" and "Publish" moved the box to the new part, the older
version's own page showing the same parts. The sidebar count read 3 with
three approved comments over both versions, 2 after a hide, and stayed
put after a submit and after deleting one's own pending comment;
deleting one's own approved comment lowered it by one at once
(live-probed 2026-12-18, twice). Side menu on the
three apps, as the manager, a Section Editor and the Site Administrator
with the setting on and off: as Rule 3c. Live-probed 2026-12-18 (Rule
3d), twice, on OJS `main` `4c408499cf`: the Journal Manager opening
`…/article/view/{id}` of a submission never published got the page with
"This is a preview and has not been published.", the heading "Comments
on this publication" over an empty region "Comments" (no part, no box),
and the sidebar's "All Comments (0)"; no page error, no request failed.

<a id="fn-e"></a>
**e — who sees which comment.** `UserCommentController::getManyPublic()`
(route `comments/public`, no `has.user` middleware) filters
`withContextIds([current])->withIsApproved(true)` and, when a user is
signed in, `orWhere(user_id = me AND is_approved = false)`, then
`withPublicationIds([...])` — the last scope wraps the earlier OR in one
group before the publication filter (Eloquent's scope grouping), so a
signed-in user gets this publication's approved comments plus their own
unapproved ones and nothing from other publications. The counts in the
version headings and the sidebar are worked out on the server when the
page loads, by `UserCommentComponent` (A24). Order:
`Repository::getPaginatedData()` sorts `created_at DESC` and pages by
`itemsPerPage`. Per comment the resource `UserCommentResource` carries
`userName` (`getFullName()`, which prefers the preferred public name),
`userOrcid` (the bare iD), `userOrcidDisplayValue` and
`isUserOrcidAuthenticated`, `userAffiliation`
(`getLocalizedAffiliation()`), `createdAt` (`formatShortDateTime`). Since
pkp/pkp-lib#13422 ("Refine comments rendering - mainly author section":
ui-library `64d67363`, pkp-lib `f5bd392a69`, ojs `06fd981b01`; on OJS
`main` since 2026-10-01) the landing page's comment footer renders
`PkpOrcidDisplay` with `variant="icon"` inside the name's element, fed
`userOrcid`: a link with the accessible name "ORCID iD", no text and no
`title`, `target="_blank"`, holding the icon `Orcid` when verified and
`OrcidUnauthenticated` otherwise; the affiliation is its own element
below, absent when the profile holds none. Before that change the iD was
the link's text, with the "(unauthenticated)" suffix for an unverified
one. The Comments page's two panels still write `userOrcidDisplayValue`
out as the link's text (footnote j). `PkpCommentsNotificationMessageNeedsApproval`
shows `userComment.awaitingApprovalNotice` with the `Help` icon when the
viewer is the writer and `isApproved` is false, which is the pending and
the hidden state alike (A1). Live-probed 2026-09-16 (Rule 6, A1): the
pending comment listed for its writer with "Your comment will be visible
when the editor approves it" and a help icon above the date, and absent
signed out and for a second Reader, an Author, a Reviewer, a Section
Editor, the Journal Manager and the Site Administrator (the heading "(2)"
for them, "(5)" for the writer with two pending); after a hide the writer
saw the comment again with the same notice; another article's comments
never listed; the per-version headings "1.1 (1)" and "1.0 (2)" beside the
sidebar's "(3)". Live-probed 2026-10-01 on a journal at ojs `68615b5a32`,
twice on separate scratch journals (Rule 6b, the Cross-feature bullet on
the writer's name, scenario 2's landing-page bullet): six approved
comments, by writers with a verified iD, an unverified iD and none, each
with and without an affiliation, read the same signed out and as the
three writers, an uninvolved Reader, an Author, a Reviewer, a Section
Editor, the Journal Manager and the Site Administrator: the name as plain
text, then for the four with an iD one link named "ORCID iD" with no
text, the icon solid for the verified and hollow for the unverified; the
affiliation on a second line for the three who have one, and no such
line for the others. A press on the icon opened a new tab at
`https://orcid.org/0000-0002-1825-0097` (verified) and at
`https://orcid.org/0000-0001-5109-3700` (unverified), read against a
stand-in for orcid.org since the install has no outside network; hovering
the icon showed nothing. A comment just written through the box showed
the same writer part at once and after a reload. On Profile › Contact an
affiliation renamed, added and cleared, and on Profile › Identity a given
name changed, showed on that writer's every comment, old and new, at the
next page load, and in the comment panel; "Preferred Public Name" set to
"Dr V. Verified" replaced the given and family name under both of her
comments, in the Comments page's "User" cell, in the panel's title and on
its name line (the panel is shared code; not driven on a press or a
preprint server). A verified writer who deleted her iD on Profile ›
Identity of a journal with ORCID on lost the icon under her comment.

<a id="fn-f"></a>
**f — writing a comment.** `usePkpCommentsStore.addComment()` refuses
silently unless the publication is the latest, a user is signed in and the
trimmed text is non-empty; `PkpCommentsNewSubmit` sets `is-disabled` while
`commentText.trim()` is empty or a submit is in flight; the textarea
`PkpCommentsNewInput` has `is-label-sr-only` with label and placeholder
both `userComment.addYourComment`. POST `comments` (`AddComment`:
`submissionId` required, an integer, and must exist, and the submission
must have a current publication — else
`api.userComments.400.cannotCommentOnUnpublishedSubmission`;
`commentText` required; `PKPString::stripUnsafeHtml()` on the text;
`UserCommentController::submit()` files the comment under the
submission's `getCurrentPublication()`) creates
the row with `isApproved: false` and calls `notifyModerators()`, then the
store empties the box and reloads that publication's page 1, which sets
`commentsCountPerPublication[id]` from the response's `itemCount`. The
frontend renders the text through `v-strip-unsafe-html`, so safe tags
survive. The Login page honours `source` (`LoginHandler::signIn()`
redirects to it), landing on the article with the `#public-comments`
fragment. Live-probed 2026-09-16 (Rules 4, 5, Fields): "Submit" grayed
with the box empty, with three spaces, and while the submit was in
flight; a typed sentence appeared first in the list with the notice and
icon above its date, the heading 4 → 5, "All Comments (3)" unchanged, no
message; `<b>bold</b> <script>alert(1)</script> plain <a href="…">link</a>`
rendered as bold, plain and a link with the script gone and no message; a
20,199-character comment was stored and shown whole. "Log in to comment"
(either block) opened the Login page with the article's address as
`source` and, signed in, returned to "…/article/view/{id}#public-comments"
with the box present and the block's top 187–287 px down a 900 px window
on two runs, where the sidebar link puts it at 0. Live-probed 2026-10-01
(Fields, the comment box), twice: a Reader typed a sentence in the box
and opened another page of the journal without pressing "Submit": no
browser dialog; the browser's Back showed the article with the sentence
still in the box; a reload showed the box empty, and the comment was not
listed. An account holding no role in the journal: scenario 16 and
footnote s16. Since pkp-lib `7c9ea6c85a` (pkp/pkp-lib#13242, merged
2026-12-01) the request names the submission (`submissionId`) where it
named the publication (`publicationId`) before. Live-probed 2026-12-09 on
`main` (pkp-lib `ec9b4fe8c2`), twice: the box's POST carried
`{"submissionId":…,"commentText":…}` and answered 200; a body naming
`publicationId` alone, sent on a press and a preprint server, answered
422 "The `submissionId` field is required." and wrote no comment.

<a id="fn-g"></a>
**g — the "…" menu and reporting.** `PkpCommentsMessageActions` renders
`PkpDropdownMenu` only for a signed-in user (`pkp.currentUser`, written
into the page by `PKPTemplateManager` for signed-in visitors); the trigger
is icon-only (`MoreOptions`) with no accessible name unless the caller
sets one. `getCommentActions()` pushes `userComment.report` "Report" when
the viewer is not the writer and `userComment.deleteComment` "Delete
Comment" when they are — never both, no moderator branch. `commentReport()`
opens `PkpDialog` titled `userComment.reportComment` "Report Comment" with
body `PkpCommentReportDialog` (`PkpCommentReportDialogAuthor`:
`userComment.reportCommentByUserWithAffiliation` or
`userComment.reportCommentBy`; the comment text; `PkpCommentReportDialogReasonInput`
labelled `userComment.report.reason`) and actions `form.submit` "Submit"
(primary; its callback returns without closing when `reportText.trim()`
is empty, no message) and `common.cancel`. POST `comments/{id}/reports`
(`AddReport`: `note` required; `passedValidation()` refuses a non-moderator
reporting an unapproved comment, a state the screen never offers) then
`notifyModerators()`; the store only flips a local `isReported` flag that
nothing renders, and the menu is rebuilt from the same rule, so "Report"
returns (A3). Live-probed 2026-09-16 (Rules 7, 8, A3, A7): no "…" button
signed out; signed in, one per comment, an unnamed button holding an
image (the Comments page's row menu reads "More Actions"); on another's
comment the menu "Report" alone, on one's own "Delete Comment" alone, the
same for a Reader, an Author, a Reviewer, a Section Editor, the Journal
Manager and the Site Administrator, and on an older version's comments
after a new version was published; the dialog "Report Comment" with
"Report the following comment by Rosa Writer" (no parenthesis without an
affiliation; "… by Vera Verified (K2 Verified Institute)" with one), the
text, the box under its label and "Submit" / "Cancel"; "Submit" with an
empty or blank box sent nothing and showed nothing; a filed report closed
the dialog with no message and no change, "Report" was offered again, and
eight reports by one person on two comments (six of them on the older
version's comment) were filed and listed in the panel's "Reports" table.

<a id="fn-h"></a>
**h — deleting one's own comment.** `commentDelete()` opens `PkpDialog`
titled `userComment.deleteComment` with `userComment.deleteCommentConfirmation`
("Are you sure you want to delete the following comment? <br/><br/>
<strong>{$comment}</strong>") and actions `common.delete` (the
`isDisabled: true` it passes is not a `PkpDialog` button prop and has no
effect) and `common.cancel`; DELETE `comments/{id}` allows the owner or a
moderator (`Repository::isModerator()`: manager role in the context or
site admin), deletes the row (reports cascade by foreign key) and the
`notifications` rows of `ASSOC_TYPE_COMMENT` with the comment's id and of
`ASSOC_TYPE_COMMENT_REPORT` with its reports' ids (pkp/pkp-lib
`26ae6431b5`, #12401: OJS since 2026-09-27, OMP and OPS since their
lib/pkp `fab29cfeca`, 2026-09-29; before it, every type was paired with
every id in any context, A11); the store filters the
comment out of the list and lowers `commentsCountPerPublication` for the
version by one, and `allCommentsCount` by one when the comment
`isApproved` (pkp/ui-library#1067 `bb10ceeb1a`, pkp/pkp-lib#13902; before
it neither count moved until the next page load).
Live-probed 2026-09-16 (Rule 9): the dialog's title, text (the comment in
bold) and buttons as stated; "Cancel" kept the comment; "Delete" removed
it at once with the heading unchanged until the next load ("(6)" then
"(5)"); a hidden, twice-reported comment deleted the same way was gone
from the Comments page, its "Reported" tab read "No Items", and both
report tasks left the manager's panel. Re-driven 2026-09-27 on OJS after
`26ae6431b5` (Rule 9, Side effects): the writer's "…" on their own
approved comment offered "Delete Comment" alone; the dialog read as
stated; "Delete" removed the comment at once, the version heading's count
stayed "(1)" until a reload showed "(0)"; the moderator's rows about the
comment left the panel. Driven 2026-12-14 on PKP's test dataset at the
PR head of pkp/ojs#6246 (`9d8f657266`, ui-library `bb10ceeb1a`), before
its merge
(the walk of the issue report pkp-e2e#1179):
one's own pending comment deleted, the heading "(1)" to "(0)" at once;
an approved one, the heading "(1)" to "(0)" and "All Comments (1)" to
"(0)" at once; the older of two pending comments, "(2)" to "(1)", the
other listed, "All Comments (0)" unmoved; each reload agreed.

<a id="fn-i"></a>
**i — the Comments page.** `UserCommentsPage.vue`: heading
`manager.userComment.comments` "Comments" with a spinner, `Tabs` labelled
`manager.userComment.userComments` "User Comments" (hidden name) with
`track-history`, tabs from `useUserCommentsConfig.getCommentTabOptions()`:
`all` "All", `approved` "Approved", `needsApproval` "Hidden/Needs
Approval", `reported` "Reported" (`manager.userComment.*`). Store
`userCommentStore.js`: `commentsUrl` adds `?isApproved=true`,
`?isApproved=false` or `?isReported=true`; `onTabUpdate()` keeps
`trackedCommentPaginationPageHistory` per tab; `getCommentStatusText()`
joins "Approved"/"Hidden/Needs Approval" and "Reported" with
`common.commaListSeparator` under `all`, else the tab's word. Columns
(`getCommentsTableColumns`): `submission.submission` "Submission"
(`UserCommentCellSubmission`: `{submissionId}. {authorsStringShort} ;
{fullTitle}`, the family names), `manager.userComment.comment` "Comment", `common.user`
"User", `common.status` "Status", `grid.columns.actions` (sr-only) with
`DropdownActions` labelled `common.moreActions` "More Actions" offering
`manager.userComment.viewComment` "View Comment" and
`manager.userComment.deleteComment` "Delete Comment"; empty text
`grid.noItems` "No Items" (`common.loading` "Loading" while fetching).
GET `comments` (moderator route, `withContextIds([current])`) pages by
`itemsPerPage` (`PKPListsForm` field `common.itemsPerPage` "Items per
page", `context.json` default 25); `TablePagination` renders only past one
page. Role gate: the app `SettingsHandler` constructors assign the
`settings` op to `ROLE_ID_MANAGER` in all three apps and to
`ROLE_ID_SITE_ADMIN` on OJS only (footnote m); everyone else meets
`RoleBasedHandlerOperationPolicy`'s refusal, the access-denied page. A
manager-level group without "Permit changes to Settings" is spared
`CanAccessSettingsPolicy` for the `announcements` and `userComments`
areas only (`ManagementHandler::authorize()`); since pkp/pkp-lib#13550
at its head `035769b365`, before its merge, that exception reads the
first argument, where the base `1f415a07ca` compared the whole list.
Probe at that head, 2026-10-22 on OJS's default dataset
(`checks/sync/pkp-lib-13550/extras.js`, e7), `dbarnes` with the
"Journal editor" group's "Permit changes to Settings" off:
"…/management/settings/userComments/x" and
"…/management/settings/announcements/x" opened the same pages as their
bare addresses ("Comments", "Announcements"), where at the base they
answered the access-denied page
("…?message=user.authorization.roleBasedAccessDenied"); Settings ›
Website ("…/management/settings/website") was refused at both.
Live-probed 2026-09-16 (Rule 10, Fields) on the three apps with seeded
comments: the heading "Comments", the four tabs, the columns
"Submission", "Comment", "User", "Status" and a screen-reader-only
"Actions"; a "Submission" cell "52. Author ; K3 article one …"; a
488-character comment cut to one line with an ellipsis; "Approved,
Reported" under "All" and "Reported" under that tab; the address ending
"#approved" after the tab press and the tab kept on reload; with 36
comments "Showing 1 to 25 of 36" and "Go to Page 2", page 2 kept across a
visit to "Approved" and lost on a reload; the other journal's comment on
no tab; at "Items per page" 5, five rows and "5 of 33". A Section Editor,
an Assistant, an Author, a Reviewer and a Reader had no "Content" group
and got the access-denied page at the address on the three apps. The
browser tab (Rule 10, A13): live-probed 2026-09-28 on the three apps,
the context's name alone on every tab of the page; the mechanism and the
controls are in footnote f-a13.

<a id="fn-j"></a>
**j — the comment panel, approve, hide, delete.** `UserCommentDetailModal.vue`:
pre-title `{submissionId}. {authorsStringShort} ; {fullTitle}`, title
`manager.userComment.viewDetailsCommentBy` "View comment details by",
description the writer's name; `manager.userComment.commentPreview`
"Comment preview" with `formatShortDateTime(createdAt)`, the text, name,
ORCID (the `Orcid` or `OrcidUnauthenticated` icon by
`isUserOrcidAuthenticated`, then a link with `target="_blank"` whose text
is `userOrcidDisplayValue`, to which `Identity::getOrcidDisplayValue()`
adds the "(unauthenticated)" suffix for an unverified iD, and whose
`href` is the bare iD `userOrcid`),
affiliation; `UserCommentReportsTable`; the note
`manager.userComment.approved.note` "This comment was approved on
{$approvedAt} by {$approvedBy}." (`formatShortDate`) or
`manager.userComment.approval.warning` "Approving this comment will make
it visible to all users on the site"; buttons `approveComment` (primary
while unapproved, `is-disabled` when approved), `deleteComment`
(warnable), `hideComment` (`is-disabled` while unapproved).
`commentToggleApproval()` PUTs `comments/{id}/setApproval` with
`approved`, on success toasts `manager.userComment.commentUpdated` and
closes the modal, whose `onClose` refetches the list.
Since pkp/ui-library#853 (issue pkp/pkp-lib#13359, merged 2026-09-24 as
`1afd40a9`) that
refetch depends on the modal store's `dataChanged` flag: `useFetch` sets
it through `modalStore.markModalDataChanged()` on a successful POST, PUT
or DELETE made from the panel (the approval, a report's deletion from the
"Reports" table), a nested report panel's flag passes to the comment
panel when it closes, and `closeSideModalById()` hands `onClose` a
`{dataChanged}` object; `userCommentStore.js`'s `commentView()` `onClose`
refetches only when `shouldTriggerDataChange()` reads it true, and
`reportView()`'s `onClose` does the same for the reports. The change is
in lib/ui-library, shared by the three apps; all three carry it since
their submodule updates of 2026-09-24.
`setApproval()` stores `isApproved`, `approvedAt` = now or null,
`approvedByUserId` = the moderator or null; the resource exposes
`approvedByUserName` to moderators. `commentView()` writes `commentId`
into the query string (`useQueryParams`) and `onMounted` reopens the
panel from it. `commentDelete()` dialog: title
`manager.userComment.deleteComment`, message
`manager.userComment.deleteComment.confirm`, actions `common.delete`
(warnable) and `common.cancel`; success toast
`manager.userComment.deleteComment.success`. Nothing in
`setApproval()` touches notifications (A2) or mails. Live-probed
2026-09-16 (Rules 11 to 14, A2) on the three apps: the row menu "More
Actions" with "View Comment" and "Delete Comment"; the line above the
title, "View comment details by" with the writer's name under it,
"Comment preview" with "2026-09-16 07:29 PM", the text, name, iD and
affiliation; "Approving this comment will make it visible to all users on
the site" while pending or hidden, "This comment was approved on
2026-09-16 by Maya Moderator." after; "Approve Comment" highlighted then
grayed, "Hide Comment" grayed then enabled (a grayed press sends
nothing); the notice "The comment has been updated successfully." at the
top right (56 px down, 8 px from the right edge of a 1280 px window),
the panel closed, the row moved between the tabs, the landing page
following on its next load; the Editor's re-approval after a hide
rewrote the note with "Ed Editor"; "Delete Comment" from the row and
from the panel with the dialog as stated, "Cancel" doing nothing, the
notice "The comment has been deleted successfully." and the row gone
from every tab and from the landing page; a deleted or mistyped number in
the address gave the "Error" dialog "The requested resource was not
found." over "All"; Escape closed the panel like "Close"; the browser's
Back reopened it; the mail catcher held nothing for the writer or the
manager throughout. Driven 2026-09-23 on OJS at the PR head `cab09538`
of pkp/ui-library#853, before its merge (Rules 12, 15): a comment panel
only viewed and closed sent no `GET …/api/v1/comments` refetch, so the
tests of scenarios 2, 3 and 13, which waited for one after a view-only
"Close", went red in the OJS PR check (run 35770880623) and again
locally; the "Close" after deleting the comment's two reports still
refetched the list. The same tests pass at the tip's lib/ui-library
`2034439a`, where every close refetched.
The ORCID link: until `pkp/pkp-lib#13476` and `pkp/ui-library#1014`
(merged 2026-11-11, on OJS `main` with `pkp/ojs#5913`) both panels took
`userOrcidDisplayValue` as the link's address too, and the report's API
answer carried no `userOrcid`; from 2026-09-16 to 2026-10-04 an unverified
iD's link opened `https://orcid.org/0000-0001-5109-3700%20(unauthenticated)`
in both panels while a verified iD's opened the bare iD. Live-probed
2026-11-12 on OJS `main` `7fc2376322` (lib/pkp `8959bca71c`, lib/ui-library
`51f9eaa1b7`) on a freshly reset dataset, with the issue report's kept
walk (deleted with the report on retirement; git keeps it):
the comment panel and the report panel for a writer and a reporter whose
iD is not verified showed the hollow icon and the text
`https://orcid.org/0000-0001-5109-3700 (unauthenticated)`, the link's
address `https://orcid.org/0000-0001-5109-3700`, and a press opened a new
tab at that address; a verified writer's panel showed the solid icon and
`https://orcid.org/0000-0002-1825-0097` as text and address, opening the
same; a writer with no iD had no ORCID line. The opened addresses were
read against a stand-in for orcid.org (the install has no outside
network). On 2026-11-12 OMP and OPS `main` still pinned lib/ui-library
`55ec62ee`, two commits behind the fix, so on a press and a preprint
server the unverified link keeps the suffixed address until their next
submodule update; those apps have no comment box, so it shows there only
on comments and reports the tooling makes.
Live-probed 2026-11-13 on OJS `main` `3c99722dc8` (lib/pkp `ad75b174f0`)
on a freshly reset dataset, twice (Rule 12, the number no comment has):
`…/userComments?commentId=999999` opened on "All" under the "Error"
dialog; after "OK" the address still read `?commentId=999999`, and a
reload showed "Error" / "The requested resource was not found." / "OK"
again. `userCommentStore.js`'s `onMounted` reads `commentId` from the
query string, opening no panel when the fetch fails, and only a panel's
`onClose` (`commentView()`, `reportView()`) removes it; the file is
the same in OMP's and OPS's lib/ui-library (`55ec62ee`), not driven
there. The same runs read the comment panel's iD line for a verified, an
unverified and no iD, with and without an affiliation, as Fields says.

<a id="fn-k"></a>
**k — reports.** `UserCommentReportsTable.vue`: label
`manager.userComment.reports` "Reports", description
`manager.userComment.report.description`, columns
`manager.userComment.reportedBy` "Reported By",
`manager.userComment.report.reason` "Reason",
`manager.userComment.dateReported` "Date Reported" (`formatShortDate`),
actions `manager.userComment.viewReport` "View Report" and
`manager.userComment.deleteReport` "Delete Report"; empty text
`manager.userComment.report.noReports`. GET `comments/{id}/reports` pages
like the comments. `UserCommentReportDetailModal.vue`: title
`manager.userComment.viewReportDetailsBy` "View report details by",
`manager.userComment.reportPreview` "Report preview", the note, the
reporter's name, ORCID (as the comment panel's, footnote j, fed by
`UserCommentReportResource`) and affiliation, button "Delete Report".
`reportDelete()` dialog: `manager.userComment.deleteReport` /
`manager.userComment.deleteReport.confirm`, actions `common.delete` and
`common.cancel`; DELETE `comments/{commentId}/reports/{reportId}` deletes
the row and its `ASSOC_TYPE_COMMENT_REPORT` notifications; success toast
`manager.userComment.deleteReport.success`. `reportView()` writes
`reportId` and `commentId` into the query string. The "Reported" tab is
`withIsReported(true)` = `whereHas('reports')`, so it empties when the last
report goes. Live-probed 2026-09-16 (Rule 15, Fields, A8) on the three
apps: the "Reports" table with its description and columns, dates as
"2026-09-16", "No one has reported this comment yet" with none; "View
Report" opened "View report details by" with the reporter's name under
it, "Report preview" with the date and time, the reason and the name,
over the comment panel at "?commentId={n}&reportId={r}", the same on a
typed address; "Close" on it left the comment panel open and the address
with neither number, as did deleting the report from it; "Delete Report"
from the panel and from the row with the dialog as stated, the notice
"The report has been deleted successfully." and the table reloaded; the
last deletion took the comment off "Reported" with "Approved" under "All"
and the approval note unchanged; a reporter with a verified iD and an
affiliation shown in the report panel as in the comment panel; at
"Items per page" 5, six reports paged "Showing 1 to 5 of 6". The reporters' mail stayed
at zero. Live-probed 2026-11-13 on OJS `main` `3c99722dc8` (lib/pkp
`ad75b174f0`) on a freshly reset dataset, twice (Fields, the report
panel's unverified end): a reporter whose iD is not verified showed the
hollow icon and `https://orcid.org/0000-0001-5109-3700 (unauthenticated)`,
the link's address the bare iD, opening it in a new tab; no line above
the panel's title.

<a id="fn-l"></a>
**l — the moderators' tasks.** `UserCommentController::notifyModerators()`
collects users with `ROLE_ID_SITE_ADMIN` or `ROLE_ID_MANAGER` filtered by
`filterByContextIds([context])`; the collector matches
`COALESCE(ug.context_id, 0)` against the context id, so the site-wide
admin group (null context) never matches and only accounts holding a
manager-level group in the journal (Journal Manager, Editor, an admin
enrolled as one) get a row. `createNotification()` with
`NOTIFICATION_LEVEL_TASK`, `assocType` `ASSOC_TYPE_COMMENT` /
`ASSOC_TYPE_COMMENT_REPORT`; `PKPNotificationOperationManager::createNotification()`
sends no mail, and the two types (`NOTIFICATION_TYPE_USER_COMMENT_POSTED`
`0x100002D`, `NOTIFICATION_TYPE_USER_COMMENT_REPORTED` `0x100002E`) are
absent from `PKPNotificationManager::getNotificationSettingsMap()`, so
the Notifications tab lists no row for them and `getUserBlockedNotifications()`
can never block them. Sentences:
`PKPNotificationManager::getNotificationMessage()` returns
`manager.userComment.moderator.commentSubmitted` /
`manager.userComment.moderator.commentReported`; the Tasks grid's
`NotificationsGridCellProvider::_getTitle()` returns
`Str::limit(commentText, 200)` / `Str::limit(note, 200)` (the first 200
characters plus "...", any spaces at the end of the cut dropped before
the "...": `Str::limit()` right-trims, read in the code, since no seeded
text cuts on a space) in the slot `task.tpl` prints under the message. URLs
(`PKPNotificationManager::getNotificationUrl()`):
`management/settings/userComments?commentId=N` and
`…?reportId=R&commentId=N`, which the page's `onMounted` turns into the
open panels. Deletion: `delete()` removes the comment's
`ASSOC_TYPE_COMMENT` notifications and its reports'
`ASSOC_TYPE_COMMENT_REPORT` ones (lib/pkp `26ae6431b5` on the three
apps since 2026-09-29; footnote h, A11);
`deleteReport()` removes the `ASSOC_TYPE_COMMENT_REPORT` ones of its
report; `deleteReports()` removes those of all the comment's reports (before
pkp/pkp-lib#13550 reached only for a comment with exactly one report,
A19);
`setApproval()` removes none (A2). Re-driven 2026-09-27 on the
three apps (Side effects, A2): the moderator's deletion of a comment
cleared its own "pending review" row and its report's row, a report's
deletion its own row only (the other report's and the comment's stayed),
and "Approve Comment" and "Hide Comment" left the rows in place; a
"Merge user" of a writer took the comment off the Comments page and left
its row in the panel, blank. Live-probed 2026-09-16 (Side effects, Rule 16, Actors rows 7 and 8,
A2): the Journal Manager's and the Editor's panels each gained the
unread row with the comment's text under it (a 300-character comment and
a 300-character reason cut to 200 characters plus "..."), the Section
Editor's panel "No Items"; pressing the rows opened the Comments page
with the comment panel, and with the report panel on top for a report;
Profile › Notifications lists no row about comments; the mail catcher
held nothing for the moderators, the writer or the reporter at any step,
while a Users & Roles "Email" to the reporter arrived (the control);
after the approval and the hide the rows stayed; the writer's and the
moderator's deletion cleared the comment's and its reports' rows for
both moderators, a report's deletion its own row only. Site
Administrator: enrolled as the manager, a row; with the manager role
ended (footnote m) and a Section Editor role kept, none for a new
comment while the manager's panel had it. On a press and a preprint
server, with a comment and a report seeded (nothing on a press or a
server writes one), the manager's panel carried the same two rows,
pressing them opened the same panels, and deleting the comment from its
panel cleared both. A submission's deletion and a merge: footnote o.

<a id="fn-m"></a>
**m — the Site Administrator per app.** `ojs/pages/management/SettingsHandler`
assigns `['access', 'settings']` to `ROLE_ID_SITE_ADMIN`;
`omp/pages/management/SettingsHandler` and `ops/…/SettingsHandler` assign
`['access']` only, so on OMP and OPS a site admin without a manager group
in the context fails `RoleBasedHandlerOperationPolicy` for the `settings`
op (and every settings tab too, which the settings features own), while
each app's `TemplateManager::setupBackendPage()` offers the Content menu
for `ROLE_ID_SITE_ADMIN` among the authorized roles (OMP1, OPS1). The
API's moderator routes (`roleAuthorizer([SITE_ADMIN, MANAGER])`) admit a
site admin on all three. The seeded and the scratch contexts enrol `admin`
as a manager (seed facts), so the state needs the role removed first.
Live-probed 2026-09-16 (Rule 17, Actors row 6, OMP1, OPS1, A9): `admin`'s
own row menu in Users & Roles offers "Edit" and "Email" only (no "Remove
User"), and the edit page's "Remove Role" refuses the last role, so the
state was built by seeding `admin` a second role and, as `admin`, ending
the manager role on its own edit page (Settings › Users & Roles › Users
› admin › Edit › the manager row's "Remove Role", the dialog "Are you
sure you want to remove this role? The user will lose access and
permissions associated with it."). With a Section Editor (Series Editor,
Moderator) role kept: on the journal the dashboard, "Content ›
Comments", the page and the "Comments" tab all worked and the setting was
saved both ways; on the press and the server "Content › Comments" was
offered and the entry, the page's address and Settings › Website all
answered the access-denied page. With Reader as the only role: signing
in lands on the context's home page, but every editorial page the account
opens carries the side menu ("Editor Dashboard", "Start A New
Submission", "DOIs", "Settings", "Content", "Statistics", "Tools",
"Administration"), and the dashboard's address opens "Search Results (0)"
under the same dialog (A9; live-probed 2026-09-28 on the three apps, two
runs, footnote f-a9); the press and the server refused the
address, the journal opened the page with its rows under the "Error"
dialog "The current role does not have access to this operation." /
"OK", raised by the side menu's own submissions-count request answering
401; Settings › Website the same (A9). Enrolled as the manager:
everything open on the three apps. The access-denied page is the
context's public page at
"…/user/authorizationDenied?message=user.authorization.roleBasedAccessDenied",
answered with HTTP 200 and reading "Home / The current role does not
have access to this operation."; signed out, the Comments page's and the
Website settings' addresses answer the Login page with the address as
`source`.

<a id="fn-o"></a>
**o — when the article or the account goes.** `UserCommentsMigration`:
`user_comments.publication_id` → `publications` and `user_id` → `users`
both `onDelete('cascade')`, `user_comment_reports.user_comment_id` →
`user_comments` and `user_id` → `users` cascade. Unpublishing changes the
publication's status only; the landing page stops answering for a
submission with no published version, and `getPublishedPublications()`
drops the version from the block. The `notifications` rows have no such
cascade (footnote l). Live-probed 2026-09-16 (Rule 18) on a
journal, on a `published: true` seed without `decisions` (published
straight from the Submission stage, back there after the unpublish): no
stage of a published or unpublished submission offers "Delete"; after
"Decline Submission" on the Submission stage the stage
offered "Schedule For Publication, Revert Decline, Delete", and "Delete"
("Are you sure you want to permanently delete this submission?" /
"Confirm") took the submission's comments off every tab of the Comments
page. Users & Roles › Users › a row's menu: "Edit, Email, Login As,
Remove User, Disable User, Merge user"; "Remove User" ("Remove this user
from this journal? This action will unenroll the user from all roles
within this journal.") kept the row listed and the account's comment and
report in place; "Merge user" opens the window "Merge user" listing the
journal's users, a row's "Settings" reveals "Merge into this User", and
the confirm reads "Are you sure you wish to merge the account with the
username "{old}" into the account with the username "{new}"? The account
with the username "{old}" will not exist afterwards. This action is not
reversible."; afterwards the merged account's comment and report were
gone and the other writer's kept, on the Comments page and on the landing
page. Unpublishing the only version: the workflow read "Status:
Unscheduled", the Comments page still listed both comments, the article's
page answered "404 Not Found" signed out and as the writer; "Schedule For
Publication" again: "Status: Published", the approved comment back under
"Version of Record 1.0 (1)" for a visitor and both, "(2)", for the writer
of the pending one. The press and the server were not driven for this
rule. Since pkp/pkp-lib#13813 (pkp/pkp-lib#13814 with pkp/ojs#6088),
`PKP\user\Repository::mergeUsers()` calls `Repo::userComment()->transfer()`
before it deletes the old account: one update each of
`user_comments.user_id`, `user_comment_reports.user_id` and the
`approvedByUserId` rows of `user_comment_settings`, so the cascades above
find nothing to delete. `PKP\publication\DAO::deleteById()` collects
the publication's comment and report ids before its delete and passes
them to `PKP\userComment\Repository::deleteNotifications()` after it,
which deletes the `notifications` rows of `ASSOC_TYPE_COMMENT` and
`ASSOC_TYPE_COMMENT_REPORT` (footnote l); `PKP\user\Repository::delete()`
does the same for an account's comments, the reports on them and the
reports it filed. Driven at the PR head `1cb6a16f0a`, before its merge
(2026-12-14, OJS, `shared/playwright/checks/sync/pkp-lib-13814/walk.js`
on a scratch journal): after "Merge user" of reader B into reader A, B's
comment and B's report on A's comment were A's, on the Comments page and
on the landing page, and the Journal Manager's tasks about them kept
their text; deleting an unpublished article that carried a reported
comment deleted its comment and report tasks for both moderators; after
a manager who had approved a comment was merged into another, the
Comments page, the comment and the article's public list answered 200,
`approvedByUserName` the kept account's name. Scenarios 12 and 13 green
at that head.

<a id="fn-p"></a>
**p — ownership pointers.** The Cross-feature bullets marked with this
note say which spec describes a neighbouring screen and claim nothing
that screen shows: no screen to drive. The "Permit changes to Settings"
fact itself is Actors rows 5 and 6's, driven under footnote b.

<a id="fn-s0"></a>
**s0 — the scenario preamble.** The seeded `publicknowledge` keeps
`enablePublicComments` off and holds no published item (live-probed
2026-09-16: the "Comments" tab's box unticked, the Archives, the current
issue and the home page listing no article), so every scenario seeds a
scratch context and a submission with `published: true`
(`POST scenarios/submission`); readers are throwaway `users[]` with
`roles: ['reader']`, the moderator the scratch manager (`roles:
['manager']`) or an `editor` (a preprint server has no editor key, so its
second moderator level is not seeded). The context passthrough
`enablePublicComments` and the submission key `userComments[]` (`user`,
`text`, `approved?`, `reports?`) are built (scenarios.md); `userComments[]`
on a comments-off context is the "off with comments kept" state and
leaves the box unticked; `users[]` takes `{username: 'admin', roles:
[...]}` to give `admin` a second role (footnote m). Seeded comments raise
the moderators' tasks like typed ones, and a batch seeded in one call
shares a second and lists in no fixed order. Mailpit reads scope by
throwaway recipient (scenarios.md "Mailpit"); its total never moves at
the 500-message cap. Where each scenario runs: scenarios 1 to 7 and 15 on
a journal, a press and a preprint server, where on a press and a preprint
server, which have nothing that writes a comment, the comments come from
`userComments[]`; scenarios 8 to 13 and 16 on a journal, where the landing
page is; scenario 14 on a press and a preprint server. The preamble itself
describes how the scenarios are set up and names no screen.

<a id="fn-s1"></a>
**s1 — scenario 1.** A scratch context seeded `enablePublicComments: true`
with a submission `published: true` carrying `userComments: [{user, text,
approved: true}]`, the writer a throwaway `reader`; the manager is the
scratch `manager`. The fresh journal of the control is a second scratch
context created without the `enablePublicComments` key and without
comments (the row at 0, scenarios.md). The save is read on the reloaded
page: the address still ends "#publicComments", the "Content" tab is
reopened by hand, and no test waits for "Saved" (A5); the side menu is
read after that reload. The Comments page's address is
`{context}/management/settings/userComments`; with the setting off it
lands on `…/user/authorizationDenied?message=user.authorization.accessDenied`,
read by the address, the text "Access denied." and the absence of the
"Comments" heading (footnote b), on the scratch journal and on the fresh
one. The second comment is a second `userComments[]` entry, `approved:
true` with `reports: [{user, note}]` by a second throwaway `reader`; the
two entries raise the manager's two "pending review" rows and one
"requires review" row (footnote l). The address variants are
`…/userComments/` and `…/userComments/x`, read like the bare address
(footnote b). The tasks while off are pressed in the Tasks panel (the
bell on any editorial page) after the untick: each lands on
`…/user/authorizationDenied?message=user.authorization.accessDenied`
(footnote b: the task's address is the page's with `?commentId=N`, and
`&reportId=R` for the report). Runs on the three apps; the landing-page
bullets on OJS at `article/view/{id}`; after the switch-on a press and a
preprint server read the first comment's row on the Comments page, its
"Status" "Approved", located by its "Comment" text.

<a id="fn-s2"></a>
**s2 — scenario 2.** Throwaway `users[]`: the pending comment's writer a
`reader` with `orcid` and `orcidIsVerified: true` (the solid icon,
footnote j) and with `affiliation`: `users[]` takes the key, and the
comment shows the affiliation without a visit to Profile › Contact (seen
2026-10-01). Two more `reader`s: one writes the approved
comment, with `orcid` and `orcidIsVerified: false` (the iD alone, the
hollow icon) and no `affiliation`; the other, with neither key (a
throwaway account has no iD and no affiliation by default), writes the
approved-and-reported one, reported by the first (a reporter must not be
the writer). The install has no outside network, so the iD's link is read
by its name ("ORCID iD"), its target (a new tab) and its address
(`https://orcid.org/{iD}`), not followed (footnote e); the solid and the
hollow icon are told apart as footnote e says, and a missing icon or
affiliation line is read beside the verified writer's, which carries both
(PRINCIPLES M4). In the panel of the writer whose iD is not verified
the link's text reads `https://orcid.org/{iD} (unauthenticated)` and its
address `https://orcid.org/{iD}`, without the suffix (footnote j); the
address is read on OJS alone until OMP and OPS update lib/ui-library past
the fix, the text and the icon on the three apps. The three
`userComments[]` entries may go in one call: the bullets locate rows by
their "User" or "Comment" cell, never by position (a batch shares one second and lists in no fixed
order). A seeded approval's note names the seeding `admin`; the note the
scenario reads is the one after the on-screen "Approve Comment", which
names the manager. The second journal is a second scratch context seeded
`enablePublicComments: true`, with its own published submission and one
`approved: true` comment, located by its "Comment" text; its Comments page
is opened by a `manager` of that context (on OJS the scenario's manager,
enrolled there too; on OMP and OPS the second context's own). The landing-page bullets run on
OJS, signed out and then as the writer.

<a id="fn-s3"></a>
**s3 — scenario 3.** Two approved `userComments[]` by one `reader`; the
first with `reports: [{user, note}, {user, note}]` by two other `reader`s,
the second with none. Both reporters are seeded with `orcid` and
`orcidIsVerified: false` (footnote s2), so whichever report "View Report"
opens shows the hollow icon; the link is read as in scenario 2's panel,
its address on OJS alone until OMP and OPS update lib/ui-library past the
fix (footnote j). Two reports seeded in one call share a second, so
"the first row" is whichever the table lists first and no order between
them is asserted. The address after "View Report" reads
`?commentId={n}&reportId={r}` (footnote k); the A8 read is the address
with neither key while the comment panel is still open. Three apps.

<a id="fn-s4"></a>
**s4 — scenario 4.** Three `userComments[]` by two `reader`s: approved
without a report, approved with one report by the other reader, and
pending; rows are located by their "Comment" text. The noted address is
`…/userComments?commentId={n}`, which answers the "Error" dialog once the
comment is gone (footnote j). The landing page is read on OJS, signed
out. Three apps.

<a id="fn-s5"></a>
**s5 — scenario 5.** Moderators: the scratch `manager`, an `editor` (OJS
and OMP; OPS has no editor key) and a `sectionEditor` (the Moderator on
OPS). The writer and the reporter are two `reader`s; the comment's `text`
and the report's `note` are each 300 characters, so the rows show the
first 200 and "..." (footnote l). Seeded comments and reports raise the
rows as typed ones do; `admin`, the auto-enrolled manager, gets them too
and is not read. The Tasks panel is the bell on any editorial page
(*Notifications center & email preferences*). Mailboxes: Mailpit at
`MAILPIT_URL`, read by throwaway recipient, never by count; the control
email is one sent to the same recipient by the Users & Roles row's
"Email" (footnote l), waited for before the absence is judged
(`expectNone` with `afterControl`). Three apps.

<a id="fn-s6"></a>
**s6 — scenario 6.** Throwaway `sectionEditor`, `author` and `reader`
(on OPS the Section Editor is the Moderator); the Site Administrator is
`admin`. The site's address is `/index.php/index/management/settings/userComments`:
signed out it lands on `login?source=…`, and as `admin` on
`…/user/authorizationDenied?message=user.authorization.noContext` (footnote
b) on the three apps, and the notice is each app's own
`user.authorization.noContext` string. Test run 2026-11-11 (scenario 6,
Actors row 6), the three suites green: the Site Administrator read "No
journal was found that matched your request." on OJS, "No press was found
that matched your request." on OMP and "No server in context!" on OPS (the
string in `ops/locale/en/locale.po`); signed out, the address landed
on `…/index/en/login?source=…userComments` on the three. The access-denied page is
`…/user/authorizationDenied?message=user.authorization.roleBasedAccessDenied`,
answered with HTTP 200 (footnote m); signed out, the address answers the
Login page with the address as `source`. A Reader's login lands on the
reader-facing home and offers no dashboard (seed-facts), so only the
address is read for the Reader. Three apps.

<a id="fn-s7"></a>
**s7 — scenario 7.** 26 `userComments[]` entries, `approved: true`, by
one `reader`, seeded in one call (one second, no fixed order; no row is
located by position); "Items per page" at its install default 25
(seed-facts). The second page's link reads "Go to Page 2" under
"Showing 1 to 25 of 26" (footnote i). The landing-page bullet runs on
OJS, signed out. Three apps.

<a id="fn-s8"></a>
**s8 — scenario 8.** Two `reader`s and the `manager`; one approved
`userComments[]` entry by the second reader; a second `published: true`
submission with none; a third submission seeded without `published`,
its preview read as the `manager` only (footnote d). The landing page is
`article/view/{id}`; "Sign in to
leave a comment" carries the article's address as `source` and returns to
"…#public-comments" (footnote f); a test asserts the address and the
box, never a scroll position. "Submit" grayed out is the button's
disabled state, not a missing button. The formatting bullet's text is
typed as written; bold and "plain" survive, the script does not
(footnote f). The sidebar's count stays until the next page load. The
unsent text is left by opening the second article's `article/view/{id}`;
"nothing asks" is read as no browser dialog raised before that page
loads, and the comment not listed after the reload is read by its text
(footnote f).

<a id="fn-s9"></a>
**s9 — scenario 9.** The reporter a `reader`, the writer a second `reader`
with no affiliation (a throwaway `users[]` account has none by default),
and the `manager`; one approved `userComments[]` entry by the writer. An
empty reason sends no request (footnote g); "Date Reported" shows the
date as "2026-09-16"-style (footnote k). A second report by the same
person is A3's and is not driven.

<a id="fn-s10"></a>
**s10 — scenario 10.** Two `reader`s, A and B, and the `manager`; A's
comment `approved: true` with `reports: [{user: B, note}]`, B's comment
`approved: true`. The manager's two task rows come from the seed. The
heading's count changes on the next load (footnote h).

<a id="fn-s11"></a>
**s11 — scenario 11.** Two `reader`s and the `manager`; one `published:
true` submission with two approved `userComments[]` entries, one per
reader. No scenario key seeds a second version: the manager creates and
publishes it on the workflow screen ("Create New Version", then
"Publish"; *Publish, schedule & versions* scenarios 4 and 5, whose
openers wait for the version dialog's stage select). The parts read
"Version of Record 1.1 (0)" and "Version of Record 1.0 (2)" (footnote d).

<a id="fn-s12"></a>
**s12 — scenario 12.** Reader A (`reader`) writes both comments: one
`approved: true` with `reports: [{user: B, note}]` by reader B, one
pending; both submissions `published: true` with no `decisions`, so the
unpublish returns the first to the Submission stage (the bubble read
"Submission", footnote o) and "Decline Submission" is offered there.
Unpublish and publish again on the workflow's Publication area
(*Publish, schedule & versions* scenarios 3 and 10); then "Decline
Submission" and "Delete" on the Submission stage, confirmed with
"Confirm" (footnote o). The "404 Not Found" is read signed out and as
reader A. The two comment rows and the report row go with the
submission (footnote o).

<a id="fn-s13"></a>
**s13 — scenario 13.** Readers A and B (`reader`) and the `manager`; A's
comment `approved: true` with `reports: [{user: B, note}]`, B's comment
`approved: true`. "Merge user" opens the window "Merge user" listing the
journal's users; A's row's "Settings" reveals "Merge into this User", and
the confirm names both usernames (footnote o). "Remove User" asks "Remove
this user from this journal? This action will unenroll the user from all
roles within this journal." (footnote o). The merge moves B's comment and
report to A before B's account goes (footnote o), so their rows keep
their text. The Journal editor (`editor`) approves the pending comment
on the Comments page, so the approval's `approvedByUserId` is theirs
(a seeded `approved: true` names no approver); the Section editor
(`sectionEditor`) is the account merged into because it is no moderator
(Actors & permissions), so the merged account's task rows go to it and
the Journal Manager's Tasks panel gains none of them.

<a id="fn-s14"></a>
**s14 — scenario 14.** A scratch press or preprint server seeded
`enablePublicComments: true` with a `published: true` submission (posted,
on the server) and a throwaway `reader`; no `userComments[]`, so the
Comments page reads "No Items". The landing page is the published item's
public page, reached from the press's catalog or the server's archive;
its absence assertions pair with the positive control of the same
scenario (PRINCIPLES M4). OMP and OPS only.

<a id="fn-s15"></a>
**s15 — scenario 15.** Readers A and B (`reader`) and the `manager`: the
first comment A's, `approved: true` with `reports: [{user: B, note}]`; the
second and the third B's, `approved: true`, the third with `reports:
[{user: A, note}]`. Comment and report numbers are site-wide, each kind
counting on its own, and the seed's answer returns them (`userComments[]`
with `id` and `reports[]`, scenarios.md "The response"). No scenario key
lines the numbers up; the tooling does it with filler comments and
reports seeded on a second scratch context until the next report number
is one above the next comment number, then seeds the scenario's three
`userComments[]` in one call in the order third (with its report), first
(with its report), second, so that the third comment's report takes the
first comment's number and the first comment's report the second
comment's; the test checks both pairs from the seed's answer before the
deletion, since another test seeding at the same time moves the
numbers. The rows are told apart by the text under them
(footnote l). Three apps; a preprint server's scratch manager is the
Preprint Server Manager.

<a id="fn-s16"></a>
**s16 — scenario 16.** The account is a throwaway `reader` of a second
scratch context, named in that context's `users[]` alone, so it holds no
role in the scenario's context; the writer of the approved comment a
`reader` of the scenario's context, and the `manager`. The account signs
in on the scenario's context's Login page. Its comment and its report are
the screens' own, not seeded. OJS only, where the landing page is.

<a id="fn-f-a1"></a>
**f-a1 — A1.** `PkpCommentsNotificationMessageNeedsApproval.vue` shows the
notice for `!message.isApproved` and the writer; `setApproval(false)`
leaves the row identical to a fresh one apart from the cleared
`approvedAt` / `approvedByUserId` settings. No other locale key exists for
a hidden state (`lib/pkp/locale/en/UserComment.po`). Live-probed
2026-09-16: after the manager's "Hide Comment" the writer's landing page
listed the comment last with the same notice and icon as the pending ones
and "Delete Comment" in its menu; the Comments page's "Hidden/Needs
Approval" tab listed it with the pending ones.

<a id="fn-f-a2"></a>
**f-a2 — A2.** `UserCommentController::setApproval()` saves the comment
and returns; `delete()`, `deleteReport()` and `deleteReports()` are the
only methods that touch `Notification`, and `deleteReports()` reaches
its `Notification` delete only for a comment with exactly one report
(A19). Compare the "needs an editor" task,
cleared by the assignment (the notifications spec's roster). Live-probed
2026-09-16: the "pending review" row stayed in the Journal Manager's and
the Editor's panels after "Approve Comment" and after "Hide Comment";
only the comment's deletion, by its writer or a moderator, cleared it; a
report's deletion cleared its own row only.

<a id="fn-f-a3"></a>
**f-a3 — A3.** `usePkpCommentsStore.commentReport()`: the "Submit"
callback returns early on an empty trimmed reason with no `notify`;
`performCommentReport()` closes the top dialog and sets a local
`isReported` that no component renders; `getCommentActions()` has no
"already reported" branch; `AddReport` has no uniqueness rule, and
`Repository::addReport()` creates a row per call. Live-probed 2026-09-16:
"Submit" with an empty or blank reason sent no request and showed
nothing; a filed report closed the dialog with no message and the comment
unchanged, "Report" was offered again, and a second and then six more
reports by the same person were filed, all listed in the panel's
"Reports" table.

<a id="fn-f-a5"></a>
**f-a5 — A5.** Footnote b: right after the save request the browser
navigates to the same address (the console log records the navigation),
and the Website Settings page opens on its first tab. Live-probed
2026-09-16 on the three apps: "Saving" for a beat, then the reload landing
on Appearance › Theme with no "Saved" within 6 s; the Setup › Information
and Setup › Lists forms, the control, showing "Saving" then "Saved" in
place. Re-read 2026-12-09 (the drift sweep's test authors, OMP and OPS): on 3 of 10 saves on OMP and in 1 of 3 probes on OPS "Saved" showed about 270 ms after "Saving" and before the reload; the form starts its 250 ms "Saved" timer and the reload from the same successful answer, so the word shows whenever the next page takes longer than that. The reloaded page never shows it.

<a id="fn-f-a7"></a>
**f-a7 — A7.** `PkpCommentsMessageActions` renders `PkpDropdownMenu` with
an icon-only trigger (`MoreOptions`) and sets no trigger label.
Live-probed 2026-09-16: the only button in a comment's article element
has no accessible name (a `button` holding an `img`); the Comments page's
row menu reads "More Actions".

<a id="fn-f-a8"></a>
**f-a8 — A8.** `reportView()` writes `reportId` and `commentId` into the
query string; closing the report panel clears both keys. Live-probed
2026-09-16 on the three apps: "Close" on the report panel left the
address at "…/userComments#reported" with the comment panel still open;
deleting the report from the panel left "…/userComments" the same way.

<a id="fn-f-a9"></a>
**f-a9 — A9.** The dialog is raised by the side menu's submissions-count
request (`_submissions/viewsCount`) answering 401 for an account with no
dashboard access; the Comments page's own requests succeed. Live-probed
2026-09-16 (footnote m's Reader-only state): the journal's page with its
rows under the dialog, Settings › Website the same; the press and the
server answering the access-denied page. Live-probed 2026-09-28 on scratch
contexts of the three apps, two runs each, `admin` left with Reader
alone (manager role ended on its own edit page, fresh sign-in) (Rule
17b, A9): on the journal the dialog showed 1–2 s after each load of the
Comments page, Settings › Journal, Website and Users & Roles,
Announcements, Statistics › Articles, Tools and the dashboard ("Search
Results (0)"), and not on the journal's home page; on each the only
refused request was `GET _submissions/viewsCount` (401), the dashboard
adding `_submissions/assigned` (401), while the Comments page's `GET
comments` answered 200. On the press and the server the Comments page and
the settings pages answered the access-denied page, and the dashboard,
Statistics › Monographs / Preprints and Tools showed the same dialog from
the same 401. After "OK" on the journal's Comments page the dialog stayed
away until the next load; "Hidden/Needs Approval" listed the pending
comment (`GET comments?isApproved=false` 200), the row's "…" offered
"View Comment" and "Delete Comment", the panel "Approve Comment", "Delete
Comment" and a grayed "Hide Comment", and "Approve Comment" (`POST
comments/{id}/setApproval` 200) showed "The comment has been updated
successfully." and closed the panel; the API's moderator routes admit a
Site Administrator (footnote m). Control: `admin` still holding the
manager role got no dialog and no 401 on the Comments page and Settings ›
Journal and Website. Every load of Settings › Website, the control's
included, answered the Plugin Gallery's server error, which is
*[Plugins management](U62-plugins-management.md#a1)*'s A1 and not this
entry's. The dashboard's side of the same dialog, and the question, are
*[Submissions dashboard (editorial)](U23-submissions-dashboard.md#a9)*'s
A9.

<a id="fn-f-a13"></a>
**f-a13 — A13.** `ManagementHandler::userComments()` assigns no
`pageTitle`, while `announcements()`, which also moved out of settings
under the same address prefix, assigns `manager.setup.announcements`, and
`context()`, `website()`, `workflow()`, `distribution()`, `access()`,
`institutions()` and `manageEmails()` assign their own; `layouts/backend.tpl`
prints `{title|strip_tags value=$pageTitle}`, which with no title leaves
the context's name alone (read at ojs lib/pkp `26ae6431b5`, omp and ops
lib/pkp `17a1f01fed`). Live-probed 2026-09-28 on scratch contexts of the
three apps, two runs each (Rule 10, A13): the tab read "{context name}"
alone when the page was opened from Content › Comments and by its
address, on each of the four tabs, with a comment panel open
(`?commentId=N`) and after a reload on "#reported", for the Journal
Manager and for the Editor (OJS, OMP; a preprint server has no second
manager-level role), with the setting on and, by address, off ("No
Items"). The controls read "Journal Settings" / "Setup" (OMP) / "Server
Settings" (OPS), "Website Settings", "Workflow Settings", "Distribution
Settings", "Users & Roles", "Announcements", "Institutions" and "Manage
Emails", each followed by " | {context name}"; the dashboard "Submissions
| {context name}"; the frontend's About page "About the Journal" /
"About the Press" / "About the Server" | {context name}. Every load of
Settings › Website answered the Plugin Gallery's server error,
*[Plugins management](U62-plugins-management.md#a1)*'s A1, which is not
this entry's.
Issue report: [pkp-e2e#903](https://github.com/pkp/e2e/issues/903) ([docs/issues/U14-A13-comments-page-tab-no-page-name.md](../issues/U14-A13-comments-page-tab-no-page-name.md)).

<a id="fn-f-a14"></a>
**f-a14 — A14.** `performCommentReport()` in ui-library
`src/frontend/components/PkpComments/usePkpCommentsStore.js` calls
`closeTopDialog()` after the report request whatever its outcome, and the
dialog's "Submit" callback then calls `close()`. Since ui-library#992
(`f4f61bfd`, merge `280f98c5`, pkp/dev-team#316, 2026-09-29) the frontend
`usePkpFetch` opens `openDialogNetworkError` for a failed POST, on top of
the report window, so `closeTopDialog()` closes that error window and
`close()` the report window. Before it, the fetch threw on the missing
`openModalNetworkError`, so the window stayed open and nothing was said
either: the silence predates the change, which the team files as its own
issue (thread, 2026-09-29). Live-probed 2026-09-29 at the PR heads (ojs
`95ffb63be4`, lib/ui-library `f4f61bfd`, the merged trees) with the kept
`checks/sync/ui-library-992/comment-errors.js`, the requests answered with
a 500 in the browser (`.reports/sync/ce992/`): `r1` no window left,
`w1` one "Error Probe refused this request." window with the comment text
kept, `d1` one "Error An unexpected error has occurred. Please reload the
page and try again." window (the delete path calls
`openDialogNetworkError()` without the error, so the server's message is
not shown). Report: `docs/reports/2026-09-29-ui-library-992.md` (deleted
2026-10-29: its silent close fixed by pkp/ui-library#1024, the lost
reason carried by pkp-e2e#1073; git keeps it).
pkp/ui-library#1024 (head `26de0d0c`, on `9cfb8987`, with pkp/pkp-lib#13550
`9be1c9efb0`) removes the `closeTopDialog()` call from
`performCommentReport()`, so the error window stays; the "Submit"
callback's `close()`, bound to the report window, still closes it.
Probe at those heads, before their merge, 2026-10-21 on OJS's default
dataset (`checks/sync/pkp-lib-13550/extras.js`): a report on a comment
the server no longer finds answered `404`, and the page held one dialog,
"Error" / "The requested resource was not found." / "OK", and no "Report
Comment" window; at the base (ui-library `9cfb8987`, pkp-lib
`d43737309c`) the same report left no dialog at all. Round 3 (ui-library
head `f810cbba`, the same patch on `e47a4887`, with pkp-lib
`035769b365`), probe before their merge, 2026-10-22, the same walk: one
"Error" / "The requested resource was not found." / "OK" dialog and no
"Report Comment" window; at the bases (`e47a4887`, `1f415a07ca`) no
dialog. Keeping the typed reason is left to a separate change (the
ruling under the entry).
Issue report: [pkp-e2e#1073](https://github.com/pkp/e2e/issues/1073) ([docs/issues/U14-A14-refused-comment-report-loses-reason.md](../issues/U14-A14-refused-comment-report-loses-reason.md)).

<a id="fn-f-a15"></a>
**f-a15 — A15.** pkp/pkp-lib#13422 ("For consistency the orcid is now
rendered just as icon behind the author name (same as in open peer
review) And affiliation is on second line"; ui-library `64d67363`, on OJS
`main` since 2026-10-01) renders `PkpOrcidDisplay` with `variant="icon"`
under a comment. Live-probed 2026-10-01 on a journal at ojs `68615b5a32`,
twice: the four ORCID links under the six comments (two verified, two
unverified writers) all had the accessible name "ORCID iD", no text and
no `title`; the icons were `#icon-Orcid` for the verified and
`#icon-OrcidUnauthenticated` for the unverified; hovering either showed
no tooltip. The comment panel's link still reads "{iD} (unauthenticated)"
(footnote j).

<a id="fn-f-a24"></a>
**f-a24 — A24.** `UserCommentComponent::__construct()` (built only by
`ojs/pages/article/ArticleHandler::view()`, and only while
`enablePublicComments` is on) counts the comments with
`UserComment::withPublicationIds(...)->where(is_approved OR user_id = me)->select(['publication_id', 'is_approved'])->get()`;
`UserComment` uses settings, so `get()` runs through
`SettingsBuilder::getModels()` → `getModelWithSettings()`, which reads
the primary key `user_comment_id` from every row (the `array_map` that
collects the ids and the `$rowIndexesById` loop), a column the narrowed
select left out: each of the two reads warns once per row. The narrowed
select came with
pkp/pkp-lib#12420 (2026-03-12). The log lines name
`lib/pkp/classes/core/SettingsBuilder.php` lines 341 and 348 (lib/pkp
`ad75b174f0`), on the request `GET …/article/view/{id}`. Live-probed
2026-11-13 on OJS `main` `3c99722dc8` (lib/pkp `ad75b174f0`) on a freshly
reset dataset, twice, reading the server's error log per step; the
article's page answered 200 and its HTML carried no warning text, with
"All Comments (2)" or "All Comments (1)" as expected. Warnings per load: signed out
with comments off, 0; zzedd with no comment written, 0; ccorino while
only zzedd's pending comment existed, 0; zzedd with his pending comment
and ccorino's approved one, 4; signed out and rvaca (Journal Manager)
with the one approved comment, 2 each; signed out with two approved, 4;
zzedd with comments switched off and two comments kept, 0. The hidden
end is read from the code (`user_id = me` takes every comment of the
viewer's). The Comments page, every comment-panel and report-panel open,
the panel's address opened directly, writing a comment, filing a report
and deleting one logged nothing. OMP and OPS build no comment block.
PKP's `config.TEMPLATE.inc.php` ships `[debug] display_errors = Off`.
Issue report: [pkp-e2e#1099](https://github.com/pkp/e2e/issues/1099) ([docs/issues/U14-A24-landing-page-logs-warnings-per-comment.md](../issues/U14-A24-landing-page-logs-warnings-per-comment.md)).

<a id="fn-f-a25"></a>
**f-a25 — A25.** `UserComment::getSettings()` names `approvedAt` and
`approvedByUserId`, but `UserComment::casts()` lists neither;
`UserCommentController::setApproval()` sets both and calls `save()`, and
`SettingsBuilder::update()` raises `E_USER_WARNING` "The setting {name}
doesn't have a defined type, using string instead" for each setting
with no cast (the log names `SettingsBuilder.php` line 104 at lib/pkp
`ad75b174f0`), on the request `PUT …/api/v1/comments/{id}/setApproval`.
Live-probed 2026-11-13 on a freshly reset dataset, twice per app, reading
the server's error log per step: on OJS `main` `3c99722dc8`, "Approve
Comment" on ccorino's and on zzedd's comment and "Hide Comment" on
zzedd's, two warnings each, the request answering 200 and the notice
"The comment has been updated successfully." showing; on OMP and OPS
`main`, "Approve Comment" and "Hide Comment" on a comment the tooling
wrote (those apps have no comment box), two each.
Issue report: [pkp-e2e#1100](https://github.com/pkp/e2e/issues/1100) ([docs/issues/U14-A25-approve-hide-comment-logs-warnings.md](../issues/U14-A25-approve-hide-comment-logs-warnings.md)).

<a id="fn-f-a26"></a>
**f-a26 — A26.** `templates/frontend/objects/article_details.tpl` prints
`<pkp-comments v-bind='{$userCommentsInitConfig|json_encode}'>` inside
`<section id="public-comments" data-vue-root>`; PHP's `json_encode()`
leaves `'` as it is, and `UserCommentComponent` lists every published
version's `versionString` under `publications`, so "Author's Original
1.0" ends the single-quoted attribute and Vue's in-browser compile fails.
`VueRegistry.initVueFromAttributes()` mounts the page's `[data-vue-root]`
elements in one `forEach`, so the throw on the comments section's root
also leaves the sidebar's root, the template's `<pkp-scroll-to-comments>`
section, unmounted. The stage's name took its apostrophe with
pkp/pkp-lib#13478 (2026-10-08, "Author Original" renamed "Author's
Original"). Fix as f-a65 of *The Eidos theme*: the Smarty modifier
`json_encode_html_attribute`. Live-probed 2026-12-18 on OJS `main`
`4c408499cf` (lib/pkp `1053851c56`, ui-library `e54cd430`), scratch
journals under the Default Theme with public comments on, three runs:
articles published on screen as "Author's Original" alone, as "Author's
Original 1.0" then "Version of Record 1.0", and a seeded "Version of
Record 1.0" with two approved comments then "Author's Original 1.0",
each read signed out, as a Reader and as the Journal Manager, and the
earlier version's address signed out: every load one uncaught page error
"Invalid or unexpected token", no server error, the section under the
abstract empty, the sidebar block "Comments" alone; the Version of Record
articles beside them showed both blocks. The control on OPS, a preprint
published as "Author's Original 1.0" with comments on, carries no
comments element and no page error.
Issue report: [pkp-e2e#1255](https://github.com/pkp/e2e/issues/1255) ([docs/issues/U76-A65-author-original-article-comments-never-show.md](../issues/U76-A65-author-original-article-comments-never-show.md)).

<a id="fn-f-a27"></a>
**f-a27 — A27.** `UserCommentComponent::getConfig()` passes
`publications` (`getPublishedPublications()` reversed) and
`latestPublicationId` (`getCurrentPublication()`); the current version
is set by `PKP\submission\Repository::getCurrentPublicationIdByPublications()`,
the last published one with the versions ordered by stage (AO, PMUR,
VoR), then major, then minor number.
Live-probed 2026-12-18, twice: on an article with a seeded "Version of
Record 1.0" and an "Author's Original 1.0" version published after it on
screen, the comments element as the server sent it listed "Version of
Record 1.0" then "Author's Original 1.0", `latestPublicationId` the
Version of Record's, its `url` the article's own address and the
Author's Original's `…/article/view/{id}/version/{publicationId}`;
the article's "Versions" line read "{date} (Version of Record 1.0)
{date} (Author's Original 1.0)", and the workflow's version list ranked
them the same. The screen showed nothing (A26). A
"Published Manuscript Under Review" version, which would show the same
ranking with a page that loads, could not be published: the publish is
refused without an associated review round ("A PMUR version cannot be
published without an associated review round…"), and the round is
greyed for a version created after it.

<a id="fn-f-omp1"></a>
**f-omp1 — OMP1.** Footnote m: `omp/pages/management/SettingsHandler::__construct()`
assigns `ROLE_ID_SITE_ADMIN` the `access` op only, against OJS's
`['access', 'settings']`; `omp/classes/template/TemplateManager.php`
builds the Content group for `ROLE_ID_SITE_ADMIN`. Live-probed 2026-09-16
with `admin` holding a Series Editor role and no manager role (footnote
m): "Content › Comments" offered, the entry and the address answering the
access-denied page, the journal opening the page for the same account.
The question and the lean are the author's; no screen settles them.

<a id="fn-f-ops1"></a>
**f-ops1 — OPS1.** Footnote m: `ops/pages/management/SettingsHandler::__construct()`
assigns `ROLE_ID_SITE_ADMIN` the `access` op only;
`ops/classes/template/TemplateManager.php` builds the Content group, with
"Comments" as its only entry, for `ROLE_ID_SITE_ADMIN`. Live-probed
2026-09-16 with `admin` holding a Moderator role and no manager role
(footnote m): the "Content" group with "Comments" alone offered, the
entry and the address answering the access-denied page, the journal
opening the page for the same account. The question and the lean are the
author's; no screen settles them.

<a id="fn-pr13242"></a>
**pr13242** — Driven at the PR heads of pkp/pkp-lib#13242 (pkp-lib
`f391a0c79f`, ui-library `6ab62bbb8b`, ojs `b1fb93402a`), before their
merge, 2026-11-24: the Default theme's comments read "Sign in to leave a
comment", "Show 1 more comments", "Your comment will be visible to
everyone once a moderator approves it.", the report line "Please tell us
why you think this comment from **Daniel Barnes, University of
Melbourne** is inappropriate. Our moderators will review your message."
and the delete question "Are you sure you want to delete your comment?"
(`lib/pkp/locale/en/UserComment.po`). The team accepted the wording in
the PR review's thread the same day (the confirmation without the comment
deliberately). The footnotes above quote the earlier texts as they were
when probed. Re-read on `main` after the merge (pkp-lib `7c9ea6c85a`),
live-probed 2026-12-09 at pkp-lib `ec9b4fe8c2` on a journal, twice
(Actors rows 1 and 2, Rules 4b, 5, 6c and 8, Settings bullet 2,
scenarios 2, 7, 9 and 11, A1): signed out, both blocks offered the button
"Sign in to leave a comment"; a comment just written, and a hidden one,
read "Your comment will be visible to everyone once a moderator approves
it." to their writer; with 26 approved comments the part, headed "Version
of Record 1.0 (26)", listed 25 and then "Show 1 more comments", whose
press appended the 26th as the last and removed the button (27: "Show 2
more comments"; at 5 per page: "Show 22 more comments"); the "Report
Comment" line read "Please tell us why you think this comment from
**Rosa Writer** is inappropriate. Our moderators will review your
message." for a writer with no affiliation.

## Reference — entry points & surfaces

| Entry | Path | Atom |
|-------|------|------|
| "Comments" settings tab ("Enable Public Comments" + Save) | Settings › Website › Content › Comments (`management/settings/website#content`) | AFFM-052 |
| Comments page (moderation) | editorial side menu Content › Comments; `management/settings/userComments` | VUE-010 (mounted by the settings dispatcher's `userComments` op, ROUTE-017, owned by *Journal identity & about pages*) |
| Status tabs "All" / "Approved" / "Hidden/Needs Approval" / "Reported" | Comments page | AFFM-141 |
| Comment row "…" › "View Comment" | Comments page table | AFFM-142 · VUE-082 |
| Comment row "…" › "Delete Comment" (confirm dialog) | Comments page table | AFFM-143 |
| Comment panel "Approve Comment" / "Hide Comment" / "Delete Comment" | comment panel | AFFM-144 · VUE-082 |
| Reports table row "…" › "View Report" | comment panel › Reports | AFFM-145 · VUE-083 |
| Reports table row "…" › "Delete Report" (confirm dialog) | comment panel › Reports; report panel | AFFM-146 · VUE-083 |
| Comments and reports paging | Comments page; comment panel › Reports | AFFM-147 |
| Landing-page blocks: "Comments on this publication" (comment box, "Submit", "Sign in to leave a comment", "Show {n} more comments", the "…" menu, the "Report Comment" and "Delete Comment" dialogs) and the sidebar "Comments" ("All Comments (N)", "Sign in to leave a comment") | a published article's landing page (`article/view/{id}`), OJS only | AFFR-058 |
| Comments API | `api/v1/comments` (`public` list; POST; DELETE `{id}`; POST `{id}/reports`; moderator: list, GET `{id}`, PUT `{id}/setApproval`, reports list/get/delete one; DELETE `{id}/reports`, all of a comment's reports at once, sent by no screen, A19) | API-012 |
| Task "A comment has been submitted and is pending review by a moderator." | the Tasks panel | NOTIF-052 |
| Task "A report was submitted for a comment and requires review by a moderator." | the Tasks panel | NOTIF-053 |

## Reference — code anchors

- `lib/pkp/api/v1/comments/UserCommentController.php` — the routes, the
  public list, submit, delete, approval, reports, `notifyModerators()`;
  `formRequests/AddComment.php`, `formRequests/AddReport.php` — the
  validation; `resources/UserCommentResource.php`,
  `resources/UserCommentReportResource.php` — what the screens receive.
- `lib/pkp/classes/userComment/UserComment.php`, `Repository.php`
  (`isModerator()`, `getPaginatedData()`, `getPerPage()`),
  `relationships/UserCommentReport.php`;
  `lib/pkp/classes/migration/install/UserCommentsMigration.php` — the
  tables and cascades.
- `lib/pkp/classes/components/forms/context/ContentCommentsForm.php` +
  `lib/pkp/schemas/context.json` (`enablePublicComments`, `itemsPerPage`)
  + `lib/pkp/templates/management/website.tpl` — the setting.
- `lib/pkp/pages/management/ManagementHandler.php` (`authorize()`,
  `settings()`, `website()`, `userComments()`) +
  `lib/pkp/templates/management/userComments.tpl`; the app
  `pages/management/SettingsHandler.php` constructors — the role gates.
- `lib/ui-library/src/pages/userComments/*` (`UserCommentsPage.vue`,
  `userCommentStore.js`, `useUserCommentsConfig.js`, the tables, cells and
  the two modals) — the moderation page.
- `lib/pkp/classes/components/UserCommentComponent.php` +
  `ojs/pages/article/ArticleHandler.php` (`view()`) +
  `ojs/templates/frontend/objects/article_details.tpl` — the OJS mount;
  `lib/ui-library/src/frontend/components/PkpComments/*`
  (`PkpComments.vue`, `usePkpCommentsStore.js`, the new-comment, actions,
  report-dialog, show-more, log-in and scroll-to components) — the reader
  block.
- `classes/template/TemplateManager.php` in each app
  (`setupBackendPage()`, the Content menu group) — the side-menu entry.
- `lib/pkp/classes/notification/PKPNotificationManager.php`
  (`getNotificationUrl()`, `getNotificationMessage()`),
  `lib/pkp/controllers/grid/notifications/NotificationsGridCellProvider.php`
  (`_getTitle()`) — the tasks.
- `lib/pkp/locale/en/UserComment.po`, `manager.po`
  (`manager.userComment.*`), `api.po` (`api.userComments.*`) — the
  strings.
