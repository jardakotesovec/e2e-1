// Helpers for the U04 A15 walk (walk.js beside this file). Requiring it runs nothing.

const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

module.exports = {flat};
