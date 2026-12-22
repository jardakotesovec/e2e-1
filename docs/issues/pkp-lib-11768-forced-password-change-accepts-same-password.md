# A user required to choose a new password can enter the current one again and is let in

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: OJS, OMP, OPS (code)
- **Introduced** Bugzilla `#7252`, which made the profile's "Password" tab refuse the current password and left the forced "Change Password" page without that check · [c662bb8035](https://github.com/pkp/omp/commit/c662bb803592984c43dc885447dd31eab2d8966a) · 2012-05-22 · Jason Nugent (jnugent)
- **Upstream** pkp/pkp-lib#11768 (open), this report's origin; its pull request pkp/pkp-lib#11775 (open, on `main`) is the fix recommended below
- **Tracked in** [`docs/tracking/pkp-lib-triage.md`](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `pkp/pkp-lib#11768`
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

An account can be flagged so that its owner must choose a new password
at the next sign-in. The "Change Password" page they are stopped at says
"You must choose a new password before you can log in to this site.",
but it accepts the current password typed again as the new one. The user
is signed in, the password stays as it was, and later sign-ins no longer
ask.

Nobody is told that the password did not change. The "Password" tab of
the user's own profile refuses the same entry: "Your new password is the
same as your old password."

## Impact

- **Lost**: the password change that was asked for, so the old password
  stays in force. Others may know it: an administrator who typed it in
  "Add User" or "Edit User", and anyone who reads the welcome email in
  which "Add User" or "Create New Reviewer" sent it.
- **Who**: any user whose account is flagged, if they type their current
  password again. The Site Administrator sets the flag in "Add User" or
  "Edit User" (on 3.4 and 3.3 the journal's managers can too), and OJS
  and OMP set it on every reviewer account made with "Create New
  Reviewer".
- **Way round**: the user can still choose a new password at any time on
  Profile › "Password". The Site Administrator (on 3.4 and 3.3 also a
  manager) can type one for them in "Edit User", but nothing shows that
  it is needed.

Low: the user signs in and works as usual, keeps the old password only
by typing it again, and can change it whenever they like.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`, OJS. On OMP the list is "Hosted
  Presses" and the account `aclark`; on OPS the list is "Hosted
  Servers".

Requiring the change:

1. Sign in as `admin`. Open Administration › "Hosted Journals", press
   the arrow at the start of "Journal of Public Knowledge", then
   "Settings wizard", and open the tab "Users".
2. "Search" for `ccorino`, press the arrow on the user's row, then "Edit
   User". Tick "User must change password on next log in." and press
   "OK". Sign out.

Answering it with the same password:

3. On the journal's Login page, sign in as `ccorino` (password
   `ccorinoccorino`). The "Change Password" page opens.
4. Type `ccorinoccorino` in "Current password", "New password" and
   "Repeat new password", and press "OK".
5. Sign out, and sign in as `ccorino` with `ccorinoccorino` again.

**Expected**: step 4 is refused with "Your new password is the same as
your old password.", and step 5 stops at "Change Password" again.

**Observed**: step 4 signs `ccorino` in and opens the dashboard ("Active
submissions (1)"). Step 5 goes straight to the dashboard, with the old
password and no "Change Password" page.

The profile's form refuses the same entry: signed in as `ccorino`, the
same three values on Profile › "Password" answer "Save" with

```
Errors occurred processing this form
Your new password is the same as your old password.
```

## Cause

`PKP\user\form\LoginChangePasswordForm::__construct()` (lib/pkp
`classes/user/form/LoginChangePasswordForm.php`, lines 40-49 on `main`)
sets the checks of the forced page. They cover the current password, the
new password's length, and that the two new entries match. None compares
the new password with the current one, though the form reads both.

So the same password passes `validate()`. `execute()` then stores it
again and clears the flag with `setMustChangePassword(0)` (line 85),
which is why the next sign-in no longer stops.

The profile's `ChangePasswordForm::__construct()` has the missing check
(lines 62-64, message `user.profile.form.passwordSameAsOld`).

Reach:

- `LoginHandler::savePassword()` is the form's only save, so every
  flagged account is affected however it was flagged: "Add User", "Edit
  User", "Create New Reviewer" or a users XML import (code).
- No app overrides the form or its handler's use of it (code).
- The "Reset Password" page, which the "Forgot your password?" email
  links to, is a second way to the same result:
  `ResetPasswordForm::execute()` clears the flag too (line 114) and
  compares nothing, so a flagged user can set the same password there
  (code). The fix below does not cover it.

## Proposed fix

Give the forced form the check the profile's form has, with the same
message, which is already translated. This is the change of
`pkp/pkp-lib#11775`
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/forced-password-change-accepts-same-password/fix.diff)):

```diff
         $this->addCheck(new \PKP\form\validation\FormValidator($this, 'password', 'required', 'user.profile.form.newPasswordRequired'));
+        $this->addCheck(new \PKP\form\validation\FormValidatorCustom($this, 'password', 'required', 'user.profile.form.passwordSameAsOld', function ($password) use ($form) {
+            return $password != $form->getData('oldPassword');
+        }));
```

Tried on `main` on the three apps, it shows the Expected of steps 4 and
5, and a different password then signs the user in. These behaved the
same with and without the fix:

- two new entries that differ, and a wrong current password, are refused
  with their own messages;
- a new password is accepted, and the next sign-in with it is not
  stopped;
- the profile's form still refuses the password in use.

The fix leaves "Reset Password" as it is. That page has no "Current password"
box, so the copied check cannot work there, and it serves every user who
forgot their password, flagged or not. Covering it takes a check in
`ResetPasswordForm` that compares the typed password with the stored one
(`Validation::checkCredentials()`), and a decision whether it applies to
everyone or to flagged accounts only. That part was not tried.

**Alternatives**:

- Compare in `LoginHandler::savePassword()`: it would work, but the rule
  would sit outside the form, where the other checks and their messages
  are.
- Keep the flag set in `execute()` when the password is unchanged: the
  user would be signed in and stopped again next time, with no reason
  given.

**What goes with it**:

- No data repair: nothing records which users kept their password.
- Backport: the diff applies as it stands to 3.5 and 3.4. On 3.3 the
  same check goes into `LoginChangePasswordForm.inc.php`, written
  `new FormValidatorCustom(…)` without the namespace.
- Guard: an end-to-end check that the forced page refuses the current
  password and that the next sign-in is still stopped.

Small: three lines in one form, following its sibling, and a test.

## Evidence

- Kept walk:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/forced-password-change-accepts-same-password/walk.js)
  with
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/forced-password-change-accepts-same-password/lib.js),
  on an install reset to PKP's default test dataset (pkp/datasets
  68c0a808, 2026-12-21, PostgreSQL):
  `npm run fleet-prep -- --feature <feature> --dataset <n> --reset`, then
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/forced-password-change-accepts-same-password/walk.js`.
  `nb` as an argument walks what the fix must leave alone, on
  `cmontgomerie` (OMP `bbarnetson`). The walk also reads
  `users.must_change_password`: 1 after step 2, 0 after step 4, and
  still 1 after step 4 with the fix in.
- Walked on `main` and 3.5 on OJS, OMP and OPS, the steps as written; no
  server error or page script error on any run.
- Fix trial on `main`, the three apps:
  `node bin/try-fix.js apply shared/playwright/checks/issues/forced-password-change-accepts-same-password/fix.diff ojs omp ops`,
  the walk and the `nb` walk, `revert`, and the `nb` walk again, the
  dataset reloaded before each. On 3.5 and 3.4 the diff was only
  dry-run against the file.
- Tips: `main` OJS a148707ff7, OMP 60341b482, OPS a2828b7816, lib/pkp
  5b605986df. 3.5: OJS b5ffc64600, OMP 380ac8326, OPS c85fa48fe3,
  lib/pkp 9d0bd86381. 3.4: OJS 38dbdf9abd, OMP de71279ab, OPS
  3ca6a8edee, lib/pkp d0aaacaff1. 3.3: OJS 53743f1254, OMP d998c0f26,
  OPS 000e79e230, lib/pkp b31c3ec78f.
- Code reads: `LoginChangePasswordForm` and `ChangePasswordForm` on the
  four versions (`.inc.php` on 3.3): the forced form has the same checks
  on each and never the comparison, the profile's form has it on each.
  The sign-in handler on 3.4 and 3.3 stops a flagged account at the same
  page. The apps' own code, outside lib/pkp, names neither form.
  `ResetPasswordForm::execute()` clears the flag on the four versions.
  `management/accessUsers.tpl` on 3.4 and 3.3 shows managers the users
  grid with "Edit User"; on `main` and 3.5 only the site
  administration's settings wizard does. The passwords in the welcome
  emails: `UserDetailsForm::execute()` with `UserCreated`, and
  `CreateReviewerForm::execute()` (which generates the password) with
  `ReviewerRegister`.
- Introduced: `git log -S passwordSameAsOld` ends in pkp/omp
  c662bb8035, which adds the check to `ChangePasswordForm.inc.php` and
  leaves OMP's own `LoginChangePasswordForm.inc.php` without it. The
  forms reached lib/pkp in
  [3e8c1b52e3](https://github.com/pkp/pkp-lib/commit/3e8c1b52e3396578302ca742cf0423968ede7ec4)
  and
  [692123daa8](https://github.com/pkp/pkp-lib/commit/692123daa85e25651775144dff062ab362023e1f)
  (2012-12-07).
- Upstream, searched 2026-12-22 in pkp/pkp-lib, pkp/ojs, pkp/omp,
  pkp/ops and pkp/ui-library: "change password same as old", "reuse
  current password", "must change password", LoginChangePasswordForm,
  passwordSameAsOld. Only `pkp/pkp-lib#11768` is about this fault.
- Not driven: accounts flagged by "Add User", "Create New Reviewer" or a
  users XML import; the welcome emails; the "Reset Password" page on a
  flagged account; and a new password typed on Profile › "Password" or
  by the Site Administrator in "Edit User" (`ChangePasswordForm` and
  `UserDetailsForm` store it).
