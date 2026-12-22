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

## Summary

In "Add Contributor", a "Person" saved with the email and the country
left empty is refused, with "This field is required." under both. If the
user then changes the Contributor Type to "Anonymous", which needs
neither, both messages stay and "Save" stays greyed out. With
"Organization or group", which needs no email, the message under Email
stays.

The form is telling the user to enter an email or a country that it does
not need. Typing anything into each flagged field and deleting it again
clears the message, but nothing on the screen says so.

It happens only when the type is changed after a refused save. Choosing
the type first avoids it.

## Impact

- **Lost**: nothing stored. The user loses time, or enters an email or a
  country they did not mean to give.
- **Who**: editors, managers and authors who add an organization or an
  anonymous contributor and change the type only after "Save" was
  refused. "Person" is preselected, so the type is easy to miss at first.
- **Way round**: type into each flagged field and empty it again, or
  close the window and start over with the type chosen first.

Low: the refusal is in plain sight, nothing is lost, and the contributor
can be saved from the same window. It would be medium if the messages
could be cleared only by entering a real email and country.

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

**Expected**: at step 6 "Email address", which has lost its "*", shows no
message, and "Save" can be pressed. At step 9 the same holds for "Email
address" and "Country".

**Observed**: at step 6 "Email address" has no "*" but still reads "This
field is required.". The foot of the form reads "Please correct one
error." and "Save" is greyed out. At step 7 the message goes with the
first letter typed, and the organization is saved without an email.

At step 9 neither field has a "*", both still read "This field is
required.", the foot reads "Please correct 2 errors." and "Save" is
greyed out. Typing into "Email address" and emptying it, and picking a
country and then the blank entry, enables "Save", and the contributor is
saved with neither.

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
condition. The "*" follows it at once, and so does `validateRequired()`
in `Form.vue`, which runs on "Save".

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
  submission wizard's "Contributors" step (the "Edit" window read in the
  code; the wizard walked on 2026-12-08).
- No other form in the three apps has a conditional `isRequired` (code).
  A plugin that adds one to a field that stays visible gets the same
  fault.

## Proposed fix

When a field changes, also drop the errors of the fields whose
requirement depends on it, if they are now optional and empty. This goes
in `removeError()` in `Form.vue`, so that both errors go in one update of
the form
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
already does inline, moved to `formHelpers.js` beside `requireWhen()` so
that both use it. Only an empty field loses its message: an address the
server refused as malformed keeps its own message, because the server
would refuse it again.

Tried on the three apps on `main`. With the fix, the messages in the
Steps are gone as soon as the type is chosen, "Save" is enabled, and both contributors
save at once. What must stay did: "Country" keeps its message for an
organization, "Contributor Roles" keeps its message for every type, "This
is not a valid email address." stays under a malformed address, and
choosing "Person" again still refuses a save without an email and a
country. Settings › Journal › "Contact" ("Press", "Server"), whose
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

- Test: an e2e scenario that saves a "Person" without email and country,
  switches to "Anonymous" and saves. ui-library has no unit test of
  `Form.vue`.
- No stored data to repair, and no change to the REST API.
- `ore`: `fix.diff` applies there as written.

Small: one method and one moved check in ui-library's form, plus the
test.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/walk.js)
  (helpers in
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/lib.js)),
  run on an install freshly loaded with the default dataset:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/walk.js [steps|nb|look]`.
  `steps` takes the Steps, then empties both fields after step 9 and
  saves, then the control. `nb` is the fix trial's neighbour check.
  `look` records the "Add Contributor" form's required fields.
- Walked 2026-12-22 on `main`, OJS, OMP and OPS, on PostgreSQL, with
  pkp/datasets 68c0a808 (2026-12-21): the same result on each. No
  response of 500 or more and no page script error. The fault is in the
  browser, so it does not depend on the database.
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
    same in the three. Every `isRequired` in the apps' and pkp-lib's form
    classes was searched for a condition; only `ContributorForm` has one.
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
- Not driven: "Edit" with a type change; a plugin's conditional field; a
  screen reader.
