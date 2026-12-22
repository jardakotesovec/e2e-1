# The browser fills a manager's own saved login into the empty Crossref and DataCite account boxes

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS, OPS
  - 3.5: OJS, OPS
  - 3.4: OJS, OPS (code)
  - 3.3: OJS, OPS (code; another cause: the same missing hint, in an older form template)
- **Introduced** not traced; present since at least [800f075fd7](https://github.com/pkp/ojs/commit/800f075fd722d51f86253f3a0df52873965cecde) (2016-06-28)
- **Upstream** pkp/pkp-lib#8628 (open), this report's origin; PR pkp/ui-library#879 (open), not yet in main, which on `main` also stops the browser filling the Crossref and DataCite boxes
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#8628`
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

A manager whose browser (Chromium or Firefox) has saved their login for
the site opens the DOI registration settings and chooses Crossref or
DataCite. Where no agency account has been entered, the browser fills
"Username" and "Password" with the manager's own login for the site, and
pressing "Save" leaves the settings with a wrong agency account. The
manager can type the right one over it.

A journal or preprint server that has no agency account cannot keep the
boxes empty: once emptied and saved, they are filled again at the next
visit. An account already entered is not replaced.

## Impact

- **Lost:** a correct agency account in the settings. With a wrong one
  saved, DOIs cannot be registered with Crossref or DataCite until
  someone types the right one (not tried here). The filled boxes are the
  only sign.
- **Who:** managers and editors of a journal or preprint server with the
  Crossref or DataCite plugin on and no agency account entered, whose
  browser holds a saved login for the site.
- **Way round:** type the agency account over the filled one, or empty
  both boxes before every "Save".

Low: the filled values stand in the boxes before the save, and an account
already entered stays. It would be medium if the browser replaced such an
account. `pkp/pkp-lib#8628` reports that for OJS 3.3, which was not
walked; on `main` and 3.5 it did not happen.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main` or OPS `main`. Its agency
  plugins are off, so step 2 turns one on.
- The install opened at `localhost`, `127.0.0.1` or an `https` address.
- A fresh profile of Chrome, Chromium or Firefox that holds one saved
  login, `dbarnes` / `dbarnesdbarnes` for that address: sign in once and
  accept the browser's offer to save it.

Crossref:

1. Sign in as `dbarnes`.
2. Open Settings › Website, the "Plugins" tab, and tick "Crossref Manager
   Plugin".
3. Open Settings › Distribution, the "DOIs" tab, its "Registration" side
   tab.
4. Under "Registration Agency" choose "Crossref", and look at "Username"
   and "Password".
5. Type any "Depositor name" and "Depositor email", leave the account
   boxes alone, and press "Save".
6. In a browser profile that holds no saved login, sign in as `dbarnes`,
   open the same side tab and look at "Username".
7. Back in the first browser, empty "Username" and "Password" and press
   "Save". Reload the page, open "Registration" again and look at both
   boxes.

DataCite (OJS, on a freshly loaded dataset):

8. Take steps 1 to 4 with "DataCite Manager Plugin" and "DataCite".

**Expected.** The account boxes are empty in steps 4, 6, 7 and 8: nobody
has entered an agency account.

**Observed.** In step 4 "Username" reads "dbarnes" and "Password" holds
the saved password, both in the browser's autofill color. The save in
step 5 succeeds, and in step 6 "Username" reads "dbarnes" in the browser
that has no login to fill in. In step 7 the save succeeds with both boxes
empty, and after the reload the browser has filled both again. In step 8
"Username (symbol)" and "Password" are filled the same way; the two boxes
for DataCite's test account stay empty. Chromium and Firefox behave
alike.

An agency account typed over the filled one is kept: at the next visit
"Username" reads what was typed.

## Cause

A browser's password manager takes a text box followed by a password box
for a sign-in form. When both are empty, it fills in the login saved for
the site. The page can say that a password box is not for that login with
the hint `autocomplete="new-password"`. The agency boxes do not carry it.

The boxes come from `CrossrefSettings::getFields()` (OJS lines 123 and
129, OPS lines 82 and 88) and `DataciteSettings::getFields()` (lines 73
and 77). The ui-library component `FieldText.vue` draws them, and line 46
prints whatever hint the form gave.

- On 3.5 and 3.4 the component cannot print a hint at all.
- On `main`, `pkp/pkp-lib#12337` added the `autocomplete` property to the
  component and set it to `off` on these password boxes. Chromium and
  Firefox ignore `off` on a password box and fill the pair anyway. The
  component's comment also promises `off` as the default for password
  fields, which its code does not do.

Other forms with the same fault, all through `FieldText.vue`:

- The ORCID settings' "Client ID" and "Client Secret" (seen on screen on
  the three apps on `main`, and on OJS on 3.5): the browser fills the
  pair the same way.
- The site-wide ORCID settings and the PayPal settings have the same pair
  of boxes, their password box marked `off` (read in the code).

## Proposed fix

Let `FieldText.vue` in pkp/ui-library print
`autocomplete="new-password"` on a password box when the form gives no
hint or `off`. The browser then leaves both the password box and the text
box before it alone.

```diff
-					:autocomplete="autocomplete"
+					:autocomplete="inputAutocomplete"
```

```js
inputAutocomplete() {
	if (
		this.inputType === 'password' &&
		(!this.autocomplete || this.autocomplete === 'off')
	) {
		return 'new-password';
	}
	return this.autocomplete;
},
```

The whole change, comments included, is
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/crossref-settings-browser-fills-saved-login/fix.diff),
written against the app's root. A form can still ask for another hint,
such as `current-password`.

`pkp/ui-library#879` changes the same line, so the two conflict. Merge
this small change first, then add that PR's hints for password manager
extensions on top of it.

This is a proposal. It was tried on `main`: with it in, the boxes stay
empty through all the steps on OJS and OPS, in Chromium and in Firefox.
The sign-in page is still filled in, "Username" keeps an agency account
typed by hand, and the ORCID boxes stay empty too. OMP has no agency
boxes, but gets the ORCID part from the same component.

**Alternatives**

- `autocomplete="off"` on the username box as well, which
  `pkp/pkp-lib#8628` asks for: it does not help. With `off` on both boxes
  Chromium and Firefox still filled them.
- `new-password` in each form's PHP: it works, but it has to be repeated
  in both Crossref plugins, DataCite, PayPal and two ORCID forms, and
  remembered for the next one.
- `pkp/ui-library#879` whole: it draws the password box as a text box
  masked with CSS, and gives `new-password` only where the browser cannot
  mask text. Fitted to today's `main`, it also keeps the boxes empty in
  the steps on OJS. It acts only on boxes marked `off`, which 3.5 has none
  of, and `new-password` alone is enough.

**What goes with it**

- The comment on `$autocomplete` in pkp-lib's
  `classes/components/forms/FieldText.php` names the `off` default too
  and needs the new wording.
- The password box on the page where an invited newcomer creates an
  account (`AcceptInvitationUserAccountDetails.vue`) gets the hint as
  well, and it is the right one there: that password is new.
- Backport to 3.5 and 3.4: the diff does not apply, because the component
  has no `autocomplete` property there. One added line in its template
  does the same:
  `:autocomplete="inputType === 'password' ? 'new-password' : null"`.
- 3.3 has forms of its own: the password `fbvElement` in the plugins'
  `settingsForm.tpl` files takes `autocomplete="new-password"` (read in
  the code, not tried).
- Settings already saved: the fix does not change them. A manager who
  finds a wrong agency account there types the right one.
- Test: a ui-library unit test that reads the hint on a password box with
  no `autocomplete`, with `off` and with `current-password`. It needs no
  new package: `renderToString` from `vue/server-renderer` gives the
  `<input>` as text under vitest, with `dompurify` mocked and `document`
  stubbed, since the component uses both. Written so, it fails on today's
  component and passes with the fix.

Small: one computed property in one component, and a unit test that needs
nothing new installed.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/crossref-settings-browser-fills-saved-login/walk.js),
  with `lib.js` beside it, which opens a full browser holding the saved
  login. Run on a freshly loaded dataset, once per browser:
  `PROBE_FEATURE=<feature> PROBE_AGENT=lc3 BROWSER=firefox node bin/probe.js ojs shared/playwright/checks/issues/crossref-settings-browser-fills-saved-login/walk.js`
  (`<feature>` names the campaign's test install; `BROWSER=chromium` is
  the default). `WALK=datacite` takes step 8. `WALK=nb` checks what
  the fix must leave alone (the sign-in page, an agency account typed by
  hand) and reads the ORCID boxes. Each runs in both browsers. For 3.5, put
  `PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35` in front.
- Walked 2026-12-22 on `main` and 3.5, OJS and OPS, in Chromium
  151.0.7922.34 and Firefox 153.0, without a window. The login was put
  into the browser's password store beforehand (on Chromium's own
  password page, and through Firefox's login service at start-up) instead
  of accepting the offer to save it. "Reload" was a new tab on the same
  address. Step 6 was walked after a save from Chromium: on `main` on OJS
  and OPS, on 3.5 on OJS.
- The walks ran at `http://127.0.0.1`. An `https` address, Safari, Edge
  and password manager extensions were not tried, nor was what a browser
  offers on a click in a `new-password` box (a generated password, say).
- OMP ships no registration agency plugin, so it has no such boxes.
- Fix trial: `node bin/try-fix.js apply shared/playwright/checks/issues/crossref-settings-browser-fills-saved-login/fix.diff ojs`,
  the walks, then `revert`; the same for `ops` and `omp`. With the fix in,
  the steps ran on OJS and OPS, before step 6 took its present form.
  `WALK=nb` ran on the three apps with the fix in and again with it out;
  on OMP it reads the sign-in page and the ORCID boxes alone.
- `pkp/ui-library#879` was tried on OJS alone, at its head `ec50f77376`,
  with one context line changed to fit today's file.
- That an agency account already entered stays was seen in both browsers,
  on `main` (OJS, OPS) and on 3.5 (OJS).
- `off` on both boxes was tried on OJS `main` by setting the attribute in
  the page as the boxes appeared; the kept script does not hold that
  check.
- Not tried: the 3.5 line under "What goes with it".
- The unit test ran in a copy of ui-library's `main`. It is not in
  `fix.diff`.
- Tips: `main` OJS `a148707ff7` (crossref-ojs `ea9ce1c`, ui-library
  `2d8999b9`), OPS `a2828b7816` (crossref-ops `41b061e`, ui-library
  `f8f56a67`), OMP `60341b482` (ui-library `f8f56a67`), lib/pkp
  `5b605986df` in all; `stable-3_5_0` OJS `b5ffc64600`, OPS `c85fa48fe3`,
  lib/pkp `9d0bd86381`; `upstream/stable-3_4_0` OJS `38dbdf9abd`, OPS
  `3ca6a8edee`, ui-library `a82664be`; `upstream/stable-3_3_0` OJS
  `53743f1254`, OPS `000e79e230`, lib/pkp `b31c3ec78f`. pkp/datasets
  `68c0a808` (2026-12-21), the `pgsql` dumps, on PostgreSQL; nothing here
  depends on the database.
- 3.4 (code): both plugins' `getFields()` build the same two boxes, and
  `FieldText.vue` prints no `autocomplete`. The Crossref plugins were read
  at the tip of their own `stable-3_4_0` branch.
- 3.3 (code): the plugins' own settings windows
  (`plugins/importexport/crossref/templates/settingsForm.tpl` on OJS and
  OPS, `plugins/importexport/datacite/templates/settingsForm.tpl` on OJS)
  print the same pair through `lib/pkp/templates/form/textInput.tpl`,
  which writes no hint. `FormBuilderVocabulary::_smartyFBVTextInput()`
  passes a parameter it does not know on to the `<input>`, so the hint can
  be given in those files.
- Introduced: the 3.3 Crossref template has held the pair since
  `800f075fd7`. `pkp/pkp-lib#7513` (`pkp/crossref-ojs#24`,
  `pkp/ojs#3745`, 2023-02) carried the boxes over to today's form
  unchanged.
