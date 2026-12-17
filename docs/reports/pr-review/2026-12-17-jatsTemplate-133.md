# PR review: [pkp/pkp-lib#14019](https://github.com/pkp/pkp-lib/issues/14019), Parsed HTML body text improperly escaped in JATS template

- **Reviewed** round 3, 2026-12-17 (ewhanson):
  - `main`: pkp/jatsTemplate [#133](https://github.com/pkp/jatsTemplate/pull/133) `2079fa45c6` (on `dce309abeb`; round 2 `19edd54215`, round 1 `c28fac144b`), with pkp/ojs [#6291](https://github.com/pkp/ojs/pull/6291) `11e6210fbd` (on `a278d70f6a`, the tip), a pointer bump
  - 3.5: pkp/jatsTemplate [#132](https://github.com/pkp/jatsTemplate/pull/132) `acdeb6072f` (on `fc51429cd4`; round 2 `e5d9994223`, round 1 `8e7944cec9`), with pkp/ojs [#6275](https://github.com/pkp/ojs/pull/6275) `459a49e4d8` (on `9db4ed4c1e`, the tip), a pointer bump
- **Tracked in** spec U48 [A7](https://github.com/pkp/e2e/blob/main/docs/specs/U48-jats-and-body-text.md#a7) ([pkp-e2e#564](https://github.com/pkp/e2e/issues/564)); companion `i14019-main`
- **Model** claude-opus-5-5

Nothing outstanding. Round 3 changes only the plain-text wrapping, with
the fix round 2 tried: a galley whose text is blank is passed over. On
both branches the issue's walk gives `<p>Introduction</p>` and the
galley's paragraphs as `<p>` elements, with "&" written `&amp;` once, and
the plain-text control is unchanged. The twelve cases of
[checks/sync/jatsTemplate-133](https://github.com/pkp/e2e/tree/main/shared/playwright/checks/sync/jatsTemplate-133)
keep every paragraph with no PHP warning, and every body passes the JATS
1.2 Publishing DTD. A PDF-only article gives no body on `main` and
`<body/>` on 3.5, as at the base. `empty-first.sh` (a PDF whose helper
prints nothing, or only spaces, ahead of a TXT galley) gives the TXT
galley's paragraph. All of this was driven on PKP's default OJS dataset.

## Settled

- **Item 5** (round 2, low: a galley whose text extraction gives
  nothing ended the search with `<body><p/></body>`): fixed by the tried
  fix, wrapping only text that is not blank.
- Items 1 to 4 were settled in round 2: paragraphs with no Latin letter
  kept (`/u`), text outside a paragraph wrapped in one (AutoParagraph),
  3.5's wrapping moved inside the parser's `if`, and control characters
  replaced (`ENT_XML1 | ENT_DISALLOWED`).

## Tests

CI at the heads: `main` [50169543019](https://github.com/pkp-e2e-bot/e2e/actions/runs/50169543019) 3/3 green, and 3.5 [50169634085](https://github.com/pkp-e2e-bot/e2e/actions/runs/50169634085) 3/3 green (the 3.5
suite has no JATS test, so on 3.5 the walk and the cases are the
evidence). The companion at the `main` heads: [50170352871](https://github.com/pkp-e2e-bot/e2e/actions/runs/50170352871) 3/3 green.

The companion `i14019-main` retires U48 A7 and plans its guard as a
Rule 2a test. It changes no assertion: the U48 tests read the galley's
text inside the body only. 3.5 needs no companion, since
`lines/stable-3_5_0` has no U48.
