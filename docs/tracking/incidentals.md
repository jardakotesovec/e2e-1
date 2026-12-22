# Incidentals

What a session saw in passing on another feature's screens; the spec
author reads their feature's rows at RUNBOOK step 3 and the row is deleted
when the spec absorbs it.

| Feature | Screen | Seen | Date | Evidence |
|---|---|---|---|---|
| U60 | The forced "Change Password" page after sign-in, and the Site Administrator's "Add User" and "Edit User" | With "Compromised Password Check" ticked (Site Settings), Registration, Profile › "Password", "Reset Password" and the role invitation refuse a password on the list; by the code these two forms check only the minimum length, though pkp-lib#12162 asks for the check "whenever a password is created or modified". A 🐞 candidate for U60 or U01, `main` only (and `ore`) | 2026-12-22 | Code read, nothing driven: lib/pkp `LoginChangePasswordForm::__construct()` and `UserDetailsForm` never add `FormValidatorPassword`, which `ChangePasswordForm`, `ResetPasswordForm` and `RegistrationForm` do (`55d402a8e7`). To drive it: put a made-up password in `lib/pkp/registry/blacklistedPasswords.txt`, tick the box, and type it on each form |
| U20 | Settings Wizard › "Journal Settings" › "Search Indexing" (Site Administrator) | the Fields text says the tab shows the same form as Settings › Distribution › "Search Indexing"; on a journal whose "Forms" languages lack the site's primary language the wizard's tab shows no field (U59 A14, pkp-e2e#1244); a ⚠ or a link to that entry is owed | 2026-12-22 | `docs/issues/pkp-lib-12537-wizard-forms-site-primary-language.md` (the report's walk; not driven again) |
| U45 | Settings › Distribution › "DOIs" › "Registration", OJS 3.5 | With Crossref saved as the "Registration Agency", choosing "DataCite" left the Crossref boxes on the form beside DataCite's, and "Save" sent them too, with an empty "Username". Expected: only the chosen agency's boxes. Not seen on `main`, not traced | 2026-12-22 | Seen once in Chromium during the walk for pkp-lib#8628. To drive it: save Crossref with a depositor and an account, choose "DataCite", look at the boxes, press "Save" and read the request |
