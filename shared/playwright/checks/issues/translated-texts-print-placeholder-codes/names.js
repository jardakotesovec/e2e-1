// The names correct.js cannot tell by their spelling: what a translated or outdated code stands for, read against the
// English text of the key. `*` holds for every key, "<key>" for one, "<locale> <key>" for one text; the narrower wins.
// null: the code stands for a value the English text no longer names, or for nothing that can be told apart; a translator
// settles it (correct.js reports the text as "left"). CUT: the code and the hyphen before it go.
const CUT = {cut: true};
const event = {name: 'userFullName', file: 'filename', formatName: 'publicationFormatName'};
const mapped = (names, keys) => Object.fromEntries(keys.map((k) => [k, names]));
const MAP = {
    '*': {
        // translated
        roditelj: 'parent', dijete: 'child', од: 'from', до: 'until', ime: 'name', uloga: 'role', affilijacija: 'affiliation',
        predstavništvo: 'representation', naslova: 'title', број: 'count', средно: 'average', процент: 'percentage', aantal: 'count', gemiddeld: 'average',
        ПоднесокИд: 'submissionId', ПоднесокНаслов: 'submissionTitle', eingereicht: 'submitted', veröffentlicht: 'published', mês: 'month', ano: 'year',
        العملة: 'currency', السعر: 'price', валют: 'currency', үнэ: 'price', valuta: 'currency', preț: 'price',
        qaror: 'decision', semnatura: 'signature', kontextNázev: 'contextName', oldAccounCount: 'oldAccountCount',
        // mistyped, or machine-translated from "submissionTitle", "contextName"
        missionTitle: 'submissionTitle', submitTitle: 'submissionTitle', sumbissionTitle: 'submissionTitle', textName: 'contextName', submitId: 'submissionId', EditorIame: 'editorName',
        writeable_config: 'writable_config', writeable_public: 'writable_public', writeable_cache: 'writable_cache', writeable_templates_cache: 'writable_templates_cache',
        writeable_templates_compile: 'writable_templates_compile', writeable_db_cache: 'writable_db_cache',
        // the names of an older version, or of another application's text
        journalName: 'contextName', journalSignature: 'contextSignature', subscriptionContactSignature: 'subscriptionSignature', editor: 'recipientName',
        indexerName: 'recipientName', indexerUsername: 'recipientUsername', layoutEditorName: 'recipientName', layoutEditorUsername: 'recipientUsername',
        oldUsername: null,
    },
    'emails.editorDecisionResubmit.body': {authorName: 'recipientName'},
    'emails.orcidCollectAuthorId.body': {authorName: 'recipientName'},
    ...mapped(event, ['submission.event.fileAuditUploaded', 'submission.event.fileAuditorAdded', 'submission.event.fileAuditorCleared', 'submission.event.proofsApproved', 'submission.event.signoffSignoff']),
    'submission.event.fileRevised': {name: 'filename', fileId: 'submissionFileId', fileRevision: CUT, revision: CUT},
    // names another mailable gives a value, but not the one that sends this email
    ...mapped({signature: 'subscriptionSignature'}, ['Notify', 'BeforeExpiry', 'AfterExpiry', 'AfterExpiryLast'].map((k) => `emails.subscription${k}.body`)),
    ...mapped({signature: 'contextSignature'}, ['emails.reviewRemindAuto.body', 'emails.reviewResponseOverdueAuto.body']),
    'emails.statisticsReportNotification.body': {name: 'recipientName', signature: 'contextSignature'},
    'emails.userValidateContext.body': {signature: 'contextSignature', siteTitle: 'contextName', siteSignature: 'contextSignature'},
    'emails.userValidateSite.body': {signature: 'siteSignature', 'semnătură': 'siteSignature', contextName: 'siteTitle', contextSignature: 'siteSignature'},
    'it emails.passwordResetConfirm.body': {signature: 'siteContactName'},
    'el emails.orcidCollectAuthorId.body': {editorialContactSignature: 'contextSignature'},
    'admin.error.gzDecompressFile.gzread': {filePath: 'file'},
    'sl installer.maxFileUploadSize': {allowFileUploads: 'maxFileUploadSize'},
    // an older sentence: "ends on {$dateEnd}."
    'tr emails.userRoleAssignmentInvitationNotify.userGroupSectionWillNotAppear': {dateEnd: null},
    'hi installer.upgradeInstructions': {'संस्करण': 'version'},
    'common.file.anonymousNamingPattern': {userGroup: null},
    // its words say "earliest"
    'nb_NO manager.statistics.counterR5Report.settings.date.endDate.description': {earliestDate: null},
    // the link around it is broken too (pkp/pkp-lib#14083)
    'mk default.contextSettings.forAuthors': {textPath: null},
    ...Object.fromEntries(['AcceptedByProxy', 'DeclinedByProxy', 'DueDateSet', 'FileByProxy', 'RecommendationSet', 'RecommendationSetByProxy', 'erUnassigned'].map((k) => [`uz_Latn log.review.review${k}`, {roundId: null, reviewId: null, ReviewId: null, reviewIN: null}])),
};
// Codes the application fills although neither the English text nor the mailable's description names them:
// RecommendationNotifyEditors::recipients() still gives "editors" (pkp/pkp-lib#9111), and the reviewer form
// (ReviewerForm::getMailable()) "messageToReviewer".
const FILLED = {'emails.editorRecommendation.body': ['editors'], 'emails.reviewRequest.body': ['messageToReviewer']};
// A code the English text itself has wrong, which most translations copied (docs/issues/U27-A37-resend-request-log-raw-submission-placeholder.md):
// the application gives "submissionId".
const ENGLISH = {'log.review.reviewerResendRequest': {submissionid: 'submissionId'}};
/** Whether a name is listed for this key alone: whatever fills the name elsewhere, nothing does here. */
const listedFor = (locale, key, n) => n in (MAP[key] || {}) || n in (MAP[`${locale} ${key}`] || {});
module.exports = {MAP, FILLED, ENGLISH, listedFor};
