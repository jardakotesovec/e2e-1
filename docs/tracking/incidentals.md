# Incidentals

What a session saw in passing on another feature's screens; the spec
author reads their feature's rows at RUNBOOK step 3 and the row is deleted
when the spec absorbs it.

| Feature | Screen | Seen | Date | Evidence |
|---|---|---|---|---|
| U60 | The forced "Change Password" page after sign-in, and the Site Administrator's "Add User" and "Edit User" | With "Compromised Password Check" ticked (Site Settings), Registration, Profile › "Password", "Reset Password" and the role invitation refuse a password on the list; by the code these two forms check only the minimum length, though pkp-lib#12162 asks for the check "whenever a password is created or modified". A 🐞 candidate for U60 or U01, `main` only (and `ore`) | 2026-12-22 | Code read, nothing driven: lib/pkp `LoginChangePasswordForm::__construct()` and `UserDetailsForm` never add `FormValidatorPassword`, which `ChangePasswordForm`, `ResetPasswordForm` and `RegistrationForm` do (`55d402a8e7`). To drive it: put a made-up password in `lib/pkp/registry/blacklistedPasswords.txt`, tick the box, and type it on each form |
