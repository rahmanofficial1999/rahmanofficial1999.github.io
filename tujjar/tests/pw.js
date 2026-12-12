/* يحمّل Playwright من المشروع، أو من مكانه العام ببيئة العمل */
function load(name) { try { return require(name); } catch (e) { return require('/opt/npm-tools/node_modules/' + name); } }
module.exports = { playwright: load('playwright'), load: load, ROOT: require('path').join(__dirname, '..'), OUT: require('path').join(__dirname, '..', 'out') + '/' };
