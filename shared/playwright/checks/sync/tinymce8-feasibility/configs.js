/* Editor configurations as each line builds them, for the output harness.
 * Each entry: {ver, mode: 'iframe'|'inline', save: 'save'|'get', init(ctx)}.
 * Copied from the code of the lines (file:line in the report); the *-t8 entries
 * are the port as stable-3_5_0 did it for TinyMCE 7, on TinyMCE 8.12.0. */
(function () {
	var VARS = {recipientName: 'Recipient Name', signature: 'Signature', contextName: 'Journal Name',
		submissionUrl: 'Submission URL', passwordResetUrl: 'Reset URL', a: 'A', b: 'B', c: 'C',
		logoUrl: 'Logo URL', submissionTitle: 'Submission Title', contextUrl: 'Context URL'};

	// SiteHandler.js 3.3 :322-331 / 3.4 ui FieldRichTextarea.vue normalizeContent (pkp-lib#13933)
	function normalize(editor) {
		editor.on('BeforeSetContent', function (e) {
			if (typeof e.content !== 'string' || e.format === 'raw' || (e.selection && !e.paste)) return;
			e.content = e.content.replace(/\uFEFF/g, '').replace(/(data)-(mce-)/gi, '$1&#45;$2')
				.replace(/mce:protected /g, 'mce&#58;protected ')
				.replace(/s(?=rcdoc)/gi, function (s) { return '&#' + s.charCodeAt(0) + ';'; });
		});
	}
	// SiteHandler.js variables (BeforeSetContent) + TinyMCEHelper.getVariableElement
	function variables(editor, withVars) {
		if (!withVars) return;
		editor.on('BeforeSetContent', function (e) {
			e.content = e.content.replace(/\{\$([a-zA-Z]+)\}(?![^<]*>)/g, function (match, contents) {
				if (VARS[contents] !== undefined) {
					return $('<div/>').append($('<span/>').addClass('pkpTag mceNonEditable')
						.attr('data-symbolic', contents).text(VARS[contents])).html();
				}
				return match;
			});
		});
	}
	// 3.3: on SaveContent; 3.4/3.5: on GetContent
	function tagsBack(editor, eventName) {
		editor.on(eventName, function (e) {
			if (typeof e.content !== 'string' || e.format === 'text') return;
			var doc = new DOMParser().parseFromString('<!DOCTYPE html><body><div>' + e.content + '</div>', 'text/html');
			var $content = $(doc.body.firstChild);
			$content.find('.pkpTag').replaceWith(function () {
				return doc.createTextNode('{$' + $(this).attr('data-symbolic') + '}');
			});
			e.content = $content.html();
		});
	}
	function upload() {
		return {paste_data_images: true, relative_urls: false, remove_script_host: false,
			images_upload_handler: function () {}};
	}
	var legacyBase = {width: '100%', resize: 'both', entity_encoding: 'raw', convert_urls: false,
		forced_root_block: 'p', paste_auto_cleanup_on_paste: true, apply_source_formatting: false,
		toolbar: 'bold italic underline | link unlink code fullscreen | image', statusbar: false,
		browser_spellcheck: true};

	// Vue field urlconverter (FieldRichTextarea.vue 3.3/3.4): {$var} kept, else default conversion
	function urlConv4() {
		var cb = function (url) {
			var v = /\{\$(\w*)\}/.exec(url);
			if (v) { url = v[0]; } else {
				this.settings.urlconverter_callback = false;
				url = this.convertURL(url);
				this.settings.urlconverter_callback = cb;
			}
			return url;
		};
		return cb;
	}
	// 3.5's port: fallback removed
	function urlConv35(url) { var v = /\{\$(\w*)\}/.exec(url); if (v) url = v[0]; return url; }
	// A port that keeps 3.3/3.4's behaviour on TinyMCE 6+: the default converter with the callback off
	function urlConvKeep() {
		var cb = function (url, node, onSave, name) {
			var v = /\{\$(\w*)\}/.exec(url);
			if (v) return v[0];
			var ed = this;
			ed.options.unset('urlconverter_callback');
			try { url = ed.convertURL(url, name, node); } finally { ed.options.set('urlconverter_callback', cb); }
			return url;
		};
		return cb;
	}
	function vueBase(plugins) {
		return {menubar: false, statusbar: false, entity_encoding: 'raw', browser_spellcheck: true,
			paste_data_images: true, relative_urls: false, remove_script_host: false, convert_urls: true,
			plugins: plugins, toolbar: 'bold italic superscript subscript | link', images_upload_handler: function () {}};
	}
	var t8 = {license_key: 'gpl', sandbox_iframes: false};

	var C = {};
	// ---- legacy jQuery fields ----
	['', '-vars'].forEach(function (sfx) {
		var wv = sfx === '-vars';
		C['legacy33' + sfx] = {ver: '4.9.11', mode: 'iframe', save: 'save', init: function () {
			return $.extend({}, legacyBase, upload(), {theme: 'modern',
				plugins: 'paste,fullscreen,link,lists,code,image,noneditable',
				setup: function (ed) { variables(ed, wv); normalize(ed); tagsBack(ed, 'SaveContent'); }});
		}};
		C['legacy34' + sfx] = {ver: '5.10.9', mode: 'iframe', save: 'save', init: function () {
			return $.extend({}, legacyBase, upload(), {contextmenu: false,
				plugins: 'paste,fullscreen,link,lists,code,image,noneditable',
				setup: function (ed) { variables(ed, wv); normalize(ed); tagsBack(ed, 'GetContent'); }});
		}};
		C['legacy35' + sfx] = {ver: '7.9.3', mode: 'iframe', save: 'save', init: function () {
			return $.extend({}, legacyBase, upload(), {contextmenu: false, skin: 'tinymce-5', license_key: 'gpl', menubar: false, sandbox_iframes: false,
				plugins: ['fullscreen', 'link', 'lists', 'code', 'image'],
				setup: function (ed) { variables(ed, wv); tagsBack(ed, 'GetContent'); }});
		}};
		C['legacy-t8' + sfx] = {ver: '8.12.0', mode: 'iframe', save: 'save', init: function () {
			return $.extend({}, legacyBase, upload(), {contextmenu: false, skin: 'tinymce-5', license_key: 'gpl', menubar: false, sandbox_iframes: false,
				plugins: ['fullscreen', 'link', 'lists', 'code', 'image'],
				setup: function (ed) { variables(ed, wv); normalize(ed); tagsBack(ed, 'GetContent'); }});
		}};
	});
	// ---- Vue FieldRichTextarea (inline) ----
	[['', 'paste,link,noneditable', ['link']], ['-full', 'paste,link,lists,image,code', ['link', 'lists', 'image', 'code']]].forEach(function (p) {
		C['vue33' + p[0]] = {ver: '4.9.11', mode: 'inline', save: 'get', init: function () {
			return $.extend(vueBase(p[1]), {inline: true, urlconverter_callback: urlConv4(), setup: normalize});
		}};
		C['vue34' + p[0]] = {ver: '5.10.9', mode: 'inline', save: 'get', init: function () {
			return $.extend(vueBase(p[1]), {inline: true, contextmenu: false, directionality: 'ltr', urlconverter_callback: urlConv4(), setup: normalize});
		}};
		C['vue35' + p[0]] = {ver: '7.9.3', mode: 'inline', save: 'get', init: function () {
			return $.extend(vueBase(p[2]), t8, {inline: true, contextmenu: false, directionality: 'ltr',
				noneditable_regexp: /\{\$[\w]+\}/g, noneditable_class: 'mceNonEditable pkpTag', urlconverter_callback: urlConv35});
		}};
		C['vue-t8' + p[0]] = {ver: '8.12.0', mode: 'inline', save: 'get', init: function () {
			return $.extend(vueBase(p[2]), t8, {inline: true, contextmenu: false, directionality: 'ltr', urlconverter_callback: urlConv35, setup: normalize});
		}};
		C['vue-t8keep' + p[0]] = {ver: '8.12.0', mode: 'inline', save: 'get', init: function () {
			return $.extend(vueBase(p[2]), t8, {inline: true, contextmenu: false, directionality: 'ltr', urlconverter_callback: urlConvKeep(), setup: normalize});
		}};
	});
	C['vue-t8x'] = {ver: '8.12.0', mode: 'inline', save: 'get', init: function () {
		return $.extend(vueBase(['link']), t8, {inline: true, contextmenu: false, directionality: 'ltr', element_format: 'xhtml', urlconverter_callback: urlConvKeep(), setup: normalize});
	}};
	C['vue-t8xe'] = {ver: '8.12.0', mode: 'inline', save: 'get', init: function () {
		return $.extend(vueBase(['link']), t8, {inline: true, contextmenu: false, directionality: 'ltr', element_format: 'xhtml', convert_unsafe_embeds: false, urlconverter_callback: urlConvKeep(), setup: normalize});
	}};
	C['legacy-t8e'] = {ver: '8.12.0', mode: 'iframe', save: 'save', init: function () {
		var i = C['legacy-t8'].init(); i.convert_unsafe_embeds = false; return i;
	}};
	C['vue-t8w'] = {ver: '8.12.0', mode: 'inline', save: 'get', init: function () {
		return $.extend(vueBase(['link']), t8, {inline: true, contextmenu: false, directionality: 'ltr', element_format: 'xhtml', urlconverter_callback: urlConvKeep(),
			setup: function (ed) { normalize(ed); window.pkpWordPaste(ed); }});
	}};
	C['legacy-t8w'] = {ver: '8.12.0', mode: 'iframe', save: 'save', init: function () {
		var i = C['legacy-t8'].init(); var s = i.setup; i.setup = function (ed) { s(ed); window.pkpWordPaste(ed); }; return i;
	}};
	C['title-t8w'] = {ver: '8.12.0', mode: 'inline', save: 'get', init: function () {
		var i = C['title-t8'].init(); var s = i.setup; i.setup = function (ed) { s(ed); window.pkpWordPaste(ed); }; return i;
	}};
	// ---- FieldRichText (one-line title, 3.4 only) ----
	function richText(ver, rootBlock, post) {
		return {ver: ver, mode: 'inline', save: 'get', init: function () {
			var b = $.extend(vueBase(ver[0] === '5' ? 'paste' : []), ver[0] === '5' ? {} : t8, {inline: true, contextmenu: false,
				toolbar: 'formatgroup', urlconverter_callback: ver[0] === '5' ? urlConv4() : urlConv35,
				forced_root_block: rootBlock,
				formats: {bold: [{inline: 'b', remove: 'all', exact: true}], italic: [{inline: 'i', remove: 'all', exact: true}],
					underline: [{inline: 'u', remove: 'all', exact: true}], subscript: [{inline: 'sub', remove: 'all', exact: true}],
					superscript: [{inline: 'sup', remove: 'all', exact: true}]},
				extended_valid_elements: 'b,i', invalid_elements: 'em,strong,br', valid_elements: 'b,i,u,sup,sub',
				setup: function (ed) {
					if (ver[0] !== '7') normalize(ed);
					ed.on('keyDown', function (e) { if (parseInt(e.keyCode) === 13) { e.preventDefault(); e.stopPropagation(); } });
					if (post) ed.on('PostProcess', post);
				}});
			return b;
		}};
	}
	C['title34'] = richText('5.10.9', '', null);
	C['title35'] = richText('7.9.3', 'div', function (ed) { ed.content = ed.content.replace(/<\/?div>/g, ''); });
	C['title-t8'] = richText('8.12.0', 'div', function (ed) { ed.content = ed.content.replace(/<\/?div>/g, ''); });
	window.HARNESS_CONFIGS = C;
})();
