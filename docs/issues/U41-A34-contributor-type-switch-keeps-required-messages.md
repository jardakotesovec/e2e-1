# Changing Contributor Type after a refused save keeps "This field is required." on optional fields

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS, OMP, OPS
  - ore: OJS (code; the same form)
  - 3.5: none (no Contributor Type)
  - 3.4: none (code; no Contributor Type)
  - 3.3: none (code; no Contributor Type)
- **Introduced** `pkp/ui-library#696` with `pkp/pkp-lib#11765` for `pkp/pkp-lib#11378` · [b628fd2b78](https://github.com/pkp/ui-library/commit/b628fd2b78276df37f218530419a5704e684f78d) · 2025-11-11 · jyhein (jyhein)
- **Upstream** none found (2026-12-22)
- **Tracked in** spec U41 [A34](https://github.com/pkp/e2e/blob/main/docs/specs/U41-contributors-and-affiliations.md#a34)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

In "Add Contributor" or a contributor's "Edit", a "Person" saved with
the email and the country empty is refused, with "This field is
required." under both. If the user then changes the Contributor Type to
"Anonymous", which needs neither, both messages stay and "Save" stays
greyed out. With "Organization or group", which needs a country but no
email, the message under the email stays.

The form is telling the user to enter an email or a country that it does
not need. Filling each flagged field and emptying it again clears the
message, but nothing on the screen says so.

It happens only when the type is changed after a refused save.

## Impact

- **Lost**: no saved data. The user loses time, or enters an email or a
  country they did not mean to give.
- **Who**: editors, managers and authors who add or edit an organization
  or an anonymous contributor and change the type only after "Save" was
  refused. "Person" is preselected, so the type is easy to miss at first.
- **Way round**: type a letter in "Email address" and delete it; in
  "Country", pick any country and then the blank entry at the top of the
  list. "Save" then works, with both fields empty. Or close the window
  and start over with the type chosen first.

Low: the greyed-out "Save" and the messages are in plain sight, and the
contributor can be saved from the same window with the fields left empty.
It would be medium if the messages could be cleared only by saving a real
email and country.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main` (`publicknowledge`).
- The submission: OJS submission 7, "Developing efficacy beliefs in the
  classroom"; OMP submission 1, "The ABCs of Human Survival: A Paradigm
  for Global Citizenship"; OPS submission 1, "The influence of lactation
  on the quantity and quality of cashmere production".

Organization or group:

1. Sign in as `dbarnes` and open the submission's workflow.
2. In the side menu, open "Publication" › "Contributors" ("Preprint" ›
   "Contributors" on OPS).
3. Press "Add Contributor". Leave Contributor Type at "Person", type
   `Delta Research Group u41h` in "Given Name" and tick "Author" under
   "Contributor Roles". Leave "Email address" and "Country" empty.
4. Press "Save". It is refused, with "This field is required." under
   "Email address" and "Country".
5. Under "Contributor Type", choose "Organization or group". Type
   `Delta Research Group u41h` in "Organization Name" and choose
   "Canada" in "Country".
6. Look at "Email address" and at "Save".
7. Type `x` in "Email address", delete it, and press "Save".

Anonymous:

8. Press "Add Contributor", type `Sam u41h` in "Given Name", tick
   "Author" and press "Save". It is refused as in step 4.
9. Choose "Anonymous", and look at "Email address", "Country" and
   "Save".
10. Type `x` in "Email address" and delete it. In "Country", pick
    "Canada" and then the blank entry. Press "Save".

**Expected**: at step 6 "Email address", which has lost its "*", shows no
message, and "Save" can be pressed. At step 9 the same holds for "Email
address" and "Country". Steps 7 and 10 then need only "Save".

**Observed**: at step 6 "Email address" has no "*" but still reads "This
field is required.". The foot of the form reads "Please correct one
error." and "Save" is greyed out. At step 7 the message goes with the
first letter typed, and the organization is saved without an email.

At step 9 neither field has a "*", both still read "This field is
required.", the foot reads "Please correct 2 errors." and "Save" is
greyed out. At step 10 each message goes when its field is changed, and
the contributor is saved with neither an email nor a country.

Control: in a new "Add Contributor", choosing "Anonymous" first, ticking
"Author" and pressing "Save" saves at once.

## Cause

The form re-checks what is required only when it is submitted, and a
leftover message prevents it from being submitted.

`ContributorForm` makes the requirement depend on the type: "Email
address" has `'isRequired' => $showWhenPerson` and "Country"
`'isRequired' => $showWhenPersOrg`
([lines 111-119](https://github.com/pkp/pkp-lib/blob/5e06408cbfdd1aa10bf20680866114421f521463/classes/components/forms/publication/ContributorForm.php#L111-L119)).
`requireWhen()` in ui-library's `formHelpers.js` evaluates that
condition. The "*" is redrawn from it as soon as the type changes, and
`validateRequired()` in `Form.vue` reads it when "Save" is pressed.

The messages do not follow it. When a field changes, `fieldChanged()`
calls `removeError()` for that field alone
([Form.vue, lines 515-528 and 626-644](https://github.com/pkp/ui-library/blob/2d8999b9320ce2b47c99dafbabd6945ee8e2a5b6/src/components/Form/Form.vue#L515-L528)).
Changing `contributorType` therefore leaves the errors of `email` and
`country` in the form's `errors`. `FormPage.vue` disables "Save" while
`errors` holds any key
([line 64](https://github.com/pkp/ui-library/blob/2d8999b9320ce2b47c99dafbabd6945ee8e2a5b6/src/components/Form/FormPage.vue#L64)),
so `validateRequired()` cannot run again.

`removeError()` was written when `isRequired` was always true or false.
b628fd2b78 let it be a condition on another field and updated the check
on "Save", but not the clearing of errors. "Email address" became
optional for an organization later, in `pkp/pkp-lib#11972`.

A field that the new type hides ("Given Name") does lose its message:
`FieldBase.vue` clears it when the field is taken off the page
(`beforeUnmount()`).

Reach:

- "Add Contributor" and "Edit" use this form, in the workflow and on the
  submission wizard's "Contributors" step (walked,
  except "Edit" on the wizard).
- No other field that stays on screen has a requirement that changes with
  another field (code). In ui-library's own forms, the due date and the
  assignee of a task (`useDiscussionManagerForm.js`) and the due date of a
  task template (`useTaskTemplateManagerForm.js`) are required only while
  the task box is ticked. They leave the page when it is unticked, so
  they lose their message.
- A plugin that adds a condition to a field that stays visible gets the
  same fault (code).

## Proposed fix

When a field changes, also drop the errors of the fields whose
requirement depends on it, if they are now optional and empty. This goes
in `removeError()` in `Form.vue`, which then removes all of them in one
update.

Calling `removeError()` once per field would not work:
`this.errors` is a prop that keeps its old value until the next render,
so each call would put back the errors the earlier ones removed.

This is an extract; the new helper and its import are in the full diff
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/fix.diff)):

```diff
 		removeError: function (name, localeKey) {
-			if (!this.errors[name]) {
+			const noLongerRequired = this.fields.filter(
+				(field) =>
+					this.errors[field.name] &&
+					Array.isArray(field.isRequired) &&
+					field.isRequired[0] === name &&
+					!requireWhen(field.isRequired, this.fields) &&
+					isValueMissing(field, this.primaryLocale),
+			);
+			if (!this.errors[name] && !noLongerRequired.length) {
 				return;
 			}
 			...
 			let newErrors = {...this.errors};
+			noLongerRequired.forEach((field) => delete newErrors[field.name]);
 			if (!localeKey || typeof newErrors[name] === 'string') {
 				delete newErrors[name];
-			} else {
+			} else if (newErrors[name]) {
```

`isValueMissing()` is the "is it empty?" check that `validateRequired()`
does inline today, rewritten shorter with the same answers in
`formHelpers.js`, so that both use it. Only an empty field loses its
message: an address the server refused as malformed keeps its own
message, because the server would refuse it again.

The fix covers a requirement written as an array, as in
`['contributorType', ['PERSON']]`. It does not cover one that a form's
own JavaScript computes, as the two task forms above do; those need
nothing today.

Tried on the three apps on `main`. With the fix, the messages in the
Steps are gone as soon as the type is chosen, "Save" is enabled, and
both contributors save at once.

The messages that are still right remain. "Country" keeps its message
for an organization, "Contributor Roles" keeps its message for every
type, and "This is not a valid email address." stays under a malformed
address. After choosing "Person" again, a save without an email and a
country is still refused. Settings › Journal › "Contact" ("Press", "Server"), whose
requirements depend on no other field, behaves the same with and without
the fix.

**Alternatives**:

- Drop the errors of every field that is no longer required, empty or
  not. This is shorter, but the message under a malformed address goes
  while the address is still wrong.
- Keep "Save" enabled while the form shows errors and check again on each
  press. This changes every form in the back office.
- Clear the errors in the contributor form alone. A plugin's conditional
  field in another form would keep the fault.

**What goes with it**:

- Tests: with the fix, a vitest unit test of `isValueMissing()` in
  ui-library, which has none for `Form.vue`; in `pkp/e2e`, a scenario that
  saves a "Person" without email and country, switches to "Anonymous" and
  saves.
- `ore`: `fix.diff` applies there as written.

Small: two files in ui-library, following a check the form already does,
with no stored data to repair and no change to the REST API.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/walk.js)
  (helpers in
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/lib.js)),
  run on an install freshly loaded with the default dataset:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/walk.js [steps|nb|edit|look]`.
  `steps` takes the Steps, then the control. `nb` checks the messages that
  must remain with the fix in. `edit` makes the same type change in "Edit".
  `look` records the "Add Contributor" form's required fields.
- Walked 2026-12-22 on `main`, OJS, OMP and OPS, on PostgreSQL, with
  pkp/datasets 68c0a808 (2026-12-21): the same result on each. No
  response of 500 or more and no page script error.
- "Edit" was walked the same day on OMP `main` alone: Arthur Clark's email
  and country emptied, "Save" refused, "Anonymous" chosen. Both messages
  stayed and "Save" was greyed out; the way round then saved it.
- 3.5: `look` on the three apps shows no "Contributor Type"; "Given
  Name", "Email address" and "Country" are always required. The Steps
  cannot be taken there.
- The wizard's "Contributors" step was walked on the three apps on
  2026-12-08 with
  [i08a.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/U41/I08A/i08a.js)
  (part `switch`), with the same result.
- Fix trial:
  `node bin/try-fix.js apply shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/fix.diff ojs omp ops`,
  `steps` and `nb`, then the revert and `nb` again.
- Code read:
  - `main`: OJS dee1cf2291 (lib/pkp 5e06408cbf, lib/ui-library
    2d8999b932), OMP 23029face0 and OPS 17927c3c95 (lib/pkp 9c2fa5dd11,
    lib/ui-library f8f56a674f). `Form.vue` and `formHelpers.js` are the
    same in the three. Every `isRequired` in the PHP of the apps, their
    plugins and pkp-lib, and in ui-library's JavaScript, was searched for
    a requirement that changes with another field.
  - `ore`: OJS 0a5beda7d3 (lib/pkp f09af4d2f5, lib/ui-library fb3d9fdf).
    `Form.vue` and `formHelpers.js` are identical to `main`'s and
    `ContributorForm` has the same conditions. `fix.diff` passes
    `patch --dry-run` there. Not walked.
  - 3.5: OJS 779e32b9e9 (lib/ui-library 0f33b2fc), OMP e2fe5daaea and OPS
    64e0b29a16 (lib/ui-library 71c96fb7), lib/pkp 9d0bd86381. No
    `contributorType` and no `requireWhen`.
  - 3.4 and 3.3 (code): lib/pkp c0bff44f51 and 1b0700cb7f, lib/ui-library
    a82664be and 7f29ba6b. No contributor type in the classes or schemas,
    and `isRequired` is a plain true or false.
- Introduced: `git log -S requireWhen` in ui-library gives b628fd2b78,
  merged with `pkp/ui-library#696` on 2025-11-20. The conditions came
  with it in pkp-lib
  [52d3a0f8e7](https://github.com/pkp/pkp-lib/commit/52d3a0f8e70659ff8a1507068866a6abdeb8ec90)
  (`pkp/pkp-lib#11765`). `pkp/pkp-lib#11378` lists both pull requests.
- Upstream: pkp/pkp-lib, pkp/ojs, pkp/omp, pkp/ops and pkp/ui-library
  searched for a contributor's required email, contributor type, "This
  field is required", a disabled save, and `requireWhen`,
  `validateRequired` and `removeError`. `pkp/pkp-lib#11972` (email
  optional for organizations; the "*" shown wrongly) and
  `pkp/ui-library#1080` (messages of the affiliations and CRediT roles
  fields) are other faults, both fixed.
- Not driven: "Edit" on OJS and OPS; a plugin's conditional field; a
  screen reader.
